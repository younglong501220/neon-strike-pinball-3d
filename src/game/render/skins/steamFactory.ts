import * as THREE from 'three';
import type { TableDef } from '../../tables/types';
import { FLOOR } from '../playfield';
import { artCanvases, at, canvasTex, capDisc, foggy, ground, hdr, makeRnd, neon, NOISE, paintCommon, particles, pool, rgbOf, scatter, speckle, torus, wash, xform, type SceneKit, type Skin, type SkinArt } from './kit';

// 蒸汽工廠：銅板檯面，機台架在巨大齒輪和熔爐上方，煙囪一直冒蒸汽。

const L = 0xff9a26;
const R = 0x2fd8c4;
const BRASS = 0xffd060;

function gearPath(ctx: CanvasRenderingContext2D, x: number, z: number, r: number, n: number, rot = 0) {
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const s = (Math.PI * 2) / n;
    for (const [d, q] of [[0, 1], [0.14, 1.14], [0.36, 1.14], [0.5, 1]]) {
      const px = x + Math.cos(a + d * s) * r * q;
      const pz = z + Math.sin(a + d * s) * r * q;
      if (i === 0 && d === 0) ctx.moveTo(px, pz);
      else ctx.lineTo(px, pz);
    }
  }
  ctx.closePath();
}

