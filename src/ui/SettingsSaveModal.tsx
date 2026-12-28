import React, { useEffect, useState } from 'react';
import type { VfxQualityLevel } from '../types';
import {
  GildedButton,
  GildedDivider,
  GildedIcon,
  GildedPanel,
} from './gildedChrome';

export type VfxQualityMode = VfxQualityLevel | 'auto';

export interface SettingsSaveModalProps {
  isOpen: boolean;
  audioMuted: boolean;
  audioVolume: number;
  vfxQualityMode: VfxQualityMode;
  currentVfxQuality: VfxQualityLevel;
  lastSavedAt: number | null;
  onClose: () => void;
  onSetMuted: (muted: boolean) => void;
  onSetVolume: (volume: number) => void;
  onTestAudio: () => void;
  onSetVfxQualityMode: (mode: VfxQualityMode) => void;
  onManualSave: () => boolean;
  onExportSaveCode: () => string;
  onImportSaveCode: (code: string) => { ok: boolean; error?: string };
  onResetSave: () => void;
}

const QUALITY_OPTIONS: readonly { value: VfxQualityMode; label: string; desc: string }[] = [
  { value: 'auto', label: '自动自适应', desc: '稳守 60FPS' },
  { value: 'high', label: '高画质', desc: '全特效粒子' },
  { value: 'medium', label: '中画质', desc: '均衡光效' },
  { value: 'low', label: '流畅低画质', desc: '极速省电' },
];

