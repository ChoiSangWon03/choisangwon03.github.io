import * as THREE from 'three';
import { EffectComposer } from './vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from './vendor/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from './vendor/addons/geometries/RoundedBoxGeometry.js';

// VisionArm showcase · LEVEL 02 (immersive). three.js, scene 01 frames, GUI capture and camera frame live in ./vendor and ./assets.
// Loaded only when <html class="fx"> (wide screen, motion allowed, WebGL). Otherwise the same content is served as static HTML.
// ?debug shows FPS and exposes window.__dbg / window.__pathCheck.
const Q = new URLSearchParams(location.search);
const mq = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = false; // reduced-motion visitors get the static page, so this module only runs with motion allowed

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lin = (x, a, b) => clamp((x - a) / (b - a));
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const wp = o => o.getWorldPosition(new THREE.Vector3());

const canvas = document.getElementById('gl');
const stageEl = document.getElementById('stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  document.documentElement.classList.remove('fx');
  throw err;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const INK = 0x07080a, OR_HEX = 0xff6a1a;
const texLoader = new THREE.TextureLoader();

/* ───────────────────────── shared 3D parts ───────────────────────── */

const M = (color, roughness = 0.5, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const mat = {
  alu: M(0x2b2e33, 0.38, 0.65), key: M(0x15171a, 0.7, 0.1), pcbDark: M(0x1a1d20, 0.55, 0.1),
  nucleo: M(0xb9b6ae, 0.7, 0.0), chip: M(0x0f1012, 0.35, 0.2), silver: M(0x8e9298, 0.55, 0.6),
  gold: M(0xc9a44e, 0.3, 0.95), header: M(0x0d0d0e, 0.6, 0.0), servoBlack: M(0x1d1f24, 0.42, 0.08),
  servoBlue: M(0x2f63e8, 0.35, 0.0, { transparent: true, opacity: 0.92 }), horn: M(0xd9d6cf, 0.6, 0.0),
  lens: M(0x08090b, 0.12, 0.9), tape: M(0x0c0c0d, 0.97, 0.0, { transparent: true, envMapIntensity: 0.1 }),
};
const box = (w, h, d, m, r = 0.02) => {
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
};
const cyl = (r, h, m, seg = 32) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); c.castShadow = true; return c; };

// Servo joint map confirmed by the user on 2026-11-02: MG996R ×4, SG90 ×2 (the two fingers).
const SERVOS = [
  { id: 'S1', role: '바닥 회전', model: 'MG996R' }, { id: 'S2', role: '어깨', model: 'MG996R' },
  { id: 'S3', role: '팔꿈치', model: 'MG996R' }, { id: 'S4', role: '왼쪽 손가락', model: 'SG90' },
  { id: 'S5', role: '오른쪽 손가락', model: 'SG90' }, { id: 'S6', role: '손목', model: 'MG996R' },
];
// Generic servo: body centred on the origin, output shaft along +Y (MG996R 40.7×42.9×19.7 mm, SG90 23×29×12.2 mm in proportion).
function makeServo(model) {
  const g = new THREE.Group();
  const big = model === 'MG996R';
  const [w, h, d] = big ? [0.82, 0.86, 0.4] : [0.46, 0.58, 0.24];
  const m = big ? mat.servoBlack : mat.servoBlue;
  g.add(box(w, h, d, m, 0.03));
  const tabs = box(w * 1.36, 0.05, d, m, 0.01); tabs.position.y = h * 0.28; g.add(tabs);
  const shaftX = -w * 0.22;
  const hub = cyl(d * 0.32, 0.08, mat.horn); hub.position.set(shaftX, h / 2 + 0.04, 0); g.add(hub);
  const hornPivot = new THREE.Group(); hornPivot.position.set(shaftX, h / 2 + 0.08, 0); g.add(hornPivot);
  const hl = big ? 0.62 : 0.4;
  const horn = box(hl, 0.035, 0.08, mat.horn, 0.015); horn.position.x = hl * 0.32; hornPivot.add(horn);
  g.userData = { w, h, d, hornPivot, big };
  return g;
}

/* ───────────────────────── Scene 01 · footage on a curved screen ───────────────────────── */