function art(def: TableDef, width: number): SkinArt {
  const { base, glow, b, g } = artCanvases(width);
  const rnd = makeRnd(1851);
  const { x0: X0, z0: Z0, w: W, d: D } = FLOOR;
  wash(b, Z0, Z0 + D, [[0, '#3c2412'], [0.3, '#4a2c14'], [0.5, '#2e1c0e'], [0.8, '#1d130a'], [1, '#120c07']]);
  // 鉚接銅板：每塊深淺不同
  for (let j = 0; j < 13; j++) for (let i = 0; i < 6; i++) {
    const x = X0 + i * 2.1 + (j % 2) * -1.05;
    const z = Z0 + j * 1.88;
    const v = rnd();
    const dark = 1 - j * 0.05;
    const gr = b.createLinearGradient(x, z, x + 2.1, z + 1.88);
    gr.addColorStop(0, `rgba(${(104 + v * 40) * dark},${(62 + v * 26) * dark},${(28 + v * 14) * dark},0.7)`);
    gr.addColorStop(1, `rgba(${(52 + v * 20) * dark},${(32 + v * 12) * dark},${(16 + v * 8) * dark},0.7)`);
    b.fillStyle = gr;
    b.fillRect(x + 0.03, z + 0.03, 2.04, 1.82);
    b.strokeStyle = 'rgba(0,0,0,0.5)';
    b.lineWidth = 0.05;
    b.strokeRect(x, z, 2.1, 1.88);
    b.fillStyle = 'rgba(236,180,100,0.34)';
    for (const [px, pz] of [[0.16, 0.16], [1.94, 0.16], [0.16, 1.72], [1.94, 1.72], [1.05, 0.16], [1.05, 1.72]]) {
      b.beginPath();
      b.arc(x + px, z + pz, 0.045, 0, 7);
      b.fill();
    }
    // 銅綠
    if (rnd() < 0.3) pool(b, x + rnd() * 2, z + rnd() * 1.8, 0.4 + rnd() * 0.5, '60,130,110', 0.16);
  }
  // 大齒輪組
  const gear = (x: number, z: number, r: number, n: number, c: string, rot: number, a: number) => {
    const gr = b.createRadialGradient(x - r * 0.3, z - r * 0.3, r * 0.1, x, z, r * 1.15);
    gr.addColorStop(0, `rgba(190,130,60,${a})`);
    gr.addColorStop(1, `rgba(78,46,18,${a})`);
    b.fillStyle = gr;
    b.beginPath();
    gearPath(b, x, z, r, n, rot);
    b.fill();
    b.strokeStyle = 'rgba(20,10,4,0.7)';
    b.lineWidth = 0.05;
    b.stroke();
    b.fillStyle = 'rgba(20,12,6,0.9)';
    for (let q = 0; q < 6; q++) {
      const t = rot + (q / 6) * Math.PI * 2;
      b.beginPath();
      b.ellipse(x + Math.cos(t) * r * 0.58, z + Math.sin(t) * r * 0.58, r * 0.2, r * 0.15, t, 0, 7);
      b.fill();
    }
    b.beginPath();
    b.arc(x, z, r * 0.2, 0, 7);
    b.fill();
    neon(g, () => gearPath(g, x, z, r, n, rot), c, 0.022, 0.3, 0.7);
    neon(g, () => g.arc(x, z, r * 0.24, 0, 7), c, 0.03, 0.5, 0.7);
  };
  gear(-3.7, -7.7, 1.75, 16, rgbOf(L), 0.1, 0.85);
  gear(0.0, -6.5, 2.15, 20, rgbOf(BRASS), 0, 0.85);
  gear(3.1, -8.4, 1.35, 13, rgbOf(R), 0.2, 0.85);
  gear(3.4, -4.3, 1.1, 11, rgbOf(L), 0, 0.8);
  gear(-3.6, -3.9, 1.0, 10, rgbOf(R), 0.12, 0.8);
  // 管線：亮的蒸汽管
  const pipe = (pts: Array<[number, number]>, c: string) => {
    b.lineJoin = 'round';
    b.lineCap = 'round';
    for (const [w, col] of [[0.34, '#160d06'], [0.26, '#8a5a28'], [0.09, '#d8a058']] as const) {
      b.strokeStyle = col;
      b.lineWidth = w;
      b.beginPath();
      pts.forEach(([x, z]) => b.lineTo(x, z));
      b.stroke();
    }
    neon(g, () => pts.forEach(([x, z]) => g.lineTo(x, z)), c, 0.028, 0.34, 0.8);
    for (const [x, z] of pts.slice(1, -1)) {
      b.fillStyle = '#b07838';
      b.beginPath();
      b.arc(x, z, 0.24, 0, 7);
      b.fill();
    }
  };
  pipe([[X0, 0.5], [-3.9, 0.5], [-3.9, 3.2], [-5.4, 3.2], [-5.4, 7.6]], rgbOf(L));
  pipe([[4.6, 2.2], [2.9, 2.2], [2.9, 4.0], [4.0, 4.0], [4.0, 7.6]], rgbOf(R));
  speckle(b, rnd, Z0, 5200, 'rgba(255,210,150,0.05)', 'rgba(0,0,0,0.16)');
  // 中央壓力表
  const cx = -0.6;
  const cz = 3.0;
  b.fillStyle = '#6b4318';
  b.beginPath();
  b.arc(cx, cz, 1.98, 0, 7);
  b.fill();
  b.fillStyle = '#0e0a07';
  b.beginPath();
  b.arc(cx, cz, 1.78, 0, 7);
  b.fill();
  for (let i = 0; i <= 30; i++) {
    const a = Math.PI * 0.75 + (i / 30) * Math.PI * 1.5;
    const c = i > 23 ? '255,70,40' : i > 15 ? rgbOf(L) : rgbOf(R);
    const r = i % 5 ? 1.5 : 1.36;
    neon(g, () => { g.moveTo(cx + Math.cos(a) * r, cz + Math.sin(a) * r); g.lineTo(cx + Math.cos(a) * 1.65, cz + Math.sin(a) * 1.65); }, c, 0.03, i % 5 ? 0.42 : 0.7, 0.5);
  }
  neon(g, () => { g.moveTo(cx - 0.2, cz + 0.16); g.lineTo(cx + 0.98, cz - 0.8); }, '255,90,50', 0.045, 0.7, 0.7);
  neon(g, () => g.arc(cx, cz, 0.16, 0, 7), rgbOf(BRASS), 0.04, 0.7, 0.6);
  neon(g, () => g.arc(cx, cz, 1.88, 0, 7), rgbOf(BRASS), 0.03, 0.45, 0.7);
  // 鍋爐的火光
  for (const s of def.saucers) pool(g, s.x, s.z, 1.9, '255,110,20', 0.4);
  paintCommon(b, g, def, { left: L, right: R, accent: BRASS, magnet: R, plate: 'rgba(14,8,4,0.82)', lane: '#150d07', stripe: 'rgba(255,200,60,0.16)' });
  return { base, glow };
}

