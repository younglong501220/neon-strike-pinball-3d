import { useEffect, useState } from 'react';
import { music, MUSIC_MODES } from '../game/music';

/** 音樂設定：播放方式、音量、正在播哪首 */
export function useMusicState() {
  const [, setTick] = useState(0);
  useEffect(() => music.subscribe(() => setTick((n) => n + 1)), []);
  return { mode: music.mode, volume: music.volume, now: music.nowPlaying() };
}

export default function MusicPanel({ compact = false }: { compact?: boolean }) {
  const { mode, volume, now } = useMusicState();
  return (
    <div className={`text-left ${compact ? 'text-[12px]' : 'text-[13px]'}`}>
      <div className="mb-1.5 grid grid-cols-2 gap-1.5">
        {MUSIC_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            title={m.desc}
            onClick={() => music.setMode(m.id)}
            className={`cursor-pointer rounded-md border px-2 py-1.5 text-left font-bold transition-colors ${
              mode === m.id ? 'border-[#ff2ec4] bg-[#ff2ec4]/20 text-white' : 'border-white/15 bg-white/5 text-slate-300 hover:border-white/40'
            }`}
          >
            {m.name}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-slate-300">
        <span className="shrink-0 font-bold">音量</span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(volume * 100)}
          onChange={(e) => music.setVolume(Number(e.target.value) / 100)}
          className="w-full accent-[#ff2ec4]"
          aria-label="音樂音量"
        />
        <span className="w-8 shrink-0 text-right tabular-nums">{Math.round(volume * 100)}</span>
      </label>
      <div className="mt-1 truncate text-[11px] text-slate-400">
        {mode === 'off' ? '背景音樂已關閉' : now ? `正在播：${now.title}（${now.label}）` : '點一下畫面就會開始播放'}
      </div>
    </div>
  );
}