const FR_N = 122, FR_FPS = 4.5, FR_T0 = 16; // frame 0 = 16.0 s of the original recording
const s1 = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(30, 1, 0.1, 100) };
const imgs = new Array(FR_N);
let nLoaded = 0, nFailed = 0;
function frameTex() {
  const t = new THREE.Texture();
  t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  return t;
}
const texA = frameTex(), texB = frameTex();
let idxA = -1, idxB = -1;
const s1mat = new THREE.ShaderMaterial({
  uniforms: {
    uA: { value: texA }, uB: { value: texB }, uMix: { value: 0 }, uAperture: { value: 0 }, uLine: { value: 0 },
    uTime: { value: 0 }, uFade: { value: 1 }, uScrim: { value: 0 }, uGrain: { value: 0.035 },
    uRes: { value: new THREE.Vector2(1, 1) }, uReady: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    varying vec2 vUv;
    uniform sampler2D uA, uB;
    uniform float uMix, uAperture, uLine, uTime, uFade, uScrim, uGrain, uReady;
    uniform vec2 uRes;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 grade(vec3 c) {
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 0.8);
      c = clamp((c - 0.5) * 1.16 + 0.47, 0.0, 1.0);
      c = pow(c, vec3(1.12));
      return c * vec3(1.04, 1.0, 0.95);
    }
    void main() {
      vec3 col = grade(mix(texture2D(uA, vUv).rgb, texture2D(uB, vUv).rgb, uMix)) * uReady;
      vec2 s = gl_FragCoord.xy / uRes;
      vec2 q = (s - 0.5) * vec2(1.0, 1.3);
      col *= 1.0 - dot(q, q) * 1.15;
      col *= mix(1.0, 0.2 + 0.8 * smoothstep(0.02, 0.6, s.x), uScrim);
      col *= mix(1.0, 0.35 + 0.65 * smoothstep(0.0, 0.42, s.y), uScrim * 0.6);
      float px = 1.0 / uRes.y;
      float d = abs(s.y - 0.5) - uAperture * 0.5;
      float inside = 1.0 - smoothstep(-px * 1.5, px * 1.5, d);
      float xin = 1.0 - smoothstep(uLine * 0.5 - 0.003, uLine * 0.5, abs(s.x - 0.5));
      vec3 orange = vec3(1.0, 0.43, 0.11);
      vec3 o = col * inside * xin;
      float open = smoothstep(1.0, 0.9, uAperture);
      o += orange * exp(-abs(d) / (px * 2.2)) * xin * open;
      o += orange * exp(-abs(d) / (px * 38.0)) * xin * 0.22 * open;
      o += (hash(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * uGrain;
      gl_FragColor = vec4(max(o, 0.0) * uFade, 1.0);
    }`,
  toneMapped: false,
});
{
  const g = new THREE.PlaneGeometry(16 * 1.2, 9 * 1.2, 96, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, -0.011 * p.getX(i) ** 2);
  s1.scene.add(new THREE.Mesh(g, s1mat));
}
function loadFrames() {
  const order = [];
  for (const stride of [16, 8, 4, 2, 1]) for (let i = 0; i < FR_N; i += stride) if (!order.includes(i)) order.push(i);
  let next = 0;
  const loadOne = (i, tries) => {
    const im = new Image();
    im.decoding = 'async';
    im.src = `assets/frames/f_${String(i + 1).padStart(3, '0')}.webp`;
    return im.decode().then(() => {
      imgs[i] = im; nLoaded++;
      if (nLoaded + nFailed === FR_N && Q.has('debug')) console.debug(`[VisionArm] frames ready ${nLoaded}/${FR_N}, failed ${nFailed}`);
    }).catch(() => {
      if (tries < 2) return loadOne(i, tries + 1);
      nFailed++; // the scrubber falls back to the nearest decoded frame
      if (Q.has('debug')) console.debug(`[VisionArm] frame ${i + 1} failed to decode`);
    });
  };
  const pump = () => { if (next < order.length) loadOne(order[next++], 0).finally(pump); };
  for (let k = 0; k < 6; k++) pump();
}
// GPU upload from a decoded <img> costs ~20 ms per 1600x900 frame (re-decode + colour conversion on the main thread).
// ImageBitmaps are converted off-thread ahead of time for a sliding window around the playhead, so the upload itself is cheap.
const bmps = new Map(), bmpPending = new Set();
const BMP_AHEAD = 10, BMP_BEHIND = 4;
function wantBitmaps(c) {
  if (typeof createImageBitmap !== 'function') return;
  for (let k = c - BMP_BEHIND; k <= c + BMP_AHEAD; k++) {
    if (k < 0 || k >= FR_N || !imgs[k] || bmps.has(k) || bmpPending.has(k)) continue;
    bmpPending.add(k);
    createImageBitmap(imgs[k], { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
      .then(b => { bmpPending.delete(k); bmps.set(k, b); }).catch(() => bmpPending.delete(k));
  }
  for (const [k, b] of bmps) if (k < c - BMP_BEHIND - 8 || k > c + BMP_AHEAD + 8) { if (k !== idxA && k !== idxB) { b.close(); bmps.delete(k); } }
}
function nearest(i) {
  for (let r = 0; r < FR_N; r++) { if (imgs[i - r]) return i - r; if (imgs[i + r]) return i + r; }
  return -1;
}
function setTex(tex, i) {
  const bm = bmps.get(i);
  tex.image = bm || imgs[i]; tex.flipY = !bm; // bitmaps are flipped at creation; ImageBitmap ignores UNPACK_FLIP_Y
  tex.needsUpdate = true;
}
function setFrames(f) {
  const i0 = Math.floor(f), i1 = Math.min(FR_N - 1, i0 + 1);
  const a = nearest(i0), b = nearest(i1);
  if (a < 0) { s1mat.uniforms.uReady.value = 0; return; }
  s1mat.uniforms.uReady.value = 1;
  wantBitmaps(i0);
  if (a !== idxA) { setTex(texA, a); idxA = a; }
  if (b !== idxB) { setTex(texB, b); idxB = b; }
  s1mat.uniforms.uMix.value = a === b ? 0 : f - i0;
}
const tc = document.getElementById('tc');
const typed = document.getElementById('typed');
const cmdLine = document.querySelector('.cmd-line');
function fmtTime(s) {
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${String(m).padStart(2, '0')}:${r.toFixed(1).padStart(4, '0')}`;
}
function update1(p, t) {
  const U = s1mat.uniforms;
  U.uLine.value = ease(lin(p, 0.075, 0.15)) * (1 - ease(lin(p, 0.985, 1.0)));
  U.uAperture.value = ease(lin(p, 0.15, 0.32)) * 1.12 * (1 - ease(lin(p, 0.925, 0.985)));
  U.uScrim.value = clamp(lin(p, 0.2, 0.3) * 0.6 + lin(p, 0.42, 0.48) * 0.4);
  U.uTime.value = reduced ? 0 : t;
  U.uGrain.value = reduced ? 0.02 : 0.035;
  cmdLine.style.transform = `scaleY(${1 - 0.97 * ease(lin(p, 0.06, 0.11))})`;
  const fr = lin(p, 0.33, 0.9) * (FR_N - 1);
  setFrames(fr);
  tc.textContent = (FR_T0 + fr / FR_FPS).toFixed(1) + ' s';
  const k = lin(p, 0.15, 0.95);
  const maxH = Math.min(10.8, 19.2 / (innerWidth / innerHeight)) * 0.94;
  const d = maxH / (2 * Math.tan(THREE.MathUtils.degToRad(15))) * mix(1.0, 0.84, ease(k));
  const sway = reduced ? 0 : Math.sin(t * 0.25) * 0.05;
  s1.cam.position.set(mix(-0.35, 0.45, k) + sway, mix(0.15, -0.1, k), d);
  s1.cam.lookAt(mix(-0.2, 0.25, k), 0, -1.2);
}
if (!reduced) {
  typed.textContent = '';
  [...'S2:1200'].forEach((ch, i) => setTimeout(() => { typed.textContent += ch; }, 380 + i * 95));
}

/* ───────────────────────── lighting rig used by both 3D scenes ───────────────────────── */

function stage(scene, fogDensity) {
  scene.background = new THREE.Color(INK);
  scene.fog = new THREE.FogExp2(INK, fogDensity);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;
  scene.add(new THREE.HemisphereLight(0x9aa8bb, 0x0a0a0a, 0.7));
  const fill = new THREE.DirectionalLight(0xffe2c8, 0.9); fill.position.set(-8, 5, 12); scene.add(fill);
  const key = new THREE.SpotLight(0xfff1e2, 260, 60, 0.7, 0.75, 1.6);
  key.position.set(-3, 15, 9); key.target.position.set(1, 0, 0);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x6f8cff, 1.1); rim.position.set(4, 6, -10); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), M(0x0b0c0e, 0.86, 0));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  return { key, floor };
}

/* ───────────────────────── Scene 03 · spatial architecture ───────────────────────── */

const s3 = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(38, 1, 0.1, 200) };
const S = s3.scene;
const rig3 = stage(S, 0.026);
const anchor = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };

// PC: generic laptop; the screen shows the real GUI capture (ESP32 IP masked)
const pc = new THREE.Group();
pc.position.set(-6.4, 0, 0.6); pc.rotation.y = 0.42; S.add(pc);
{
  const base = box(3.5, 0.14, 2.35, mat.alu, 0.06); base.position.y = 0.07; pc.add(base);
  const deck = box(3.1, 0.02, 1.1, mat.key, 0.01); deck.position.set(0, 0.145, -0.38); pc.add(deck);
  const hinge = new THREE.Group(); hinge.position.set(0, 0.14, -1.15); hinge.rotation.x = -0.24; pc.add(hinge);
  const lid = box(3.5, 2.5, 0.08, mat.alu, 0.05); lid.position.set(0, 1.25, 0); hinge.add(lid);
  const gui = texLoader.load('assets/tex/gui_shot.jpg'); gui.colorSpace = THREE.SRGBColorSpace; gui.anisotropy = 8;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.22, 3.22 / 1.398), new THREE.MeshBasicMaterial({ map: gui, color: 0xd8d8d8 }));
  scr.position.set(0, 1.27, 0.042); hinge.add(scr);
  pc.userData.out = anchor(hinge, 1.2, 2.5, 0.1);
  pc.userData.in = anchor(hinge, -1.2, 2.5, 0.1);
  pc.userData.label = anchor(hinge, 0, 2.9, 0);
}

// ESP32-CAM: 27 × 40.5 mm board, OV2640 camera and shielded Wi-Fi module (generic geometry)
const esp = new THREE.Group();
esp.position.set(-1.5, 1.35, -0.7); esp.rotation.set(0.95, 0.3, 0); S.add(esp);
{
  esp.add(box(1.08, 0.06, 1.62, mat.pcbDark, 0.02));
  const shield = box(0.74, 0.07, 0.66, mat.silver.clone(), 0.015); shield.position.set(0, 0.065, 0.36); esp.add(shield);
  shield.material.emissive.set(OR_HEX); esp.userData.glow = shield.material;
  const ant = box(0.6, 0.012, 0.16, mat.gold, 0.004); ant.position.set(0, 0.04, 0.73); esp.add(ant);
  const camMod = box(0.36, 0.08, 0.36, mat.chip, 0.02); camMod.position.set(0, 0.07, -0.32); esp.add(camMod);
  const lens = cyl(0.11, 0.16, mat.lens); lens.position.set(0, 0.17, -0.32); esp.add(lens);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.07, 32), M(0x22305a, 0.05, 1));
  glass.rotation.x = -Math.PI / 2; glass.position.set(0, 0.252, -0.32); esp.add(glass);
  const pins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), mat.gold, 16); const o = new THREE.Object3D();
  for (let i = 0; i < 16; i++) { o.position.set(i < 8 ? -0.47 : 0.47, -0.13, -0.66 + (i % 8) * 0.19); o.updateMatrix(); pins.setMatrixAt(i, o.matrix); }
  esp.add(pins);
  esp.userData.ant = anchor(esp, 0, 0.06, 0.73);
  esp.userData.lens = anchor(esp, 0, 0.26, -0.32);
  // UART wires leave from the board edge on the camera-facing side, so the joint to the on-board trace is never hidden
  esp.userData.tx = anchor(esp, 0.6, 0.045, -0.47);
  esp.userData.rx = anchor(esp, 0.6, 0.045, -0.66);
  esp.userData.label = anchor(esp, 0, 0.2, 1.05);
}

