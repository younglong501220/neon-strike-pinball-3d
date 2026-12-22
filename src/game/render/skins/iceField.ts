import * as THREE from 'three';
import type { TableDef } from '../../tables/types';
import { FLOOR } from '../playfield';
import { artCanvases, canvasTex, foggy, ground, hdr, makeRnd, neon, paintCommon, particles, pool, rgbOf, scatter, speckle, wash, xform, type Skin, type SkinArt } from './kit';

// 極光冰原：結冰的湖面映著極光，四周是冰山和飄雪。

const L = 0x2ff0c0;
const R = 0x9c6bff;
const ICE = 0xb8e8ff;

function art(def: TableDef, width: number): SkinArt {
  const { base, glow, b, g } = artCanvases(width);
  const rnd = makeRnd(1499);
  const { x0: X0, z0: Z0, w: W, d: D } = FLOOR;
  const H = -1.5;
  wash(b, Z0, Z0 + D, [[0, '#050d26'], [0.25, '#0a2044'], [0.44, '#1a4468'], [0.46, '#123a5c'], [0.7, '#0a2342'], [1, '#061528']]);
  for (let i = 0; i < 220; i++) {
    g.fillStyle = `rgba(220,240,255,${0.15 + rnd() * 0.5})`;
    g.fillRect(X0 + rnd() * W, Z0 + rnd() * 9, 0.02 + rnd() * 0.02, 0.02 + rnd() * 0.02);
  }
  // 極光簾幕：一條條直的光，下緣最亮
  for (const [z0, amp, c, a, ph] of [[-8.6, 0.8, rgbOf(L), 0.15, 0.2], [-6.3, 1.0, '80,220,255', 0.1, 2.1], [-4.4, 0.7, rgbOf(R), 0.14, 4.0]] as const) {
    for (let x = X0; x < X0 + W; x += 0.055) {
      const z = z0 + Math.sin(x * 0.75 + ph) * amp + Math.sin(x * 1.9 + ph * 2) * amp * 0.3;
      const h = 2.3 + Math.sin(x * 2.7 + ph) * 0.7 + Math.sin(x * 11 + ph) * 0.35;
      const gr = g.createLinearGradient(0, z - h, 0, z);
      gr.addColorStop(0, `rgba(${c},0)`);
      gr.addColorStop(0.85, `rgba(${c},${a * (0.8 + 0.4 * Math.sin(x * 23))})`);
      gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr;
      g.fillRect(x, z - h, 0.058, h);
    }
  }
  // 雪山
  for (let layer = 0; layer < 2; layer++) {
    let x = X0 - 0.8;
    while (x < X0 + W) {
      const w = 1.9 + rnd() * 1.9;
      const h = (layer ? 1.2 : 2.3) + rnd() * 1.5;
      const px = x + w * (0.4 + rnd() * 0.2);
      b.fillStyle = layer ? '#1c4a70' : '#143456';
      b.beginPath();
      b.moveTo(x, H);
      b.lineTo(px, H - h);
      b.lineTo(x + w, H);
      b.fill();
      b.fillStyle = layer ? 'rgba(210,236,255,0.62)' : 'rgba(150,196,230,0.42)';
      b.beginPath();
      b.moveTo(px, H - h);
      b.lineTo(px - w * 0.2, H - h * 0.55);
      b.lineTo(px - w * 0.08, H - h * 0.64);
      b.lineTo(px + w * 0.02, H - h * 0.45);
      b.lineTo(px + w * 0.1, H - h * 0.62);
      b.lineTo(px + w * 0.2, H - h * 0.58);
      b.fill();
      x += w * 0.68;
    }
  }
  // 冰湖：深淺塊與裂紋
  for (let i = 0; i < 70; i++) {
    const x = X0 + rnd() * W;
    const z = H + rnd() * 13;
    b.fillStyle = rnd() < 0.5 ? 'rgba(80,150,200,0.07)' : 'rgba(2,10,26,0.16)';
    b.beginPath();
    for (let q = 0; q < 6; q++) b.lineTo(x + Math.cos(q * 1.05) * (0.5 + rnd()), z + Math.sin(q * 1.05) * (0.4 + rnd() * 0.8));
    b.fill();
  }
  const crack = (x: number, z: number, a: number, n: number, w: number) => {
    b.strokeStyle = `rgba(200,236,255,${0.16 + w * 3})`;
    b.lineWidth = w;
    b.beginPath();
    b.moveTo(x, z);
    for (let i = 0; i < n; i++) {
      a += (rnd() - 0.5) * 0.7;
      x += Math.cos(a) * (0.3 + rnd() * 0.4);
      z += Math.sin(a) * (0.3 + rnd() * 0.4);
      b.lineTo(x, z);
      if (w > 0.02 && rnd() < 0.42) {
        const [sx, sz] = [x, z];
        b.stroke();
        crack(sx, sz, a + (rnd() < 0.5 ? 1 : -1) * (0.6 + rnd() * 0.5), 3, w * 0.5);
        b.strokeStyle = `rgba(200,236,255,${0.16 + w * 3})`;
        b.lineWidth = w;
        b.beginPath();
        b.moveTo(sx, sz);
      }
    }
    b.stroke();
  };
  for (let i = 0; i < 11; i++) crack(X0 + rnd() * W, H + 0.5 + rnd() * 11, rnd() * 6.28, 8, 0.045);
  for (let i = 0; i < 10; i++) pool(g, X0 + rnd() * W, H + rnd() * 10, 1.4 + rnd() * 1.6, rnd() < 0.5 ? rgbOf(L) : rgbOf(R), 0.045);
  speckle(b, rnd, H, 3800, 'rgba(230,246,255,0.08)', 'rgba(0,8,24,0.12)');
  // 大雪花
  const cx = -0.6;
  const cz = 3.1;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    neon(g, () => { g.moveTo(cx, cz); g.lineTo(cx + c * 1.8, cz + s * 1.8); }, rgbOf(ICE), 0.034, 0.5);
    for (const [d, l] of [[0.75, 0.32], [1.15, 0.42], [1.5, 0.26]]) for (const q of [-1, 1]) neon(g, () => {
      g.moveTo(cx + c * d, cz + s * d);
      g.lineTo(cx + c * d + Math.cos(a + q * 0.95) * l, cz + s * d + Math.sin(a + q * 0.95) * l);
    }, rgbOf(i % 2 ? L : R), 0.028, 0.48, 0.7);
  }
  neon(g, () => { for (let q = 0; q <= 6; q++) g.lineTo(cx + Math.cos((q / 6) * Math.PI * 2) * 0.42, cz + Math.sin((q / 6) * Math.PI * 2) * 0.42); }, rgbOf(ICE), 0.03, 0.55, 0.7);
  paintCommon(b, g, def, { left: L, right: R, accent: ICE, magnet: R, plate: 'rgba(3,12,28,0.78)', lane: '#07182e', stripe: 'rgba(156,107,255,0.16)' });
  return { base, glow };
}

