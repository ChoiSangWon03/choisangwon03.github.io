/* 학습 한 스텝 3D 장면 (개념 시각화).
   단계 순서·반복 횟수는 RTL 상태 머신과 같고, 모양과 밝기는 개념입니다. 실제 RTL은 곱셈기 하나로 한 번에 한 연결씩 계산하므로
   이 장면도 "지금 계산 중인 연결 하나"를 밝은 신호 펄스로 보여 주고 나머지는 어둡게 둡니다. three.js는 vendor 사본(MIT). */
import * as THREE from '../../assets/vendor/three/three.module.min.js';

const NI = 64, NH = 16, NO = 10, NS = NI * NH + NH * NO; // 선 1,184개
const ACT = [1, 0, .7, .9, 0, .5, .8, .3, 0, .6, .95, .4, .75, 0, .55, .85]; // 개념: ReLU로 꺼진 뉴런(0)
const SC = [.05, .1, .12, .45, .3, .08, .02, .1, .07, .04], TGT = 3;
const DIGIT3 = [0,0,1,1,1,1,0,0, 0,1,1,0,0,1,1,0, 0,0,0,0,0,1,1,0, 0,0,0,1,1,1,0,0, 0,0,0,0,0,1,1,0, 0,1,1,0,0,1,1,0, 0,0,1,1,1,1,0,0, 0,0,0,0,0,0,0,0];
const CY = [.21, .83, 1], MG = [1, .31, .64], AM = [1, .76, .28];
const SLATE = [.30, .50, .75], AMT = [.85, .58, .16], NODE = [.18, .27, .38], WHITE = [1, 1, 1];
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// 단계별 카메라: [시선 x, 방위각, 높이각, 거리 배율]
const CAM = [[0, -.25, .14, 1.12], [-2.4, -.22, .16, 1.0], [2.6, -.1, .18, .98], [.6, .5, .2, 1.02], [2.8, .25, .36, .98], [-2.4, .1, .34, 1.0], [0, 0, .14, 1.12]];