// NUCLEO-F411RE: 70 × 82.5 mm board, ST-LINK section, LQFP64 MCU and morpho headers (generic geometry)
const nuc = new THREE.Group();
nuc.position.set(2.3, 0.95, 0.35); nuc.rotation.set(0.42, -0.12, 0); S.add(nuc);
{
  nuc.add(box(2.04, 0.06, 2.4, mat.nucleo, 0.03));
  const stl = box(2.04, 0.06, 0.62, mat.nucleo, 0.03); stl.position.set(0, 0, -1.5); nuc.add(stl);
  const usb = box(0.34, 0.14, 0.3, mat.silver, 0.02); usb.position.set(0, 0.09, -1.7); nuc.add(usb);
  const stChip = box(0.26, 0.05, 0.26, mat.chip, 0.01); stChip.position.set(0.45, 0.05, -1.45); nuc.add(stChip);
  const mcu = box(0.44, 0.05, 0.44, mat.chip.clone(), 0.01); mcu.position.set(0, 0.055, 0.35); mcu.rotation.y = Math.PI / 4; nuc.add(mcu);
  mcu.material.emissive.set(OR_HEX); nuc.userData.glow = mcu.material;
  const btnB = cyl(0.07, 0.06, M(0x2e5bd6, 0.4)); btnB.position.set(-0.55, 0.07, -0.6); nuc.add(btnB);
  const btnK = cyl(0.07, 0.06, mat.chip); btnK.position.set(0.55, 0.07, -0.6); nuc.add(btnK);
  for (const sx of [-1, 1]) { const strip = box(0.16, 0.12, 1.95, mat.header, 0.01); strip.position.set(sx * 0.56, 0.09, 0.15); nuc.add(strip); }
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.26, 0.03), mat.gold, 76); const o = new THREE.Object3D(); let n = 0;
  for (const sx of [-1, 1]) for (const col of [0, 1]) for (let r = 0; r < 19; r++) {
    o.position.set(sx * (0.9 + col * 0.1), 0.16, -0.75 + r * 0.1); o.updateMatrix(); pins.setMatrixAt(n++, o.matrix);
  }
  nuc.add(pins);
  for (const sx of [-1, 1]) { const b = box(0.2, 0.08, 1.92, mat.header, 0.0); b.position.set(sx * 0.95, 0.07, 0.15); nuc.add(b); }
  nuc.userData.rx = anchor(nuc, -0.95, 0.3, -0.45);  // PA10 (USART1_RX)
  nuc.userData.tx = anchor(nuc, -0.95, 0.3, -0.65);  // PA9  (USART1_TX)
  nuc.userData.mcu = anchor(nuc, 0, 0.09, 0.35);
  nuc.userData.pwm = [0, 1, 2, 3, 4, 5].map(i => anchor(nuc, 0.95, 0.3, -0.35 + i * 0.16));
  nuc.userData.label = anchor(nuc, 0, 0.3, -1.95);
}

const servos = SERVOS.map((sv, i) => {
  const g = new THREE.Group();
  const a = mix(-0.95, 0.95, i / 5);
  g.position.set(5.4 + 2.0 * Math.cos(a), 0, 2.4 * Math.sin(a));
  g.lookAt(nuc.position.x, 0, nuc.position.z);
  S.add(g);
  const body = makeServo(sv.model); body.position.y = body.userData.h / 2; g.add(body);
  const { h, d } = body.userData;
  return { ...sv, g, body, hornPivot: body.userData.hornPivot, inA: anchor(g, 0, h * 0.55, d / 2 + 0.02), lab: anchor(g, 0, h + 0.5, 0) };
});

S.updateMatrixWorld(true);