/** 立體齒輪（平躺，厚度往上） */
function gearGeo(r: number, n: number, depth: number, holes = 5): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const s = (Math.PI * 2) / n;
    for (const [d, q] of [[0, 1], [0.14, 1.15], [0.36, 1.15], [0.5, 1]]) {
      const x = Math.cos(a + d * s) * r * q;
      const y = Math.sin(a + d * s) * r * q;
      if (i === 0 && d === 0) sh.moveTo(x, y);
      else sh.lineTo(x, y);
    }
  }
  sh.closePath();
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * Math.PI * 2;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, r * 0.2, 0, Math.PI * 2, true);
    sh.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);
  return g;
}

/** 往上飄散的蒸汽 */
function steam(k: SceneKit, vents: Array<[number, number, number, number]>, per: number) {
  const n = vents.length * per;
  const pos = new Float32Array(n * 3);
  const par = new Float32Array(n * 3);
  vents.forEach(([x, y, z, s], v) => {
    for (let i = 0; i < per; i++) {
      pos.set([x, y, z], (v * per + i) * 3);
      par.set([i / per + k.rnd() * 0.08, s, k.rnd() * 6.28], (v * per + i) * 3);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aPar', new THREE.BufferAttribute(par, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 800 } },
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aPar; uniform float uTime; uniform float uScale; varying float vA; varying float vR;
      void main(){ float f = fract(aPar.x + uTime * 0.13); vec3 p = position; p.y += f * 9.0 * aPar.y; p.x += sin(f * 4.0 + aPar.z) * f * 1.4 + f * 1.1; p.z += cos(f * 3.0 + aPar.z) * f;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); vA = smoothstep(0.0, 0.12, f) * (1.0 - f) * 0.3; vR = aPar.z;
        gl_PointSize = clamp((0.9 + f * 4.2) * aPar.y * uScale / -mv.z, 1.0, 220.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; varying float vR; ${NOISE}
      void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; float n = vnoise(q * 5.0 + vR * 9.0); float a = smoothstep(1.0, 0.15, d + n * 0.35) * vA; gl_FragColor = vec4(vec3(0.34, 0.27, 0.22), a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.onBeforeRender = (r) => {
    mat.uniforms.uScale.value = (r.getRenderTarget()?.height ?? r.domElement.height) * 1.25;
  };
  k.scene.add(pts);
  return mat;
}

export const steamFactorySkin: Skin = {
  left: L, right: R, accent: BRASS, lane: 0xffc070, magnet: R,
  fog: 0x0e0704, hemi: [0xffc890, 0x20100a, 0.45], key: 0xfff0dc,
  lamps: [20, 20, 9], bottomLamp: 0xff6a20,
  wall: 0x7a4e26, body: 0x24160c, gate: R,
  flipper: { rubber: 0xff3a1c, glow: 0xd81e04, top: 0xd8b080, topGlow: 0xc07030 },
  drop: { color: 0x3aa89a, glow: 0x0cb8a0 },
  trail: [1.1, 0.85, 0.5], bulb: 0xffc870,
  sign: [['STEAM', L], ['FACTORY', R]],
  wet: { min: 0.12, max: 0.24, wobble: 0.7, tint: 0xffe8cc },
  env: 0x0e0805,
  art,
  backdrop(k) {
    const floor = ground(k, -19, `
      vec2 q = abs(fract(p / 6.0) - 0.5) * 2.0;
      float seam = smoothstep(0.95, 1.0, max(q.x, q.y));
      float n1 = fbm(p * 0.4);
      col = vec3(0.045, 0.026, 0.014) * (0.5 + n1) * (1.0 - seam * 0.7);
      float h = hash21(floor(p / 6.0) + 2.0);
      float d1 = max(q.x, q.y);
      float vent = step(0.72, h) * (1.0 - smoothstep(0.5, 0.58, d1));
      float bars = 0.35 + 0.65 * step(0.4, fract(p.y * 1.3));
      col += vec3(0.5, 0.11, 0.015) * vent * bars * (0.55 + 0.3 * sin(uTime * 3.0 + h * 40.0) + uHot * 0.4);
      col += vec3(0.16, 0.04, 0.008) * step(0.72, h) * (1.0 - d1) ;`, [32, 66]);
    // 一層一層咬合的大齒輪
    const metal = foggy(k, { fogRange: [32, 66], rim: 0x5a3010, top: 1, side: 0.25, glow: 'col *= 0.72 + 0.5 * vnoise(vL.xz * 3.0); col += vec3(0.28, 0.06, 0.01) * exp(-(vWp.y + 19.0) * 0.28) * (1.0 - up);' });
    const gears: Array<{ m: THREE.Mesh; v: number }> = [];
    const shapes = [gearGeo(1, 22, 0.16, 6), gearGeo(1, 16, 0.18, 5), gearGeo(1, 12, 0.22, 4)];
    const cols = [0xb87a34, 0x8a5a2c, 0x5a7a70, 0xc8944a].map((c) => {
      const m = metal.clone();
      m.uniforms.uFog.value = k.fog;
      m.fragmentShader = metal.fragmentShader.replace('vec3 col = vC *', `vec3 col = vec3(${new THREE.Color(c).multiplyScalar(0.27).toArray().map((v) => v.toFixed(4)).join(', ')}) *`);
      return m;
    });
    for (const s of [-1, 1]) for (const [x, y, z, r, t, v] of [
      [13, -9, 2, 5.2, 0, 1], [21.4, -10, 3.4, 3.2, 1, -1.62], [12.4, -11.5, -9.4, 4.4, 1, -1.2], [20.5, -8, -7.6, 3.9, 0, 1.33], [10.6, -7.6, 10.6, 3.0, 2, -1.7],
      [16, -13, -20, 6, 0, 0.85], [26, -12, -17, 4, 1, -1.3], [18.2, -14, 11.5, 4.6, 1, 1.1], [9.8, -14, -28, 4.2, 2, -1.2]
    ] as const) {
      const m = new THREE.Mesh(shapes[t], cols[(gears.length + t) % 4]);
      m.position.set(s * x, y, z);
      m.scale.set(r, r * 1.3, r);
      k.scene.add(m);
      gears.push({ m, v: v * s * 0.16 });
      k.batch.add(cols[(gears.length + 1) % 4], new THREE.CylinderGeometry(r * 0.17, r * 0.17, 1.6, 14), at(s * x, y + 0.4, z));
      k.batch.add(cols[1], new THREE.CylinderGeometry(r * 0.09, r * 0.09, 19 + y, 8), at(s * x, (y - 19) / 2, z));
    }
    // 煙囪與橫管
    const vents: Array<[number, number, number, number]> = [];
    const stacks: THREE.Matrix4[] = [];
    for (const [x, z, h] of [[-10.5, -15, 12], [10.8, -17, 13], [-22, -13, 14], [23, 7, 11], [-10.8, 7.5, 9.5], [-25, 6, 12]] as const) {
      stacks.push(xform([x, -19 + h / 2, z], [0, 0, 0], [1.1, h, 1.1]), xform([x, -19 + h, z], [0, 0, 0], [1.35, 0.6, 1.35]), xform([x, -19 + h * 0.6, z], [0, 0, 0], [1.22, 0.3, 1.22]));
      vents.push([x, -18.6 + h, z, 1]);
    }
    for (const [y, z] of [[-12, -4.5], [-14.5, 5], [-11, -23]]) for (const s of [-1, 1]) stacks.push(xform([s * 20, y, z], [0, 0, Math.PI / 2], [0.42, 28, 0.42]));
    scatter(k, new THREE.CylinderGeometry(1, 1.12, 1, 18), metal, stacks, stacks.map(() => new THREE.Color([0x9a6230, 0x6a4420, 0x4a6a62][Math.floor(k.rnd() * 3)]).multiplyScalar(0.22)));
    // 拱門角落：小鍋爐、管子、壓力表
    const copper = new THREE.MeshStandardMaterial({ color: 0xc87a3a, roughness: 0.32, metalness: 0.85 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xe0b050, roughness: 0.28, metalness: 0.9 });
    const fire = new THREE.MeshBasicMaterial({ color: hdr(0xff7a1c, 1.6) });
    const dial = new THREE.MeshBasicMaterial({ color: hdr(R, 1.1) });
    for (const s of [-1, 1]) {
      k.batch.add(copper, new THREE.CylinderGeometry(0.72, 0.78, 1.7, 24), at(s * 5.45, 0.85, -11.6), true);
      k.batch.add(copper, new THREE.SphereGeometry(0.72, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), at(s * 5.45, 1.7, -11.6), true);
      for (const y of [0.3, 1.45]) k.batch.add(brass, new THREE.TorusGeometry(0.77, 0.05, 6, 28), xform([s * 5.45, y, -11.6], [Math.PI / 2, 0, 0]));
      k.batch.add(fire, new THREE.BoxGeometry(0.5, 0.3, 0.1), at(s * 5.45, 0.62, -10.86));
      k.batch.add(brass, new THREE.CylinderGeometry(0.16, 0.16, 2.6, 12), at(s * 5.45, 2.0, -12.45));
      k.batch.add(copper, new THREE.CylinderGeometry(0.2, 0.2, 1.7, 12), at(s * 6.4, 0.85, -10.2), true);
      k.batch.add(brass, new THREE.CylinderGeometry(0.27, 0.27, 0.18, 14), at(s * 6.4, 1.75, -10.2));
      k.batch.add(copper, new THREE.CylinderGeometry(0.34, 0.38, 1.3, 16), at(s * 4.25, 0.65, -12.5), true);
      k.batch.add(brass, new THREE.CylinderGeometry(0.3, 0.3, 0.1, 20), xform([s * 4.25, 1.55, -12.4], [Math.PI / 2 - 0.5, 0, 0]));
      k.batch.add(dial, new THREE.CircleGeometry(0.23, 20), xform([s * 4.25, 1.585, -12.33], [-0.5, 0, 0]));
      vents.push([s * 5.45, 3.2, -12.45, 0.42], [s * 6.4, 1.8, -10.2, 0.28]);
    }
    const puffs = steam(k, vents, 13);
    const sparks = particles(k, { count: 110, box: [26, -19, -2, -34, 14], hole: 7.6, rise: 2.2, sway: 0.4, size: [0.07, 0.18], colors: [0xffa040, 0xff6a20], gain: 1.2, twinkle: 0.7 });
    return ({ t, dt, hot }) => {
      floor.uniforms.uTime.value = t;
      floor.uniforms.uHot.value = hot ? 1 : 0;
      puffs.uniforms.uTime.value = t;
      sparks.uniforms.uTime.value = t;
      for (const w of gears) w.m.rotation.y += dt * w.v * (hot ? 3 : 1);
    };
  },
  bumper(k, b, i, group, rims) {
    // 齒輪：爐身有火光窗，上面的齒輪一直轉
    const tex = k.own(canvasTex(256, 64, (x) => {
      x.fillStyle = '#141414';
      x.fillRect(0, 0, 256, 64);
      for (let q = 0; q < 12; q++) {
        x.fillStyle = '#fff';
        x.beginPath();
        x.roundRect(q * 21.3 + 5, 14, 11, 36, 5);
        x.fill();
      }
    }));
    const body = new THREE.MeshStandardMaterial({ color: 0x8a5a2a, emissive: b.neon, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.6 });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.82, b.r * 0.92, 0.72, 28, 1, true), body);
    drum.position.y = 0.37;
    drum.castShadow = true;
    group.add(drum);
    const spin = new THREE.Group();
    const gear = new THREE.Mesh(gearGeo(b.r * 0.98, 12, 0.2, 0), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xd8a048 : 0xb87034, roughness: 0.28, metalness: 0.9 }));
    gear.castShadow = true;
    spin.add(gear);
    const icon = capDisc(k, group, b.r * 0.74, 0.985, canvasTex(256, 256, (x) => {
      x.fillStyle = '#0e0a08';
      x.fillRect(0, 0, 256, 256);
      x.translate(128, 128);
      x.fillStyle = '#fff';
      for (let q = 0; q < 6; q++) {
        x.rotate(Math.PI / 3);
        x.beginPath();
        x.moveTo(-8, -34);
        x.lineTo(-26, -112);
        x.lineTo(26, -112);
        x.lineTo(8, -34);
        x.fill();
      }
      x.beginPath();
      x.arc(0, 0, 26, 0, 7);
      x.fill();
    }), hdr(b.neon, 1));
    // 圖案跟著齒輪轉
    const disc = group.children[group.children.length - 1];
    disc.position.y = 0.21;
    spin.add(disc);
    spin.position.y = 0.78;
    group.add(spin);
    torus(group, rims, b.r * 0.76, 0.035, 1.0);
    return { body, cap: icon, spin, skirtY: 0.3 };
  }
};
