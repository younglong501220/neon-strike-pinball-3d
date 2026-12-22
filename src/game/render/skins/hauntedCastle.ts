import * as THREE from 'three';
import type { TableDef } from '../../tables/types';
import { FLOOR } from '../playfield';
import { artCanvases, canvasTex, foggy, ground, makeRnd, neon, paintCommon, particles, pool, rgbOf, scatter, speckle, wash, xform, type Skin, type SkinArt } from './kit';
import { makeTowers, type TowerSpec } from './towers';

// 幽靈古堡：大月亮下的古堡與墓園，機台浮在起霧的墳場上，蝙蝠繞著飛。

const L = 0xa352ff;
const R = 0x5cff85;
const PUMPKIN = 0xff9426;

function art(def: TableDef, width: number): SkinArt {
  const { base, glow, b, g } = artCanvases(width);
  const rnd = makeRnd(1031);
  const { x0: X0, z0: Z0, w: W, d: D } = FLOOR;
  const H = -1.5;
  wash(b, Z0, Z0 + D, [[0, '#0d0620'], [0.22, '#24104a'], [0.42, '#3c1a5c'], [0.46, '#170b2c'], [0.75, '#0d0819'], [1, '#07050f']]);
  // 滿月
  const mx = -0.1;
  const mz = -6.3;
  const mg = b.createRadialGradient(mx - 0.8, mz - 0.9, 0.3, mx, mz, 3.2);
  mg.addColorStop(0, '#d8e8b8');
  mg.addColorStop(0.6, '#8ea88a');
  mg.addColorStop(1, '#4a5a68');
  b.save();
  b.globalAlpha = 0.62;
  b.fillStyle = mg;
  b.beginPath();
  b.arc(mx, mz, 3.1, 0, Math.PI * 2);
  b.fill();
  b.globalAlpha = 0.25;
  b.fillStyle = '#3a4a50';
  for (const [x, z, r] of [[-1.3, -7.4, 0.5], [0.9, -7.9, 0.34], [1.5, -5.6, 0.6], [-0.6, -4.9, 0.4], [-2, -5.7, 0.28]]) {
    b.beginPath();
    b.arc(x, z, r, 0, Math.PI * 2);
    b.fill();
  }
  b.restore();
  pool(g, mx, mz, 5, '190,230,150', 0.11);
  // 古堡剪影：尖塔、城垛、亮著的窗
  const tower = (x: number, w: number, h: number, roof: number, col: string, lit: number) => {
    b.fillStyle = col;
    b.fillRect(x - w / 2, H - h, w, h);
    b.beginPath();
    b.moveTo(x - w / 2 - 0.14, H - h);
    b.lineTo(x, H - h - roof);
    b.lineTo(x + w / 2 + 0.14, H - h);
    b.fill();
    b.fillRect(x - 0.02, H - h - roof - 0.35, 0.04, 0.4);
    for (let z = H - h + 0.4; z < H - 0.4; z += 0.62) for (let q = -1; q <= 1; q++) {
      if (rnd() > lit || Math.abs(q) * 0.36 > w / 2 - 0.16) continue;
      const wx = x + q * 0.36;
      const c = rnd() < 0.8 ? '255,176,70' : rgbOf(R);
      const a = 0.4 + rnd() * 0.4;
      pool(g, wx, z, 0.3, c, a * 0.35);
      g.fillStyle = `rgba(${c},${a})`;
      g.beginPath();
      g.arc(wx, z - 0.05, 0.065, Math.PI, 0);
      g.rect(wx - 0.065, z - 0.05, 0.13, 0.17);
      g.fill();
    }
  };
  for (const [x, w, h, r] of [[-5.1, 0.9, 4.6, 1.5], [-3.5, 0.7, 6.6, 1.7], [2.9, 0.8, 6.2, 1.8], [4.2, 0.9, 4.4, 1.4], [5.4, 0.7, 5.6, 1.5]]) tower(x, w, h, r, '#1c0d38', 0.3);
  for (const [x, w, h, r] of [[-4.4, 1.2, 3.2, 1.2], [-2.6, 1.0, 4.0, 1.3], [1.9, 1.1, 3.7, 1.3], [3.6, 1.2, 3.0, 1.1]]) tower(x, w, h, r, '#100622', 0.55);
  b.fillStyle = '#0c0419';
  b.fillRect(X0, H - 1.7, W, 1.75);
  for (let x = X0; x < X0 + W; x += 0.52) b.fillRect(x, H - 1.98, 0.3, 0.3);
  // 蝙蝠
  for (let i = 0; i < 15; i++) {
    const x = -4.6 + rnd() * 9;
    const z = -11.8 + rnd() * 5.4;
    const s = 0.16 + rnd() * 0.24;
    b.fillStyle = 'rgba(8,3,16,0.92)';
    b.beginPath();
    b.moveTo(x, z + s * 0.35);
    b.quadraticCurveTo(x - s * 0.5, z - s * 0.4, x - s * 1.5, z - s * 0.25);
    b.quadraticCurveTo(x - s * 0.8, z - s * 0.75, x - s * 0.15, z - s * 0.25);
    b.lineTo(x + s * 0.15, z - s * 0.25);
    b.quadraticCurveTo(x + s * 0.8, z - s * 0.75, x + s * 1.5, z - s * 0.25);
    b.quadraticCurveTo(x + s * 0.5, z - s * 0.4, x, z + s * 0.35);
    b.fill();
  }
  // 墓園：小丘、墓碑、鐵欄杆
  for (let i = 0; i < 24; i++) {
    const z = H + 0.7 + i * 0.52;
    const x = rnd() < 0.5 ? -5.4 + rnd() * 1.6 : 2.7 + rnd() * 1.4;
    const s = 0.24 + i * 0.012;
    b.fillStyle = `rgba(${62 + rnd() * 20},${50 + rnd() * 14},${86 + rnd() * 20},0.62)`;
    b.beginPath();
    b.moveTo(x - s, z);
    b.lineTo(x - s, z - s * 1.4);
    b.arc(x, z - s * 1.4, s, Math.PI, 0);
    b.lineTo(x + s, z);
    b.fill();
    b.strokeStyle = 'rgba(10,6,20,0.7)';
    b.lineWidth = 0.045;
    b.beginPath();
    b.moveTo(x, z - s * 1.9);
    b.lineTo(x, z - s * 0.7);
    b.moveTo(x - s * 0.4, z - s * 1.5);
    b.lineTo(x + s * 0.4, z - s * 1.5);
    b.stroke();
  }
  // 石板小徑
  for (let i = 0; i < 60; i++) {
    const z = H + 0.4 + rnd() * 12.5;
    const x = -0.6 + Math.sin(z * 0.6) * 0.5 + (rnd() - 0.5) * (1.4 + (z - H) * 0.22);
    b.fillStyle = `rgba(110,96,150,${0.06 + rnd() * 0.08})`;
    b.beginPath();
    b.ellipse(x, z, 0.2 + rnd() * 0.24, 0.13 + rnd() * 0.12, rnd() * 3, 0, 7);
    b.fill();
  }
  speckle(b, rnd, H, 3600, 'rgba(190,170,255,0.05)', 'rgba(0,0,0,0.15)');
  // 綠色薄霧
  for (let i = 0; i < 26; i++) pool(g, X0 + rnd() * W, H + rnd() * 11, 1 + rnd() * 1.7, rnd() < 0.65 ? '60,220,110' : '130,70,230', 0.03 + rnd() * 0.025);
  // 魔法陣
  const cx = -0.6;
  const cz = 3.1;
  for (const [r, a] of [[1.95, 0.6], [1.72, 0.35], [0.85, 0.45]] as const) neon(g, () => g.arc(cx, cz, r, 0, Math.PI * 2), rgbOf(R), 0.03, a);
  for (const off of [0, Math.PI / 6]) neon(g, () => {
    for (let q = 0; q <= 3; q++) {
      const a = off * 2 - Math.PI / 2 + (q * Math.PI * 2) / 3;
      g.lineTo(cx + Math.cos(a) * 1.72, cz + Math.sin(a) * 1.72);
    }
  }, off ? rgbOf(L) : rgbOf(R), 0.024, 0.4, 0.7);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    neon(g, () => g.arc(cx + Math.cos(a) * 1.84, cz + Math.sin(a) * 1.84, 0.045, 0, 7), rgbOf(L), 0.02, 0.6, 0.5);
  }
  paintCommon(b, g, def, { left: L, right: R, accent: PUMPKIN, magnet: R, plate: 'rgba(8,4,16,0.8)', lane: '#0c0718', stripe: 'rgba(163,82,255,0.15)' });
  return { base, glow };
}