// Paths. Every path stays visible as a continuous core; uLit lights the travelled part.
// Radio links (Wi-Fi TCP, HTTP video) pulse but never break into gaps; wires and PCB traces are solid.
function pathMat(base, hot, dash = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { uBase: { value: new THREE.Color(base) }, uHot: { value: new THREE.Color(hot) }, uLit: { value: 0 }, uShow: { value: 1 }, uDash: { value: dash }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 uBase, uHot; uniform float uLit, uShow, uDash, uTime;
      void main(){
        float lit = 1. - smoothstep(uLit - .015, uLit, vUv.x);
        float head = exp(-abs(vUv.x - uLit) * 60.) * step(.001, uLit) * step(uLit, .999);
        float pulse = mix(1., .55 + .45 * smoothstep(.35, .65, fract(vUv.x * 38. - uTime * 1.2)), uDash);
        vec3 c = mix(uBase, uHot * 1.7, lit) * pulse + uHot * head * 3.0;
        gl_FragColor = vec4(c, mix(.8, 1., lit) * uShow);
      }`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
}
const OR = 0xff6a1a, ORBASE = 0x7a3814, BL = 0x4f88ff, BLBASE = 0x223a70;
const PATHS = {};
function tube(name, points, radius, m, seg = 220, closedType = 'centripetal') {
  const curve = new THREE.CatmullRomCurve3(points, false, closedType);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, radius, 10, false), m);
  mesh.userData.isPath = true; mesh.renderOrder = 2;
  S.add(mesh);
  return (PATHS[name] = { name, curve, mesh, m });
}
// A wire between two pins that sags but stays in the air (never on the floor, never behind a board)
function sag(a, b, drop, side = V(0, 0, 0)) {
  const m1 = a.clone().lerp(b, 0.3).add(side), m2 = a.clone().lerp(b, 0.7).add(side);
  m1.y = Math.max(0.35, Math.min(a.y, b.y) - drop); m2.y = Math.max(0.35, Math.min(a.y, b.y) - drop * 0.8);
  return [a, a.clone().lerp(m1, 0.4).setY(a.y - drop * 0.25), m1, m2, b];
}
const pcOut = wp(pc.userData.out), pcIn = wp(pc.userData.in), antP = wp(esp.userData.ant), lensP = wp(esp.userData.lens);
const escTx = wp(esp.userData.tx), escRx = wp(esp.userData.rx), nRx = wp(nuc.userData.rx), nTx = wp(nuc.userData.tx);
tube('wifi', [pcOut, V(-4.6, 3.9, 0.1), V(-2.8, 3.4, -0.2), antP], 0.034, pathMat(ORBASE, OR, 1));
tube('stream', [lensP, V(-2.5, 4.9, -2.2), V(-4.8, 5.5, -1.6), pcIn], 0.032, pathMat(BLBASE, BL, 1));
tube('uartTx', sag(escTx, nRx, 0.55, V(0, 0, 0.35)), 0.034, pathMat(ORBASE, OR));
tube('uartRx', sag(nTx, escRx, 0.75, V(0, 0, 0.6)), 0.026, pathMat(0x3c3e44, 0xf2efe7));
servos.forEach((sv, i) => {
  const a = wp(nuc.userData.pwm[i]), b = wp(sv.inA);
  tube('pwm' + (i + 1), sag(a, b, 0.4 + i * 0.06), 0.022, pathMat(i === 1 ? ORBASE : 0x45474e, OR), 160);
});
const allPaths = Object.values(PATHS);
const devGroups = [pc, esp, nuc], devMats = new Set();
for (const g of devGroups) g.traverse(o => { if (o.material) devMats.add(o.material); });
let devAlpha = 1;
function setDevAlpha(a) {
  if (Math.abs(a - devAlpha) < 1e-4) return;
  devAlpha = a;
  for (const m of devMats) {
    const tr = a < 0.999;
    if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
    m.opacity = a; m.depthWrite = a > 0.5;
  }
  for (const g of devGroups) g.visible = a > 0.005;
}

// Text that travels along the paths
function textSprite(scene, txt, color, hWorld) {
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  const fs = 120; g.font = `${fs}px Consolas, monospace`;
  const w = Math.ceil(g.measureText(txt).width) + 120; c.width = w; c.height = fs + 100;
  g.font = `${fs}px Consolas, monospace`; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 34; g.fillStyle = color; g.fillText(txt, 60, c.height / 2 + 4);
  g.shadowBlur = 0; g.fillStyle = '#fff4ea'; g.globalAlpha = 0.55; g.fillText(txt, 60, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  sp.scale.set(hWorld * w / c.height, hWorld, 1); sp.visible = false; sp.renderOrder = 3; scene.add(sp); return sp;
}
const packet = textSprite(S, 'S2:1200↵', '#ff7a2e', 0.62);
const replyA = textSprite(S, 'RX: S2:1200', '#ffb184', 0.42);
const replyB = textSprite(S, 'OK: SERVO', '#ffb184', 0.42);
const camTex = texLoader.load('assets/tex/cam_t31.png'); camTex.colorSpace = THREE.SRGBColorSpace;
const streamFrames = [0, 1, 2, 3].map(() => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.65), new THREE.MeshBasicMaterial({ map: camTex, transparent: true, toneMapped: false, depthWrite: false }));
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.73), new THREE.MeshBasicMaterial({ color: BL, transparent: true, toneMapped: false, depthWrite: false }));
  frame.position.z = -0.002; m.add(frame); m.visible = false; S.add(m); return m;
});

// Camera keyframes: [progress, position, target]. Up to 0.86 identical to Gate01 so before/after images line up.
const KEYS3 = [
  [0.00, [-1.0, 6.0, 16.5], [0.8, 1.0, 0.0]],
  [0.10, [-0.5, 7.2, 13.5], [0.6, 0.8, 0.0]],
  [0.17, [-3.9, 3.6, 7.4], [-5.9, 1.6, -0.2]],
  [0.27, [-2.4, 5.0, 8.0], [-3.0, 2.6, -0.6]],
  [0.36, [-0.6, 3.6, 4.4], [-1.5, 1.2, -0.7]],
  [0.46, [1.5, 3.8, 6.6], [0.6, 0.6, 0.3]],
  [0.56, [2.9, 4.4, 5.2], [2.3, 0.9, 0.3]],
  [0.70, [3.6, 4.2, 7.4], [5.8, 0.5, 0.2]],
  [0.79, [3.6, 3.6, 4.2], [6.6, 0.5, -0.3]],
  [0.86, [-0.5, 10.5, 15.0], [0.8, 0.6, -0.4]],
  [0.905, [-0.5, 9.5, 13.0], [1.6, 0.6, -0.2]],
  [1.00, [0.2, 3.4, 0.2], [7.0, 0.5, 0.2]],
];
// Scene 04 opens on exactly this framing, shifted by D (servos re-centred on the assembly stage)
const CAM3_END = KEYS3[KEYS3.length - 1], D34 = V(-7.0, 0, 0);
const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3();
function camAt(keys, p) {
  let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
  const [pa, A, TA] = keys[i], [pb, B, TB] = keys[i + 1];
  const k = ease(lin(p, pa, pb));
  tmpP.set(mix(A[0], B[0], k), mix(A[1], B[1], k), mix(A[2], B[2], k));
  tmpT.set(mix(TA[0], TB[0], k), mix(TA[1], TB[1], k), mix(TA[2], TB[2], k));
}

/* ───────────────────────── Scene 04 · servo assembly ───────────────────────── */

const s4 = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(38, 1, 0.1, 200) }; // same lens as scene 03 for the match cut
const A = s4.scene;
const rig4 = stage(A, 0.026);
const front4 = new THREE.DirectionalLight(0xfff4e8, 1.4); front4.position.set(2, 6, 16); A.add(front4);
rig4.key.position.set(-6, 16, 10); rig4.key.target.position.set(0, 2.5, 0);

// Corrugated cardboard look: off-white sheet with flute ridges (texture only, not measured from the real arm)
function cardboardTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#e6e1d5'; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) { g.fillStyle = 'rgba(120,108,88,.14)'; g.fillRect(x, 0, 2, 256); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 3, 0, 1, 256); }
  for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(90,80,60,${Math.random() * 0.06})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
const cardTex = cardboardTex();
const cardMat = () => M(0xffffff, 0.92, 0, { map: cardTex, transparent: true, opacity: 1 });
const ghostMat = new THREE.LineBasicMaterial({ color: 0xff8a45, transparent: true, opacity: 0.5 });
const parts = []; // cardboard pieces: solid mesh + ghost outline, revealed in order
function card(parent, w, h, d, x, y, z, order) {
  const m = box(w, h, d, cardMat(), 0.015); m.position.set(x, y, z);
  m.material.map = cardTex.clone(); m.material.map.repeat.set(Math.max(1, w * 1.5), Math.max(1, h * 1.5)); m.material.map.needsUpdate = true;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), ghostMat);
  m.add(edges); parent.add(m); parts.push({ m, edges, order });
  return m;
}
// Hierarchy: base → yaw (S1) → shoulder pitch (S2) → upper arm → elbow (S3) → forearm → wrist (S6) → palm → fingers (S4, S5)
const arm = new THREE.Group(); A.add(arm);
card(arm, 4.4, 0.14, 3.0, 0, 0.07, 0, 0);
for (const sx of [-1.35, 1.35]) { const t = box(0.95, 0.02, 3.02, mat.tape, 0); t.position.set(sx, 0.15, 0); arm.add(t); parts.push({ m: t, edges: null, order: 0 }); }
// Each servo body sits on the parent link; its shaft drives the child link (pitch joints turn about X, so their shafts lie along X).
const mounts = {};
const axisX = o => { o.rotation.z = -Math.PI / 2; return o; };
mounts.S1 = anchor(arm, 0, 0.14 + 0.43, 0);
const yaw = new THREE.Group(); yaw.position.set(-0.18, 1.04, 0); arm.add(yaw);
card(yaw, 1.15, 0.08, 1.0, 0, 0.04, 0, 1);
card(yaw, 0.1, 1.15, 0.9, -0.62, 0.62, 0, 1); card(yaw, 0.1, 1.15, 0.9, 0.62, 0.62, 0, 1);
mounts.S2 = axisX(anchor(yaw, 0.02, 0.8, 0));
const shoulder = new THREE.Group(); shoulder.position.set(0, 0.8, 0); yaw.add(shoulder);
card(shoulder, 0.52, 3.0, 0.38, 0, 1.6, 0, 2);
mounts.S3 = axisX(anchor(shoulder, 0.02, 3.2, 0));
const elbow = new THREE.Group(); elbow.position.set(0, 3.2, 0); shoulder.add(elbow);
card(elbow, 0.44, 2.4, 0.32, 0, 1.3, 0, 3);
mounts.S6 = axisX(anchor(elbow, 0.02, 2.6, 0));
const wrist = new THREE.Group(); wrist.position.set(0, 2.6, 0); elbow.add(wrist);
card(wrist, 1.15, 0.5, 0.6, 0, 0.6, 0, 4);
const fingerL = new THREE.Group(); fingerL.position.set(-0.42, 0.85, 0); wrist.add(fingerL);
const fingerR = new THREE.Group(); fingerR.position.set(0.42, 0.85, 0); wrist.add(fingerR);
card(fingerL, 0.12, 0.95, 0.5, 0, 0.47, 0, 5); card(fingerR, 0.12, 0.95, 0.5, 0, 0.47, 0, 5);
mounts.S4 = anchor(wrist, -0.78, 0.6, 0); mounts.S4.rotation.z = Math.PI / 2;
mounts.S5 = anchor(wrist, 0.78, 0.6, 0); mounts.S5.rotation.z = -Math.PI / 2;
arm.rotation.y = 1.15;

const asmServos = SERVOS.map((sv, i) => {
  const g = makeServo(sv.model); A.add(g);
  const startPos = V(mix(-1.6, 5.0, i / 5), 2.6 + Math.sin(i * 1.7) * 0.25, 3.6);
  const startQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, -0.5 + i * 0.1, 0.06));
  const lab = anchor(g, 0, 0.9, 0);
  // where the same servo stood at the end of scene 03 (match cut), shifted by D34
  const arcPos = new THREE.Vector3(), arcQ = new THREE.Quaternion(), arcS = new THREE.Vector3();
  servos[i].body.matrixWorld.decompose(arcPos, arcQ, arcS); arcPos.add(D34);
  g.userData.hornPivot.rotation.y = i === 1 ? -0.45 : 0.35; // same horn angles as the last scene-03 frame
  return { ...sv, g, startPos, startQ, arcPos, arcQ, lab, mount: mounts[sv.id] };
});
// Rest pose: upper arm up, forearm forward, like the photographed arm. Motion after assembly is illustrative only.
function pose(k, t) {
  const w = Math.sin(k * Math.PI), idle = reduced ? 0 : Math.sin(t * 0.4) * 0.04 * k * (1 - k) * 4;
  yaw.rotation.y = 0.45 * w + idle;
  shoulder.rotation.x = -0.12 + 0.22 * w;
  elbow.rotation.x = 1.5 - 0.35 * w;
  wrist.rotation.x = 0.25 + 0.25 * w;
  const grip = Math.max(0, Math.sin(k * Math.PI * 2));
  fingerL.rotation.z = 0.05 + 0.3 * grip; fingerR.rotation.z = -(0.05 + 0.3 * grip);
}
const KEYS4 = [
  [0.00, [CAM3_END[1][0] + D34.x, CAM3_END[1][1], CAM3_END[1][2]], [CAM3_END[2][0] + D34.x, CAM3_END[2][1], CAM3_END[2][2]]],
  [0.03, [CAM3_END[1][0] + D34.x, CAM3_END[1][1], CAM3_END[1][2]], [CAM3_END[2][0] + D34.x, CAM3_END[2][1], CAM3_END[2][2]]],
  [0.20, [0.6, 4.0, 15.5], [1.2, 2.6, 0.2]],
  [0.24, [0.6, 4.0, 15.0], [1.2, 2.6, 0.4]],
  [0.40, [8.5, 6.5, 14.0], [0.6, 3.0, 0]],
  [0.56, [11.0, 5.8, 10.5], [0.6, 3.2, 0]],
  [0.70, [-7.5, 6.5, 13.5], [0.8, 3.2, 0]],
  [0.82, [-6.4, 6.8, 12.8], [0.8, 3.0, 0]],
  [1.00, [-5.8, 6.5, 12.0], [0.8, 3.0, 0]],
];
const qT = new THREE.Quaternion(), pT = new THREE.Vector3(), sT = new THREE.Vector3(), ctrl = new THREE.Vector3(), b1 = new THREE.Vector3(), b2 = new THREE.Vector3();
const baseP = new THREE.Vector3(), baseQ = new THREE.Quaternion();
function update4(p, t) {
  const k = ease(lin(p, 0.58, 0.8));
  pose(k, t);
  A.updateMatrixWorld(true);
  asmServos.forEach((sv, i) => {
    const s = ease(lin(p, 0.26 + i * 0.045, 0.38 + i * 0.045));
    sv.mount.matrixWorld.decompose(pT, qT, sT);
    if (s >= 1) { sv.g.position.copy(pT); sv.g.quaternion.copy(qT); return; }
    // rise from the floor arc (last frame of scene 03) into the floating line-up
    const rise = ease(lin(p, 0.04 + i * 0.012, 0.19 + i * 0.012));
    baseP.copy(sv.arcPos).lerp(sv.startPos, rise); baseP.y += Math.sin(rise * Math.PI) * 0.5;
    baseQ.copy(sv.arcQ).slerp(sv.startQ, rise);
    const bob = reduced ? 0 : Math.sin(t * 0.9 + i) * 0.08 * rise * (1 - s);
    ctrl.copy(baseP).lerp(pT, 0.5); ctrl.y += 2.4;
    b1.copy(baseP).lerp(ctrl, s); b2.copy(ctrl).lerp(pT, s);
    sv.g.position.copy(b1.lerp(b2, s)); sv.g.position.y += bob;
    sv.g.quaternion.copy(baseQ).slerp(qT, s);
    if (!reduced && s === 0) sv.g.rotateY(Math.sin(t * 0.5 + i) * 0.12 * rise);
  });
  for (const P of parts) {
    const r = ease(lin(p, 0.24 + P.order * 0.06, 0.34 + P.order * 0.06));
    P.m.material.opacity = mix(0.0, 1, r);
    P.m.material.depthWrite = r > 0.5;
    if (P.edges) P.edges.visible = r < 0.99;
  }
  ghostMat.opacity = 0.42 * lin(p, 0.1, 0.2) * (1 - lin(p, 0.5, 0.62));
  front4.intensity = 1.4 * lin(p, 0.02, 0.16);
  camAt(KEYS4, p);
  if (!reduced) { tmpP.x += Math.sin(t * 0.21) * 0.12; tmpP.y += Math.sin(t * 0.17) * 0.06; } // same drift as scene 03
  s4.cam.position.copy(tmpP); s4.cam.lookAt(tmpT);
}

/* ───────────────────────── labels projected from 3D anchors ───────────────────────── */

const labelsEl = document.getElementById('labels');
const LABELS = [
  { s: 3, a: pc.userData.label, html: 'PC<small>Python Tkinter GUI</small>', on: [0.115, 0.3] },
  { s: 3, a: esp.userData.label, html: 'ESP32-CAM<small>TCP → UART 브리지 · 카메라</small>', on: [0.115, 0.3] },
  { s: 3, a: nuc.userData.label, html: 'NUCLEO-F411RE<small>명령 해석 · PWM 생성</small>', on: [0.115, 0.63] },
  ...servos.map((sv, i) => ({ s: 3, a: sv.lab, html: `${sv.id} ${sv.role}<small>${sv.model}</small>`, on: [0.6, 0.86], cls: i === 1 ? 'hot' : sv.model === 'SG90' ? 'sg' : '' })),
  { s: 3, a: servos[1].lab, html: '서보 6개<small>MG996R ×4 · SG90 ×2</small>', on: [0.115, 0.56] },
  { s: 3, path: 'wifi', at: 0.5, html: 'Wi-Fi · TCP 3333', on: [0.17, 0.32], cls: 'tag' },
  { s: 3, path: 'uartTx', at: 0.45, html: 'UART 선 · GPIO13 → PA10', on: [0.36, 0.48], cls: 'tag' },
  { s: 3, path: 'stream', at: 0.5, html: 'HTTP :81/stream · 영상', on: [0.83, 0.9], cls: 'tag' },
  ...asmServos.map(sv => ({ s: 4, a: sv.lab, html: `${sv.id} ${sv.role}<small>${sv.model}</small>`, on: [0.14, 0.62], cls: sv.model === 'SG90' ? 'sg' : '' })),
];
for (const L of LABELS) {
  L.el = document.createElement('div'); L.el.className = 'dl ' + (L.cls || ''); L.el.innerHTML = L.html; labelsEl.appendChild(L.el);
  if (L.path) { L.a = new THREE.Object3D(); L.a.position.copy(PATHS[L.path].curve.getPointAt(L.at)); L.a.position.y += 0.35; S.add(L.a); }
}
const pv = new THREE.Vector3();
const LABEL_TOP = 150; // keep labels (box + stem) clear of the fixed header and the scene menu
function updateLabels(scene, p, cam) {
  const vis = [];
  for (const L of LABELS) {
    let on = L.s === scene && p >= L.on[0] && p <= L.on[1];
    if (on) {
      L.a.getWorldPosition(pv); pv.project(cam);
      on = pv.z < 1 && Math.abs(pv.x) < 0.96 && Math.abs(pv.y) < 0.92;
      if (on) {
        if (!L.w) { L.w = L.el.offsetWidth + 14; L.h = L.el.offsetHeight + 8; }
        L.x = (pv.x * 0.5 + 0.5) * innerWidth;
        L.y = Math.max((-pv.y * 0.5 + 0.5) * innerHeight, LABEL_TOP + L.h);
        vis.push(L);
      }
    }
    L.el.style.opacity = on ? 1 : 0;
  }
  // labels that would overlap are moved apart: each label takes the nearest free slot (same x, shifted up or down) inside the safe band
  vis.sort((a, b) => a.y - b.y || a.x - b.x);
  const placed = [], yMin = LABEL_TOP + 40, yMax = innerHeight - 24;
  for (const L of vis) {
    const step = L.h + 6, y0 = L.y;
    let best = null;
    for (const k of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const y = y0 + k * step;
      if (y < yMin || y > yMax) continue;
      if (!placed.some(B => Math.abs(L.x - B.x) < (L.w + B.w) / 2 && Math.abs(y - B.y) < (L.h + B.h) / 2 + 2)) { best = y; break; }
    }
    L.y = best === null ? Math.min(Math.max(y0, yMin), yMax) : best;
    placed.push(L);
  }
  for (const L of vis) L.el.style.transform = `translate(${L.x.toFixed(1)}px, ${Math.min(L.y, innerHeight - 24).toFixed(1)}px) translate(-50%, -100%)`;
}

/* ───────────────────────── Scene 03 instruments and update ───────────────────────── */

const buf = document.getElementById('buf');
const BUFCH = ['S', '2', ':', '1', '2', '0', '0', '↵'];
for (let i = 0; i < 32; i++) buf.appendChild(document.createElement('i'));
const ck = [1, 2, 3].map(i => document.getElementById('ck' + i));
function drawUart() {
  // 'S' = 0x53 = 0101 0011b, sent LSB first: idle, start(0), 1 1 0 0 1 0 1 0, stop(1), idle
  const bits = [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 1];
  const labels = ['', '시작', '1', '1', '0', '0', '1', '0', '1', '0', '정지', ''];
  const x0 = 10, bw = 620 / bits.length, hi = 26, lo = 96;
  let d = `M ${x0} ${bits[0] ? hi : lo}`;
  bits.forEach((b, i) => { const y = b ? hi : lo, x = x0 + i * bw; if (i > 0 && b !== bits[i - 1]) d += ` L ${x} ${y}`; d += ` L ${x + bw} ${y}`; });
  let s = `<path d="${d}" fill="none" stroke="#ff6a1a" stroke-width="3" stroke-linejoin="round"/>`;
  for (let i = 1; i < bits.length - 1; i++) {
    const x = x0 + i * bw;
    s += `<line x1="${x}" y1="14" x2="${x}" y2="108" stroke="rgba(255,255,255,.08)"/>`;
    s += `<text class="${i > 1 && i < 10 ? 'bit' : ''}" x="${x + bw / 2}" y="138" text-anchor="middle">${labels[i]}</text>`;
  }
  s += `<line x1="${x0 + (bits.length - 1) * bw}" y1="14" x2="${x0 + (bits.length - 1) * bw}" y2="108" stroke="rgba(255,255,255,.08)"/>`;
  document.getElementById('uart').innerHTML = s;
}
function drawPwm() {
  const W = 620, x0 = 10, msPx = W / 46, hi = 26, lo = 96; // 46 ms window → widths are to scale
  let d = `M ${x0} ${lo}`;
  for (let k = 0; k < 3; k++) {
    const xs = x0 + (3 + k * 20) * msPx, xe = xs + 1.2 * msPx;
    if (xs > x0 + W) break;
    d += ` L ${xs} ${lo} L ${xs} ${hi} L ${xe} ${hi} L ${xe} ${lo}`;
  }
  d += ` L ${x0 + W} ${lo}`;
  const a = x0 + 3 * msPx, b = x0 + 23 * msPx;
  document.getElementById('pwm').innerHTML = `<path d="${d}" fill="none" stroke="#ff6a1a" stroke-width="3" stroke-linejoin="round"/>`
    + `<line x1="${a}" y1="122" x2="${b}" y2="122" stroke="#a3a7ad"/><text x="${(a + b) / 2}" y="144" text-anchor="middle">주기 20 ms</text>`
    + `<text class="bit" x="${a + 1.2 * msPx + 10}" y="22">1.2 ms HIGH</text>`;
}
drawUart(); drawPwm();

function along(sprite, path, raw, lift = 0.38) {
  if (raw <= 0 || raw >= 1) { sprite.visible = false; return; }
  sprite.visible = true;
  sprite.position.copy(path.curve.getPointAt(0.01 + raw * 0.98)); sprite.position.y += lift;
}
function update3(p, t) {
  const L = (name, a, b) => { PATHS[name].m.uniforms.uLit.value = ease(lin(p, a, b)); };
  L('wifi', 0.18, 0.29); L('uartTx', 0.37, 0.46); L('pwm2', 0.66, 0.75);
  L('uartRx', 0.80, 0.88); L('stream', 0.81, 0.9);
  const endFade = 1 - lin(p, 0.885, 0.935);
  for (const P of allPaths) P.m.uniforms.uShow.value = endFade;
  PATHS.stream.m.uniforms.uShow.value = mix(0.6, 1, lin(p, 0.79, 0.83)) * endFade;
  setDevAlpha(endFade);
  // the chip that is working on the line glows: ESP32 module while relaying, STM32 MCU while parsing
  const pulse = reduced ? 1 : 0.75 + 0.25 * Math.sin(t * 6);
  esp.userData.glow.emissiveIntensity = 0.8 * lin(p, 0.285, 0.30) * (1 - lin(p, 0.36, 0.375)) * pulse;
  nuc.userData.glow.emissiveIntensity = 1.3 * lin(p, 0.465, 0.485) * (1 - lin(p, 0.625, 0.65)) * pulse;
  const tt = reduced ? 0 : t;
  for (const P of allPaths) P.m.uniforms.uTime.value = tt;

  const W = PATHS.wifi, U = PATHS.uartTx;
  if (p < 0.18) { packet.visible = p > 0.14; packet.position.copy(W.curve.getPointAt(0.02)); packet.position.y += 0.38; packet.material.opacity = lin(p, 0.14, 0.17); }
  else if (p < 0.30) { along(packet, W, Math.max(1e-3, lin(p, 0.18, 0.29))); packet.material.opacity = 1; }
  else if (p < 0.37) { packet.visible = true; packet.position.lerpVectors(antP, escTx, ease(lin(p, 0.3, 0.335))); packet.position.y += 0.45; }
  else if (p < 0.47) along(packet, U, Math.max(1e-3, lin(p, 0.37, 0.46)), 0.32);
  else packet.visible = false;
  along(replyA, PATHS.uartRx, lin(p, 0.80, 0.86), 0.32);
  along(replyB, PATHS.uartRx, lin(p, 0.83, 0.89), 0.32);
  const sOn = lin(p, 0.81, 0.85) * endFade;
  streamFrames.forEach((f, i) => {
    f.visible = sOn > 0.001;
    const u = reduced ? (i + 0.5) / 4 : ((t * 0.11 + i / 4) % 1);
    f.position.copy(PATHS.stream.curve.getPointAt(clamp(u, 0.02, 0.98)));
    f.quaternion.copy(s3.cam.quaternion);
    f.material.opacity = sOn * Math.sin(Math.PI * u) ** 0.5;
    f.children[0].material.opacity = f.material.opacity * 0.9;
  });
  const nFill = Math.floor(lin(p, 0.5, 0.57) * BUFCH.length + 0.001);
  [...buf.children].forEach((c, i) => {
    const on = i < nFill;
    c.textContent = on ? BUFCH[i] : '';
    c.className = on ? (BUFCH[i] === '↵' ? 'nl' : 'on') : '';
  });
  ck.forEach((c, i) => c.classList.toggle('ok', p > 0.575 + i * 0.015));
  servos.forEach((sv, i) => { sv.hornPivot.rotation.y = i === 1 ? mix(0.35, -0.45, ease(lin(p, 0.74, 0.8))) : 0.35; });
  camAt(KEYS3, p);
  if (!reduced) { tmpP.x += Math.sin(t * 0.21) * 0.12; tmpP.y += Math.sin(t * 0.17) * 0.06; }
  s3.cam.position.copy(tmpP); s3.cam.lookAt(tmpT);
}

/* ───────────────────────── DOM scenes: 02 hardware, 04 reveal, 05 GUI, 06 results ───────────────────────── */

const hwWrap = document.getElementById('hwWrap'), hwVideo = document.getElementById('hwVideo');
const guiStage = document.getElementById('guiStage'), guiTilt = document.getElementById('guiTilt'), guiVideo = document.getElementById('guiVideo');
const wipeLine = document.getElementById('wipeLine'), endBg = document.getElementById('endBg'), still = document.getElementById('screenStill');
const logLines = [1, 2, 3].map(i => document.getElementById('lg' + i));
function want(video, on, btn) {
  if (on && !reduced) { if (video.paused) video.play().catch(() => {}); }
  else if (!on && !video.paused) video.pause();
}

function update2(p) {
  hwWrap.style.visibility = 'visible'; hwWrap.style.opacity = 1;
  const g = ease(lin(p, 0.3, 0.52));
  const vw = innerWidth / 100, vh = innerHeight / 100;
  const ins = [14 * vh * (1 - g), 6 * vw * (1 - g), 14 * vh * (1 - g), 50 * vw * (1 - g)];
  hwWrap.style.clipPath = `inset(${ins.map(v => v.toFixed(1) + 'px').join(' ')} round ${(18 * (1 - g)).toFixed(1)}px)`;
  hwWrap.style.setProperty('--shade', lin(p, 0.42, 0.55).toFixed(3));
  // while it is a panel on the right, shift the frame so the arm (left side of the shot) sits inside it
  hwVideo.style.transform = `translateX(${(26 * (1 - g)).toFixed(2)}vw)` + (reduced ? '' : ` scale(${mix(1.08, 1.0, p).toFixed(4)})`);
}
// Hand-off still: original frame at 62.0 s (1920×1080, sharpest in 59.5–64.5 s, ESP32 IP field covered).
// quad = corners of the GUI window in that frame (TL, TR, BR, BL), fitted from four matching GUI features (tools/fit_screen.py).
const STILL = { w: 1920, h: 1080, quad: [[1010.5, 191.9], [1471.8, 211.1], [1430.2, 523.5], [996.8, 494.1]] };
let stillFit = null;
function layoutStill() {
  const W = innerWidth, H = innerHeight, c = Math.max(W / STILL.w, H / STILL.h);
  const dw = STILL.w * c, dh = STILL.h * c, ox = (W - dw) * 0.5, oy = (H - dh) * 0.18; // same framing as the video (object-position 50% 18%)
  Object.assign(still.style, { left: `${ox}px`, top: `${oy}px`, width: `${dw}px`, height: `${dh}px` });
  const q = STILL.quad.map(([x, y]) => [x * c, y * c]);            // quad inside the displayed still
  const qcx = q.reduce((s, v) => s + v[0], 0) / 4, qcy = q.reduce((s, v) => s + v[1], 0) / 4;
  const qw = (q[1][0] - q[0][0] + q[2][0] - q[3][0]) / 2;
  const saved = guiTilt.style.transform, savedStage = stageEl.style.transform; guiTilt.style.transform = 'none'; stageEl.style.transform = '';
  const tr = guiTilt.getBoundingClientRect();                       // where the GUI recording sits in scene 05
  guiTilt.style.transform = saved; stageEl.style.transform = savedStage;
  // the photo zooms only part of the way (less upscaling); the GUI takes over the rest of the move
  const k = 0.66 * tr.width / qw;
  stillFit = { k, ox, oy, q, rest: tr, tx: tr.left + tr.width / 2 - ox - k * qcx, ty: tr.top + tr.height / 2 - oy - k * qcy };
}
function setStill(z, opacity) {
  still.style.visibility = opacity > 0.001 ? 'visible' : 'hidden';
  still.style.opacity = opacity.toFixed(3);
  const k = mix(1, stillFit.k, z), tx = mix(0, stillFit.tx, z), ty = mix(0, stillFit.ty, z);
  still.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${k.toFixed(4)})`;
  still.style.filter = `brightness(${mix(1, 0.34, z).toFixed(3)})`; // the zoomed photo around the screen recedes
  return { k, tx, ty };
}
// Homography that maps the unit square's corners to four points, as a CSS matrix3d (origin 0 0).
function quadMatrix(w, h, pts) {
  const src = [[0, 0], [w, 0], [w, h], [0, h]], A = [], B = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = src[i], [x, y] = pts[i];
    A.push([u, v, 1, 0, 0, 0, -x * u, -x * v]); B.push(x);
    A.push([0, 0, 0, u, v, 1, -y * u, -y * v]); B.push(y);
  }
  for (let c = 0; c < 8; c++) {                       // Gaussian elimination with partial pivoting
    let m = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r;
    [A[c], A[m]] = [A[m], A[c]]; [B[c], B[m]] = [B[m], B[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; B[r] -= f * B[c]; }
  }
  const [a, b, c2, d, e, f, g, hh] = B.map((v, i) => v / A[i][i]);
  return `matrix3d(${a},${d},0,${g},${b},${e},0,${hh},0,0,1,0,${c2},${f},0,1)`;
}
// The live GUI recording is laid onto the photographed laptop screen in its perspective,
// then straightens into its scene-05 place as the camera moves in.
function placeGui(z, st, opacity) {
  const { rest, ox, oy, q } = stillFit;
  const photo = q.map(([x, y]) => [ox + st.tx + st.k * x, oy + st.ty + st.k * y]);
  const e = Math.pow(z, 1.6);
  const target = [[rest.left, rest.top], [rest.right, rest.top], [rest.right, rest.bottom], [rest.left, rest.bottom]];
  const pts = photo.map((pt, i) => [mix(pt[0], target[i][0], e) - rest.left, mix(pt[1], target[i][1], e) - rest.top]);
  guiStage.style.visibility = opacity > 0.001 ? 'visible' : 'hidden';
  guiStage.style.opacity = opacity.toFixed(3);
  guiTilt.style.transform = e >= 0.999 ? 'none' : quadMatrix(rest.width, rest.height, pts);
  guiTilt.style.borderRadius = `${(14 * e).toFixed(1)}px`;
  guiTilt.style.boxShadow = e > 0.5 ? '' : 'none';
  guiVideo.style.transform = '';
}
function update4dom(p) {
  const w = ease(lin(p, 0.80, 0.89));
  const settle = lin(p, 0.895, 0.915), zoom = ease(lin(p, 0.94, 1.0));
  const st = setStill(zoom, settle);
  // the real GUI recording fades in on the photographed screen before the camera moves in
  if (p > 0.9) placeGui(zoom, st, lin(p, 0.91, 0.935)); else { guiStage.style.visibility = 'hidden'; guiTilt.style.transform = ''; }
  if (w <= 0 || settle >= 1) { hwWrap.style.visibility = 'hidden'; wipeLine.style.opacity = 0; return; }
  hwWrap.style.visibility = 'visible'; hwWrap.style.opacity = 1;
  hwWrap.style.clipPath = `inset(0 ${((1 - w) * 100).toFixed(2)}% 0 0)`;
  hwWrap.style.setProperty('--shade', '0.6');
  hwVideo.style.transform = '';
  wipeLine.style.opacity = w < 1 ? 1 : 0;
  wipeLine.style.transform = `translateX(${(w * innerWidth).toFixed(1)}px)`;
}
// GUI capture is 1510×1080; zoom windows are fractions of that frame
const GUI_VIEWS = [[1, 0.5, 0.5], [1.55, 0.31, 0.64], [2.5, 0.8, 0.645], [1, 0.5, 0.5]];
function update5(p) {
  guiStage.style.visibility = 'visible'; guiStage.style.opacity = 1;
  guiTilt.style.transform = 'none'; guiTilt.style.borderRadius = ''; guiTilt.style.boxShadow = '';
  // what is left of the zoomed photo around the screen fades away
  setStill(1, 1 - lin(p, 0.0, 0.07));
  const seg = p < 0.36 ? [0, 1, lin(p, 0.12, 0.3)] : p < 0.68 ? [1, 2, lin(p, 0.38, 0.52)] : [2, 3, lin(p, 0.7, 0.84)];
  const [a, b, kk] = seg, k = ease(kk);
  const s = mix(GUI_VIEWS[a][0], GUI_VIEWS[b][0], k), cx = mix(GUI_VIEWS[a][1], GUI_VIEWS[b][1], k), cy = mix(GUI_VIEWS[a][2], GUI_VIEWS[b][2], k);
  const x0 = clamp(cx - 0.5 / s, 0, 1 - 1 / s), y0 = clamp(cy - 0.5 / s, 0, 1 - 1 / s);
  guiVideo.style.transform = `scale(${s.toFixed(4)}) translate(${(-x0 * 100).toFixed(3)}%, ${(-y0 * 100).toFixed(3)}%)`;
  logLines.forEach((l, i) => l.classList.toggle('on', p > 0.72 + i * 0.05));
}

/* ───────────────────────── composer, layout, loop ───────────────────────── */

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(S, s3.cam);
composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.75, 0.5, 1.45);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const tracks = [1, 2, 3, 4, 5, 6].map(i => document.getElementById('t' + i));
let geo = [];
function layout() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  s1mat.uniforms.uRes.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
  for (const c of [s1.cam, s3.cam, s4.cam]) c.aspect = w / h;
  s1.cam.updateProjectionMatrix();
  // 3D subjects sit in the right ~60 % while the text column stays left
  for (const c of [s3.cam, s4.cam]) { if (w > 900) c.setViewOffset(w, h, -w * 0.17, 0, w, h); else c.clearViewOffset(); c.updateProjectionMatrix(); }
  refreshGeo();
}
function refreshGeo() {
  geo = tracks.map(el => ({ top: el.offsetTop, len: el.offsetHeight - innerHeight }));
  layoutStill();
}
addEventListener('resize', layout); layout();
// content above the tracks (images, fonts) can change the page height after load
let bodyH = document.body.offsetHeight;
new ResizeObserver(() => { if (document.body.offsetHeight !== bodyH) { bodyH = document.body.offsetHeight; refreshGeo(); } }).observe(document.body);

