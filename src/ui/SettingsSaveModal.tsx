import React, { useEffect, useState } from 'react';
import type { VfxQualityLevel } from '../types';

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
 * Settings, Audio Controls, VFX Quality Override, LocalStorage Auto-Save & DV1 Save Code Import/Export Modal.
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

    const handleManualSave = () => {
      const ok = onManualSave();
      setStatusMsg(
        ok
          ? { kind: 'ok', text: '✓ 本地存档已保存成功！' }
          : { kind: 'error', text: '保存失败：浏览器可能禁用了 LocalStorage' },
      );
    };

    const handleExport = async () => {
      const code = onExportSaveCode();
      setExportedCode(code);
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(code);
          setStatusMsg({ kind: 'ok', text: '✓ 存档码已生成并复制到剪贴板！' });
        } else {
          setStatusMsg({ kind: 'ok', text: '✓ 存档码已生成，请从下方文本框复制！' });
        }
      } catch {
        setStatusMsg({ kind: 'ok', text: '✓ 存档码已生成，请从下方文本框手动复制！' });
      }
    };

    const handleImport = () => {
      const res = onImportSaveCode(importInput);
      if (res.ok) {
        setImportInput('');
        setExportedCode('');
        setConfirmReset(false);
        setStatusMsg({ kind: 'ok', text: '✓ 存档码导入成功！已恢复装备、小龙与章节进度。' });
      } else {
        setStatusMsg({ kind: 'error', text: res.error ?? '存档码无效，请检查后重试' });
      }
    };

    const handleConfirmReset = () => {
      onResetSave();
      setExportedCode('');
      setImportInput('');
      setConfirmReset(false);
      setStatusMsg({ kind: 'ok', text: '✓ 已重置为全新冒险存档！' });
    };

    return (
      <div
        data-ui-interactive="true"
        data-testid="settings-save-modal"
        className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/78 p-4 backdrop-blur-sm"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <div className="flex max-h-[90vh] w-[720px] max-w-[95vw] flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-gradient-to-b from-[#131829] to-[#090d16] shadow-[0_24px_70px_rgba(0,0,0,0.88)]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-slate-950/80 px-5 py-3">
            <div className="flex items-center gap-2.5">
              <span className="text-lg">⚙️</span>
              <h2 className="bg-gradient-to-r from-amber-200 to-cyan-300 bg-clip-text text-base font-black text-transparent">
                系统设置 · 音效与云端存档码
              </h2>
            </div>
            <button
              type="button"
              data-ui-interactive="true"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 hover:border-amber-400 hover:text-white"
            >
              关闭 (Esc)
            </button>
          </div>

          {/* Content */}
          <div className="space-y-4 overflow-y-auto p-5 text-xs">
            {/* Status Toast */}
            {statusMsg && (
              <div
                data-testid="save-status-msg"
                className={`rounded-xl border px-3.5 py-2 font-bold ${
                  statusMsg.kind === 'ok'
                    ? 'border-emerald-400/60 bg-emerald-500/18 text-emerald-200'
                    : 'border-rose-400/60 bg-rose-500/18 text-rose-200'
                }`}
              >
                {statusMsg.text}
              </div>
            )}

            {/* 1. Audio Section */}
            <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-amber-200">🔊 合成音效 (Web Audio)</h3>
                <button
                  type="button"
                  data-ui-interactive="true"
                  data-testid="test-audio-btn"
                  onClick={onTestAudio}
                  className="cursor-pointer rounded-lg border border-cyan-400/50 bg-cyan-500/18 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/30"
                >
                  🎵 测试音效
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  data-ui-interactive="true"
                  data-testid="modal-mute-toggle"
                  onClick={() => onSetMuted(!audioMuted)}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 font-bold transition ${
                    audioMuted
                      ? 'border-rose-500/60 bg-rose-500/20 text-rose-200'
                      : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                  }`}
                >
                  {audioMuted ? '🔇 当前静音' : '🔊 音效开启'}
                </button>

                <label className="flex flex-1 items-center gap-3 text-slate-300">
                  <span className="shrink-0">主音量</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(audioVolume * 100)}
                    onChange={(e) => onSetVolume(Number(e.target.value) / 100)}
                    className="h-2 flex-1 cursor-pointer accent-amber-400"
                  />
                  <span className="w-10 text-right font-mono font-bold text-amber-300">
                    {Math.round(audioVolume * 100)}%
                  </span>
                </label>
              </div>
            </div>

            {/* 2. VFX Quality Override */}
            <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-amber-200">✨ 特效画质档位</h3>
                <span className="font-mono text-[11px] text-cyan-300">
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
                      className={`cursor-pointer rounded-xl border p-2 text-center transition ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.25)]'
                          : 'border-slate-700 bg-slate-900/75 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                      }`}
                    >
                      <div className="font-extrabold">{opt.label}</div>
                      <div className="mt-0.5 text-[10px] opacity-80">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Local Auto-Save & DV1 Code Import/Export */}
            <div className="space-y-3 rounded-xl border border-amber-500/30 bg-slate-950/75 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-amber-200">
                    💾 本地自动存档 & 跨设备存档码
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    换装、强化、抽盲盒、通关与小龙进化时自动保存 · 最近保存：
                    <span className="ml-1 font-mono text-emerald-300">
                      {formatTime(lastSavedAt)}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  data-ui-interactive="true"
                  data-testid="manual-save-btn"
                  onClick={handleManualSave}
                  className="cursor-pointer rounded-lg border border-emerald-400/70 bg-emerald-500/20 px-3 py-1.5 font-extrabold text-emerald-200 hover:bg-emerald-500/35"
                >
                  💾 立即存档
                </button>
              </div>

              {/* Export Box */}
              <div className="space-y-1.5 border-t border-white/8 pt-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">导出存档码</span>
                  <button
                    type="button"
                    data-ui-interactive="true"
                    data-testid="export-save-btn"
                    onClick={() => void handleExport()}
                    className="cursor-pointer rounded-lg border border-amber-400/70 bg-amber-500/20 px-3 py-1 font-bold text-amber-200 hover:bg-amber-500/35"
                  >
                    📋 复制存档码
                  </button>
                </div>
                {exportedCode && (
                  <textarea
                    readOnly
                    data-testid="exported-save-code"
                    value={exportedCode}
                    rows={3}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full rounded-lg border border-amber-500/40 bg-slate-900 p-2 font-mono text-[10.5px] text-amber-100 select-text focus:outline-none"
                  />
                )}
              </div>

              {/* Import Box */}
              <div className="space-y-1.5 border-t border-white/8 pt-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">导入存档码</span>
                  <button
                    type="button"
                    data-ui-interactive="true"
                    data-testid="import-save-btn"
                    onClick={handleImport}
                    className="cursor-pointer rounded-lg border border-cyan-400/70 bg-cyan-500/20 px-3 py-1 font-bold text-cyan-200 hover:bg-cyan-500/35"
                  >
                    📥 导入并恢复进度
                  </button>
                </div>
                <textarea
                  data-testid="import-save-input"
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                  placeholder="在此粘贴以 DV1: 开头的存档码..."
                  rows={2}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2 font-mono text-[11px] text-slate-100 placeholder-slate-500 select-text focus:border-cyan-400 focus:outline-none"
                />
              </div>

              {/* 2-Step Reset Save */}
              <div className="flex items-center justify-between border-t border-white/8 pt-3">
                <span className="text-[11px] text-slate-400">
                  想重新体验开荒打宝？可清空本地进度重新开始。
                </span>
                {!confirmReset ? (
                  <button
                    type="button"
                    data-ui-interactive="true"
                    data-testid="reset-save-btn"
                    onClick={() => setConfirmReset(true)}
                    className="cursor-pointer rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 font-bold text-rose-300 hover:bg-rose-500/28"
                  >
                    ⚠️ 重置全新存档
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-ui-interactive="true"
                      onClick={() => setConfirmReset(false)}
                      className="cursor-pointer rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-slate-300 hover:text-white"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      data-ui-interactive="true"
                      data-testid="confirm-reset-save-btn"
                      onClick={handleConfirmReset}
                      className="cursor-pointer rounded-lg border border-rose-400 bg-rose-600 px-3 py-1.5 font-black text-white hover:bg-rose-500"
                    >
                      确认清空并重置！
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  },
);

SettingsSaveModal.displayName = 'SettingsSaveModal';
