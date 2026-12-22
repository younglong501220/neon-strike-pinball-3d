import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, Settings, Volume2, VolumeX } from 'lucide-react';
import { gamePause } from './pauseControl';
import { createEngine, SAVE_PREFIX, type EngineController, type ViewInsets } from './game/engine';
import { isTouchDevice, loadQualityPref, QUALITY_NAME, type QualityLevel, type QualityPref } from './game/quality';
import { hasNewLook, loadLook, type Look } from './game/render/createView';
import type { RulesStatus, GameMode, GameStats } from './game/rules/Rules';
import { TABLES } from './game/tables';
import { music } from './game/music';
import { recordGame, type Achievement } from './game/progress';
import StartMenu from './components/StartMenu';
import GuideModal from './components/GuideModal';
import RecordsModal from './components/RecordsModal';
import SettingsPanel from './components/SettingsPanel';

function loadPref(key: string): string | null {
  try {
    return localStorage.getItem(SAVE_PREFIX + key);
  } catch {
    return null;
  }
}

function savePref(key: string, value: string) {
  try {
    localStorage.setItem(SAVE_PREFIX + key, value);
  } catch {
    // 無法存就算了
  }
}

function formatArcadeScore(val: number): string {
  return String(val).padStart(8, '0');
}

type Layout = 'desktop' | 'portrait' | 'landscape';

