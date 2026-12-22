import * as THREE from 'three';
import { gamePause } from '../pauseControl';
import { ArcadeAudio } from './audio';
import { Simulation } from './sim/Simulation';
import { Rules, type RulesStatus, type GameMode, type GameStats } from './rules/Rules';
import { createView, hasNewLook, loadLook, saveLook, type Look } from './render/createView';
import { TABLES } from './tables';
import { autoStartLevel, defaultAutoLevel, levelSettings, loadQualityPref, saveAutoLevel, saveQualityPref, type QualityLevel, type QualityPref } from './quality';

// 把物理、規則、畫面、聲音、鍵盤接在一起。React 只透過 callbacks 拿資料。

export interface EngineCallbacks {
  onScore(score: number, animate: boolean): void;
  onHighScore(hi: number): void;
  onBall(ball: number, total: number): void;
  onCharge(ratio: number): void;
  onBanner(text: string | null, kind: 'info' | 'big'): void;
  onStatus(st: RulesStatus): void;
  onGameOver(active: boolean, finalScore: number, isNewRecord: boolean, stats?: GameStats): void;
  onContextLost?(lost: boolean): void;
  /** 畫質改變（autoDropped：自動模式因為太卡而降低） */
  onQuality?(level: QualityLevel, autoDropped: boolean): void;
}

/** 畫面四周被介面蓋住的寬度（px），鏡頭只對準沒被蓋住的地方 */
export interface ViewInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface EngineController {
  setLeftFlipper(pressed: boolean): void;
  setRightFlipper(pressed: boolean): void;
  setPlungerDown(down: boolean): void;
  setMuted(muted: boolean): void;
  setInsets(insets: ViewInsets): void;
  setQuality(pref: QualityPref): void;
  /** 新版／原版外觀，遊戲進行中也能切換 */
  setLook(look: Look): void;
  /** 開始一局（選好模式後） */
  start(mode: GameMode): void;
  restart(): void;
  dispose(): void;
}