function formatTime(ts: number | null): string {
  if (!ts) return '尚未保存';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * Dark Gilded Forge Settings & Archive Codex Modal:
 * Forged-gold audio console, VFX quality seals, auto-save & DV1 save-code vault.
 */
export const SettingsSaveModal: React.FC<SettingsSaveModalProps> = React.memo(
  ({
    isOpen,
    audioMuted,
    audioVolume,
    vfxQualityMode,
    currentVfxQuality,
    lastSavedAt,
    onClose,
    onSetMuted,
    onSetVolume,
    onTestAudio,
    onSetVfxQualityMode,
    onManualSave,
    onExportSaveCode,
    onImportSaveCode,
    onResetSave,
  }) => {
    const [exportedCode, setExportedCode] = useState('');
    const [importInput, setImportInput] = useState('');
    const [statusMsg, setStatusMsg] = useState<{
      kind: 'ok' | 'error';
      text: string;
    } | null>(null);
    const [confirmReset, setConfirmReset] = useState(false);

    useEffect(() => {
      if (!isOpen) {
        setConfirmReset(false);
        setStatusMsg(null);
      }
    }, [isOpen]);

    if (!isOpen) {
      return null;
    }

    const volumePct = Math.max(0, Math.min(100, Math.round(audioVolume * 100)));

    const handleManualSave = () => {
      const ok = onManualSave();
      setStatusMsg(
        ok
          ? { kind: 'ok', text: '本地存档已保存成功！' }
          : { kind: 'error', text: '保存失败：浏览器可能禁用了 LocalStorage' },
      );
    };

    const handleExport = async () => {
      const code = onExportSaveCode();
      setExportedCode(code);
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(code);
          setStatusMsg({ kind: 'ok', text: '存档码已生成并复制到剪贴板！' });
        } else {
          setStatusMsg({ kind: 'ok', text: '存档码已生成，请从下方文本框复制！' });
        }
      } catch {
        setStatusMsg({ kind: 'ok', text: '存档码已生成，请从下方文本框手动复制！' });
      }
    };

    const handleImport = () => {
      const res = onImportSaveCode(importInput);
      if (res.ok) {
        setImportInput('');
        setExportedCode('');
        setConfirmReset(false);
        setStatusMsg({ kind: 'ok', text: '存档码导入成功！已恢复装备、小龙与章节进度。' });
      } else {
        setStatusMsg({ kind: 'error', text: res.error ?? '存档码无效，请检查后重试' });
      }
    };

    const handleConfirmReset = () => {
      onResetSave();
      setExportedCode('');
      setImportInput('');
      setConfirmReset(false);
      setStatusMsg({ kind: 'ok', text: '已重置为全新冒险存档！' });
    };

    return (
      <div
        data-ui-interactive="true"
        data-testid="settings-save-modal"
        className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#060403]/82 p-4 backdrop-blur-sm"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <GildedPanel
          variant="modal"
          ornateCorners
          className="flex max-h-[90vh] w-[740px] max-w-[95vw] flex-col overflow-hidden"
        >
          {/* Forged Codex Header */}
          <div className="flex items-center justify-between border-b border-[#8c6630]/45 bg-[linear-gradient(180deg,rgba(44,31,22,0.94)_0%,rgba(19,14,11,0.97)_100%)] px-5 py-3 shadow-[inset_0_1px_0_rgba(247,222,154,0.22)]">
            <div className="flex items-center gap-2.5">
              <div className="gilded-bevel-gold flex h-8 w-8 items-center justify-center rounded-lg bg-[radial-gradient(circle_at_35%_25%,rgba(214,169,84,0.28),rgba(20,14,11,0.96)_72%)]">
                <GildedIcon name="settings" className="h-4.5 w-4.5" glow />
              </div>
              <h2 className="gilded-title bg-gradient-to-b from-[#fff3cc] via-[#e9bd62] to-[#b87f2b] bg-clip-text text-base font-black text-transparent">
                系统设置 · 音效与云端存档码
              </h2>
            </div>

            <GildedButton variant="iron" size="xs" onClick={onClose}>
              <GildedIcon name="close" className="h-3.5 w-3.5 text-[#e8c67a]" />
              <span>关闭 (Esc)</span>
            </GildedButton>
          </div>

          {/* Content */}
          <div className="space-y-3.5 overflow-y-auto p-5 text-xs">
            {/* Status Notification Plaque */}
            {statusMsg && (
              <div
                data-testid="save-status-msg"
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 font-extrabold shadow-md ${
                  statusMsg.kind === 'ok'
                    ? 'border-emerald-400/60 bg-emerald-950/75 text-emerald-200'
                    : 'border-rose-400/60 bg-rose-950/75 text-rose-200'
                }`}
              >
                <GildedIcon
                  name={statusMsg.kind === 'ok' ? 'check' : 'warning'}
                  className="h-4 w-4"
                />
                <span>{statusMsg.text}</span>
              </div>
            )}

            {/* 1. Audio Console */}
            <GildedPanel variant="iron" className="p-3.5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="gilded-title flex items-center gap-2 text-sm font-black text-[#f7de9a]">
                  <GildedIcon name={audioMuted ? 'sound_off' : 'sound_on'} className="h-4 w-4" />
                  <span>合成音效 (Web Audio)</span>
                </h3>
                <GildedButton
                  variant="iron"
                  size="xs"
                  data-testid="test-audio-btn"
                  onClick={onTestAudio}
                >
                  <GildedIcon name="sparkles" className="h-3.5 w-3.5" />
                  <span>测试音效</span>
                </GildedButton>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <GildedButton
                  variant={audioMuted ? 'crimson' : 'emerald'}
                  size="sm"
                  data-testid="modal-mute-toggle"
                  onClick={() => onSetMuted(!audioMuted)}
                >
                  <GildedIcon
                    name={audioMuted ? 'sound_off' : 'sound_on'}
                    className="h-4 w-4"
                  />
                  <span>{audioMuted ? '当前静音' : '音效开启'}</span>
                </GildedButton>

                {/* Forged-Gold Volume Slider */}
                <label className="flex flex-1 items-center gap-3 text-[#d6c5a6]">
                  <span className="shrink-0 font-bold">主音量</span>
                  <div className="relative flex flex-1 items-center">
                    <div className="pointer-events-none h-2.5 w-full overflow-hidden rounded-full border border-[#8c6630]/65 bg-[#0e0a08] p-[1px] shadow-[inset_0_1px_4px_rgba(0,0,0,0.85)]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#8b5c19] via-[#d6a954] to-[#fde68a]"
                        style={{ width: `${volumePct}%` }}
                      />
                    </div>
                    <input
                      type="range"
                      data-ui-interactive="true"
                      aria-label="主音量"
                      min={0}
                      max={100}
                      value={volumePct}
                      onChange={(e) => onSetVolume(Number(e.target.value) / 100)}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                    <span
                      className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#fff4cc] bg-[radial-gradient(circle_at_35%_30%,#fef08a_0%,#c69034_55%,#6b3e0d_100%)] shadow-[0_0_8px_rgba(245,185,76,0.75)]"
                      style={{ left: `${volumePct}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <span className="gilded-num w-10 text-right font-mono font-black text-[#f7de9a]">
                    {volumePct}%
                  </span>
                </label>
              </div>
            </GildedPanel>

            {/* 2. VFX Quality Selector Seals */}
            <GildedPanel variant="iron" className="p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="gilded-title flex items-center gap-2 text-sm font-black text-[#f7de9a]">
                  <GildedIcon name="sparkles" className="h-4 w-4" glow />
                  <span>特效画质档位</span>
                </h3>
                <span className="gilded-inset rounded-md px-2 py-0.5 font-mono text-[11px] font-bold text-[#e8c67a]">
                  当前渲染档位：{currentVfxQuality.toUpperCase()}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {QUALITY_OPTIONS.map((opt) => {
                  const active = vfxQualityMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      data-ui-interactive="true"
                      data-vfx-mode={opt.value}
                      onClick={() => onSetVfxQualityMode(opt.value)}
                      className={`relative cursor-pointer rounded-xl border p-2.5 text-center transition-all duration-150 ${
                        active
                          ? 'border-[#f5d589]/85 bg-[linear-gradient(180deg,rgba(154,78,24,0.52)_0%,rgba(44,23,12,0.95)_100%)] text-[#fff3cc] shadow-[0_0_14px_rgba(214,169,84,0.34),inset_0_1px_0_rgba(255,248,215,0.42)]'
                          : 'gilded-inset border-[#6b4f27]/50 text-[#b4a083] hover:border-[#c89643]/80 hover:text-[#f5ead4]'
                      }`}
                    >
                      {active && (
                        <span
                          className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rotate-45 bg-[#fde047] shadow-[0_0_6px_rgba(253,224,71,0.9)]"
                          aria-hidden="true"
                        />
                      )}
                      <div className="gilded-title font-black">{opt.label}</div>
                      <div className="mt-0.5 text-[10px] opacity-85">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </GildedPanel>

            {/* 3. Local Auto-Save & DV1 Save-Code Vault */}
            <GildedPanel variant="iron" ornateCorners className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="gilded-title flex items-center gap-2 text-sm font-black text-[#f7de9a]">
                    <GildedIcon name="save" className="h-4 w-4" glow />
                    <span>本地自动存档 & 跨设备存档码</span>
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[#a69276]">
                    换装、强化、抽盲盒、通关与小龙进化时自动保存 · 最近保存：
                    <span className="gilded-num ml-1 font-mono font-bold text-emerald-300">
                      {formatTime(lastSavedAt)}
                    </span>
                  </p>
                </div>

                <GildedButton
                  variant="emerald"
                  size="sm"
                  data-testid="manual-save-btn"
                  onClick={handleManualSave}
                >
                  <GildedIcon name="save" className="h-3.5 w-3.5" />
                  <span>立即存档</span>
                </GildedButton>
              </div>

              <GildedDivider className="my-1" />

              {/* Export DV1 Vault Box */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#f0e2c6]">导出存档码</span>
                  <GildedButton
                    variant="gold"
                    size="xs"
                    data-testid="export-save-btn"
                    onClick={() => void handleExport()}
                  >
                    <GildedIcon name="export" className="h-3.5 w-3.5" />
                    <span>复制存档码</span>
                  </GildedButton>
                </div>
                {exportedCode && (
                  <textarea
                    readOnly
                    data-ui-interactive="true"
                    data-testid="exported-save-code"
                    value={exportedCode}
                    rows={3}
                    onFocus={(e) => e.currentTarget.select()}
                    className="gilded-inset w-full rounded-lg border-[#d6a954]/55 p-2.5 font-mono text-[10.5px] text-[#fde68a] select-text focus:border-[#f7de9a] focus:outline-none"
                  />
                )}
              </div>

              {/* Import DV1 Vault Box */}
              <div className="space-y-1.5 border-t border-[#8c6630]/30 pt-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#f0e2c6]">导入存档码</span>
                  <GildedButton
                    variant="iron"
                    size="xs"
                    data-testid="import-save-btn"
                    onClick={handleImport}
                  >
                    <GildedIcon name="import" className="h-3.5 w-3.5" />
                    <span>导入并恢复进度</span>
                  </GildedButton>
                </div>
                <textarea
                  data-ui-interactive="true"
                  data-testid="import-save-input"
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                  placeholder="在此粘贴以 DV1: 开头的存档码..."
                  rows={2}
                  className="gilded-inset w-full rounded-lg border-[#8c6630]/50 p-2.5 font-mono text-[11px] text-[#f5ead4] placeholder-[#78654e] select-text focus:border-[#e6be6c] focus:outline-none"
                />
              </div>

              <GildedDivider className="my-1" tone="crimson" />

              {/* 2-Step Reset Archive */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#a69276]">
                  想重新体验开荒打宝？可清空本地进度重新开始。
                </span>
                {!confirmReset ? (
                  <GildedButton
                    variant="crimson"
                    size="xs"
                    data-testid="reset-save-btn"
                    onClick={() => setConfirmReset(true)}
                  >
                    <GildedIcon name="warning" className="h-3.5 w-3.5" />
                    <span>重置全新存档</span>
                  </GildedButton>
                ) : (
                  <div className="flex items-center gap-2">
                    <GildedButton
                      variant="iron"
                      size="xs"
                      onClick={() => setConfirmReset(false)}
                    >
                      <span>取消</span>
                    </GildedButton>
                    <GildedButton
                      variant="crimson"
                      size="xs"
                      data-testid="confirm-reset-save-btn"
                      onClick={handleConfirmReset}
                      className="border-rose-300/80"
                    >
                      <GildedIcon name="warning" className="h-3.5 w-3.5" />
                      <span>确认清空并重置！</span>
                    </GildedButton>
                  </div>
                )}
              </div>
            </GildedPanel>
          </div>
        </GildedPanel>
      </div>
    );
  },
);

SettingsSaveModal.displayName = 'SettingsSaveModal';