function computeLayout(touch: boolean): Layout {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (h <= 500 && w > h) return 'landscape';
  if (w < 640 || (touch && h > w)) return 'portrait';
  return 'desktop';
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<EngineController | null>(null);
  const [tableId, setTableId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(SAVE_PREFIX + 'last-table');
      if (saved && TABLES.some((t) => t.id === saved)) return saved;
    } catch {
      // 讀不到就用第一張
    }
    return TABLES[0].id;
  });
  const tableName = TABLES.find((t) => t.id === tableId)?.name ?? '';

  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [scorePop, setScorePop] = useState(false);
  const [ballsLeft, setBallsLeft] = useState(3);
  const [status, setStatus] = useState<RulesStatus | null>(null);
  const [bannerKind, setBannerKind] = useState<'info' | 'big'>('info');
  const [chargeRatio, setChargeRatio] = useState(0);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [gameOverState, setGameOverState] = useState<{
    active: boolean;
    finalScore: number;
    isNewRecord: boolean;
    stats?: GameStats;
    fresh?: Achievement[];
  }>({ active: false, finalScore: 0, isNewRecord: false });
  // 開場選模式
  const [menuOpen, setMenuOpen] = useState(true);
  const [mode, setMode] = useState<GameMode>(() => (loadPref('last-mode') === 'classic' ? 'classic' : 'mission'));
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const tableIdRef = useRef(tableId);
  tableIdRef.current = tableId;
  const gameOverRef = useRef(false);
  gameOverRef.current = gameOverState.active || menuOpen;
  const [guideOpen, setGuideOpen] = useState(false);
  const [recordsOpen, setRecordsOpen] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [touch] = useState(() => isTouchDevice());
  const [layout, setLayout] = useState<Layout>(() => computeLayout(isTouchDevice()));
  const [quality, setQuality] = useState<QualityPref>(() => loadQualityPref());
  const [look, setLook] = useState<Look>(() => loadLook(tableId));
  const [qualityLevel, setQualityLevel] = useState<QualityLevel | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [headerScale, setHeaderScale] = useState(1);
  const [stripTop, setStripTop] = useState(100);
  const [insets, setInsets] = useState<ViewInsets>({ top: 100, bottom: 70, left: 0, right: 0 });
  const insetsRef = useRef(insets);
  insetsRef.current = insets;
  const [leftDown, setLeftDown] = useState(false);
  const [rightDown, setRightDown] = useState(false);
  const zoneTouches = useRef(new Map<number, 'left' | 'right'>());
  const [isMuted, setIsMuted] = useState(() => loadPref('sfx-muted') === '1');
  const isMutedRef = useRef(false);
  isMutedRef.current = isMuted;
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [noWebGL, setNoWebGL] = useState(false);

  const scorePopTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    let controller: EngineController;
    try {
    controller = createEngine(mountEl, tableId, {
      onScore: (nextScore, animate) => {
        setScore(nextScore);
        if (animate) {
          setScorePop(true);
          if (scorePopTimerRef.current !== null) {
            window.clearTimeout(scorePopTimerRef.current);
          }
          scorePopTimerRef.current = window.setTimeout(() => {
            setScorePop(false);
          }, 130);
        }
      },
      onHighScore: (nextHi) => setHighScore(nextHi),
      onBall: (ball, total) => setBallsLeft(total - ball + 1),
      onCharge: (ratio) => setChargeRatio(ratio),
      onBanner: (text, kind) => {
        setBannerText(text);
        setBannerKind(kind);
      },
      onStatus: (st) => setStatus(st),
      onGameOver: (active, finalScore, isNewRecord, stats) => {
        let fresh: Achievement[] | undefined;
        if (active && stats) {
          fresh = recordGame({ tableId: tableIdRef.current, mode: modeRef.current, score: finalScore, stats });
        }
        setGameOverState({ active, finalScore, isNewRecord, stats, fresh });
        if (!active) setBallsLeft(3);
      },
      onContextLost: (lost) => setContextLost(lost),
      onQuality: (lvl, autoDropped) => {
        setQualityLevel(lvl);
        if (autoDropped) {
          setToast(`畫面有點卡，已自動把畫質降到「${QUALITY_NAME[lvl]}」`);
          if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
          toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
        }
      }
    });
    } catch (err) {
      console.error(err);
      setNoWebGL(true);
      return;
    }

    controller.setMuted(isMutedRef.current);
    controller.setInsets(insetsRef.current);
    engineRef.current = controller;

    // 暫停鈕、P／Esc、切換分頁自動暫停（遊戲結束畫面時不顯示）
    const unmountPause = gamePause.mount({
      canPause: () => !gameOverRef.current,
      top: 86, // 放在頂部計分板下方
    });

    return () => {
      unmountPause();
      if (scorePopTimerRef.current !== null) {
        window.clearTimeout(scorePopTimerRef.current);
      }
      controller.dispose();
      engineRef.current = null;
    };
  }, [tableId]);

  useEffect(() => {
    engineRef.current?.setMuted(isMuted);
    savePref('sfx-muted', isMuted ? '1' : '0');
  }, [isMuted]);

  // 版面：電腦／手機直放／手機橫放
  useEffect(() => {
    const onResize = () => setLayout(computeLayout(touch));
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [touch]);

  const statusReady = !!status && !status.gameOver;
  const hasMissionRow = !!status && (!!status.mission || !!status.wizard);

  // 選單或結算時放開所有觸控
  useEffect(() => {
    if (menuOpen || gameOverState.active) {
      zoneTouches.current.clear();
      setLeftDown(false);
      setRightDown(false);
    }
  }, [menuOpen, gameOverState.active]);

  // 量出上方計分板和下方按鈕佔多少，鏡頭只對準剩下的地方
  const measure = useCallback(() => {
    const hdr = headerRef.current;
    if (!hdr) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const natural = hdr.offsetWidth || 520;
    const maxScale = layout === 'landscape' ? 0.62 : 1;
    const sc = Math.min(maxScale, (vw - 12) / natural);
    setHeaderScale((prev) => (Math.abs(prev - sc) > 0.005 ? sc : prev));
    const hr = hdr.getBoundingClientRect();
    let top = hr.bottom + 6;
    if (layout === 'portrait') {
      setStripTop(Math.round(hr.bottom + 4));
      const st = stripRef.current?.getBoundingClientRect();
      if (st && st.height > 0) top = st.bottom + 4;
    }
    let bottom = 0;
    const br = bottomRef.current?.getBoundingClientRect();
    if (br && br.height > 0 && layout !== 'landscape') bottom = Math.max(0, vh - br.top + 4);
    const next = { top: Math.round(top), bottom: Math.round(bottom), left: 0, right: 0 };
    setInsets((prev) => (prev.top === next.top && prev.bottom === next.bottom ? prev : next));
  }, [layout]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(() => measure());
    [headerRef.current, stripRef.current, bottomRef.current].forEach((el) => el && ro.observe(el));
    window.addEventListener('resize', measure);
    const t = window.setTimeout(measure, 300);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      window.clearTimeout(t);
    };
  }, [measure, dockCollapsed, menuOpen, headerScale, statusReady, hasMissionRow]);

  useEffect(() => {
    engineRef.current?.setInsets(insets);
  }, [insets]);

  const changeQuality = (q: QualityPref) => {
    setQuality(q);
    engineRef.current?.setQuality(q);
  };

  const changeLook = (l: Look) => {
    setLook(l);
    engineRef.current?.setLook(l);
  };

  // 觸控：按畫面左半邊動左擋板、右半邊動右擋板（可以兩手同時按）
  const syncZones = () => {
    const sides = new Set(zoneTouches.current.values());
    const l = sides.has('left');
    const r = sides.has('right');
    setLeftDown(l);
    setRightDown(r);
    engineRef.current?.setLeftFlipper(l);
    engineRef.current?.setRightFlipper(r);
  };
  const zoneDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && !touch) return;
    e.preventDefault();
    zoneTouches.current.set(e.pointerId, e.clientX < window.innerWidth / 2 ? 'left' : 'right');
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 不支援就算了
    }
    syncZones();
  };
  const zoneUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!zoneTouches.current.has(e.pointerId)) return;
    zoneTouches.current.delete(e.pointerId);
    syncZones();
  };

  // 背景音樂跟著畫面走：選單和結算放標題曲，遊戲中放檯面曲，多球或終極任務換多球曲
  const intense = !!status && !status.gameOver && (status.multiball || !!status.wizard);
  const inGame = !menuOpen && !gameOverState.active && !noWebGL;
  useEffect(() => {
    music.setScene(inGame ? tableId : null, inGame && intense);
  }, [inGame, intense, tableId]);

  useEffect(() => {
    const handleToggleDock = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleToggleDock);
    return () => window.removeEventListener('keydown', handleToggleDock);
  }, []);

  const handleRestart = () => {
    if (menuOpen) return;
    engineRef.current?.restart();
  };

  const pickTable = (id: string) => {
    if (id === tableId) return;
    setTableId(id);
    setLook(loadLook(id));
    setStatus(null);
    setScore(0);
    savePref('last-table', id);
  };

  const startMode = (m: GameMode) => {
    setMode(m);
    savePref('last-mode', m);
    setMenuOpen(false);
    engineRef.current?.start(m);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#060816] text-white select-none">
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {/* 觸控區：左半邊左擋板、右半邊右擋板 */}
      {!menuOpen && !gameOverState.active && (
        <div
          className="fixed inset-0 z-[5] touch-none"
          onPointerDown={zoneDown}
          onPointerUp={zoneUp}
          onPointerCancel={zoneUp}
          onLostPointerCapture={zoneUp}
          onContextMenu={(e) => e.preventDefault()}
        />
      )}

      {noWebGL && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060816] p-6 text-center">
          <div className="max-w-sm rounded-xl border-2 border-[#ffbe0b] bg-[#140d28] p-6">
            <h2 className="font-arcade-display text-2xl font-bold tracking-wider text-[#ff4ecd]">NEON STRIKE 3D</h2>
            <p className="mt-3 text-sm text-slate-200">這台裝置或瀏覽器目前開不了 3D 畫面（WebGL）。請換一個瀏覽器，或在瀏覽器設定裡開啟「硬體加速」後重新整理。</p>
          </div>
        </div>
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060816]/95 p-6 text-center">
          <div className="max-w-sm rounded-xl border-2 border-[#ffbe0b] bg-[#140d28] p-6">
            <h2 className="font-arcade-display text-2xl font-bold tracking-wider text-[#ff4ecd]">
              DISPLAY INTERRUPTED
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              3D rendering context was temporarily suspended. Reload or click restart to resume.
            </p>
            <button
              type="button"
              onClick={handleRestart}
              className="mt-4 rounded-lg bg-[#ffbe0b] px-5 py-2.5 text-sm font-bold text-[#160900]"
            >
              Reset Machine
            </button>
          </div>
        </div>
      )}

      {/* Retro American Backglass Marquee HUD */}
      <header
        ref={headerRef}
        aria-label="Arcade Scoreboard"
        style={{ scale: String(headerScale), transformOrigin: 'top center', top: layout === 'desktop' ? 12 : 'max(4px, env(safe-area-inset-top))' }}
        className="pointer-events-none fixed left-1/2 z-10 flex -translate-x-1/2 items-stretch overflow-hidden rounded-xl border-[3px] border-[#ffbe0b] backglass-scanlines shadow-[0_0_0_2px_#2b1200,0_0_26px_rgba(255,190,11,0.42),0_0_48px_rgba(255,0,128,0.25)]"
      >
        {/* Rivet Accents */}
        <span
          aria-hidden="true"
          className="absolute top-1/2 left-2 z-10 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-gradient-to-br from-[#fff4cc] to-[#b8860b] shadow"
        />
        <span
          aria-hidden="true"
          className="absolute top-1/2 right-2 z-10 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-gradient-to-br from-[#fff4cc] to-[#b8860b] shadow"
        />

        {/* 1UP Score */}
        <div className="flex flex-col items-center justify-center px-6 py-2">
          <div className="mb-1 flex items-center gap-1.5 text-[10px] font-extrabold tracking-[2.2px] text-[#ffd166] [text-shadow:0_0_8px_rgba(255,183,3,0.8)]">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-[#ff2a6d] shadow-[0_0_8px_#ff2a6d]"
            />
            <span>1UP SCORE</span>
          </div>
          <div className="relative rounded-md border border-[#4d3510] bg-[#05030a] px-3 py-1 shadow-[inset_0_0_12px_rgba(0,0,0,0.95)]">
            <div
              aria-hidden="true"
              className="font-arcade-led text-[28px] leading-none font-extrabold tracking-[3px] text-[#ff6e00]/15"
            >
              88888888
            </div>
            <div
              className={`font-arcade-led absolute inset-x-3 inset-y-1 leading-none font-extrabold tracking-[3px] transition-transform duration-100 text-[28px] ${
                scorePop
                  ? 'scale-105 text-[#fff3b0] [text-shadow:0_0_10px_#00f5d4,0_0_24px_#ff2ec4]'
                  : 'text-[#ffae00] [text-shadow:0_0_6px_#ff9100,0_0_16px_#ff5400]'
              }`}
            >
              {formatArcadeScore(score)}
            </div>
          </div>
        </div>

        {/* Center Marquee */}
        <div className="flex min-w-[172px] flex-col items-center justify-center border-x-2 border-[#ffbe0b]/45 bg-gradient-to-b from-[#ff0080]/15 to-[#00e5ff]/10 px-5 py-2">
          <div className="font-arcade-display whitespace-nowrap text-[15px] font-bold tracking-[2.5px] text-[#ff4ecd] [text-shadow:0_0_6px_#ff009d,0_0_14px_rgba(255,0,157,0.85),2px_2px_0_#1e0324]">
            ★ NEON STRIKE 3D ★
          </div>
          <div className="text-[10px] font-bold tracking-[3px] text-[#9be7ff]">{tableName}</div>
          <div className="mt-1 flex items-center gap-2 rounded border border-[#00f5d4]/45 bg-black/60 px-2.5 py-0.5">
            <span className="text-[9px] font-extrabold tracking-[1.5px] text-[#00f5d4]">
              HI-SCORE
            </span>
            <span className="font-arcade-led text-[13px] font-extrabold text-[#b8fff5] [text-shadow:0_0_8px_rgba(0,245,212,0.8)]">
              {formatArcadeScore(highScore)}
            </span>
          </div>
        </div>

        {/* Balls Remaining */}
        <div className="flex flex-col items-center justify-center px-6 py-2">
          <div className="mb-1 text-[10px] font-extrabold tracking-[2.2px] text-[#ffd166] [text-shadow:0_0_8px_rgba(255,183,3,0.8)]">
            BALLS 剩餘
          </div>
          <div className="flex items-center gap-2.5 rounded-md border border-[#2c264a] bg-[#05030a] px-3 py-1.5 shadow-[inset_0_0_10px_rgba(0,0,0,0.95)]">
            <div className="flex items-center gap-2">
              {[0, 1, 2].map((idx) => {
                const active = idx < ballsLeft;
                return (
                  <span
                    key={idx}
                    className={`h-4 w-4 rounded-full transition-all duration-200 ${
                      active
                        ? 'bg-[radial-gradient(circle_at_32%_28%,#ffffff_0%,#9ce8ff_35%,#376996_80%,#131c31_100%)] shadow-[0_0_10px_rgba(0,229,255,0.9),0_0_3px_#ffffff]'
                        : 'scale-75 bg-slate-700/40 opacity-20'
                    }`}
                  />
                );
              })}
            </div>
            <span className="font-arcade-led min-w-[16px] text-center text-[19px] font-extrabold text-[#00f5d4] [text-shadow:0_0_10px_rgba(0,245,212,0.85)]">
              {ballsLeft}
            </span>
          </div>
        </div>
      </header>

      {/* 訊息列：一般訊息小字、重要事件大字 */}
      <div
        style={{ top: insets.top + 2 }}
        className={`pointer-events-none fixed left-1/2 z-10 max-w-[96vw] -translate-x-1/2 truncate rounded-md border text-center font-extrabold transition-opacity duration-200 ${
          bannerKind === 'big'
            ? 'border-[#ff2ec4] bg-[#2a0830]/92 px-5 py-1.5 text-[17px] tracking-[1.5px] text-[#fff3b0] shadow-[0_0_24px_rgba(255,46,196,0.55)] max-sm:text-[14px]'
            : 'border-[#ffbe0b]/60 bg-[#180a20]/90 px-4 py-1 text-[13px] tracking-[1px] text-[#ffe066] shadow-[0_0_16px_rgba(255,145,0,0.3)] max-sm:text-[12px]'
        } ${bannerText ? 'opacity-100' : 'opacity-0'}`}
      >
        {bannerText ?? ''}
      </div>

      {/* 自動降畫質的提示 */}
      {toast && (
        <div style={{ top: insets.top + 40 }} className="pointer-events-none fixed left-1/2 z-10 max-w-[94vw] -translate-x-1/2 rounded-md border border-[#00f5d4]/60 bg-[#06141a]/92 px-3 py-1 text-center text-[12px] font-bold text-[#b8fff5]">
          {toast}
        </div>
      )}

      {/* 手機直放：任務和狀態縮成計分板下方一條 */}
      {layout === 'portrait' && status && !status.gameOver && !menuOpen && (
        <div ref={stripRef} style={{ top: stripTop }} className="pointer-events-none fixed inset-x-1.5 z-10 flex flex-col gap-1 pr-[60px]">
          {(status.mission || status.wizard) && (
            <div className="flex items-center gap-2 rounded-md border border-[#ffbe0b]/50 bg-[#0c0a1a]/88 px-2 py-1 text-[11px]">
              {status.wizard ? (
                <>
                  <span className="shrink-0 font-extrabold text-[#ff8ae2]">★ {status.wizard.name}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-[#ff2ec4] to-[#ffbe0b]" style={{ width: `${(status.wizard.left / 45) * 100}%` }} />
                  </div>
                  <span className="shrink-0 font-bold text-[#ffe066]">{Math.ceil(status.wizard.left)} 秒</span>
                </>
              ) : status.mission ? (
                <>
                  <span className="shrink-0 font-extrabold text-[#ffd166]">任務 {status.mission.index + 1}／{status.mission.total}</span>
                  <span className="truncate font-bold text-white">{status.mission.name}</span>
                  <div className="h-1.5 min-w-[40px] flex-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-[#00f5d4] to-[#7cff6b]" style={{ width: `${Math.min(100, (status.mission.progress / status.mission.count) * 100)}%` }} />
                  </div>
                  <span className="shrink-0 font-bold text-[#b8fff5]">{status.mission.progress}／{status.mission.count}</span>
                </>
              ) : null}
            </div>
          )}
          <div className="flex h-[19px] flex-nowrap gap-1 overflow-hidden whitespace-nowrap text-[10px] font-bold">
            <span className="rounded border border-[#ffd166]/50 bg-black/60 px-1.5 py-0.5 text-[#ffd166]">獎勵 {status.multiplier}×</span>
            <span className={`rounded border bg-black/60 px-1.5 py-0.5 ${status.lockLit ? 'border-[#7cff6b] text-[#7cff6b]' : 'border-white/20 text-slate-300'}`}>
              鎖球 {'●'.repeat(status.locks)}{'○'.repeat(Math.max(0, 3 - status.locks))}
            </span>
            {status.kickbackLit && <span className="rounded border border-[#00f5d4] bg-black/60 px-1.5 py-0.5 text-[#00f5d4]">回彈</span>}
            {status.ballSave > 0 && <span className="rounded border border-[#00f5d4] bg-[#00f5d4]/15 px-1.5 py-0.5 text-[#b8fff5]">救球 {Math.ceil(status.ballSave)}</span>}
            {status.magnetArmed && <span className="rounded border border-[#ff6bff] bg-black/60 px-1.5 py-0.5 text-[#ffb3ff]">磁鐵</span>}
            {status.multiball && <span className="rounded border border-[#ff2ec4] bg-[#ff2ec4]/20 px-1.5 py-0.5 text-[#ffd1f2]">多球 {status.superLit ? '超級亮' : ''}</span>}
            {status.combo > 1 && <span className="rounded border border-[#ffbe0b] bg-black/60 px-1.5 py-0.5 text-[#ffe066]">連擊 ×{status.combo}</span>}
          </div>
        </div>
      )}

      {/* 狀態燈：倍數、鎖球、回彈、救球、多球 */}
      {layout !== 'portrait' && status && !status.gameOver && (
        <div style={{ top: layout === 'landscape' ? 8 : insets.top + 40, left: layout === 'landscape' ? 'max(12px, env(safe-area-inset-left))' : 12 }} className={`pointer-events-none fixed z-10 flex flex-col gap-1 font-bold ${layout === 'landscape' ? 'text-[10px]' : 'text-[11px]'}`}>
          <span className="rounded border border-[#ffd166]/50 bg-black/60 px-2 py-0.5 text-[#ffd166]">獎勵 {status.multiplier}×</span>
          <span className={`rounded border bg-black/60 px-2 py-0.5 ${status.lockLit ? 'border-[#7cff6b] text-[#7cff6b]' : 'border-white/20 text-slate-300'}`}>
            鎖球 {'●'.repeat(status.locks)}{'○'.repeat(Math.max(0, 3 - status.locks))}{status.lockLit ? ' 亮' : ''}
          </span>
          <span className={`rounded border bg-black/60 px-2 py-0.5 ${status.kickbackLit ? 'border-[#00f5d4] text-[#00f5d4]' : 'border-white/15 text-slate-500'}`}>
            出口回彈 {status.kickbackLit ? '開' : '關'}
          </span>
          {status.ballSave > 0 && (
            <span className="rounded border border-[#00f5d4] bg-[#00f5d4]/15 px-2 py-0.5 text-[#b8fff5]">救球 {Math.ceil(status.ballSave)} 秒</span>
          )}
          {status.magnetArmed && <span className="rounded border border-[#ff6bff] bg-black/60 px-2 py-0.5 text-[#ffb3ff]">磁鐵待命</span>}
          {status.multiball && (
            <span className="rounded border border-[#ff2ec4] bg-[#ff2ec4]/20 px-2 py-0.5 text-[#ffd1f2]">
              多球 · 大獎 {status.jackpotValue.toLocaleString()}{status.superLit ? ' · 超級亮' : ''}
            </span>
          )}
          {status.combo > 1 && <span className="rounded border border-[#ffbe0b] bg-black/60 px-2 py-0.5 text-[#ffe066]">連擊 ×{status.combo}</span>}
        </div>
      )}

      {!touch && (
        <>
      {/* Plunger Power Meter */}
      <div className="pointer-events-none fixed right-6 bottom-24 z-10 flex flex-col items-center gap-2 max-sm:right-3 max-sm:bottom-24">
        <div className="text-[10px] font-extrabold tracking-[2px] text-[#ffbe0b] [text-shadow:0_0_8px_rgba(255,190,11,0.85)]">
          PLUNGER
        </div>
        <div className="flex h-[152px] w-[18px] items-end rounded-full border-2 border-[#ffbe0b]/60 bg-[#0a0818]/90 p-[3px] shadow-[0_0_14px_rgba(255,107,0,0.3)]">
          <div
            style={{ height: `${Math.round(chargeRatio * 100)}%` }}
            className="w-full rounded-full bg-gradient-to-t from-[#00f5d4] via-[#ffbe0b] to-[#ff006e] shadow-[0_0_12px_rgba(255,0,110,0.9)]"
          />
        </div>
      </div>
        </>
      )}

      {/* 設定面板（音樂、畫質、全螢幕、加到主畫面） */}
      {musicOpen && !menuOpen && (
        <div
          style={{ bottom: insets.bottom + 6 }}
          className="fixed left-1/2 z-30 max-h-[70vh] w-[320px] max-w-[94vw] -translate-x-1/2 overflow-y-auto rounded-xl border border-[#ff2ec4]/60 bg-[#0c0a1a]/95 p-2.5 shadow-[0_0_20px_rgba(255,46,196,0.35)]"
        >
          <div className="mb-1.5 flex items-center justify-between text-[13px] font-extrabold tracking-[1px] text-white">
            <span>設定</span>
            <button type="button" onClick={() => setMusicOpen(false)} className="cursor-pointer rounded border border-white/20 px-2 py-0.5 text-[12px] text-slate-300 hover:text-white">
              關閉
            </button>
          </div>
          <SettingsPanel quality={quality} level={qualityLevel} onQuality={changeQuality} look={hasNewLook(tableId) ? look : undefined} onLook={changeLook} compact />
        </div>
      )}

      {touch ? (
        <>
          {/* 觸控版：左右角落是擋板提示（整個左右半邊都能按），中間是發射鈕 */}
          <div
            aria-hidden="true"
            className={`pointer-events-none fixed bottom-[max(14px,env(safe-area-inset-bottom))] left-[max(12px,env(safe-area-inset-left))] z-10 flex h-[68px] w-[68px] items-center justify-center rounded-full border-2 text-[22px] font-extrabold transition-colors ${leftDown ? 'border-[#ffe066] bg-[#ffbe0b]/45 text-white' : 'border-[#ffbe0b]/50 bg-[#ffbe0b]/10 text-[#ffe066]/80'}`}
          >
            ◀
          </div>
          <div
            aria-hidden="true"
            className={`pointer-events-none fixed right-[max(12px,env(safe-area-inset-right))] bottom-[max(14px,env(safe-area-inset-bottom))] z-10 flex h-[68px] w-[68px] items-center justify-center rounded-full border-2 text-[22px] font-extrabold transition-colors ${rightDown ? 'border-[#ffe066] bg-[#ffbe0b]/45 text-white' : 'border-[#ffbe0b]/50 bg-[#ffbe0b]/10 text-[#ffe066]/80'}`}
          >
            ▶
          </div>
          <div
            ref={bottomRef}
            className={`fixed z-10 flex flex-col gap-1.5 ${layout === 'landscape' ? 'right-[max(10px,env(safe-area-inset-right))] bottom-[96px] items-end' : 'bottom-[max(10px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 items-center'}`}
          >
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setMusicOpen((v) => !v)} aria-label="音樂與畫質設定" className={`flex h-9 w-9 items-center justify-center rounded-lg border ${musicOpen ? 'border-[#ff2ec4] bg-[#ff2ec4]/25 text-white' : 'border-white/20 bg-black/50 text-slate-200'}`}>
                <Settings className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setIsMuted((m) => !m)} aria-label={isMuted ? '打開音效' : '關閉音效'} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-black/50 text-slate-200">
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button type="button" onClick={handleRestart} aria-label="重新開始" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-black/50 text-slate-200">
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                engineRef.current?.setPlungerDown(true);
              }}
              onPointerUp={() => engineRef.current?.setPlungerDown(false)}
              onPointerLeave={() => engineRef.current?.setPlungerDown(false)}
              onPointerCancel={() => engineRef.current?.setPlungerDown(false)}
              onContextMenu={(e) => e.preventDefault()}
              className={`relative touch-none ${layout === 'landscape' ? 'h-[48px] w-[128px]' : 'h-[52px] w-[150px]'} overflow-hidden rounded-xl border-2 border-[#ff2ec4]/80 bg-[#1a0820]/85 text-[14px] font-extrabold text-[#ffd1f2] shadow-[0_0_14px_rgba(255,46,196,0.4)] active:scale-95`}
            >
              <span className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#00f5d4] via-[#ffbe0b] to-[#ff006e] opacity-70" style={{ width: `${Math.round(chargeRatio * 100)}%` }} />
              <span className="relative text-[13px]">{layout === 'landscape' ? '按住蓄力發射' : '按住蓄力 · 放開發射'}</span>
            </button>
          </div>
        </>
      ) : (
        <div className="fixed bottom-3 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center">
          <div ref={bottomRef} className="flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            title="Toggle controls bar (H)"
            className="mb-1.5 flex items-center gap-1 rounded-t-md border border-[#ffbe0b]/40 bg-[#0c0a1a]/90 px-3 py-0.5 text-[11px] font-semibold text-slate-300 transition-colors hover:border-[#ffbe0b] hover:text-[#ffd166]"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>Controls (H)</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Hide (H)</span>
              </>
            )}
          </button>

            {!dockCollapsed && (
              <footer className="flex flex-wrap items-center justify-center gap-2.5 rounded-xl border border-[#ffbe0b]/40 bg-[#0c0a1a]/92 px-3.5 py-2 shadow-[0_6px_28px_rgba(0,0,0,0.75)]">
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setLeftFlipper(true)}
                  onPointerUp={() => engineRef.current?.setLeftFlipper(false)}
                  onPointerLeave={() => engineRef.current?.setLeftFlipper(false)}
                  onPointerCancel={() => engineRef.current?.setLeftFlipper(false)}
                  className="flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[#ffbe0b]/55 bg-[#ffbe0b]/15 px-3.5 py-1.5 text-xs font-bold text-[#ffe066] transition-colors hover:bg-[#ffbe0b]/25 active:scale-95"
                >
                  <span className="font-arcade-led rounded bg-[#ffbe0b]/20 px-1.5 py-0.5 text-[11px]">
                    A / ◄
                  </span>
                  <span>左擋板</span>
                </button>

                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setPlungerDown(true)}
                  onPointerUp={() => engineRef.current?.setPlungerDown(false)}
                  onPointerLeave={() => engineRef.current?.setPlungerDown(false)}
                  onPointerCancel={() => engineRef.current?.setPlungerDown(false)}
                  className="flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[#ff2ec4]/60 bg-[#ff2ec4]/15 px-3.5 py-1.5 text-xs font-bold text-[#ffb3e6] transition-colors hover:bg-[#ff2ec4]/25 active:scale-95"
                >
                  <span className="font-arcade-led rounded bg-[#ff2ec4]/20 px-1.5 py-0.5 text-[11px]">
                    S / ▼
                  </span>
                  <span>蓄力發射</span>
                </button>

                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setRightFlipper(true)}
                  onPointerUp={() => engineRef.current?.setRightFlipper(false)}
                  onPointerLeave={() => engineRef.current?.setRightFlipper(false)}
                  onPointerCancel={() => engineRef.current?.setRightFlipper(false)}
                  className="flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[#ffbe0b]/55 bg-[#ffbe0b]/15 px-3.5 py-1.5 text-xs font-bold text-[#ffe066] transition-colors hover:bg-[#ffbe0b]/25 active:scale-95"
                >
                  <span className="font-arcade-led rounded bg-[#ffbe0b]/20 px-1.5 py-0.5 text-[11px]">
                    D / ►
                  </span>
                  <span>右擋板</span>
                </button>

                <div className="mx-0.5 h-5 w-px bg-white/15" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => setMusicOpen((v) => !v)}
                  aria-label="音樂與畫質設定"
                  title="音樂與畫質"
                  className={`flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg border px-2.5 transition-colors ${musicOpen ? 'border-[#ff2ec4] bg-[#ff2ec4]/20 text-white' : 'border-white/15 bg-white/5 text-slate-200 hover:border-[#ff2ec4]/60 hover:text-[#ff8ae2]'}`}
                >
                  <Settings className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  aria-label={isMuted ? '打開音效' : '關閉音效'}
                  title={isMuted ? '打開音效' : '關閉音效'}
                  className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/5 px-2.5 text-slate-200 transition-colors hover:border-[#00f5d4]/60 hover:text-[#00f5d4]"
                >
                  {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={handleRestart}
                  aria-label="Restart game"
                  title="Restart game"
                  className="flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/5 px-2.5 text-slate-200 transition-colors hover:border-[#ffbe0b]/60 hover:text-[#ffbe0b]"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </footer>
            )}
          </div>
        </div>
      )}

      {/* 開場：選檯面與模式 */}
      {menuOpen && !noWebGL && (
        <StartMenu
          quality={quality}
          level={qualityLevel}
          onQuality={changeQuality}
          look={look}
          onLook={changeLook}
          tableId={tableId}
          lastMode={mode}
          onPickTable={pickTable}
          onStart={startMode}
          onGuide={() => setGuideOpen(true)}
          onRecords={() => setRecordsOpen(true)}
        />
      )}
      {guideOpen && <GuideModal onClose={() => setGuideOpen(false)} />}
      {recordsOpen && <RecordsModal onClose={() => setRecordsOpen(false)} />}

      {/* 任務面板 */}
      {layout !== 'portrait' && status && !status.gameOver && !menuOpen && (status.mission || status.wizard) && (
        <div style={{ top: layout === 'landscape' ? insets.top : insets.top + 40, right: layout === 'landscape' ? 64 : 12 }} className={`pointer-events-none fixed z-10 rounded-lg border border-[#ffbe0b]/60 bg-[#0c0a1a]/88 text-left shadow-[0_0_18px_rgba(255,190,11,0.25)] ${layout === 'landscape' ? 'w-[180px] p-2' : 'w-[230px] p-2.5'}`}>
          {status.wizard ? (
            <>
              <div className="text-[11px] font-extrabold tracking-[2px] text-[#ff8ae2]">★ 終極任務</div>
              <div className="text-[15px] font-extrabold text-[#fff3b0] max-sm:text-[13px]">{status.wizard.name}</div>
              <div className="mt-0.5 text-[11px] text-slate-300 max-sm:text-[10px]">{status.wizard.desc}</div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-[#ff2ec4] to-[#ffbe0b]" style={{ width: `${(status.wizard.left / 45) * 100}%` }} />
              </div>
              <div className="mt-0.5 text-right text-[11px] font-bold text-[#ffe066]">剩 {Math.ceil(status.wizard.left)} 秒</div>
            </>
          ) : status.mission ? (
            <>
              <div className="flex items-center justify-between text-[11px] font-extrabold tracking-[1px] text-[#ffd166]">
                <span>任務 {status.mission.index + 1}／{status.mission.total}{status.mission.round > 1 ? ` · 第 ${status.mission.round} 輪` : ''}</span>
                <span className="flex gap-1">
                  {status.mission.done.map((d, i) => (
                    <span key={i} className={`inline-block h-2 w-2 rounded-full ${d ? 'bg-[#7cff6b]' : i === status.mission!.index ? 'bg-[#ffbe0b]' : 'bg-white/20'}`} />
                  ))}
                </span>
              </div>
              <div className="text-[15px] font-extrabold text-white max-sm:text-[13px]">{status.mission.name}</div>
              <div className="mt-0.5 text-[11px] text-slate-300 max-sm:text-[10px]">{status.mission.desc}</div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-[#00f5d4] to-[#7cff6b]" style={{ width: `${Math.min(100, (status.mission.progress / status.mission.count) * 100)}%` }} />
              </div>
              <div className="mt-0.5 text-right text-[11px] font-bold text-[#b8fff5]">{status.mission.progress}／{status.mission.count}</div>
            </>
          ) : null}
        </div>
      )}

      {/* Game Over Retro Arcade Modal */}
      {gameOverState.active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gameover-title"
          className="fixed inset-0 z-20 flex items-center justify-center bg-[#05040e]/85 p-4"
        >
          <div className="modal-scanlines max-h-[94vh] w-full max-w-[430px] overflow-y-auto rounded-2xl border-[3px] border-[#ffbe0b] px-7 py-7 text-center shadow-[0_0_42px_rgba(255,0,128,0.45),0_0_22px_rgba(255,190,11,0.4),inset_0_0_26px_rgba(0,0,0,0.8)]">
            <h2
              id="gameover-title"
              className="font-arcade-display mb-2 text-[42px] leading-none font-bold tracking-[4px] text-[#ff2ec4] [text-shadow:0_0_10px_#ff009d,0_0_28px_rgba(255,0,157,0.85),3px_3px_0_#1f0429]"
            >
              GAME OVER
            </h2>
            <div className="mb-2.5 text-xs font-extrabold tracking-[3px] text-[#00f5d4]">
              FINAL SCORE
            </div>
            <div className="font-arcade-led mb-4 inline-block rounded-lg border-2 border-[#4d3510] bg-[#05030a] px-6 py-2 text-[42px] leading-none font-extrabold tracking-[3px] text-[#ffae00] [text-shadow:0_0_12px_#ff9100,0_0_28px_rgba(255,84,0,0.85)]">
              {formatArcadeScore(gameOverState.finalScore)}
            </div>

            {gameOverState.isNewRecord && (
              <div className="mb-4 text-[13px] font-extrabold tracking-[2px] text-[#00f5d4] [text-shadow:0_0_10px_#00f5d4]">
                ★ NEW HIGH SCORE RECORD! ★
              </div>
            )}

            {gameOverState.stats && (
              <div className="mb-5 grid grid-cols-2 gap-x-4 gap-y-1 text-left text-[13px] text-slate-200">
                {mode === 'mission' && (
                  <>
                    <span className="text-slate-400">完成任務</span>
                    <span className="font-bold text-[#7cff6b]">{gameOverState.stats.missionsDone} 個</span>
                    <span className="text-slate-400">終極任務</span>
                    <span className="font-bold text-[#ff8ae2]">{gameOverState.stats.wizards} 次</span>
                  </>
                )}
                <span className="text-slate-400">坡道</span>
                <span className="font-bold">{gameOverState.stats.ramps} 次</span>
                <span className="text-slate-400">最高連擊</span>
                <span className="font-bold">×{gameOverState.stats.bestCombo}</span>
                <span className="text-slate-400">多球</span>
                <span className="font-bold">{gameOverState.stats.multiballs} 次</span>
                <span className="text-slate-400">大獎</span>
                <span className="font-bold">{gameOverState.stats.jackpots} 次</span>
              </div>
            )}

            {gameOverState.fresh && gameOverState.fresh.length > 0 && (
              <div className="mb-4 rounded-lg border border-[#7cff6b]/60 bg-[#7cff6b]/10 px-3 py-2 text-left">
                <div className="mb-1 text-[12px] font-extrabold tracking-[1.5px] text-[#7cff6b]">新成就！</div>
                {gameOverState.fresh.map((a) => (
                  <div key={a.id} className="text-[13px] text-slate-100">
                    ★ <span className="font-bold">{a.name}</span>
                    <span className="text-slate-400"> · {a.desc}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={handleRestart}
                className="cursor-pointer rounded-full border-2 border-[#fff3b0] bg-gradient-to-r from-[#ffbe0b] to-[#fb5607] px-8 py-3.5 text-sm font-extrabold tracking-[2px] text-[#160900] shadow-[0_0_24px_rgba(255,190,11,0.7)] transition-transform duration-150 hover:-translate-y-0.5 hover:scale-105 hover:shadow-[0_0_34px_rgba(255,190,11,0.95)] active:scale-95"
              >
                INSERT COIN · 再玩一次（{mode === 'mission' ? '任務模式' : '經典模式'}）
              </button>
              <button
                type="button"
                onClick={() => {
                  setGameOverState({ active: false, finalScore: 0, isNewRecord: false });
                  setMenuOpen(true);
                }}
                className="cursor-pointer rounded-full border border-white/30 px-5 py-2 text-xs font-bold text-slate-200 hover:border-[#00f5d4] hover:text-[#00f5d4]"
              >
                換檯面／模式
              </button>
              <button
                type="button"
                onClick={() => setRecordsOpen(true)}
                className="cursor-pointer text-xs font-bold text-[#ffe066] underline-offset-2 hover:underline"
              >
                看成就與紀錄
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