export const iceFieldSkin: Skin = {
  left: L, right: R, accent: ICE, lane: 0xbfeaff, magnet: R,
  fog: 0x040d1e, hemi: [0x8ac8ff, 0x0c2040, 0.55], key: 0xeef8ff,
  lamps: [20, 34, 8], bottomLamp: 0xffa070,
  wall: 0x3a5a80, body: 0x16283e, gate: R,
  flipper: { rubber: 0xff6426, glow: 0xe84004, top: 0xd8b898, topGlow: 0xc07848 },
  drop: { color: 0x7ab8d8, glow: 0x2a90f0 },
  trail: [0.6, 1.0, 1.15], bulb: 0xc8f0ff,
  sign: [['AURORA', L], ['ICE', R]],
  // 冰面反射比較亮、比較平
  wet: { min: 0.34, max: 0.5, wobble: 0.45, tint: 0xe4f6ff },
  env: 0x081426,
  art,
  backdrop(k) {
    const ice = ground(k, -17, `
      float n1 = fbm(p * 0.11);
      col = mix(vec3(0.016, 0.05, 0.10), vec3(0.055, 0.13, 0.19), n1);
      float c1 = abs(vnoise(p * 0.24 + vnoise(p * 0.7) * 0.9) - 0.5); float c2 = abs(vnoise(p * 0.5 + 11.0) - 0.5);
      col += vec3(0.07, 0.14, 0.19) * smoothstep(0.02, 0.0, c1) + vec3(0.03, 0.07, 0.10) * smoothstep(0.018, 0.0, c2);
      float w1 = p.x * 0.10 + sin(p.y * 0.06 + uTime * 0.16) * 1.6 + fbm(p * 0.05 + uTime * 0.03) * 2.0;
      float b1 = pow(0.5 + 0.5 * sin(w1 * 2.0), 5.0); float b2 = pow(0.5 + 0.5 * sin(w1 * 2.0 + 2.1), 5.0);
      col += (vec3(0.008, 0.19, 0.13) * b1 + vec3(0.10, 0.03, 0.22) * b2) * (0.6 + 0.4 * sin(uTime * 0.4 + p.y * 0.08)) * (0.85 + uHot * 0.8);`, [32, 66]);
    // 冰山群
    const berg = foggy(k, { fogRange: [32, 66], rim: 0x2a7a9a, top: 1, side: 0.2, flat: true });
    const list: THREE.Matrix4[] = [];
    const tint: THREE.Color[] = [];
    for (let i = 0; i < 88; i++) {
      const s = i % 2 ? -1 : 1;
      const x = s * (9.5 + k.rnd() * 26);
      const z = -46 + k.rnd() * 62;
      const n = 2 + Math.floor(k.rnd() * 4);
      for (let j = 0; j < n; j++) {
        const h = 2 + k.rnd() * k.rnd() * 11;
        const w = 0.9 + k.rnd() * 1.4 + h * 0.08;
        list.push(xform([x + (k.rnd() - 0.5) * 3, -17.4 + h * 0.5, z + (k.rnd() - 0.5) * 3], [(k.rnd() - 0.5) * 0.35, k.rnd() * 6, (k.rnd() - 0.5) * 0.35], [w, h, w]));
        tint.push(new THREE.Color([0x8fd4ff, 0xc0e8ff, 0x7ab8f0, 0xa0b0ff][Math.floor(k.rnd() * 4)]).multiplyScalar(0.09 + k.rnd() * 0.13));
      }
    }
    scatter(k, new THREE.CylinderGeometry(0.28, 1, 1, 6), berg, list, tint);
    const snow = particles(k, { count: 420, box: [28, -17, 12, -38, 17], hole: 7.2, rise: -1.5, sway: 0.7, size: [0.1, 0.26], colors: [0xffffff, 0xd0ecff], gain: 0.55 });
    // 拱門角落：會透光的水晶叢
    const mats = [L, R, 0x6fc8ff].map((c) => new THREE.MeshStandardMaterial({ color: hdr(c, 0.6), emissive: c, emissiveIntensity: 0.42, roughness: 0.12, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.88 }));
    const rock = new THREE.MeshStandardMaterial({ color: 0xd8ecff, emissive: 0x3a5a80, emissiveIntensity: 0.2, roughness: 0.9 });
    for (const s of [-1, 1]) for (const [x, z, h] of [[5.5, -11.6, 2.5], [6.3, -10.1, 1.5], [4.3, -12.5, 1.6]] as const) {
      k.batch.add(rock, new THREE.SphereGeometry(0.85, 14, 8), xform([s * x, 0, z], [0, 0, 0], [1, 0.32, 1]));
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + x;
        const l = i ? h * (0.45 + k.rnd() * 0.35) : h;
        const t: [number, number, number] = i ? [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45] : [0, 0, 0];
        const o = i ? 0.34 : 0;
        const g = new THREE.CylinderGeometry(0.17, 0.2, l * 0.75, 6);
        g.translate(0, l * 0.375, 0);
        const c = new THREE.ConeGeometry(0.17, l * 0.25, 6);
        c.translate(0, l * 0.875, 0);
        for (const q of [g, c]) k.batch.add(mats[(i + (s > 0 ? 1 : 0)) % 3], q, xform([s * x + Math.cos(a) * o, 0.1, z + Math.sin(a) * o], t));
      }
    }
    return ({ t, hot }) => {
      ice.uniforms.uTime.value = t;
      ice.uniforms.uHot.value = hot ? 1 : 0;
      snow.uniforms.uTime.value = t;
    };
  },
  bumper(k, b, i, group, rims) {
    // 冰晶叢：中間一根、周圍六根
    const tex = k.own(canvasTex(128, 64, (x) => {
      const gr = x.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, '#fff');
      gr.addColorStop(1, '#555');
      x.fillStyle = gr;
      x.fillRect(0, 0, 128, 64);
    }));
    const body = new THREE.MeshStandardMaterial({ color: hdr(b.neon, 0.4), emissive: b.neon, emissiveMap: tex, emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.15, flatShading: true, transparent: true, opacity: 0.94 });
    const add = (r: number, h: number, x: number, z: number, tx: number, tz: number) => {
      const g = new THREE.Group();
      const a = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, h * 0.72, 6), body);
      a.position.y = h * 0.36;
      a.castShadow = true;
      const c = new THREE.Mesh(new THREE.ConeGeometry(r * 0.92, h * 0.3, 6), body);
      c.position.y = h * 0.87;
      g.add(a, c);
      g.position.set(x, 0, z);
      g.rotation.set(tx, i, tz);
      group.add(g);
    };
    add(b.r * 0.46, 1.35, 0, 0, 0, 0);
    for (let q = 0; q < 6; q++) {
      const a = (q / 6) * Math.PI * 2 + i;
      add(b.r * 0.3, 0.8 + (q % 2) * 0.22, Math.cos(a) * b.r * 0.62, Math.sin(a) * b.r * 0.62, Math.sin(a) * 0.2, -Math.cos(a) * 0.2);
    }
    void rims;
    return { body, cap: null, skirtY: 0.3, idle: 0.42 };
  }
};
