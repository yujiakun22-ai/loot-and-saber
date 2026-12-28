import { useRef } from 'react';
import { RARITY_CONFIG, RARITY_ORDER } from './config/constants';

/**
 * Root shell for 《龙窟光刃：跨界打宝录》.
 * Mounts the PixiJS v8 viewport container beneath a throttled React HUD overlay layer.
 */
export function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090b12]">
      {/* PixiJS v8 WebGL/WebGPU Canvas Mount Target */}
      <div
        id="game-canvas-host"
        ref={canvasHostRef}
        className="absolute inset-0 h-full w-full"
      />

      {/* HUD / Overlay Layer (Phase 1+ React UI mounts here via throttled UiSnapshot) */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6">
        <div className="pointer-events-auto flex max-w-lg flex-col items-center gap-4 rounded-2xl border border-amber-500/30 bg-slate-950/85 px-8 py-7 text-center shadow-[0_0_40px_rgba(245,158,11,0.16)] backdrop-blur-md">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium tracking-wider text-cyan-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-400" />
            ENGINE BOOTSTRAP READY
          </div>

          <h1 className="bg-gradient-to-r from-amber-200 via-amber-400 to-cyan-300 bg-clip-text text-3xl font-black tracking-wide text-transparent">
            龙窟光刃：跨界打宝录
          </h1>

          <p className="text-sm leading-relaxed text-slate-300">
            6 槽实时纸娃娃换装 · 7 阶冲天光柱爆装 · 跨界暗金套装一键觉醒
          </p>

          <div className="mt-1 flex items-center gap-2">
            {RARITY_ORDER.map((tier) => {
              const cfg = RARITY_CONFIG[tier];
              return (
                <div
                  key={tier}
                  title={`${cfg.tierCode} ${cfg.label}`}
                  className={`flex flex-col items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                    tier === 'darkgold' ? 'darkgold-glow' : ''
                  }`}
                  style={{
                    color: cfg.colorHex,
                    borderColor: `${cfg.colorHex}66`,
                    backgroundColor: `${cfg.colorHex}14`,
                  }}
                >
                  <span>{cfg.label}</span>
                </div>
              );
            })}
          </div>

          <p className="mt-1 text-xs text-slate-500">
            等待 Phase 1 核心战斗引擎与 HUD 模块接入...
          </p>
        </div>
      </div>
    </div>
  );
}

export default App;
