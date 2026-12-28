import React, { useMemo } from 'react';
import type { MinimapRoomSnapshot, UiSnapshot } from '../../types';
import type { TownModalTab } from '../TownModals';
import { GildedCornerOrnament, GildedIcon } from '../gildedChrome';
import {
  ROOM_TYPE_LABELS,
  getMirMapCoordText,
  type MirSnapshotBridge,
} from '../itemVisuals';

export interface MirCoordMinimapProps {
  snapshot: UiSnapshot;
  audioMuted: boolean;
  onToggleAudioMute?: () => void;
  onOpenSettings?: () => void;
  onOpenTownTab?: (tab: TownModalTab) => void;
}

const TOWN_RADAR_NPCS: readonly {
  tab: TownModalTab;
  shortLabel: string;
  nx: number;
  ny: number;
  color: string;
}[] = [
  { tab: 'portal', shortLabel: '老兵', nx: 0.5, ny: 0.23, color: '#00e5ff' },
  { tab: 'blacksmith', shortLabel: '锻炉', nx: 0.24, ny: 0.44, color: '#fb923c' },
  { tab: 'blindbox', shortLabel: '天关', nx: 0.76, ny: 0.44, color: '#ff2e93' },
  { tab: 'altar', shortLabel: '合成', nx: 0.24, ny: 0.76, color: '#ffe066' },
  { tab: 'dragon', shortLabel: '圣龙', nx: 0.76, ny: 0.76, color: '#10f59a' },
];