const overlays = [...document.querySelectorAll('#hud .o')].map(el => ({
  el, s: +el.dataset.s, a: +el.dataset.a, b: +el.dataset.b, f: +(el.dataset.f || 0.03),
}));
function updateOverlays(scene, p) {
  for (const O of overlays) {
    let v = 0;
    if (O.s === scene) v = O.a < 0 ? 1 - lin(p, O.b - O.f, O.b) : lin(p, O.a, O.a + O.f) * (1 - lin(p, O.b - O.f, O.b));
    O.el.style.opacity = v.toFixed(3);
    O.el.style.visibility = v > 0.001 ? 'visible' : 'hidden';
    O.el.style.transform = `translate3d(0, ${reduced ? 0 : ((1 - v) * (p < O.a + O.f ? 26 : -18)).toFixed(1)}px, 0)`;
  }
}

// Scenes 03/04 are fill-rate bound on integrated GPUs: scale the 3D render resolution (DOM text stays sharp).
const PR_MAX = renderer.getPixelRatio();
let pr3d = PR_MAX, adaptAcc = 0, adaptN = 0;
function adapt(dt) {
  adaptAcc += dt; adaptN++;
  if (adaptAcc < 0.75) return;
  const fps = adaptN / adaptAcc; adaptAcc = 0; adaptN = 0;
  const next = fps < 52 ? Math.max(0.6, pr3d - 0.1) : fps > 70 ? Math.min(PR_MAX, pr3d + 0.05) : pr3d;
  if (Math.abs(next - pr3d) > 0.001) { pr3d = next; composer.setPixelRatio(pr3d); }
}

