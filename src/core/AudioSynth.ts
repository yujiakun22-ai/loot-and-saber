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
 * Pure Web Audio API procedural sound effects synthesizer for 《龙窟光刃：跨界打宝录》.
 *
 * Guarantees:
 * - Zero external audio file fetches (zero 404s).
 * - Strictly lazy AudioContext initialization on first user gesture (zero Chrome autoplay warnings).
 * - Per-sound cooldown throttling & voice polyphony cap so 100-mob AoE combat never clips or drops FPS.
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
        compressor.threshold.value = -16;
        compressor.knee.value = 18;
        compressor.ratio.value = 6;
        compressor.attack.value = 0.004;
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
   * GAMEPLAY SOUND EFFECTS
   * ========================================================================== */

  playWeaponSwing(archetype: WeaponArchetype): void {
    if (!this.canPlay('swing', 72)) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;

    switch (archetype) {
      case 'saber':
      case 'doublesaber': {
        // Sci-fi plasma lightsaber hum-swoosh
        const base = archetype === 'doublesaber' ? 275 : 220;
        this.scheduleOsc('sawtooth', base, base * 1.85, t, 0.11, 0.11, 1400);
        this.scheduleOsc('sine', base * 0.5, base * 0.72, t, 0.13, 0.1);
        this.scheduleNoise(t, 0.08, 1800, 'bandpass', 0.06);
        break;
      }
      case 'greatsword':
      case 'hammer': {
        // Heavy weighty cleave / thunder slam
        this.scheduleOsc('triangle', 150, 48, t, 0.16, 0.2);
        this.scheduleNoise(t, 0.13, 620, 'lowpass', 0.14);
        break;
      }
      case 'staff':
      case 'flyingsword':
      case 'bow': {
        // Bright arcane / crystalline energy cast
        const startF = archetype === 'bow' ? 680 : archetype === 'flyingsword' ? 760 : 520;
        this.scheduleOsc('sine', startF, startF * 1.45, t, 0.095, 0.1);
        this.scheduleOsc('triangle', startF * 1.5, startF * 0.9, t + 0.02, 0.08, 0.06);
        break;
      }
    }
  }

  playHit(isCrit: boolean): void {
    const key = isCrit ? 'hit_crit' : 'hit_normal';
    if (!this.canPlay(key, isCrit ? 62 : 48)) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;

    if (isCrit) {
      // Crisp punch + bright metallic crit ping
      this.scheduleOsc('triangle', 180, 62, t, 0.08, 0.16);
      this.scheduleOsc('sine', 1046.5, 1318.5, t, 0.12, 0.12);
      this.scheduleOsc('sine', 1568, 2093, t + 0.025, 0.1, 0.07);
    } else {
      this.scheduleOsc('triangle', 145, 58, t, 0.06, 0.11);
      this.scheduleNoise(t, 0.045, 1100, 'bandpass', 0.05);
    }
  }

  playDodge(): void {
    if (!this.canPlay('dodge', 120)) return;
    const t = this.ctx!.currentTime;
    this.scheduleNoise(t, 0.14, 1500, 'bandpass', 0.12);
    this.scheduleOsc('sine', 340, 620, t, 0.12, 0.08);
  }

  playExplosion(): void {
    if (!this.canPlay('explosion', 95)) return;
    const t = this.ctx!.currentTime;
    this.scheduleOsc('sawtooth', 110, 32, t, 0.24, 0.18, 420);
    this.scheduleNoise(t, 0.22, 480, 'lowpass', 0.16);
  }

  playLightning(): void {
    if (!this.canPlay('lightning', 90)) return;
    const t = this.ctx!.currentTime;
    this.scheduleNoise(t, 0.11, 2800, 'highpass', 0.11);
    this.scheduleOsc('sawtooth', 980, 290, t, 0.09, 0.09, 2400);
  }

  /** Escalating 7-tier loot drop chimes (white/green -> blue/purple -> orange -> red/darkgold fanfare!) */
  playLootDrop(rarity: RarityTier): void {
    const isEpic = rarity === 'red' || rarity === 'darkgold';
    const cooldown = isEpic ? 140 : rarity === 'orange' ? 110 : 75;
    if (!this.canPlay(`loot_${rarity}`, cooldown)) return;
    const t = this.ctx!.currentTime;

    switch (rarity) {
      case 'white':
      case 'green':
        this.scheduleOsc('sine', 784, 987, t, 0.07, 0.07);
        break;
      case 'blue':
      case 'purple':
        this.scheduleOsc('sine', 880, 880, t, 0.13, 0.1);
        this.scheduleOsc('sine', rarity === 'purple' ? 1318.5 : 1174.6, 1318.5, t + 0.055, 0.16, 0.1);
        break;
      case 'orange':
        this.scheduleChord([523.25, 659.25, 783.99, 1046.5], t, 0.055, 0.26, 0.11, 'triangle');
        break;
      case 'red':
        this.scheduleChord([440, 554.37, 659.25, 880, 1318.5], t, 0.05, 0.36, 0.13, 'triangle');
        this.scheduleOsc('sine', 1760, 2093, t + 0.15, 0.32, 0.09);
        break;
      case 'darkgold':
        // Resonant majestic Dark Gold chord + shimmering bell overtone
        this.scheduleOsc('triangle', 146.83, 146.83, t, 0.52, 0.16);
        this.scheduleChord([293.66, 440, 587.33, 739.99, 880, 1174.66], t, 0.048, 0.48, 0.13, 'triangle');
        this.scheduleOsc('sine', 1760, 2349.32, t + 0.22, 0.42, 0.1);
        break;
    }
  }

  playAwakening(): void {
    if (!this.canPlay('awakening', 400)) return;
    const t = this.ctx!.currentTime;
    this.scheduleOsc('sawtooth', 92, 220, t, 0.35, 0.18, 900);
    this.scheduleNoise(t, 0.3, 1100, 'bandpass', 0.14);
    this.scheduleChord([220, 329.63, 440, 659.25, 880], t + 0.08, 0.04, 0.55, 0.14, 'sawtooth', 2200);
  }

  playDragonBreath(stage: DragonStage): void {
    if (!this.canPlay('dragon_breath', 240)) return;
    const t = this.ctx!.currentTime;
    const pitchBoost = 1 + (stage - 1) * 0.18;
    this.scheduleNoise(t, 0.26, 900 * pitchBoost, 'bandpass', 0.14);
    this.scheduleOsc('sawtooth', 160 * pitchBoost, 85 * pitchBoost, t, 0.24, 0.12, 850);
    if (stage >= 3) {
      this.scheduleOsc('sine', 660 * pitchBoost, 990 * pitchBoost, t + 0.04, 0.2, 0.07);
    }
  }

  playDragonEvolved(): void {
    if (!this.canPlay('dragon_evolved', 350)) return;
    const t = this.ctx!.currentTime;
    this.scheduleChord([392, 493.88, 587.33, 783.99, 1174.66], t, 0.075, 0.45, 0.14, 'triangle');
  }

  playChestOpened(): void {
    if (!this.canPlay('chest_opened', 250)) return;
    const t = this.ctx!.currentTime;
    this.scheduleOsc('triangle', 220, 440, t, 0.1, 0.14);
    this.scheduleChord([659.25, 880, 1046.5, 1318.5, 1568], t + 0.06, 0.055, 0.32, 0.12, 'sine');
  }

  playEnhanceClang(): void {
    if (!this.canPlay('enhance', 85)) return;
    const t = this.ctx!.currentTime;
    // Blacksmith anvil metallic ring
    this.scheduleOsc('triangle', 880, 860, t, 0.24, 0.15);
    this.scheduleOsc('sine', 1396.9, 1380, t, 0.22, 0.11);
    this.scheduleOsc('sine', 2489, 2440, t, 0.18, 0.07);
    this.scheduleNoise(t, 0.04, 3200, 'highpass', 0.12);
  }

  playBlindBoxReveal(highestRarity: RarityTier): void {
    if (!this.canPlay('blindbox', 200)) return;
    const t = this.ctx!.currentTime;
    this.scheduleOsc('triangle', 180, 70, t, 0.14, 0.18);
    this.playLootDrop(highestRarity);
  }

  playBossSpawn(): void {
    if (!this.canPlay('boss_spawn', 500)) return;
    const t = this.ctx!.currentTime;
    this.scheduleOsc('sawtooth', 110, 98, t, 0.6, 0.16, 480);
    this.scheduleOsc('sawtooth', 164.81, 146.83, t + 0.04, 0.56, 0.12, 560);
    this.scheduleOsc('triangle', 55, 49, t, 0.65, 0.18);
  }

  playTestChime(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.scheduleChord([523.25, 659.25, 783.99, 1046.5], t, 0.06, 0.28, 0.14, 'triangle');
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
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.012, duration * 0.2));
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
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.008);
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
