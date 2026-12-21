import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gamePause } from '../pauseControl';
import { ArcadeAudio } from './audio';
import { Simulation } from './sim/Simulation';
import { Rules, type RulesStatus, type GameMode, type GameStats } from './rules/Rules';
import { TableRenderer } from './render/TableRenderer';
import { TABLES } from './tables';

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
}

export interface EngineController {
  setLeftFlipper(pressed: boolean): void;
  setRightFlipper(pressed: boolean): void;
  setPlungerDown(down: boolean): void;
  setMuted(muted: boolean): void;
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
    onSound: (n) => audio.play(n)
  }, def.id);
  const sim = new Simulation(def, rules);
  rules.attach(sim);

  const w0 = mountEl.clientWidth || window.innerWidth;
  const h0 = mountEl.clientHeight || window.innerHeight;
  const camera = new THREE.PerspectiveCamera(43, w0 / h0, 0.1, 120);
  const baseCam = new THREE.Vector3(0, 23, 19.8);
  const lookAt = new THREE.Vector3(0, -0.4, 0.3);
  camera.position.copy(baseCam);
  camera.lookAt(lookAt);

  const renderer = new THREE.WebGLRenderer({ antialias: !lowQ, powerPreference: 'high-performance' });
  renderer.setSize(w0, h0);
  renderer.setPixelRatio(lowQ ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = !lowQ;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  mountEl.appendChild(renderer.domElement);

  const view = new TableRenderer(def, sim, renderer, lowQ);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  view.scene.environment = env;
  pmrem.dispose();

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
      if (!sim.keys.left) audio.playFlipper();
      sim.setFlipper('left', true);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      if (!sim.keys.right) audio.playFlipper();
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
  const resize = () => {
    const w = mountEl.clientWidth || window.innerWidth;
    const h = mountEl.clientHeight || window.innerHeight;
    const aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    const zoom = aspect < 0.9 ? 0.9 / aspect : 1;
    baseCam.set(0, 23 * zoom, 19.8 * zoom);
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
      if (fx.kind === 'sound' && fx.name) audio.play(fx.name);
      else view.handleFx(fx);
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

  const tick = () => {
    if (disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!gamePause.isPaused()) update(dt);
    renderer.render(view.scene, camera);
    if (lowQ) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  };
  if (lowQ) tick();
  else frameId = requestAnimationFrame(tick);

  if (import.meta.env.VITE_TEST === '1') {
    (window as unknown as Record<string, unknown>).__pin = { sim, rules };
  }

  return {
    setLeftFlipper(p) {
      audio.ensure();
      if (gameOver) return;
      if (p && !sim.keys.left) audio.playFlipper();
      sim.setFlipper('left', p);
    },
    setRightFlipper(p) {
      audio.ensure();
      if (gameOver) return;
      if (p && !sim.keys.right) audio.playFlipper();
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