const fadeEl = document.getElementById('fade'), scrimEl = document.getElementById('scrim'), fpsEl = document.getElementById('fps');
const sceneLinks = [...document.querySelectorAll('.scenenav a')];
for (const a of sceneLinks) {
  a.addEventListener('click', e => {
    e.preventDefault();
    const el = document.querySelector(a.getAttribute('href'));
    const y = el.offsetTop + (el.id === 't1' ? 0 : innerHeight * 0.05);
    scrollTo({ top: y, behavior: 'smooth' });
  });
}
if (Q.has('debug')) fpsEl.hidden = false;
window.__perf = { frames: [] };

let smooth = scrollY, last = performance.now(), fpsAcc = 0, fpsN = 0, lastScene = 0, wasOff = true;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const target = scrollY;
  // The stage is pinned to the viewport only while the six tracks are on screen; before and after it scrolls with the page.
  const top1 = geo[0].top, endY = geo[5].top + geo[5].len;
  const dy = target < top1 ? top1 - target : target > endY ? endY - target : 0;
  const off = Math.abs(dy) >= innerHeight - 1;
  stageEl.style.transform = dy ? `translate3d(0, ${dy.toFixed(1)}px, 0)` : '';
  stageEl.style.visibility = off ? 'hidden' : 'visible';
  if (off) {
    if (!wasOff) { hwVideo.pause(); guiVideo.pause(); wasOff = true; }
    smooth = target; requestAnimationFrame(frame); return;
  }
  wasOff = false;
  window.__perf.frames.push(dt * 1000); if (window.__perf.frames.length > 6000) window.__perf.frames.shift();
  smooth = smooth + (target - smooth) * (1 - Math.pow(1 - 0.11, dt * 60));
  if (Math.abs(target - smooth) < 0.05) smooth = target;
  let scene = 1;
  for (let i = 0; i < 6; i++) if (smooth >= geo[i].top) scene = i + 1;
  const p = clamp((smooth - geo[scene - 1].top) / geo[scene - 1].len);
  const t = now / 1000;

  // scene changes reset the DOM media layers
  if (scene !== lastScene) {
    hwWrap.style.visibility = 'hidden'; guiStage.style.visibility = 'hidden'; wipeLine.style.opacity = 0; endBg.style.opacity = 0;
    still.style.visibility = 'hidden';
    adaptAcc = 0; adaptN = 0; lastScene = scene;
  }
  const uses3d = scene === 1 || scene === 3 || scene === 4;
  canvas.style.visibility = uses3d ? 'visible' : 'hidden';
  if (scene === 1) { update1(p, t); renderer.toneMappingExposure = 1; renderer.render(s1.scene, s1.cam); }
  else if (scene === 3) { update3(p, t); renderPass.scene = S; renderPass.camera = s3.cam; composer.render(); adapt(dt); }
  else if (scene === 4) { update4(p, t); renderPass.scene = A; renderPass.camera = s4.cam; composer.render(); adapt(dt); }
  if (scene === 2) update2(p);
  if (scene === 4) update4dom(p);
  if (scene === 5) update5(p);
  // 05 -> 06: the GUI dissolves into the dimmed photo of scene 06 (no black seam)
  endBg.style.opacity = scene === 6 ? 1 : scene === 5 ? ease(lin(p, 0.93, 1)).toFixed(3) : 0;
  if (scene === 5) guiStage.style.opacity = (1 - ease(lin(p, 0.95, 1))).toFixed(3);
  want(hwVideo, scene === 2 || (scene === 4 && p > 0.78 && p < 0.92), null);
  want(guiVideo, scene === 5 || (scene === 4 && p > 0.9), null);

  // black at the seams between scenes, except 03->04 (match cut on the servos), 04->05 (zoom into the laptop screen)
  // and 05->06 (dissolve); scene 01 already closes to black by itself
  const fin = scene === 1 || scene === 4 || scene === 5 || scene === 6 ? 0 : 1 - lin(p, 0, 0.035);
  const fout = scene === 6 || scene === 3 || scene === 4 || scene === 5 ? 0 : lin(p, 0.965, 1);
  fadeEl.style.opacity = Math.max(fin, fout).toFixed(3);
  scrimEl.style.opacity = (scene === 1 && p > 0.43 && p < 0.95) ? 0.8 : scene === 3 || (scene === 4 && (p < 0.8 || p > 0.93)) || (scene === 5 && p < 0.08) ? 1 : 0;
  labelsEl.style.visibility = scene === 3 || scene === 4 ? 'visible' : 'hidden';
  updateLabels(scene, p, scene === 4 ? s4.cam : s3.cam);
  updateOverlays(scene, p);
  sceneLinks.forEach((a, i) => a.classList.toggle('on', scene === i + 1));

  window.__state = { scene, p, loaded: nLoaded, failed: nFailed, pr3d, hwPlaying: !hwVideo.paused, guiPlaying: !guiVideo.paused };
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { fpsEl.textContent = `${Math.round(fpsN / fpsAcc)} fps`; fpsAcc = 0; fpsN = 0; }
  requestAnimationFrame(frame);
}

