import { useEffect, useState } from 'react';
import { BookOpen, Settings, Trophy } from 'lucide-react';
import { TABLES } from '../game/tables';
import { MISSIONS } from '../game/rules/missions';
import type { GameMode } from '../game/rules/Rules';
import { readHighScore } from '../game/progress';
import { SAVE_PREFIX } from '../game/engine';
import { tableThumbnail } from '../game/render/thumbnail';
import SettingsPanel, { InstallButton } from './SettingsPanel';
import { hasNewLook, type Look } from '../game/render/createView';
import type { QualityLevel, QualityPref } from '../game/quality';

interface Props {
  tableId: string;
  lastMode: GameMode;
  onPickTable: (id: string) => void;
  onStart: (mode: GameMode) => void;
  onGuide: () => void;
  onRecords: () => void;
  quality: QualityPref;
  level: QualityLevel | null;
  onQuality: (q: QualityPref) => void;
  look: Look;
  onLook: (l: Look) => void;
}

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

export default function StartMenu({ tableId, lastMode, onPickTable, onStart, onGuide, onRecords, quality, level, onQuality, look, onLook }: Props) {
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [showMusic, setShowMusic] = useState(false);

  // 縮圖一張一張畫，避免選單打開時卡住
  useEffect(() => {
    let cancelled = false;
    let i = 0;
    const step = () => {
      if (cancelled || i >= TABLES.length) return;
      const t = TABLES[i++];
      const url = tableThumbnail(t);
      setThumbs((prev) => ({ ...prev, [t.id]: url }));
      window.setTimeout(step, 16);
    };
    const id = window.setTimeout(step, 30);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [look]);

  const table = TABLES.find((t) => t.id === tableId) ?? TABLES[0];
  const missionSet = MISSIONS[table.id];
  const hiMission = readHighScore(SAVE_PREFIX, table.id, 'mission');
  const hiClassic = readHighScore(SAVE_PREFIX, table.id, 'classic');
  const mechs: string[] = [];
  if (table.ramps.length) mechs.push(`坡道 ×${table.ramps.length}`);
  if (table.dropBanks.length) mechs.push(`三標 ×${table.dropBanks.length}`);
  if (table.spinners.length) mechs.push(`轉盤 ×${table.spinners.length}`);
  if (table.bumpers.length) mechs.push(`彈跳柱 ×${table.bumpers.length}`);
  if (table.magnets.length) mechs.push('磁鐵');
  if (table.kickbacks.length > 1) mechs.push('雙出口回彈');
  if (table.flippers.length > 2) mechs.push(`擋板 ×${table.flippers.length}`);
  if (table.physics?.damping !== undefined && table.physics.damping < 0.01) mechs.push('冰面很滑');

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-20 flex items-center justify-center bg-[#05040e]/80 p-3">
      <div className="modal-scanlines max-h-[95vh] w-full max-w-[860px] overflow-y-auto rounded-2xl border-[3px] border-[#ffbe0b] px-4 py-5 text-center shadow-[0_0_42px_rgba(255,0,128,0.45)] sm:px-6">
        <h2 className="font-arcade-display text-[32px] leading-none font-bold tracking-[3px] text-[#ff2ec4] [text-shadow:0_0_10px_#ff009d,0_0_26px_rgba(255,0,157,0.8)] sm:text-[38px]">
          NEON STRIKE 3D
        </h2>
        <div className="mt-1 mb-3 text-sm font-bold tracking-[4px] text-[#9be7ff]">霓虹彈珠傳說</div>

        <div className="mb-3 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={onGuide} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[#00f5d4]/60 px-3 py-1 text-xs font-bold text-[#b8fff5] hover:bg-[#00f5d4]/15">
            <BookOpen className="h-3.5 w-3.5" /> 玩法說明
          </button>
          <button type="button" onClick={onRecords} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[#ffbe0b]/60 px-3 py-1 text-xs font-bold text-[#ffe066] hover:bg-[#ffbe0b]/15">
            <Trophy className="h-3.5 w-3.5" /> 成就與紀錄
          </button>
          <button
            type="button"
            onClick={() => setShowMusic((v) => !v)}
            className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${showMusic ? 'border-[#ff2ec4] bg-[#ff2ec4]/20 text-white' : 'border-[#ff2ec4]/60 text-[#ffb3e6] hover:bg-[#ff2ec4]/15'}`}
          >
            <Settings className="h-3.5 w-3.5" /> 音樂與畫質
          </button>
          <InstallButton className="flex cursor-pointer items-center gap-1.5 rounded-full border border-white/30 px-3 py-1 text-xs font-bold text-slate-200 hover:bg-white/10" />
        </div>
        {showMusic && (
          <div className="mx-auto mb-3 max-w-[420px] rounded-lg border border-[#ff2ec4]/40 bg-black/40 p-2.5">
            <SettingsPanel quality={quality} level={level} onQuality={onQuality} look={hasNewLook(tableId) ? look : undefined} onLook={onLook} />
          </div>
        )}

        <div className="flex flex-col gap-4 md:flex-row md:items-start">
          {/* 檯面選擇 */}
          <div className="md:w-[56%]">
            <div className="mb-1 text-left text-[11px] font-bold tracking-[2px] text-slate-400">選擇檯面</div>
            <div className="grid grid-cols-4 gap-1.5">
              {TABLES.map((t) => {
                const on = t.id === tableId;
                const best = Math.max(readHighScore(SAVE_PREFIX, t.id, 'mission'), readHighScore(SAVE_PREFIX, t.id, 'classic'));
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onPickTable(t.id)}
                    aria-pressed={on}
                    className={`group cursor-pointer overflow-hidden rounded-lg border-2 text-left transition-all ${on ? 'scale-[1.03] shadow-[0_0_16px_rgba(255,46,196,0.6)]' : 'border-white/15 opacity-80 hover:opacity-100'}`}
                    style={on ? { borderColor: hex(t.theme.neonA) } : undefined}
                  >
                    <div className="relative aspect-[1/1.25] w-full overflow-hidden bg-black">
                      {thumbs[t.id] ? (
                        <img src={thumbs[t.id]} alt="" className="absolute inset-x-0 top-0 w-full" draggable={false} />
                      ) : (
                        <div className="h-full w-full" style={{ background: t.theme.floor[0] }} />
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-1 pt-4 pb-1">
                        <div className="truncate text-[12px] font-extrabold text-white">{t.name}</div>
                        <div className="truncate text-[9px] font-bold text-slate-300">{best > 0 ? best.toLocaleString() : t.nameEn}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 檯面資訊與模式 */}
          <div className="text-left md:flex-1">
            <div className="mb-2 rounded-lg border border-white/15 bg-black/40 p-2.5">
              <div className="text-[18px] font-extrabold" style={{ color: hex(table.theme.neonA) }}>
                {table.name}
                <span className="ml-2 text-[11px] font-bold tracking-[1.5px] text-slate-400">{table.nameEn}</span>
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {mechs.map((m) => (
                  <span key={m} className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                    {m}
                  </span>
                ))}
              </div>
              <div className="mt-1.5 text-[11px] text-slate-400">
                鎖球：{table.hints.lock} · 三標：{table.hints.bank}
              </div>
            </div>
            <div className="mb-1 text-[11px] font-bold tracking-[2px] text-slate-400">選擇模式</div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onStart('mission')}
                className={`cursor-pointer rounded-xl border-2 border-[#ffbe0b] px-3 py-2.5 text-left transition-colors hover:bg-[#ffbe0b]/25 ${lastMode === 'mission' ? 'bg-[#ffbe0b]/20' : 'bg-[#ffbe0b]/10'}`}
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-base font-extrabold text-[#ffe066]">任務模式</span>
                  <span className="font-arcade-led text-[12px] text-[#ffae00]">最高 {hiMission.toLocaleString()}</span>
                </div>
                <div className="mt-0.5 text-xs text-slate-300">依序完成 {missionSet?.missions.length ?? 5} 個任務，進入終極任務「{missionSet?.wizard.name}」。</div>
                {missionSet && (
                  <ol className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                    {missionSet.missions.map((m, i) => (
                      <li key={m.name}>
                        {i + 1}. {m.name}
                      </li>
                    ))}
                  </ol>
                )}
              </button>
              <button
                type="button"
                onClick={() => onStart('classic')}
                className={`cursor-pointer rounded-xl border-2 border-[#00f5d4]/70 px-3 py-2.5 text-left transition-colors hover:bg-[#00f5d4]/20 ${lastMode === 'classic' ? 'bg-[#00f5d4]/15' : 'bg-[#00f5d4]/5'}`}
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-base font-extrabold text-[#b8fff5]">經典模式</span>
                  <span className="font-arcade-led text-[12px] text-[#00f5d4]">最高 {hiClassic.toLocaleString()}</span>
                </div>
                <div className="mt-0.5 text-xs text-slate-300">沒有任務，3 顆球單純拚最高分。</div>
              </button>
            </div>
          </div>
        </div>
        <div className="mt-3 text-[11px] text-slate-400">A／D 左右擋板 · 按住 S 或空白鍵蓄力發射 · P 暫停</div>
      </div>
    </div>
  );
}
