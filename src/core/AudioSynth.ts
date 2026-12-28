import type { DragonStage, RarityTier, WeaponArchetype } from '../types';
import { clamp } from '../utils/math';

export interface AudioState {
  muted: boolean;
  volume: number;
  unlocked: boolean;
}

const AUDIO_PREFS_KEY = 'dragon_lair_audio_prefs_v1';
const MAX_CONCURRENT_VOICES = 14;

/**
 * Pure Web Audio API procedural sound effects synthesizer for 《十彩刺影：开天辟地》.
 *
 * Guarantees:
 * - Zero external audio file fetches (zero 404s).
 * - Strictly lazy AudioContext initialization on first user gesture (zero Chrome autoplay warnings).
 * - Hard 14-voice polyphony cap & per-sound cooldown throttling so 100-mob AoE combat never clips or drops FPS.
 * - Authentic Legend of Mir punch: heavy-blade 烈火剑法/开天斩 sub-bass & flame roar, crisp metallic long chime
 *   for `耀阳至尊`/`开天十彩` beam drops, and Tianguan treasure-casket thunder (`天关宝匣惊雷`).
 */
export class AudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private volume = 0.55;
  private activeVoices = 0;
  private readonly lastPlayedMs = new Map<string, number>();

  constructor() {
    this.loadPreferences();
  }

  /** Must be called from a user gesture (pointerdown / keydown) to unlock Web Audio cleanly */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        const ctx = new AudioCtx();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -15;
        compressor.knee.value = 16;
        compressor.ratio.value = 6.5;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.14;

        const masterGain = ctx.createGain();
        masterGain.gain.value = this.muted ? 0 : this.volume;

        masterGain.connect(compressor);
        compressor.connect(ctx.destination);

        this.ctx = ctx;
        this.masterGain = masterGain;
        this.noiseBuffer = this.createNoiseBuffer(ctx);
      } catch {
        return;
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Ignore resume rejection if invoked outside strict gesture
      });
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyMasterGain();
    this.savePreferences();
  }

  setVolume(vol: number): void {
    this.volume = clamp(vol, 0, 1);
    this.applyMasterGain();
    this.savePreferences();
  }

  getState(): AudioState {
    return {
      muted: this.muted,
      volume: this.volume,
      unlocked: this.ctx !== null && this.ctx.state === 'running',
    };
  }

  destroy(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {
        // Ignore close errors
      });
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
    }
    this.activeVoices = 0;
    this.lastPlayedMs.clear();
  }

  /* ==========================================================================
   * GAMEPLAY SOUND EFFECTS (Legend of Mir 2.0 Ten-Color Ciying Edition)
   * ========================================================================== */

  playWeaponSwing(archetype: WeaponArchetype): void {
    if (!this.canPlay('swing', 72)) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;

    switch (archetype) {
      case 'saber':
      case 'doublesaber': {
        // Crisp 刺杀剑术 / 半月弯刀 steel air-rending slash + bright metallic edge ring
        const base = archetype === 'doublesaber' ? 310 : 245;
        this.scheduleOsc('sawtooth', base, base * 1.95, t, 0.11, 0.11, 1750);
        this.scheduleOsc('triangle', base * 2.4, base * 1.35, t, 0.095, 0.075);
        this.scheduleNoise(t, 0.085, 2200, 'bandpass', 0.075);
        break;
      }
      case 'greatsword':
      case 'hammer': {
        // Heavy-blade 烈火剑法 / 开天斩 sub-bass cleave + roaring flame resonance
        this.scheduleOsc('sawtooth', 168, 46, t, 0.21, 0.19, 760);
        this.scheduleOsc('triangle', 96, 36, t, 0.23, 0.21);
        this.scheduleNoise(t, 0.17, 540, 'lowpass', 0.16);
        this.scheduleOsc('sine', 520, 220, t + 0.015, 0.12, 0.07);
        break;
      }
      case 'staff':
      case 'flyingsword':
      case 'bow': {
        // Crisp 疾光电影 / 灵魂火符 / 破日箭 cast
        const startF = archetype === 'bow' ? 720 : archetype === 'flyingsword' ? 840 : 540;
        this.scheduleOsc('sine', startF, startF * 1.48, t, 0.095, 0.1);
        this.scheduleOsc('triangle', startF * 1.6, startF * 0.92, t + 0.018, 0.085, 0.065);
        break;
      }
    }
  }

  playHit(isCrit: boolean): void {
    const key = isCrit ? 'hit_crit' : 'hit_normal';
    if (!this.canPlay(key, isCrit ? 60 : 46)) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;

    if (isCrit) {
      // Heavy烈火暴击 meaty thud + sharp forged-steel metallic crit ring
      this.scheduleOsc('triangle', 195, 52, t, 0.1, 0.2);
      this.scheduleNoise(t, 0.065, 1400, 'bandpass', 0.09);
      this.scheduleOsc('sine', 1174.66, 1567.98, t, 0.14, 0.12);
      this.scheduleOsc('sine', 2349.32, 2637.02, t + 0.02, 0.13, 0.075);
    } else {
      this.scheduleOsc('triangle', 155, 54, t, 0.065, 0.13);
      this.scheduleNoise(t, 0.045, 1150, 'bandpass', 0.06);
    }
  }

  playDodge(): void {
    if (!this.canPlay('dodge', 120)) return;
    const t = this.ctx!.currentTime;
    // 野蛮冲撞 wind-shear rush + low shoulder-check thump
    this.scheduleOsc('triangle', 140, 72, t, 0.12, 0.14);
    this.scheduleNoise(t, 0.14, 1550, 'bandpass', 0.12);
    this.scheduleOsc('sine', 360, 660, t, 0.11, 0.075);
  }

  playExplosion(): void {
    if (!this.canPlay('explosion', 95)) return;
    const t = this.ctx!.currentTime;
    // 流星火雨 / 烈焰火墙 detonation
    this.scheduleOsc('sawtooth', 122, 30, t, 0.26, 0.19, 440);
    this.scheduleNoise(t, 0.24, 460, 'lowpass', 0.17);
  }

  playLightning(): void {
    if (!this.canPlay('lightning', 90)) return;
    const t = this.ctx!.currentTime;
    // 紫霞疾光雷电 crisp electric snap
    this.scheduleNoise(t, 0.11, 2900, 'highpass', 0.12);
    this.scheduleOsc('sawtooth', 1080, 270, t, 0.095, 0.095, 2500);
  }

  /**
   * Escalating 7-tier Mir loot drop chimes:
   * - `red` (`耀阳至尊`) & `darkgold` (`开天十彩`): crisp metallic anvil-crystal strike + long shimmering golden bell resonance!
   */
  playLootDrop(rarity: RarityTier): void {
    const isEpic = rarity === 'red' || rarity === 'darkgold';
    const cooldown = isEpic ? 140 : rarity === 'orange' ? 110 : 75;
    if (!this.canPlay(`loot_${rarity}`, cooldown)) return;
    const t = this.ctx!.currentTime;

    switch (rarity) {
      case 'white':
      case 'green':
        this.scheduleOsc('sine', 880, 1046.5, t, 0.075, 0.07);
        break;
      case 'blue':
      case 'purple':
        this.scheduleOsc('sine', 987.77, 987.77, t, 0.14, 0.1);
        this.scheduleOsc(
          'sine',
          rarity === 'purple' ? 1479.98 : 1318.5,
          1479.98,
          t + 0.055,
          0.18,
          0.1,
        );
        break;
      case 'orange':
        this.scheduleChord([587.33, 739.99, 880, 1174.66], t, 0.05, 0.28, 0.11, 'triangle');
        break;
      case 'red':
        // 耀阳至尊 drop: sharp metallic crystal chime + resonant high bell tail
        this.scheduleNoise(t, 0.03, 3800, 'highpass', 0.09);
        this.scheduleChord([523.25, 659.25, 783.99, 1046.5], t, 0.045, 0.48, 0.13, 'triangle');
        this.scheduleOsc('sine', 1567.98, 1567.98, t + 0.04, 0.62, 0.11);
        this.scheduleOsc('sine', 2093.0, 2093.0, t + 0.14, 0.56, 0.085);
        break;
      case 'darkgold':
        // 开天十彩 drop: majestic deep dragon gong + crisp metallic long bell chime
        this.scheduleNoise(t, 0.035, 4200, 'highpass', 0.11);
        this.scheduleOsc('triangle', 146.83, 146.83, t, 0.68, 0.17);
        this.scheduleChord([587.33, 880, 1174.66, 1479.98], t, 0.045, 0.66, 0.13, 'triangle');
        this.scheduleOsc('sine', 1760.0, 1760.0, t + 0.08, 0.76, 0.11);
        this.scheduleOsc('sine', 2349.32, 2349.32, t + 0.18, 0.72, 0.09);
        break;
    }
  }

  playAwakening(): void {
    if (!this.canPlay('awakening', 400)) return;
    const t = this.ctx!.currentTime;
    // 十彩合击·开天灭世斩 warhorn + blazing power chord
    this.scheduleOsc('sawtooth', 88, 220, t, 0.38, 0.19, 980);
    this.scheduleNoise(t, 0.32, 950, 'bandpass', 0.15);
    this.scheduleChord(
      [220, 329.63, 440, 659.25, 880],
      t + 0.07,
      0.04,
      0.58,
      0.14,
      'sawtooth',
      2400,
    );
  }

  playDragonBreath(stage: DragonStage): void {
    if (!this.canPlay('dragon_breath', 240)) return;
    const t = this.ctx!.currentTime;
    const pitchBoost = 1 + (stage - 1) * 0.18;
    this.scheduleNoise(t, 0.26, 920 * pitchBoost, 'bandpass', 0.14);
    this.scheduleOsc('sawtooth', 165 * pitchBoost, 82 * pitchBoost, t, 0.25, 0.13, 880);
    if (stage >= 3) {
      this.scheduleOsc('sine', 660 * pitchBoost, 990 * pitchBoost, t + 0.04, 0.22, 0.075);
    }
  }

  playDragonEvolved(): void {
    if (!this.canPlay('dragon_evolved', 350)) return;
    const t = this.ctx!.currentTime;
    this.scheduleChord([392, 493.88, 587.33, 783.99, 1174.66], t, 0.07, 0.48, 0.14, 'triangle');
  }

  playChestOpened(): void {
    if (!this.canPlay('chest_opened', 250)) return;
    const t = this.ctx!.currentTime;
    // Treasure-casket thunder (`天关宝匣惊雷`) + golden latch chime
    this.scheduleOsc('sawtooth', 135, 42, t, 0.24, 0.17, 520);
    this.scheduleNoise(t, 0.18, 680, 'lowpass', 0.14);
    this.scheduleChord([659.25, 880, 1174.66, 1567.98], t + 0.06, 0.05, 0.42, 0.12, 'sine');
  }

  playEnhanceClang(): void {
    if (!this.canPlay('enhance', 85)) return;
    const t = this.ctx!.currentTime;
    // 皇冠至尊锻造炉 crisp hammer-on-anvil ring
    this.scheduleOsc('triangle', 932.33, 910, t, 0.26, 0.16);
    this.scheduleOsc('sine', 1479.98, 1460, t, 0.24, 0.11);
    this.scheduleOsc('sine', 2637.02, 2590, t, 0.2, 0.08);
    this.scheduleNoise(t, 0.038, 3400, 'highpass', 0.13);
  }

  playBlindBoxReveal(highestRarity: RarityTier): void {
    if (!this.canPlay('blindbox', 200)) return;
    const t = this.ctx!.currentTime;
    // Tianguan treasure-casket thunder crack + rarity pillar chime!
    this.scheduleOsc('sawtooth', 156, 44, t, 0.22, 0.19, 580);
    this.scheduleNoise(t, 0.16, 1600, 'bandpass', 0.14);
    this.playLootDrop(highestRarity);
  }

  playBossSpawn(): void {
    if (!this.canPlay('boss_spawn', 500)) return;
    const t = this.ctx!.currentTime;
    this.scheduleOsc('sawtooth', 110, 96, t, 0.62, 0.17, 480);
    this.scheduleOsc('sawtooth', 164.81, 146.83, t + 0.04, 0.58, 0.13, 560);
    this.scheduleOsc('triangle', 55, 48, t, 0.66, 0.19);
  }

  playTestChime(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.scheduleChord([587.33, 739.99, 880, 1174.66], t, 0.055, 0.34, 0.14, 'triangle');
  }

  /* ==========================================================================
   * INTERNAL SYNTH PRIMITIVES
   * ========================================================================== */

  private canPlay(key: string, cooldownMs: number): boolean {
    if (this.muted || this.volume <= 0.001) return false;
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return false;
    if (this.activeVoices >= MAX_CONCURRENT_VOICES) return false;

    const now = performance.now();
    const prev = this.lastPlayedMs.get(key) ?? -Infinity;
    if (now - prev < cooldownMs) return false;

    this.lastPlayedMs.set(key, now);
    return true;
  }

  private scheduleOsc(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    lowpassHz?: number,
  ): void {
    if (!this.ctx || !this.masterGain || this.activeVoices >= MAX_CONCURRENT_VOICES) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
    if (Math.abs(endFreq - startFreq) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        startTime + duration,
      );
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.01, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    if (lowpassHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lowpassHz, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.masterGain);
    this.activeVoices += 1;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private scheduleNoise(
    startTime: number,
    duration: number,
    filterHz: number,
    filterType: BiquadFilterType,
    peakGain: number,
  ): void {
    if (
      !this.ctx ||
      !this.masterGain ||
      !this.noiseBuffer ||
      this.activeVoices >= MAX_CONCURRENT_VOICES
    ) {
      return;
    }
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterHz, startTime);
    filter.Q.value = filterType === 'bandpass' ? 1.8 : 0.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    this.activeVoices += 1;
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  private scheduleChord(
    freqs: readonly number[],
    startTime: number,
    staggerSec: number,
    noteDuration: number,
    gainPerNote: number,
    type: OscillatorType,
    lowpassHz?: number,
  ): void {
    for (let i = 0; i < freqs.length; i++) {
      this.scheduleOsc(
        type,
        freqs[i],
        freqs[i],
        startTime + i * staggerSec,
        noteDuration,
        gainPerNote,
        lowpassHz,
      );
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    this.masterGain.gain.setTargetAtTime(
      this.muted ? 0 : this.volume,
      this.ctx.currentTime,
      0.015,
    );
  }

  private loadPreferences(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(AUDIO_PREFS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { muted?: unknown; volume?: unknown };
      if (typeof parsed.muted === 'boolean') this.muted = parsed.muted;
      if (typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)) {
        this.volume = clamp(parsed.volume, 0, 1);
      }
    } catch {
      // Ignore storage access errors
    }
  }

  private savePreferences(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        AUDIO_PREFS_KEY,
        JSON.stringify({ muted: this.muted, volume: this.volume }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }
}
