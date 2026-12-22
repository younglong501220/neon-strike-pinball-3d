import * as THREE from 'three';
import type { TableDef } from '../../tables/types';
import { FLOOR } from '../playfield';
import { artCanvases, at, canvasTex, foggy, ground, hdr, makeRnd, neon, NOISE, paintCommon, particles, pool, rgbOf, speckle, wash, xform, type Skin, type SkinArt } from './kit';

// 星際太空站：機台是太空站的一段，兩側伸出太陽能板，下面是一顆大行星和星雲。

const L = 0x35c4ff;
const R = 0x9a6bff;
const GOLD = 0xffc23d;

function art(def: TableDef, width: number): SkinArt {
  const { base, glow, b, g } = artCanvases(width);
  const rnd = makeRnd(311);
  const { x0: X0, z0: Z0, w: W, d: D } = FLOOR;
  wash(b, Z0, Z0 + D, [[0, '#070420'], [0.3, '#1b0f4a'], [0.5, '#141046'], [0.75, '#0a0b2c'], [1, '#05061a']]);
  // 銀河：一條斜的星雲帶
  for (let i = 0; i < 60; i++) {
    const t = rnd();
    const x = X0 + t * W;
    const z = -10.5 + t * 7 + (rnd() - 0.5) * 3.2;
    pool(g, x, z, 0.9 + rnd() * 1.9, ['110,70,255', '255,80,200', '60,150,255'][Math.floor(rnd() * 3)], 0.05 + rnd() * 0.05);
  }
  for (let i = 0; i < 620; i++) {
    const x = X0 + rnd() * W;
    const z = Z0 + rnd() * D;
    const r = rnd() < 0.05 ? 0.045 : 0.012 + rnd() * 0.018;
    g.fillStyle = `rgba(${['255,255,255', '170,210,255', '255,220,170'][Math.floor(rnd() * 3)]},${0.25 + rnd() * 0.6})`;
    g.beginPath();
    g.arc(x, z, r, 0, Math.PI * 2);
    g.fill();
  }
  // 中間的大行星，斜著一圈光環
  const px = -0.6;
  const pz = 2.6;
  const pg = b.createRadialGradient(px - 0.7, pz - 0.8, 0.1, px, pz, 1.75);
  pg.addColorStop(0, '#5f7dff');
  pg.addColorStop(0.45, '#3a2f9e');
  pg.addColorStop(0.85, '#1a1050');
  pg.addColorStop(1, '#0b0828');
  b.save();
  b.beginPath();
  b.arc(px, pz, 1.7, 0, Math.PI * 2);
  b.clip();
  b.fillStyle = pg;
  b.fillRect(px - 2, pz - 2, 4, 4);
  for (let i = 0; i < 9; i++) {
    b.fillStyle = `rgba(${i % 2 ? '150,120,255' : '20,16,70'},0.22)`;
    b.beginPath();
    b.ellipse(px, pz - 1.6 + i * 0.4, 2.2, 0.1 + rnd() * 0.12, -0.18, 0, Math.PI * 2);
    b.fill();
  }
  b.restore();
  neon(g, () => g.arc(px, pz, 1.72, Math.PI * 0.85, Math.PI * 1.75), rgbOf(L), 0.035, 0.6);
  for (const [rx, a] of [[2.55, 0.5], [2.8, 0.28], [3.0, 0.16]] as const) neon(g, () => g.ellipse(px, pz, rx, rx * 0.27, -0.3, -0.35, Math.PI + 0.35), rgbOf(GOLD), 0.03, a);
  // 太空站甲板：六角格與接縫
  b.lineWidth = 0.03;
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
    const x = X0 + c * 1.5 + (r % 2) * 0.75;
    const z = 6.2 + r * 0.66;
    b.strokeStyle = `rgba(130,150,255,${0.1 + rnd() * 0.08})`;
    b.fillStyle = `rgba(${rnd() < 0.5 ? '40,50,120' : '16,18,56'},0.35)`;
    b.beginPath();
    for (let k = 0; k <= 6; k++) b.lineTo(x + Math.cos((k * Math.PI) / 3) * 0.47, z + Math.sin((k * Math.PI) / 3) * 0.4);
    b.fill();
    b.stroke();
  }
  // 對接口的導引環
  for (const s of def.saucers) for (const r of [1.0, 1.3]) {
    g.setLineDash([0.22, 0.2]);
    neon(g, () => g.arc(s.x, s.z, r, 0, Math.PI * 2), rgbOf(GOLD), 0.03, r > 1.1 ? 0.3 : 0.5, 0.5);
    g.setLineDash([]);
  }
  speckle(b, rnd, 5, 2200, 'rgba(180,190,255,0.05)', 'rgba(0,0,0,0.12)');
  paintCommon(b, g, def, { left: L, right: R, accent: GOLD, magnet: R, lane: '#080a20', stripe: 'rgba(77,214,255,0.13)' });
  return { base, glow };
}

