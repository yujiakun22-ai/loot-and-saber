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
  { value: 'auto', label: '智能满帧', desc: '稳守 60-120FPS' },
  { value: 'high', label: '极致十彩', desc: '满屏光柱粒子' },
  { value: 'medium', label: '均衡高爆', desc: '流畅炫光' },
  { value: 'low', label: '极速挂机', desc: '清爽省电' },
];

function formatTime(ts: number | null): string {
  if (!ts) return '尚未保存';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * 《十彩刺影：开天辟地》 Settings & Save-Code Vault Modal.
 * Pure GPU transform slider fill (zero animated width/box-shadow/filter).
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
          ? { kind: 'ok', text: '玛法角色与仓库存档已保存成功！' }
          : { kind: 'error', text: '保存失败：浏览器可能禁用了 LocalStorage' },
      );
    };

    const handleExport = async () => {
      const code = onExportSaveCode();
      setExportedCode(code);
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(code);
          setStatusMsg({ kind: 'ok', text: '跨端存档码已生成并复制到剪贴板！' });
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
        setStatusMsg({ kind: 'ok', text: '存档码导入成功！已恢复十彩神装、圣龙与打宝进度。' });
      } else {
        setStatusMsg({ kind: 'error', text: res.error ?? '存档码无效，请检查后重试' });
      }
    };

    const handleConfirmReset = () => {
      onResetSave();
      setExportedCode('');
      setImportInput('');
      setConfirmReset(false);
      setStatusMsg({ kind: 'ok', text: '已重置为全新散人打金开荒存档！' });
    };

    return (
      <div
        data-ui-interactive="true"
        data-testid="settings-save-modal"
        className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#050306]/84 p-4 backdrop-blur-sm"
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
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#946b31]/50 bg-[linear-gradient(180deg,rgba(42,29,21,0.95)_0%,rgba(17,12,12,0.98)_100%)] px-5 py-3 shadow-[inset_0_1px_0_rgba(255,230,153,0.22)]">
            <div className="flex items-center gap-2.5">
              <div className="gilded-bevel-gold flex h-8 w-8 items-center justify-center rounded-lg bg-[radial-gradient(circle_at_35%_25%,rgba(220,169,76,0.3),rgba(18,13,11,0.96)_72%)]">
                <GildedIcon name="settings" className="h-4.5 w-4.5" glow />
              </div>
              <h2 className="gilded-title bg-gradient-to-b from-[#fff5cf] via-[#f0c05a] to-[#b87b22] bg-clip-text text-base font-black text-transparent">
                《十彩刺影：开天辟地》系统设置 · 烈火音效与跨端存档码
              </h2>
            </div>

            <GildedButton variant="iron" size="xs" onClick={onClose}>
              <GildedIcon name="close" className="h-3.5 w-3.5 text-[#ffe082]" />
              <span>关闭 (Esc)</span>
            </GildedButton>
          </div>

          {/* Content */}
          <div className="space-y-3.5 overflow-y-auto p-5 text-xs">
            {statusMsg && (
              <div
                data-testid="save-status-msg"
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 font-extrabold shadow-md ${
                  statusMsg.kind === 'ok'
                    ? 'border-emerald-400/60 bg-emerald-950/80 text-emerald-200'
                    : 'border-rose-400/60 bg-rose-950/80 text-rose-200'
                }`}
              >
                <GildedIcon
                  name={statusMsg.kind === 'ok' ? 'check' : 'warning'}
                  className="h-4 w-4"
                />
                <span>{statusMsg.text}</span>
              </div>
            )}

            {/* 1. Audio Synth Console */}
            <GildedPanel variant="iron" className="p-3.5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="gilded-title flex items-center gap-2 text-sm font-black text-[#ffe699]">
                  <GildedIcon name={audioMuted ? 'sound_off' : 'sound_on'} className="h-4 w-4" />
                  <span>传奇重刀烈火与十彩爆装音效 (Web Audio)</span>
                </h3>
                <GildedButton
                  variant="iron"
                  size="xs"
                  data-testid="test-audio-btn"
                  onClick={onTestAudio}
                >
                  <GildedIcon name="sparkles" className="h-3.5 w-3.5" />
                  <span>试听爆装音效</span>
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
                  <span>{audioMuted ? '当前静音' : '音效已开启'}</span>
                </GildedButton>

                {/* Pure GPU scaleX Volume Slider */}
                <label className="flex flex-1 items-center gap-3 text-[#decbb0]">
                  <span className="shrink-0 font-bold">主音量</span>
                  <div className="relative flex flex-1 items-center">
                    <div className="pointer-events-none h-2.5 w-full overflow-hidden rounded-full border border-[#8c6630]/65 bg-[#0c090a] p-[1px]">
                      <div
                        className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#8b5c19] via-[#dca94c] to-[#ffe699] will-change-transform"
                        style={{ transform: `scaleX(${volumePct / 100})` }}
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
                  <span className="gilded-num w-10 text-right font-mono font-black text-[#ffe699]">
                    {volumePct}%
                  </span>
                </label>
              </div>
            </GildedPanel>

            {/* 2. VFX Quality Tier Selector */}
            <GildedPanel variant="iron" className="p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="gilded-title flex items-center gap-2 text-sm font-black text-[#ffe699]">
                  <GildedIcon name="sparkles" className="h-4 w-4" glow />
                  <span>满屏光柱与刀光特效档位</span>
                </h3>
                <span className="gilded-inset rounded-md px-2 py-0.5 font-mono text-[11px] font-bold text-[#ffe082]">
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
                          ? 'ciying-prismatic-socket text-[#fff8dc]'
                          : 'gilded-inset border-[#6b4f27]/50 text-[#bda889] hover:border-[#dca94c]/80 hover:text-[#fff1d6]'
                      }`}
                    >
                      <div className="gilded-title font-black">{opt.label}</div>
                      <div className="mt-0.5 text-[10px] opacity-85">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </GildedPanel>

            {/* 3. Local Auto-Save & Cross-Device DV1 Save-Code Vault */}
            <GildedPanel variant="iron" ornateCorners className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="gilded-title flex items-center gap-2 text-sm font-black text-[#ffe699]">
                    <GildedIcon name="save" className="h-4 w-4" glow />
                    <span>本地实时存档 & 跨端存档码（100%兼容老存档）</span>
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[#b8a384]">
                    穿戴神装、皇冠强化、天关寻宝、在线合成与圣龙进化时自动保存 · 最近保存：
                    <span className="gilded-num ml-1 font-mono font-bold text-[#10f59a]">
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

              {/* Export DV1 */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#f2e4c8]">导出存档码</span>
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
                    className="gilded-inset w-full rounded-lg border-[#dca94c]/55 p-2.5 font-mono text-[10.5px] text-[#ffe680] select-text focus:border-[#ffe699] focus:outline-none"
                  />
                )}
              </div>

              {/* Import DV1 */}
              <div className="space-y-1.5 border-t border-[#8c6630]/35 pt-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#f2e4c8]">导入存档码</span>
                  <GildedButton
                    variant="iron"
                    size="xs"
                    data-testid="import-save-btn"
                    onClick={handleImport}
                  >
                    <GildedIcon name="import" className="h-3.5 w-3.5" />
                    <span>导入并恢复神装进度</span>
                  </GildedButton>
                </div>
                <textarea
                  data-ui-interactive="true"
                  data-testid="import-save-input"
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                  placeholder="在此粘贴以 DV1: 开头的存档码..."
                  rows={2}
                  className="gilded-inset w-full rounded-lg border-[#8c6630]/50 p-2.5 font-mono text-[11px] text-[#fff1d6] placeholder-[#78654e] select-text focus:border-[#ffe082] focus:outline-none"
                />
              </div>

              <GildedDivider className="my-1" tone="crimson" />

              {/* Reset */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#b8a384]">
                  想从零体验散人打金爆十彩光柱？可清空本地进度重新开区。
                </span>
                {!confirmReset ? (
                  <GildedButton
                    variant="crimson"
                    size="xs"
                    data-testid="reset-save-btn"
                    onClick={() => setConfirmReset(true)}
                  >
                    <GildedIcon name="warning" className="h-3.5 w-3.5" />
                    <span>重置全新新区存档</span>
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
                      <span>确认清空并重新开区！</span>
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