function dot() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 4, 32, 32, 30); g.addColorStop(0, '#fff'); g.addColorStop(.6, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

export function create(canvas, host, labels) {
  const api = { onfail: null };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  let lost = false, lastSt = null, lastP = 0, visible = true, raf = 0, snap = true;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1.6, .1, 100);
  const inP = [], hidP = [], outP = [];
  for (let i = 0; i < NI; i++) inP.push([-6.6, (3.5 - (i >> 3)) * .42, ((i & 7) - 3.5) * .42]);
  for (let j = 0; j < NH; j++) hidP.push([0, (1.5 - (j >> 2)) * .8, ((j & 3) - 1.5) * .8]);
  for (let k = 0; k < NO; k++) outP.push([6.6, (4.5 - k) * .5, 0]);
  const ends = s => s < 1024 ? [inP[s & 63], hidP[s >> 6]] : [hidP[(s - 1024) & 15], outP[(s - 1024) >> 4]];

  // 바탕 선 1,184개: 아주 은은하게. 갱신이 끝난 곳은 호박색으로 옅게 물듭니다.
  const lp = new Float32Array(NS * 6), lc = new Float32Array(NS * 6);
  for (let s = 0; s < NS; s++) { const [a, b] = ends(s); lp.set(a, s * 6); lp.set(b, s * 6 + 3); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.BufferAttribute(lc, 3));
  const lm = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .032, depthWrite: false });
  scene.add(new THREE.LineSegments(lg, lm));
  // 바닥 격자: 깊이감용(개념 장식, 데이터 아님)
  { const gp = []; for (let i = -8; i <= 8; i++) { gp.push(i * 1.0, -3.6, -4, i * 1.0, -3.6, 4); } for (let j = -4; j <= 4; j++) { gp.push(-8, -3.6, j, 8, -3.6, j); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
    scene.add(new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: 0x2a4a66, transparent: true, opacity: .16, depthWrite: false }))); }
  const setBase = (s, c) => { lc[s * 6] = lc[s * 6 + 3] = c[0]; lc[s * 6 + 1] = lc[s * 6 + 4] = c[1]; lc[s * 6 + 2] = lc[s * 6 + 5] = c[2]; };

  // 현재 계산 중인 선 (최대 64개): 밝게
  const MAXA = 72, ap = new Float32Array(MAXA * 6), ac = new Float32Array(MAXA * 6);
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(ap, 3)); ag.setAttribute('color', new THREE.BufferAttribute(ac, 3)); ag.setDrawRange(0, 0);
  const am = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .9, depthWrite: false, blending: THREE.AdditiveBlending });
  scene.add(new THREE.LineSegments(ag, am));
  let actN = 0;

  // 노드
  const tex = dot(), layers = [];
  function pts(P, size, add) {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(P.length * 3), col = new Float32Array(P.length * 3);
    P.forEach((p, i) => pos.set(p, i * 3)); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size, map: tex, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true, alphaTest: .02, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    const o = new THREE.Points(g, m); scene.add(o); const L = { o, col, g }; layers.push(L); return L;
  }
  const L0 = pts(inP, .3), L1 = pts(hidP, .55), L2 = pts(outP, .6);
  // 신호 펄스: 머리 1 + 꼬리 4
  const PN = 5, pg = new THREE.BufferGeometry(), ppos = new Float32Array(PN * 3), pcol = new Float32Array(PN * 3);
  pg.setAttribute('position', new THREE.BufferAttribute(ppos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
  const pm = new THREE.PointsMaterial({ size: .62, map: tex, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true, alphaTest: .02, blending: THREE.AdditiveBlending });
  scene.add(new THREE.Points(pg, pm));
  // 손실 표시: 정답 클래스 노드를 감싸는 고리 (OF·HD 단계)
  const rc = document.createElement('canvas'); rc.width = rc.height = 64; { const x = rc.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(32, 32, 24, 0, 7); x.stroke(); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(outP[TGT], 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute([1, .31, .64], 3));
  const ring = new THREE.Points(rg, new THREE.PointsMaterial({ size: 1.25, map: new THREE.CanvasTexture(rc), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true, alphaTest: .02, blending: THREE.AdditiveBlending })); ring.visible = false; scene.add(ring);
  let head = null; // { a, b, col, mode: 'fw' | 'bk' | 'up' }

  function setA(n, a, b, c) { ap.set(a, n * 6); ap.set(b, n * 6 + 3); ac.set(c, n * 6); ac.set(c, n * 6 + 3); }
  function setN(L, i, c) { L.col[i * 3] = c[0]; L.col[i * 3 + 1] = c[1]; L.col[i * 3 + 2] = c[2]; }

  function paint(st) {
    const { ph, a, b } = st;
    // 바탕: 기본 슬레이트, 갱신이 끝난 곳은 호박색
    for (let s = 0; s < NS; s++) setBase(s, SLATE);
    if (ph >= 3) for (let k = 0; k < NO; k++) for (let h = 0; h < NH; h++) { if (ph > 3 || k < a || (k === a && h <= b)) setBase(1024 + k * 16 + h, AMT); }
    if (ph >= 4) for (let j = 0; j < NH; j++) for (let i = 0; i < NI; i++) { if (ph > 4 || j < a || (j === a && i <= b)) setBase(j * 64 + i, AMT); }
    lg.attributes.color.needsUpdate = true;
    // 강조: 지금 계산 중인 뉴런에 모이는 선(이미 더한 것은 중간 밝기, 지금 연결은 가장 밝게)
    actN = 0; head = null;
    const add = (s, c) => { const [x, y] = ends(s); setA(actN++, x, y, c); };
    if (ph === 0) { for (let i = 0; i <= b; i++) add(a * 64 + i, mul(CY, i === b ? 1 : .2)); head = { a: inP[b], b: hidP[a], col: CY, mode: 'fw' }; }
    else if (ph === 1) { for (let h = 0; h <= b; h++) add(1024 + a * 16 + h, mul(CY, h === b ? 1 : .3)); head = { a: hidP[b], b: outP[a], col: CY, mode: 'fw' }; }
    else if (ph === 2) { for (let k = 0; k <= b; k++) add(1024 + k * 16 + a, mul(MG, k === b ? 1 : .32)); head = { a: outP[b], b: hidP[a], col: MG, mode: 'bk' }; }
    else if (ph === 3) { for (let h = 0; h <= b; h++) add(1024 + a * 16 + h, mul(AM, h === b ? 1 : .3)); head = { a: hidP[b], b: outP[a], col: AM, mode: 'up' }; }
    else if (ph === 4) { for (let i = 0; i <= b; i++) add(a * 64 + i, mul(AM, i === b ? 1 : .2)); head = { a: inP[b], b: hidP[a], col: AM, mode: 'up' }; }
    ag.setDrawRange(0, actN * 2); ag.attributes.position.needsUpdate = true; ag.attributes.color.needsUpdate = true;
    // 노드
    for (let i = 0; i < NI; i++) { let c = DIGIT3[i] ? mix(NODE, CY, .8) : NODE; if (ph >= 0 && ph <= 4 && (ph === 0 || ph === 4) && i === b) c = ph === 0 ? WHITE : mix(AM, WHITE, .4); setN(L0, i, c); }
    for (let j = 0; j < NH; j++) {
      const on = ACT[j] > 0, lv = .35 + .65 * ACT[j]; let c = NODE;
      if (ph === 0) c = j < a ? (on ? mul(CY, lv) : NODE) : j === a ? WHITE : NODE;
      else if (ph === 1 || ph === 3 || ph === 5) c = on ? mul(CY, lv) : NODE;
      else if (ph === 2) c = j < a ? (on ? mul(MG, lv) : NODE) : j === a ? mix(MG, WHITE, .35) : (on ? mul(CY, lv * .7) : NODE);
      else if (ph === 4) c = j < a ? (on ? mul(AM, lv) : NODE) : j === a ? mix(AM, WHITE, .35) : (on ? mul(CY, lv * .6) : NODE);
      setN(L1, j, c);
    }
    for (let k = 0; k < NO; k++) {
      const lv = .35 + .65 * SC[k] / .45; let c = NODE;
      if (ph === 1) c = k < a ? mul(CY, lv) : k === a ? WHITE : NODE;
      else if (ph === 2) c = mul(CY, lv);
      else if (ph === 3) c = k < a ? mul(AM, .9) : k === a ? mix(AM, WHITE, .35) : mul(CY, lv * .7);
      else if (ph === 4) c = mul(AM, .7);
      else if (ph === 5) c = mul(CY, .8);
      if (k === TGT && ph >= 1 && ph <= 2) c = mix(c, MG, .55);
      setN(L2, k, c);
    }
    for (const L of layers) L.g.attributes.color.needsUpdate = true;
    ring.visible = ph === 1 || ph === 2;
  }

  // 카메라: 단계마다 목표를 정하고 부드럽게 따라갑니다.
  const cs = { x: 0, az: -.35, el: .16, d: 1.08 };
  function camTarget(st, p) { const i = st.ph + 1, c = CAM[Math.max(0, Math.min(CAM.length - 1, i))]; return { x: c[0], az: c[1] + .05 * (p - .5), el: c[2], d: c[3] }; }
  function size() {
    const w = Math.max(2, host.clientWidth), h = Math.max(2, host.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.setViewOffset(w, h, 0, h * .075, w, h); cam.updateProjectionMatrix();
    const t = Math.tan(cam.fov * Math.PI / 360); api.R = Math.max(8.4 / (t * cam.aspect), 3.7 / t, 10);
  }
  const v = new THREE.Vector3();
  function place() {
    const w = host.clientWidth, h = host.clientHeight;
    [[-6.6, -2.2, 0], [0, -1.8, 0], [6.6, -3, 0]].forEach((p, i) => { v.set(p[0], p[1], p[2]).project(cam); const ok = v.z < 1; labels[i].style.left = ((v.x + 1) / 2 * w) + 'px'; labels[i].style.top = ((1 - v.y) / 2 * h + 4) + 'px'; labels[i].style.opacity = ok ? 1 : 0; });
    // 지금 계산 중인 두 뉴런의 이름표 (labels[3]=출발, labels[4]=도착)
    [0, 1].forEach(q => { const el = labels[3 + q]; if (!el) return; if (!head) { el.style.opacity = 0; return; } const P = q ? head.b : head.a; v.set(P[0], P[1], P[2]).project(cam); el.style.left = ((v.x + 1) / 2 * w) + 'px'; el.style.top = ((1 - v.y) / 2 * h) + 'px'; el.style.opacity = v.z < 1 ? 1 : 0; });
  }
  let t0 = performance.now(), lastT = t0;
  function frame(now) {
    raf = 0; if (lost || !lastSt) return;
    const dt = Math.min(.1, (now - lastT) / 1000); lastT = now; const T = (now - t0) / 1000;
    const tg = camTarget(lastSt, lastP), k = snap ? 1 : 1 - Math.pow(.0009, dt); snap = false;
    cs.x += (tg.x - cs.x) * k; cs.az += (tg.az - cs.az) * k; cs.el += (tg.el - cs.el) * k; cs.d += (tg.d - cs.d) * k;
    const R = api.R * cs.d, az = cs.az + .025 * Math.sin(T * .35);
    cam.position.set(cs.x + R * Math.sin(az) * Math.cos(cs.el), R * Math.sin(cs.el) + .6, R * Math.cos(az) * Math.cos(cs.el)); cam.lookAt(cs.x, -.9, 0);
    // 신호 펄스
    if (head) {
      const A = head.a, B = head.b; let u;
      for (let i = 0; i < PN; i++) {
        if (head.mode === 'up') u = .5 + .22 * Math.sin(T * 7 - i * .55); else { u = ((T * 1.15 - i * .07) % 1 + 1) % 1; }
        const w = 1 - i / PN, c = head.mode === 'up' ? mul(head.col, .5 + .5 * Math.abs(Math.sin(T * 7))) : mul(head.col, w);
        ppos[i * 3] = A[0] + (B[0] - A[0]) * u; ppos[i * 3 + 1] = A[1] + (B[1] - A[1]) * u; ppos[i * 3 + 2] = A[2] + (B[2] - A[2]) * u;
        pcol[i * 3] = c[0]; pcol[i * 3 + 1] = c[1]; pcol[i * 3 + 2] = c[2];
      }
      pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true; pg.setDrawRange(0, head.mode === 'up' ? 1 : PN);
    } else pg.setDrawRange(0, 0);
    renderer.render(scene, cam); place();
    if (visible) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && visible && !lost) raf = requestAnimationFrame(frame); };
  api.resize = () => { size(); snap = true; kick(); };
  let key = '';
  api.head = () => head; api.render = (st, p, force) => {
    lastSt = st; lastP = p; if (lost) return;
    const k = st.ph + ':' + st.a + ':' + st.b; if (force || k !== key) { key = k; paint(st); }
    kick();
  };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }).observe(host);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; size(); snap = true; key = ''; if (lastSt) api.render(lastSt, lastP, true); });
  api.loseForTest = () => renderer.getContext().getExtension('WEBGL_lose_context')?.loseContext();
  api.restoreForTest = () => renderer.getContext().getExtension('WEBGL_lose_context')?.restoreContext();
  window.__gl = api;
  return api;
}