export const hauntedCastleSkin: Skin = {
  left: L, right: R, accent: PUMPKIN, lane: 0xc08bff, magnet: 0x6bff9a,
  fog: 0x0a0616, hemi: [0x7a70d0, 0x140a20, 0.42], key: 0xd8e4d0,
  lamps: [34, 18, 9], bottomLamp: 0xff8a2a,
  wall: 0x35294e, body: 0x140c22, gate: L,
  flipper: { rubber: 0xff7a14, glow: 0xff6a00, top: 0xe8c898, topGlow: 0xd89850 },
  drop: { color: 0x8a82a8, glow: 0x6a48f0 },
  trail: [0.35, 1.15, 0.6], bulb: 0xffa84a,
  sign: [['HAUNTED', L], ['CASTLE', R]],
  wet: { min: 0.12, max: 0.32, wobble: 1.4, tint: 0xe0ffe8 },
  art,
  backdrop(k) {
    const field = ground(k, -13, `
      float n1 = fbm(p * 0.25);
      col = mix(vec3(0.010, 0.012, 0.018), vec3(0.035, 0.045, 0.04), n1);
      float f1 = fbm(p * 0.07 + vec2(uTime * 0.05, uTime * 0.02)); float f2 = fbm(p * 0.12 - vec2(uTime * 0.07, 0.0) + f1);
      float fog2 = smoothstep(0.36, 0.78, f1 * 0.55 + f2 * 0.45);
      col = mix(col, vec3(0.10, 0.15, 0.16) + vec3(0.02, 0.09, 0.035) * f2 + vec3(0.06, 0.0, 0.1) * uHot, fog2 * 0.85);`, [28, 60]);
    const stone = foggy(k, { fogRange: [28, 60], rim: 0x1c3a2c, top: 1, side: 0.42 });
    // 墓碑與十字架
    const slab: THREE.Matrix4[] = [];
    const arm: THREE.Matrix4[] = [];
    const top: THREE.Matrix4[] = [];
    for (let i = 0; i < 230; i++) {
      const s = k.rnd() < 0.5 ? -1 : 1;
      const x = s * (8.5 + k.rnd() * 25);
      const z = -38 + Math.floor(k.rnd() * 20) * 2.7 + k.rnd() * 0.5;
      const tilt: [number, number, number] = [(k.rnd() - 0.5) * 0.3, (k.rnd() - 0.5) * 0.5, (k.rnd() - 0.5) * 0.35];
      if (k.rnd() < 0.7) {
        const h = 1.1 + k.rnd() * 0.8;
        slab.push(xform([x, -13 + h / 2, z], tilt, [1.0, h, 0.28]));
        top.push(xform([x - Math.sin(tilt[2]) * h * 0.5, -13 + h, z + Math.sin(tilt[0]) * h * 0.5], [Math.PI / 2 + tilt[0], tilt[2], -tilt[1]], [0.5, 0.28, 0.5]));
      } else {
        slab.push(xform([x, -12, z], tilt, [0.26, 2.2, 0.26]));
        arm.push(xform([x, -11.6, z], tilt, [1.1, 0.26, 0.26]));
      }
    }
    const grey = () => new THREE.Color(0x8a86a0).multiplyScalar(0.12 + k.rnd() * 0.14);
    scatter(k, new THREE.BoxGeometry(1, 1, 1), stone, [...slab, ...arm], [...slab, ...arm].map(grey));
    scatter(k, new THREE.CylinderGeometry(1, 1, 1, 16), stone, top, top.map(grey));
    // 枯樹
    const wood: THREE.Matrix4[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const limb = (p: THREE.Vector3, d: THREE.Vector3, len: number, r: number, depth: number) => {
      const q = p.clone().addScaledVector(d, len);
      wood.push(new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d), new THREE.Vector3(r, len, r)));
      if (!depth) return;
      for (let i = 0; i < 3; i++) limb(q, d.clone().add(new THREE.Vector3((k.rnd() - 0.5) * 1.7, k.rnd() * 0.3, (k.rnd() - 0.5) * 1.7)).normalize(), len * 0.66, r * 0.58, depth - 1);
    };
    for (const [x, z] of [[-11, 4], [-15, -9], [-10.5, -19], [12, 1], [11, -13], [17, -6], [-20, 6], [21, 7], [15, -27], [-17, -29]]) limb(new THREE.Vector3(x, -13, z), new THREE.Vector3((k.rnd() - 0.5) * 0.3, 1, 0).normalize(), 3 + k.rnd(), 0.32, 3);
    scatter(k, new THREE.CylinderGeometry(0.6, 1, 1, 6), foggy(k, { fogRange: [28, 60], rim: 0x2c1c48, top: 0.8, side: 0.4 }), wood, wood.map(() => new THREE.Color(0x181020)));
    // 拱門角落的小古堡
    const specs: TowerSpec[] = [];
    const roofs: THREE.Matrix4[] = [];
    for (const s of [-1, 1]) for (const [x, z, w, h] of [[6.3, -9.9, 0.7, 1.0], [6.25, -11.0, 0.8, 1.5], [5.3, -11.6, 0.75, 0.9], [4.3, -12.5, 0.66, 0.6], [6.1, -12.5, 0.9, 1.7]] as const) {
      specs.push({ x: x * s, z, y0: 0, w, d: w, h, hue: 0.2, lit: 0.4, roof: 0 });
      roofs.push(xform([x * s, h + w * 0.7, z], [0, Math.PI / 4, 0], [w * 0.82, w * 1.4, w * 0.82]));
    }
    const mini = makeTowers(specs, 0.2, 0.95, k.fog, [200, 300]);
    k.scene.add(mini);
    scatter(k, new THREE.ConeGeometry(1, 1, 4), foggy(k, { fogRange: [200, 300], rim: 0x5a2c98, top: 1, side: 0.5 }), roofs, roofs.map(() => new THREE.Color(0x2c1550)));
    // 蝙蝠群
    const N = 26;
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.17, -0.62, 0, -0.06, 0, 0, 0.13, 0, 0, -0.17, 0, 0, 0.13, 0.62, 0, -0.06], 3));
    const flap = { value: 0 };
    const bats = new THREE.InstancedMesh(bg, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { uTime: flap },
      vertexShader: 'uniform float uTime; void main(){ vec3 p = position; p.y += abs(p.x) * sin(uTime * 15.0 + float(gl_InstanceID) * 1.7) * 0.7; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0); }',
      fragmentShader: 'void main(){ gl_FragColor = vec4(0.045, 0.02, 0.08, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
    }), N);
    bats.frustumCulled = false;
    k.scene.add(bats);
    const bd = Array.from({ length: N }, () => ({ r: 10 + k.rnd() * 12, y: -9.5 + k.rnd() * 5, a: k.rnd() * 6.28, v: 0.18 + k.rnd() * 0.22, p: k.rnd() * 6 }));
    const wisps = particles(k, { count: 130, box: [26, -13, 0, -36, 14], hole: 7.8, rise: 0.35, sway: 1.1, size: [0.16, 0.5], colors: [0x6bff9a, 0xa066ff, 0x6bff9a], gain: 0.7, twinkle: 0.85 });
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const one = new THREE.Vector3(1, 1, 1);
    const v = new THREE.Vector3();
    return ({ t, hot }) => {
      field.uniforms.uTime.value = t;
      field.uniforms.uHot.value = hot ? 1 : 0;
      (mini.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
      wisps.uniforms.uTime.value = t;
      flap.value = t;
      bd.forEach((b, i) => {
        const a = b.a + t * b.v;
        v.set(Math.cos(a) * b.r, b.y + Math.sin(t * 1.3 + b.p) * 1.2, -5 + Math.sin(a) * b.r);
        e.set(0, -a, Math.sin(t * 2 + b.p) * 0.3);
        bats.setMatrixAt(i, m.compose(v, q.setFromEuler(e), one));
      });
      bats.instanceMatrix.needsUpdate = true;
    };
  },
  bumper(k, b, i, group, rims) {
    // 南瓜燈
    const tex = k.own(canvasTex(512, 256, (x) => {
      x.fillStyle = '#5a5a5a';
      x.fillRect(0, 0, 512, 256);
      for (let q = 0; q < 12; q++) {
        x.fillStyle = 'rgba(0,0,0,0.5)';
        x.fillRect(q * 42.67 - 3, 0, 6, 256);
      }
      x.fillStyle = '#fff';
      const cx = 128;
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(cx + s * 12, 100);
        x.lineTo(cx + s * 46, 100 - (i === 1 ? 12 : 0));
        x.lineTo(cx + s * 30, 64);
        x.fill();
      }
      x.beginPath();
      x.moveTo(cx, 104);
      x.lineTo(cx - 8, 118);
      x.lineTo(cx + 8, 118);
      x.fill();
      x.beginPath();
      x.moveTo(cx - 54, 122);
      for (let q = 0; q <= 8; q++) x.lineTo(cx - 54 + q * 13.5, 136 + Math.sin((q / 8) * Math.PI) * 12 + (q % 2 ? -9 : 4));
      x.lineTo(cx + 54, 122);
      x.quadraticCurveTo(cx, 168, cx - 54, 122);
      x.fill();
    }));
    const body = new THREE.MeshStandardMaterial({ color: 0xc4560c, emissive: 0xff8a1c, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.5 });
    const geo = new THREE.SphereGeometry(b.r, 60, 28);
    const p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const a = Math.atan2(p.getZ(j), p.getX(j));
      const w = 0.9 + 0.1 * Math.abs(Math.cos(a * 6));
      p.setXYZ(j, p.getX(j) * w, p.getY(j) * 0.86, p.getZ(j) * w);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, body);
    m.position.y = 0.6;
    m.rotation.x = 0.35;
    m.castShadow = true;
    group.add(m);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.13, 0.34, 7), new THREE.MeshStandardMaterial({ color: 0x3c6a24, emissive: 0x2a5a14, emissiveIntensity: 0.4, roughness: 0.8 }));
    stem.position.set(0, 1.28, -0.12);
    stem.rotation.x = -0.25;
    group.add(stem);
    void rims;
    return { body, cap: null, skirtY: 0.2, idle: 1.05 };
  }
};