/* ───────────────────────── debug: path visibility check ───────────────────────── */

if (Q.has('debug')) {
  window.__dbg = { renderer, composer, bloom, PATHS, s3, s4, packet };
  const occluders = [];
  S.traverse(o => { if ((o.isMesh || o.isInstancedMesh) && !o.userData.isPath && !o.isSprite && o.material && !o.material.transparent) occluders.push(o); });
  const rc = new THREE.Raycaster(), camPos = new THREE.Vector3(), dir = new THREE.Vector3(), ndc = new THREE.Vector3();
  // For each path: fraction of samples inside the frame, fraction of those not hidden by geometry,
  // and "internal gaps" = hidden runs inside the frame with visible samples on both sides (what reads as a broken line).
  window.__pathCheck = (N = 160) => {
    s3.cam.updateMatrixWorld(); camPos.setFromMatrixPosition(s3.cam.matrixWorld);
    const out = {};
    for (const P of allPaths) {
      if (P.m.uniforms.uShow.value < 0.05) continue;
      let inF = 0, vis = 0, gaps = 0, run = 0, seenVis = false;
      for (let i = 0; i < N; i++) {
        const pt = P.curve.getPointAt(i / (N - 1));
        ndc.copy(pt).project(s3.cam);
        const inside = Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1;
        if (!inside) { run = 0; seenVis = false; continue; }
        inF++;
        dir.subVectors(pt, camPos); const dist = dir.length(); dir.normalize();
        rc.set(camPos, dir); rc.far = dist - 0.06;
        const hidden = rc.intersectObjects(occluders, false).length > 0;
        if (hidden) run++;
        else { if (run > 0 && seenVis) gaps++; run = 0; seenVis = true; vis++; }
      }
      out[P.name] = { inFrame: +(inF / N).toFixed(2), visibleInFrame: inF ? +(vis / inF).toFixed(3) : null, internalGaps: gaps };
    }
    return out;
  };
}

loadFrames();
requestAnimationFrame(frame);
