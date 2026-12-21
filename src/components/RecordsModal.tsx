import { useMemo, useState } from 'react';
import { ACHIEVEMENTS, loadProfile, readHighScore } from '../game/progress';
import { TABLES } from '../game/tables';
import { SAVE_PREFIX } from '../game/engine';

export default function RecordsModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'ach' | 'rec'>('ach');
  const profile = useMemo(() => loadProfile(), []);
  const doneCount = ACHIEVEMENTS.filter((a) => profile.unlocked[a.id]).length;

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-40 flex items-center justify-center bg-[#05040e]/85 p-3" onClick={onClose}>
      <div
        className="modal-scanlines max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-2xl border-[3px] border-[#ffbe0b] px-5 py-5 text-left shadow-[0_0_36px_rgba(255,190,11,0.35)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-arcade-display text-[24px] font-bold tracking-[2px] text-[#ffbe0b]">成就與紀錄</h2>
          <button type="button" onClick={onClose} className="cursor-pointer rounded-md border border-white/25 px-3 py-1 text-sm font-bold text-slate-200 hover:border-[#ffbe0b]">
            關閉
          </button>
        </div>
        <div className="mb-3 flex gap-2">
          {(
            [
              ['ach', `成就 ${doneCount}／${ACHIEVEMENTS.length}`],
              ['rec', '最高分']
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`cursor-pointer rounded-md border px-3 py-1 text-sm font-bold ${tab === id ? 'border-[#ffbe0b] bg-[#ffbe0b]/20 text-[#ffe066]' : 'border-white/15 text-slate-300'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'ach' ? (
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {ACHIEVEMENTS.map((a) => {
              const got = profile.unlocked[a.id];
              return (
                <div key={a.id} className={`rounded-lg border px-3 py-2 ${got ? 'border-[#7cff6b]/70 bg-[#7cff6b]/10' : 'border-white/10 bg-white/5 opacity-70'}`}>
                  <div className={`text-sm font-extrabold ${got ? 'text-[#c9ffbf]' : 'text-slate-300'}`}>
                    {got ? '★ ' : '☆ '}
                    {a.name}
                  </div>
                  <div className="text-[12px] text-slate-400">{a.desc}</div>
                </div>
              );
            })}
          </div>
        ) : (
          <>
            <div className="mb-2 grid grid-cols-3 gap-x-3 gap-y-1 text-[13px]">
              <span className="font-bold text-slate-400">檯面</span>
              <span className="text-right font-bold text-slate-400">任務模式</span>
              <span className="text-right font-bold text-slate-400">經典模式</span>
              {TABLES.map((t) => (
                <div key={t.id} className="contents">
                  <span className="text-slate-200">{t.name}</span>
                  <span className="font-arcade-led text-right text-[#ffae00]">{readHighScore(SAVE_PREFIX, t.id, 'mission').toLocaleString()}</span>
                  <span className="font-arcade-led text-right text-[#00f5d4]">{readHighScore(SAVE_PREFIX, t.id, 'classic').toLocaleString()}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-white/10 pt-2 text-[13px]">
              <span className="text-slate-400">累計局數</span>
              <span className="text-right font-bold">{profile.games}</span>
              <span className="text-slate-400">累計得分</span>
              <span className="text-right font-bold">{profile.totalScore.toLocaleString()}</span>
              <span className="text-slate-400">玩過的檯面</span>
              <span className="text-right font-bold">{profile.tablesPlayed.length}／{TABLES.length}</span>
              <span className="text-slate-400">進過終極任務的檯面</span>
              <span className="text-right font-bold">{profile.wizardTables.length}／{TABLES.length}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