const DungeonRoomGrid: React.FC<{
  rooms: readonly MinimapRoomSnapshot[];
}> = React.memo(({ rooms }) => {
  const { minX, maxX, minY, maxY } = useMemo(() => {
    let mnX = 0;
    let mxX = 0;
    let mnY = 0;
    let mxY = 0;
    for (let i = 0; i < rooms.length; i++) {
      const r = rooms[i];
      if (i === 0) {
        mnX = mxX = r.gridX;
        mnY = mxY = r.gridY;
      } else {
        if (r.gridX < mnX) mnX = r.gridX;
        if (r.gridX > mxX) mxX = r.gridX;
        if (r.gridY < mnY) mnY = r.gridY;
        if (r.gridY > mxY) mxY = r.gridY;
      }
    }
    return { minX: mnX, maxX: mxX, minY: mnY, maxY: mxY };
  }, [rooms]);

  const cols = Math.max(1, maxX - minX + 1);
  const rows = Math.max(1, maxY - minY + 1);
  const roomByKey = useMemo(() => {
    const map = new Map<string, MinimapRoomSnapshot>();
    for (const r of rooms) {
      map.set(`${r.gridX},${r.gridY}`, r);
    }
    return map;
  }, [rooms]);

  const cellSize = 21;
  const gap = 6;
  const width = cols * cellSize + (cols - 1) * gap;
  const height = rows * cellSize + (rows - 1) * gap;

  return (
    <div className="relative mx-auto my-1" style={{ width, height }}>
      <svg width={width} height={height} className="pointer-events-none absolute inset-0">
        {rooms.map((r) => {
          const x1 = (r.gridX - minX) * (cellSize + gap) + cellSize / 2;
          const y1 = (r.gridY - minY) * (cellSize + gap) + cellSize / 2;
          const lines: React.ReactNode[] = [];
          const right = roomByKey.get(`${r.gridX + 1},${r.gridY}`);
          if (right) {
            const x2 = (right.gridX - minX) * (cellSize + gap) + cellSize / 2;
            lines.push(
              <line
                key={`${r.id}-e`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y1}
                stroke={r.visited || right.visited ? '#b68942' : '#3e3024'}
                strokeWidth="3"
                strokeLinecap="round"
              />,
            );
          }
          const down = roomByKey.get(`${r.gridX},${r.gridY + 1}`);
          if (down) {
            const y2 = (down.gridY - minY) * (cellSize + gap) + cellSize / 2;
            lines.push(
              <line
                key={`${r.id}-s`}
                x1={x1}
                y1={y1}
                x2={x1}
                y2={y2}
                stroke={r.visited || down.visited ? '#b68942' : '#3e3024'}
                strokeWidth="3"
                strokeLinecap="round"
              />,
            );
          }
          return lines;
        })}
      </svg>

      {rooms.map((r) => {
        const left = (r.gridX - minX) * (cellSize + gap);
        const top = (r.gridY - minY) * (cellSize + gap);

        let nodeStyle = 'bg-[#1c1512]/90 border-[#634b2e]/70 text-[#857258]';
        if (r.current) {
          nodeStyle =
            'bg-[#0a3c52] border-[#00f0ff] text-cyan-100 shadow-[0_0_10px_rgba(0,240,255,0.85)]';
        } else if (r.type === 'boss') {
          nodeStyle = r.cleared
            ? 'bg-emerald-950/85 border-emerald-400/75 text-emerald-300'
            : 'bg-[#4a0f18] border-[#ff2e63] text-rose-200 shadow-[0_0_8px_rgba(255,46,99,0.55)]';
        } else if (r.type === 'treasure') {
          nodeStyle = r.cleared
            ? 'bg-amber-950/60 border-amber-600/50 text-amber-300/65'
            : 'bg-amber-900/60 border-[#ffe066] text-amber-100 shadow-[0_0_8px_rgba(255,224,102,0.45)]';
        } else if (r.type === 'elite') {
          nodeStyle = r.cleared
            ? 'bg-emerald-950/75 border-emerald-500/60 text-emerald-300'
            : 'bg-purple-950/85 border-purple-400/85 text-purple-200';
        } else if (r.cleared) {
          nodeStyle = 'bg-emerald-950/80 border-emerald-500/65 text-emerald-300';
        } else if (r.visited) {
          nodeStyle = 'bg-[#32261c]/95 border-[#b68942]/80 text-[#ebd4a6]';
        }

        return (
          <div
            key={r.id}
            title={ROOM_TYPE_LABELS[r.type]}
            style={{ left, top, width: cellSize, height: cellSize }}
            className={`absolute flex items-center justify-center rounded-[4px] border ${nodeStyle}`}
          >
            {r.current ? (
              <span className="h-2 w-2 rounded-full bg-[#00f0ff] shadow-[0_0_6px_#00f0ff]" />
            ) : r.type === 'boss' ? (
              <GildedIcon name="crown" className="h-3 w-3" />
            ) : r.type === 'treasure' ? (
              <GildedIcon name="treasure" className="h-3 w-3" />
            ) : r.type === 'elite' ? (
              <GildedIcon name="star" className="h-2.5 w-2.5" />
            ) : r.cleared ? (
              <GildedIcon name="check" className="h-2.5 w-2.5" />
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-[#755f43]" />
            )}
          </div>
        );
      })}
    </div>
  );
});
DungeonRoomGrid.displayName = 'DungeonRoomGrid';

/**
 * Top-Right Classic Legend of Mir Coordinate Header + 60 FPS Telemetry + Dungeon/Town Minimap.
 */
export const MirCoordMinimap: React.FC<MirCoordMinimapProps> = React.memo(
  ({ snapshot, audioMuted, onToggleAudioMute, onOpenSettings, onOpenTownTab }) => {
    const coordText = getMirMapCoordText(snapshot);
    const { perf, room, mode } = snapshot;
    const ext = snapshot as MirSnapshotBridge;

    const fpsColor =
      perf.fps >= 55
        ? 'text-[#10f59a]'
        : perf.fps >= 40
          ? 'text-amber-300'
          : 'text-rose-400';

    const playerNormX = ext.playerPos
      ? Math.max(0.08, Math.min(0.92, ext.playerPos.x / 1360))
      : 0.5;
    const playerNormY = ext.playerPos
      ? Math.max(0.08, Math.min(0.92, ext.playerPos.y / 860))
      : 0.58;

    return (
      <div className="hud-cluster pointer-events-auto absolute top-2.5 right-2.5 flex w-[238px] flex-col">
        <div className="gilded-panel relative overflow-hidden rounded-xl border-[#c89643]/85">
          <GildedCornerOrnament size="sm" tone="gold" />

          {/* Classic Mir Coordinate Header Strip */}
          <div className="flex items-center justify-between gap-1 border-b border-[#8c6630]/55 bg-[linear-gradient(180deg,rgba(40,28,18,0.96)_0%,rgba(16,12,10,0.98)_100%)] px-2 py-1">
            <span
              data-testid="mir-map-coord"
              title={coordText}
              className="gilded-num truncate text-[10.5px] font-black tracking-tight text-[#ffe58f]"
            >
              {coordText}
            </span>

            <div className="flex shrink-0 items-center gap-1">
              <span
                data-testid="perf-telemetry"
                title={`帧耗时 ${perf.frameTimeMs.toFixed(1)}ms | 画质 ${perf.vfxQuality.toUpperCase()} | 粒子 ${perf.activeParticles}`}
                className={`gilded-num rounded border border-emerald-500/35 bg-black/55 px-1 py-[0.5px] font-mono text-[9.5px] font-black ${fpsColor}`}
              >
                {perf.fps} FPS
              </span>

              {onToggleAudioMute && (
                <button
                  type="button"
                  data-ui-interactive="true"
                  data-testid="audio-toggle-btn"
                  title={audioMuted ? '点击开启音效' : '点击静音'}
                  aria-label={audioMuted ? '开启音效' : '静音'}
                  onClick={onToggleAudioMute}
                  className={`flex h-5 w-5 cursor-pointer items-center justify-center rounded border bg-[#16100d] transition hover:brightness-125 ${
                    audioMuted
                      ? 'border-rose-500/70 text-rose-300'
                      : 'border-[#c69546]/75 text-[#ffe699]'
                  }`}
                >
                  <GildedIcon
                    name={audioMuted ? 'sound_off' : 'sound_on'}
                    className="h-3.5 w-3.5"
                  />
                </button>
              )}

              {onOpenSettings && (
                <button
                  type="button"
                  data-ui-interactive="true"
                  data-testid="settings-btn"
                  title="系统设置与跨端存档码"
                  aria-label="存档与设置"
                  onClick={onOpenSettings}
                  className="flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-[#c69546]/75 bg-[#16100d] text-[#ffe699] transition hover:border-[#ffe699] hover:brightness-125"
                >
                  <GildedIcon name="settings" className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Minimap Body */}
          <div className="gilded-parchment-map relative px-2.5 py-2">
            {mode === 'dungeon' && room && room.gridRooms.length > 0 ? (
              <DungeonRoomGrid rooms={room.gridRooms} />
            ) : mode === 'town' ? (
              /* Mengzhong Safe Town Mini-Radar */
              <div className="relative mx-auto h-[96px] w-full overflow-hidden rounded border border-[#7c5b2b]/60 bg-[#120e0d]/85">
                {/* Golden Safe-Zone Courtyard Perimeter */}
                <div className="pointer-events-none absolute inset-3 rounded border border-dashed border-[#ffe066]/45 bg-[#291d12]/25" />
                <span className="pointer-events-none absolute top-1 left-1.5 text-[8.5px] font-bold text-[#c7a872]/80">
                  盟重土城安全区
                </span>

                {/* 5 Clickable NPC Beacons */}
                {TOWN_RADAR_NPCS.map((npc) => (
                  <button
                    key={npc.tab}
                    type="button"
                    data-ui-interactive="true"
                    title={`点击直达：${npc.shortLabel}`}
                    onClick={() => onOpenTownTab?.(npc.tab)}
                    style={{
                      left: `${npc.nx * 100}%`,
                      top: `${npc.ny * 100}%`,
                    }}
                    className="group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <span
                      className="block h-2 w-2 rounded-full border border-white/80 transition group-hover:scale-125"
                      style={{
                        backgroundColor: npc.color,
                        boxShadow: `0 0 6px ${npc.color}`,
                      }}
                    />
                    <span className="gilded-text-shadow block text-[8px] leading-none font-bold text-[#f3e0bc]">
                      {npc.shortLabel}
                    </span>
                  </button>
                ))}

                {/* Live Player Dot */}
                <span
                  style={{
                    left: `${playerNormX * 100}%`,
                    top: `${playerNormY * 100}%`,
                  }}
                  className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-[#00f0ff] shadow-[0_0_8px_#00f0ff]"
                />
              </div>
            ) : (
              /* Endless Fantasy Tower Radar */
              <div className="relative flex h-[86px] flex-col items-center justify-center rounded border border-purple-400/35 bg-[#120b18]/85 text-center">
                <div className="text-[11px] font-black text-[#f5d0fe]">
                  通天打宝幻境 · B{snapshot.endlessFloor}F
                </div>
                <div className="mt-1 text-[10px] font-bold text-[#fde68a]">
                  百倍爆率激活 · 满屏光柱圣地
                </div>
                <div className="gilded-num mt-1 text-[9.5px] text-[#c4b5fd]">
                  本局连斩 {snapshot.runStats.kills} · 爆装 {snapshot.runStats.itemsFound}
                </div>
              </div>
            )}
          </div>

          {/* Minimap Telemetry Footer */}
          <div className="flex items-center justify-between border-t border-[#8c6630]/45 bg-[#0e0a0b]/95 px-2.5 py-1 text-[9.5px]">
            {mode === 'town' ? (
              <span className="font-bold text-emerald-300">安全区 · 走近NPC按 F</span>
            ) : room?.cleared ? (
              <span className="font-extrabold text-[#10f59a]">传送阵已开</span>
            ) : (
              <span className="gilded-num font-bold text-rose-300">
                妖魔 {room?.enemiesRemaining ?? perf.activeEnemies}
              </span>
            )}
            <span className="gilded-num font-mono text-[#bda786]">
              光柱:{perf.activeLootBeams} · {perf.vfxQuality.toUpperCase()}
            </span>
          </div>
        </div>
      </div>
    );
  },
);

MirCoordMinimap.displayName = 'MirCoordMinimap';