export const SAVE_PREFIX = 'neon-strike-3d-save-v1:';

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function createEngine(mountEl: HTMLElement, tableId: string, cb: EngineCallbacks): EngineController {
  const def = TABLES.find((t) => t.id === tableId) ?? TABLES[0];
  const lowQ = detectSoftwareWebGL();
  let qualityPref: QualityPref = loadQualityPref();
  let look: Look = loadLook(def.id);
  const autoScope = () => (look === 'new' && hasNewLook(def.id) ? `:${def.id}-new` : '');
  let level: QualityLevel = lowQ ? 'low' : qualityPref === 'auto' ? autoStartLevel(autoScope()) : qualityPref;
  let insets: ViewInsets = { top: 0, bottom: 0, left: 0, right: 0 };
  const audio = new ArcadeAudio();
  let mode: GameMode = 'mission';
  const hiKey = () => SAVE_PREFIX + 'hi-' + def.id + '-' + mode;
  const readHi = () => {
    try {
      return parseInt(localStorage.getItem(hiKey()) || '0', 10) || 0;
    } catch {
      return 0;
    }
  };
  let hi = readHi();
  cb.onHighScore(hi);

  // 還沒選模式前不開始
  let gameOver = true;
  let view!: ReturnType<typeof createView>;
  const rules = new Rules({
    onScore: (s, animate) => {
      cb.onScore(s, animate);
      if (s > hi) {
        hi = s;
        cb.onHighScore(hi);
      }
    },
    onBanner: (text, kind) => cb.onBanner(text, kind ?? 'info'),
    onBall: (b, total) => cb.onBall(b, total),
    onGameOver: (score, stats) => {
      gameOver = true;
      let rec = false;
      try {
        const saved = readHi();
        if (score > saved) {
          localStorage.setItem(hiKey(), String(score));
          rec = score > 0;
        }
      } catch {
        // 無法存檔時略過
      }
      cb.onGameOver(true, score, rec, stats);
    },
    onSound: (n) => {
      audio.play(n);
      view?.cue(n);
    }
  }, def);
  const sim = new Simulation(def, rules);
  rules.attach(sim);

  const w0 = mountEl.clientWidth || window.innerWidth;
  const h0 = mountEl.clientHeight || window.innerHeight;
  const camera = new THREE.PerspectiveCamera(43, w0 / h0, 0.1, 120);
  const baseCam = new THREE.Vector3(0, 23, 19.8);
  const lookAt = new THREE.Vector3(0, -0.4, 0.3);
  const defaultDir = baseCam.clone().sub(lookAt).normalize();
  const flatDir = new THREE.Vector3(0, Math.sin((40 * Math.PI) / 180), Math.cos((40 * Math.PI) / 180));
  const viewDir = defaultDir.clone();
  camera.position.copy(baseCam);
  camera.lookAt(lookAt);

  const renderer = new THREE.WebGLRenderer({ antialias: !lowQ, powerPreference: 'high-performance' });
  renderer.setSize(w0, h0);
  renderer.setPixelRatio(levelSettings(level).pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = levelSettings(level).shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  mountEl.appendChild(renderer.domElement);

  let env: THREE.Texture;
  const mountView = () => {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    view = createView(def, sim, renderer, lowQ, look);
    view.setLevel(level);
    env = view.createEnvironment(renderer);
    view.scene.environment = env;
    audio.setKit(look === 'new' && hasNewLook(def.id) ? def.id : null);
  };
  mountView();

  const startGame = (m: GameMode) => {
    audio.ensure();
    mode = m;
    hi = readHi();
    cb.onHighScore(hi);
    gameOver = false;
    cb.onGameOver(false, 0, false);
    rules.startGame(m);
  };

  // ---------------------------------------------------------------- 操作
  const keyDown = (e: KeyboardEvent) => {
    audio.ensure();
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(e.code)) e.preventDefault();
    if (gameOver || e.repeat) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      if (!sim.keys.left) audio.playFlipper(-0.45);
      sim.setFlipper('left', true);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      if (!sim.keys.right) audio.playFlipper(0.45);
      sim.setFlipper('right', true);
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') {
      sim.setPlunger(true);
    }
  };
  const keyUp = (e: KeyboardEvent) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') sim.setFlipper('left', false);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') sim.setFlipper('right', false);
    else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') sim.setPlunger(false);
  };
  const blur = () => {
    sim.setFlipper('left', false);
    sim.setFlipper('right', false);
    sim.charging = false;
    sim.plungerCharge = 0;
  };
  // 檯面（含機台邊框和後方招牌）的角點，用來算鏡頭要拉多遠
  const fitPts: THREE.Vector3[] = [];
  for (const x of [-6.9, 6.9]) for (const z of [-13.1, 12.5]) for (const y of [-0.3, 0.9]) fitPts.push(new THREE.Vector3(x, y, z));
  for (const x of [-4.5, 4.5]) fitPts.push(new THREE.Vector3(x, 3.2, -13.0));
  const fitCam = new THREE.PerspectiveCamera(43, 1, 0.1, 200);
  const tmpV = new THREE.Vector3();
  const measure = (dist: number, target: THREE.Vector3) => {
    fitCam.position.copy(target).addScaledVector(viewDir, dist);
    fitCam.lookAt(target);
    fitCam.updateMatrixWorld();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of fitPts) {
      tmpV.copy(p).project(fitCam);
      minX = Math.min(minX, tmpV.x);
      maxX = Math.max(maxX, tmpV.x);
      minY = Math.min(minY, tmpV.y);
      maxY = Math.max(maxY, tmpV.y);
    }
    return { minX, maxX, minY, maxY };
  };
  const fitCamera = (vw: number, vh: number) => {
    fitCam.aspect = vw / vh;
    fitCam.updateProjectionMatrix();
    const target = lookAt.clone();
    let dist = 30;
    for (let round = 0; round < 4; round++) {
      let lo = 8;
      let hi = 160;
      for (let i = 0; i < 26; i++) {
        const mid = (lo + hi) / 2;
        const b = measure(mid, target);
        if (b.minX >= -0.96 && b.maxX <= 0.96 && b.minY >= -0.96 && b.maxY <= 0.96) hi = mid;
        else lo = mid;
      }
      dist = hi;
      // 讓檯面上下置中：把注視點沿著檯面前後移動
      const b = measure(dist, target);
      const off = (b.minY + b.maxY) / 2;
      if (Math.abs(off) < 0.01) break;
      target.z -= off * dist * 0.35;
    }
    lookAt.copy(target);
    baseCam.copy(target).addScaledVector(viewDir, dist);
  };
  const resize = () => {
    const w = mountEl.clientWidth || window.innerWidth;
    const h = mountEl.clientHeight || window.innerHeight;
    renderer.setSize(w, h);
    view.setSize(w, h, renderer.getPixelRatio());
    const vw = Math.max(120, w - insets.left - insets.right);
    const vh = Math.max(120, h - insets.top - insets.bottom);
    lookAt.set(0, -0.4, 0.3);
    // 手機橫放（畫面矮）時鏡頭放低一點，檯面看起來比較大
    viewDir.copy(h <= 500 && vw / vh > 1.4 ? flatDir : defaultDir);
    fitCamera(vw, vh);
    camera.aspect = vw / vh;
    // 只把沒被介面蓋住的區域當成畫面中心
    camera.setViewOffset(vw, vh, -insets.left, -insets.top, w, h);
    camera.updateProjectionMatrix();
  };
  const applyQuality = (autoDropped: boolean) => {
    const st = levelSettings(level);
    renderer.setPixelRatio(st.pixelRatio);
    renderer.shadowMap.enabled = st.shadows;
    view.setLevel(level);
    resize();
    cb.onQuality?.(level, autoDropped);
  };
  const ctxLost = (e: Event) => {
    e.preventDefault();
    cb.onContextLost?.(true);
  };
  const ctxBack = () => cb.onContextLost?.(false);
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', blur);
  window.addEventListener('resize', resize);
  renderer.domElement.addEventListener('webglcontextlost', ctxLost);
  renderer.domElement.addEventListener('webglcontextrestored', ctxBack);
  resize();
  cb.onQuality?.(level, false);
  if (!lowQ) renderer.compile(view.scene, camera);

  // ---------------------------------------------------------------- 迴圈
  let last = performance.now();
  let frameId = 0;
  let disposed = false;
  let statusT = 0;
  let lastCharge = -1;

  const update = (dt: number) => {
    if (!gameOver) {
      sim.step(dt);
      rules.tick();
      rules.runDeferred();
    }
    while (sim.fx.length) {
      const fx = sim.fx.shift()!;
      if (fx.kind === 'sound' && fx.name) {
        audio.play(fx.name, Math.max(-0.6, Math.min(0.6, sim.hx / 9)));
        view.cue(fx.name);
      } else view.handleFx(fx);
    }
    const st = rules.status();
    view.update(dt, st);
    statusT += dt;
    if (statusT > 0.1) {
      statusT = 0;
      cb.onStatus(st);
    }
    const charge = Math.round(sim.plungerCharge * 50) / 50;
    if (charge !== lastCharge) {
      lastCharge = charge;
      cb.onCharge(charge);
    }
    if (view.shake > 0.001) {
      camera.position.set(baseCam.x + (Math.random() - 0.5) * view.shake, baseCam.y + (Math.random() - 0.5) * view.shake, baseCam.z + (Math.random() - 0.5) * view.shake);
      view.shake *= Math.pow(0.02, dt);
    } else {
      camera.position.copy(baseCam);
      view.shake = 0;
    }
    camera.lookAt(lookAt);
  };

  const afterDraw = (fn: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(fn, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const s = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (s === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(fn, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  };

  // 自動畫質：遊戲進行中每 3 秒看一次，平均每秒不到 42 張就降一級
  let fpsWarm = 0;
  let fpsT = 0;
  let fpsFrames = 0;
  const watchFps = (rawDt: number) => {
    if (qualityPref !== 'auto' || lowQ || level === 'low' || gameOver || gamePause.isPaused() || document.hidden || rawDt > 0.5) {
      fpsWarm = 0;
      fpsT = 0;
      fpsFrames = 0;
      return;
    }
    if (fpsWarm < 3) {
      fpsWarm += rawDt;
      return;
    }
    fpsT += rawDt;
    fpsFrames += 1;
    if (fpsT >= 3) {
      const fps = fpsFrames / fpsT;
      fpsT = 0;
      fpsFrames = 0;
      if (fps < 42) {
        level = level === 'high' ? 'medium' : 'low';
        saveAutoLevel(level, autoScope());
        fpsWarm = 0;
        applyQuality(true);
      }
    }
  };

  const tick = () => {
    if (disposed) return;
    const now = performance.now();
    const rawDt = (now - last) / 1000;
    const dt = Math.min(0.05, rawDt);
    last = now;
    watchFps(rawDt);
    if (!gamePause.isPaused()) update(dt);
    view.render(renderer, camera);
    if (lowQ) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  };
  if (lowQ) tick();
  else frameId = requestAnimationFrame(tick);

  if (import.meta.env.VITE_TEST === '1') {
    (window as unknown as Record<string, unknown>).__pin = { sim, rules, renderer, get view() { return view; } };
  }

  return {
    setLeftFlipper(p) {
      audio.ensure();
      if (gameOver) return;
      if (p && !sim.keys.left) audio.playFlipper(-0.45);
      sim.setFlipper('left', p);
    },
    setRightFlipper(p) {
      audio.ensure();
      if (gameOver) return;
      if (p && !sim.keys.right) audio.playFlipper(0.45);
      sim.setFlipper('right', p);
    },
    setPlungerDown(d) {
      audio.ensure();
      if (gameOver) return;
      sim.setPlunger(d);
    },
    setMuted(m) {
      audio.setMuted(m);
    },
    setInsets(i) {
      if (i.top === insets.top && i.bottom === insets.bottom && i.left === insets.left && i.right === insets.right) return;
      insets = { ...i };
      resize();
    },
    setQuality(p) {
      qualityPref = p;
      saveQualityPref(p);
      // 重新選自動時從預設畫質重新試
      level = lowQ ? 'low' : p === 'auto' ? defaultAutoLevel() : p;
      if (p === 'auto') saveAutoLevel(level, autoScope());
      fpsWarm = 0;
      applyQuality(false);
    },
    setLook(next) {
      saveLook(def.id, next);
      if (!hasNewLook(def.id)) return;
      look = next;
      if (qualityPref === 'auto' && !lowQ) level = autoStartLevel(autoScope());
      view.dispose();
      env.dispose();
      mountView();
      fpsWarm = 0;
      applyQuality(false);
    },
    start(m) {
      startGame(m);
    },
    restart() {
      startGame(mode);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', blur);
      window.removeEventListener('resize', resize);
      renderer.domElement.removeEventListener('webglcontextlost', ctxLost);
      renderer.domElement.removeEventListener('webglcontextrestored', ctxBack);
      view.dispose();
      env.dispose();
      renderer.dispose();
      audio.dispose();
      if (renderer.domElement.parentElement === mountEl) mountEl.removeChild(renderer.domElement);
    }
  };
}