export const spaceStationSkin: Skin = {
  left: L, right: R, accent: GOLD, lane: 0x7fdcff, magnet: R,
  fog: 0x03041a, hemi: [0x5f7cff, 0x120a30, 0.45], key: 0xeaf0ff,
  lamps: [26, 34, 7], bottomLamp: 0xffb060,
  wall: 0x2b3160, body: 0x141732, gate: R,
  flipper: { rubber: 0xff7a14, glow: 0xff6a00, top: 0xe0c090, topGlow: 0xd09048 },
  drop: { color: 0xffa04a, glow: 0xff6a00 },
  trail: [0.4, 0.7, 1.3], bulb: 0x9fd8ff,
  sign: [['SPACE', L], ['STATION', R]],
  wet: { min: 0.2, max: 0.3, wobble: 0.35, tint: 0xdfe8ff },
  art,
  backdrop(k) {
    const sky = ground(k, -52, `
      float a = fbm(p * 0.035 + 3.0); float c2 = fbm(p * 0.05 - 8.0 + a * 1.6);
      col = vec3(0.006, 0.006, 0.03);
      col += vec3(0.11, 0.03, 0.20) * smoothstep(0.42, 0.8, a) + vec3(0.012, 0.075, 0.19) * smoothstep(0.45, 0.8, c2);
      vec2 q = p * 0.75; vec2 id = floor(q); float h = hash21(id);
      vec2 o = vec2(hash21(id + 3.1), hash21(id + 7.7)) * 0.7 + 0.15;
      float s = smoothstep(0.13, 0.0, length(fract(q) - o)) * step(0.72, h);
      col += vec3(0.8, 0.9, 1.0) * s * (0.35 + 0.65 * abs(sin(uTime * (0.4 + h) + h * 60.0)));`, [72, 104], 420, 300);
    // 大行星
    const planetMat = foggy(k, {
      fogRange: [300, 400], rim: 0x2a6bd8, side: 0.05, top: 1,
      glow: `
        float bands = fbm(vec2(vL.y * 5.0 + fbm(vL.xz * 3.0) * 1.2, uTime * 0.01));
        vec3 base = mix(vec3(0.05, 0.07, 0.32), vec3(0.42, 0.24, 0.62), bands);
        base = mix(base, vec3(0.9, 0.5, 0.45), smoothstep(0.62, 0.8, bands) * 0.6);
        float light = clamp(dot(n, normalize(vec3(0.55, 0.75, 0.35))), 0.0, 1.0);
        col = base * light * 0.6 + uRim * fr * (0.25 + light);`
    });
    const planet = new THREE.Mesh(new THREE.SphereGeometry(13, 56, 40), planetMat);
    planet.position.set(-23, -27, -4);
    planet.rotation.z = 0.4;
    k.scene.add(planet);
    const ring = new THREE.Mesh(new THREE.RingGeometry(16, 23, 96), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; ${NOISE} void main(){ float r = length(vP); float b = vnoise(vec2(r * 3.2, 1.0)); float a = smoothstep(16.0, 17.0, r) * smoothstep(23.0, 21.0, r) * (0.12 + 0.5 * b * b); gl_FragColor = vec4(vec3(0.75, 0.6, 0.85) * 0.5, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    }));
    ring.position.copy(planet.position);
    ring.rotation.set(-1.15, 0.35, 0);
    k.scene.add(ring);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(3.4, 32, 24), foggy(k, {
      fogRange: [300, 400], side: 0.05, glow: 'float cr = fbm(vL.xy * 1.1 + vL.z); float light = clamp(dot(n, normalize(vec3(0.55, 0.75, 0.35))), 0.0, 1.0); col = mix(vec3(0.22, 0.24, 0.34), vec3(0.6, 0.6, 0.68), cr) * light;'
    }));
    moon.position.set(21, -17, 5);
    k.scene.add(moon);

    // 兩側伸出去的桁架與太陽能板
    const hull = new THREE.MeshStandardMaterial({ color: 0x9aa4c8, roughness: 0.45, metalness: 0.7 });
    const cell = k.own(canvasTex(128, 256, (x) => {
      x.fillStyle = '#0a1a4a';
      x.fillRect(0, 0, 128, 256);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) {
        const gr = x.createLinearGradient(i * 32, j * 32, i * 32 + 32, j * 32 + 32);
        gr.addColorStop(0, '#1f449c');
        gr.addColorStop(1, '#0c1c54');
        x.fillStyle = gr;
        x.fillRect(i * 32 + 2, j * 32 + 2, 28, 28);
      }
    }));
    const panel = new THREE.MeshStandardMaterial({ map: cell, emissiveMap: cell, emissive: 0xffffff, emissiveIntensity: 0.1, roughness: 0.3, metalness: 0.6 });
    const lit = new THREE.MeshBasicMaterial({ color: hdr(0xffd890, 1.0) });
    for (const s of [-1, 1]) {
      for (const z of [-6.5, 5.5]) {
        k.batch.add(hull, new THREE.BoxGeometry(15, 0.3, 0.3), at(s * 14.2, -2.6, z));
        k.batch.add(hull, new THREE.BoxGeometry(15, 0.16, 0.16), at(s * 14.2, -3.3, z));
        for (let i = 0; i < 9; i++) k.batch.add(hull, new THREE.BoxGeometry(0.1, 0.8, 0.1), xform([s * (7.4 + i * 1.65), -2.95, z], [0, 0, i % 2 ? 0.75 : -0.75]));
        for (let i = 0; i < 2; i++) for (const dz of [-1, 1]) k.batch.add(panel, new THREE.BoxGeometry(4.3, 0.1, 4.2), xform([s * (11.6 + i * 5.2), -2.6, z + dz * 2.55], [0.12 * dz, 0, 0]));
      }
      // 圓筒艙
      k.batch.add(hull, new THREE.CylinderGeometry(1.1, 1.1, 7, 20), xform([s * 8.4, -3.2, -0.5], [Math.PI / 2, 0, 0]));
      for (const e of [-1, 1]) k.batch.add(hull, new THREE.SphereGeometry(1.1, 20, 12), at(s * 8.4, -3.2, -0.5 + e * 3.5));
      for (let i = 0; i < 6; i++) k.batch.add(lit, new THREE.BoxGeometry(0.34, 0.06, 0.34), xform([s * (8.4 + 0.45 * s), -2.18, -3 + i], [0, 0, -0.42 * s * s]));
    }
    // 拱門外角落：天線、圓頂、燃料罐
    const nav = new THREE.MeshBasicMaterial({ color: 0xff2030 });
    for (const s of [-1, 1]) {
      k.batch.add(hull, new THREE.SphereGeometry(0.85, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), at(s * 5.6, 0, -11.4));
      k.batch.add(lit, new THREE.TorusGeometry(0.86, 0.04, 6, 32), xform([s * 5.6, 0.12, -11.4], [Math.PI / 2, 0, 0]));
      for (const [x, z, h] of [[4.35, -12.4, 1.7], [6.35, -10.1, 1.3]] as const) {
        k.batch.add(hull, new THREE.CylinderGeometry(0.28, 0.28, h, 16), at(s * x, h / 2, z));
        k.batch.add(hull, new THREE.SphereGeometry(0.28, 16, 8), at(s * x, h, z));
      }
      k.batch.add(hull, new THREE.CylinderGeometry(0.04, 0.04, 2.8, 6), at(s * 6.35, 1.4, -12.2));
      k.batch.add(hull, new THREE.ConeGeometry(0.6, 0.35, 24, 1, true), xform([s * 6.35, 2.3, -12.1], [-0.9, 0, 0]));
      k.batch.add(nav, new THREE.SphereGeometry(0.09, 8, 6), at(s * 6.35, 2.85, -12.2));
      k.batch.add(nav, new THREE.SphereGeometry(0.14, 8, 6), at(s * 21.5, -2.4, -6.5));
      k.batch.add(nav, new THREE.SphereGeometry(0.14, 8, 6), at(s * 21.5, -2.4, 5.5));
    }
    const stars = particles(k, { count: 260, box: [46, -30, 6, -44, 20], hole: 7.5, rise: 0.05, sway: 0, size: [0.12, 0.3], colors: [0xffffff, 0x9fd0ff, 0xffd8a8], gain: 0.8, twinkle: 0.7 });
    return ({ t, hot }) => {
      sky.uniforms.uTime.value = t;
      planetMat.uniforms.uTime.value = t;
      stars.uniforms.uTime.value = t;
      planet.rotation.y = t * 0.02;
      nav.color.setHex(0xff2030).multiplyScalar(Math.sin(t * (hot ? 12 : 3)) > 0.4 ? 1.8 : 0.15);
    };
  },
  bumper(k, b, i, group, rims) {
    // 四顆行星：條紋、斜的光環
    const rnd = makeRnd(90 + i * 17);
    const tex = k.own(canvasTex(256, 128, (x) => {
      x.fillStyle = '#777';
      x.fillRect(0, 0, 256, 128);
      for (let y = 0; y < 128; y += 4 + rnd() * 9) {
        const v = Math.floor(50 + rnd() * 205);
        x.fillStyle = `rgba(${v},${v},${v},0.75)`;
        x.beginPath();
        x.moveTo(0, y);
        for (let q = 0; q <= 256; q += 16) x.lineTo(q, y + Math.sin((q / 256) * Math.PI * 4 + y) * 3);
        x.lineTo(256, y + 8);
        x.lineTo(0, y + 8);
        x.fill();
      }
      x.fillStyle = '#fff';
      x.beginPath();
      x.ellipse(70 + i * 30, 46, 15, 8, 0, 0, Math.PI * 2);
      x.fill();
    }));
    const body = new THREE.MeshStandardMaterial({ color: hdr(b.neon, 0.3), map: tex, emissive: b.neon, emissiveMap: tex, emissiveIntensity: 0.6, roughness: 0.5, metalness: 0.1 });
    const ball = new THREE.Group();
    const m = new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.92, 36, 24), body);
    m.castShadow = true;
    ball.add(m);
    ball.position.y = 0.62;
    group.add(ball);
    const ring = new THREE.Mesh(new THREE.RingGeometry(b.r * 1.02, b.r * 1.3, 48), new THREE.MeshBasicMaterial({ color: hdr(b.neon, 0.8), transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.set(-Math.PI / 2 + 0.3, 0.2 * (i % 2 ? 1 : -1), 0);
    ring.position.y = 0.72;
    group.add(ring);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(b.r * 1.3, 0.025, 6, 48), rims);
    edge.rotation.copy(ring.rotation);
    edge.position.y = 0.72;
    group.add(edge);
    return { body, cap: null, spin: ball, skirtY: 0.24, idle: 0.55 };
  }
};
