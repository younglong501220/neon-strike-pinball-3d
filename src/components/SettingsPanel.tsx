import { useEffect, useState } from 'react';
import MusicPanel from './MusicPanel';
import { QUALITY_NAME, QUALITY_OPTIONS, type QualityLevel, type QualityPref } from '../game/quality';
import type { Look } from '../game/render/createView';
import { canPromptInstall, isIOS, isStandalone, onInstallChange, promptInstall } from '../game/install';

interface Props {
  quality: QualityPref;
  level: QualityLevel | null;
  onQuality: (q: QualityPref) => void;
  compact?: boolean;
  /** 這張檯面有新版外觀時才傳 */
  look?: Look;
  onLook?: (l: Look) => void;
}

function useFullscreen() {
  const [on, setOn] = useState(() => typeof document !== 'undefined' && !!document.fullscreenElement);
  useEffect(() => {
    const fn = () => setOn(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fn);
    return () => document.removeEventListener('fullscreenchange', fn);
  }, []);
  const supported = typeof document !== 'undefined' && !!document.fullscreenEnabled;
  const toggle = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  };
  return { on, supported, toggle };
}

export function InstallButton({ className = '' }: { className?: string }) {
  const [, setTick] = useState(0);
  const [showHow, setShowHow] = useState(false);
  useEffect(() => onInstallChange(() => setTick((n) => n + 1)), []);
  if (typeof window === 'undefined' || isStandalone()) return null;
  const ios = isIOS();
  const can = canPromptInstall();
  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (can) promptInstall().catch(() => {});
          else setShowHow((v) => !v);
        }}
        className={className}
      >
        ＋ 加到主畫面
      </button>
      {showHow && (
        <div className="mt-1.5 w-full basis-full rounded-md border border-white/15 bg-black/50 p-2 text-left text-[12px] leading-relaxed text-slate-300">
          {ios ? (
            <>用 Safari 開這個網址，按下方的「分享」鈕，往下找「加入主畫面」，再按「新增」。之後從主畫面打開就是全螢幕。</>
          ) : (
            <>打開瀏覽器右上角的選單（⋮），選「加到主畫面」或「安裝應用程式」。電腦版 Chrome 也可以按網址列右邊的安裝圖示。</>
          )}
        </div>
      )}
    </>
  );
}

export default function SettingsPanel({ quality, level, onQuality, compact = false, look, onLook }: Props) {
  const fs = useFullscreen();
  return (
    <div className="text-left">
      <div className="mb-1 text-[12px] font-extrabold tracking-[1px] text-[#ff8ae2]">背景音樂</div>
      <MusicPanel compact={compact} />
      <div className="mt-3 mb-1 flex items-baseline justify-between text-[12px] font-extrabold tracking-[1px] text-[#9be7ff]">
        <span>畫質</span>
        {level && <span className="text-[11px] font-bold text-slate-400">目前：{QUALITY_NAME[level]}</span>}
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {QUALITY_OPTIONS.map((q) => (
          <button
            key={q.id}
            type="button"
            title={q.desc}
            onClick={() => onQuality(q.id)}
            className={`cursor-pointer rounded-md border px-1 py-1.5 text-[12px] font-bold transition-colors ${
              quality === q.id ? 'border-[#00f5d4] bg-[#00f5d4]/20 text-white' : 'border-white/15 bg-white/5 text-slate-300 hover:border-white/40'
            }`}
          >
            {q.name}
          </button>
        ))}
      </div>
      <div className="mt-1 text-[11px] text-slate-400">{QUALITY_OPTIONS.find((q) => q.id === quality)?.desc}</div>
      {look && onLook && (
        <>
          <div className="mt-3 mb-1 text-[12px] font-extrabold tracking-[1px] text-[#ffd166]">檯面外觀</div>
          <div className="grid grid-cols-2 gap-1.5">
            {([['new', '新版'], ['classic', '原版']] as const).map(([id, name]) => (
              <button
                key={id}
                type="button"
                onClick={() => look !== id && onLook(id)}
                aria-pressed={look === id}
                className={`cursor-pointer rounded-md border px-1 py-1.5 text-[12px] font-bold transition-colors ${
                  look === id ? 'border-[#ffbe0b] bg-[#ffbe0b]/20 text-white' : 'border-white/15 bg-white/5 text-slate-300 hover:border-white/40'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">隨時可以切換比較，玩法和計分都一樣。每張檯面分開記。</div>
        </>
      )}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {fs.supported && (
          <button type="button" onClick={fs.toggle} className="cursor-pointer rounded-md border border-white/20 bg-white/5 px-2.5 py-1.5 text-[12px] font-bold text-slate-200 hover:border-white/50">
            {fs.on ? '離開全螢幕' : '全螢幕'}
          </button>
        )}
      </div>
      <div className="mt-1.5">
        <InstallButton className="cursor-pointer rounded-md border border-[#ffbe0b]/50 bg-[#ffbe0b]/10 px-2.5 py-1.5 text-[12px] font-bold text-[#ffe066] hover:bg-[#ffbe0b]/20" />
      </div>
    </div>
  );
}
