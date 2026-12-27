/* 지그 3D 뷰어. 실제 STL(지그·부품)을 그대로 그리고, 같은 좌표계(assembly frame, +Z 위)에서
   분해/삽입, 단면, Datum A·B·C, 검증이 읽는 원(ring)을 겹쳐 보여 줍니다.
   "코드 재현 형상"은 입력 JSON 숫자만으로 다시 만든 기하(실제 CAD 아님)입니다. three.js는 vendor 사본(MIT). */
import * as THREE from '../../assets/vendor/three/three.module.min.js';
import { readTriangles, core, features } from './core.js';

const COL = { jig: 0x6f8fb4, wp: 0xe3a84a, proc: 0x7fb7a4, procWp: 0xd98f5a, edge: 0x0b1424, cap: 0x2a3b55, capWp: 0x6a4a1e, A: 0x2fd0ff, B: 0xff58b2, C: 0x7dff9a, ringHole: 0xffc24d, ringPin: 0x2fd0ff, ringMount: 0x9fb4d0, stl: 0xff58b2 };

function geomFromStl(buf) {
  const r = readTriangles(buf), n = r.n, pos = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) pos[i * 9 + k] = r.tris[i * 12 + 3 + k];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function circlePts(cx, cy, r, z, n = 96) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; a[i * 3] = cx + r * Math.cos(t); a[i * 3 + 1] = cy + r * Math.sin(t); a[i * 3 + 2] = z; }
  return a;
}
function loop(pts, color, w = 1) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const l = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: .95, depthTest: false }));
  l.renderOrder = 5; return l;
}
function rectShape(x0, y0, x1, y1) { const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath(); return s; }
function holePath(cx, cy, r) { const p = new THREE.Path(); p.absarc(cx, cy, r, 0, Math.PI * 2, true); return p; }
function box(x0, x1, y0, y1, z0, z1) { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g; }

/* 입력 JSON → 코드 재현 형상(지그 / 부품 두 geometry 목록) */
export function buildProcedural(p) {
  const c = core(p), f = features(p);
  const plate = rectShape(-c.L / 2, -c.W / 2, c.L / 2, c.W / 2);
  f.mount_holes.forEach(([x, y, r]) => plate.holes.push(holePath(x, y, r)));
  const jig = [new THREE.ExtrudeGeometry(plate, { depth: c.T, bevelEnabled: false, curveSegments: 40 })];
  const [fx, fy] = [f.fence_x, f.fence_y];
  jig.push(box(fx[0], fx[1], fx[2], fx[3], c.T, c.T + c.hf), box(fy[0], fy[1], fy[2], fy[3], c.T, c.T + c.hf));
  c.pins.forEach(([x, y, r], i) => { const g = new THREE.CylinderGeometry(r, r, c.pin_h[i], 64); g.rotateX(Math.PI / 2); g.translate(x, y, c.T + c.pin_h[i] / 2); jig.push(g); });
  const ws = rectShape(-c.wl / 2, -c.ww / 2, c.wl / 2, c.ww / 2);
  c.holes.forEach(([x, y, r]) => ws.holes.push(holePath(x, y, r)));
  const wg = new THREE.ExtrudeGeometry(ws, { depth: c.wh, bevelEnabled: false, curveSegments: 40 });
  wg.translate(0, 0, c.T);
  return { jig, wp: [wg] };
}

export function createViewer(host, opts = {}) {
  const canvas = host.querySelector('canvas'), api = { onfail: null, onframe: null };
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return null; }
  renderer.setClearColor(0x000000, 0); renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1.6, 1, 2000);
  cam.up.set(0, 0, 1);
  scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x1a2230, 1.05));
  const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(-80, -120, 160); scene.add(key);
  const fill = new THREE.DirectionalLight(0x9fc0ff, .8); fill.position.set(140, 90, 60); scene.add(fill);

  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), planes = [plane];
  const state = { az: -.62, el: .5, dist: 230, tx: 0, ty: 0, tz: 8, lift: 0, section: false, secPos: 0, datum: false, rings: false, mode: 'stl', overlay: false, params: null, alive: true, dirty: true, anim: 0 };
  const root = new THREE.Group(); scene.add(root);
  const jigG = new THREE.Group(), wpG = new THREE.Group(), procJ = new THREE.Group(), procW = new THREE.Group(), ovl = new THREE.Group(), datumG = new THREE.Group(), ringG = new THREE.Group();
  const wpMove = new THREE.Group(); wpMove.add(wpG, procW);
  root.add(jigG, procJ, wpMove, ovl, datumG);
  wpMove.add(ringG); // 부품 구멍 원은 부품과 함께 움직인다. 지그 원은 아래에서 따로
  const ringJ = new THREE.Group(); root.add(ringJ);
  const labels = {};
  host.querySelectorAll('[data-lab]').forEach(el => { labels[el.dataset.lab] = el; });
  let labPts = {};

  function clearGroup(g) { while (g.children.length) { const o = g.children.pop(); o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => x.dispose()); }); } }

  function solid(geoms, color, capColor, edgeAngle = 28, target) {
    geoms.forEach(g => {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .12, flatShading: true, clippingPlanes: planes, side: THREE.FrontSide });
      const m = new THREE.Mesh(g, mat);
      const cap = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: capColor, side: THREE.BackSide, clippingPlanes: planes }));
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, edgeAngle), new THREE.LineBasicMaterial({ color: COL.edge, transparent: true, opacity: .55, clippingPlanes: planes }));
      target.add(m, cap, e);
    });
  }

  /* ---- 데이터 입력 ---- */
  api.setStl = (jigBuf, wpBuf, params) => {
    clearGroup(jigG); clearGroup(wpG); clearGroup(ovl);
    const jg = geomFromStl(jigBuf), wg = geomFromStl(wpBuf);
    solid([jg], COL.jig, COL.cap, 30, jigG); solid([wg], COL.wp, COL.capWp, 30, wpG);
    // 겹쳐 비교용 선(STL 모서리만)
    [jg, wg].forEach(g => ovl.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), new THREE.LineBasicMaterial({ color: COL.stl, transparent: true, opacity: .9, depthTest: false }))));
    ovl.children.forEach(o => { o.renderOrder = 6; });
    api.setParams(params, true);
    fit(params); state.dirty = true; kick();
  };
  api.setParams = (params, keepProc) => {
    state.params = params; buildGuides(params);
    if (!keepProc || state.mode === 'proc') rebuildProc(params);
    state.dirty = true; kick();
  };
  function rebuildProc(params) {
    clearGroup(procJ); clearGroup(procW);
    const b = buildProcedural(params);
    solid(b.jig, COL.proc, COL.cap, 28, procJ); solid(b.wp, COL.procWp, COL.capWp, 28, procW);
  }
  function buildGuides(p) {
    clearGroup(datumG); clearGroup(ringG); clearGroup(ringJ);
    const c = core(p), f = features(p), T = c.T;
    const quad = (pts, color) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false }));
      const e = new THREE.LineLoop(g.clone(), new THREE.LineBasicMaterial({ color, transparent: true, opacity: .9 }));
      const grp = new THREE.Group(); grp.add(m, e); grp.renderOrder = 4; return grp;
    };
    const L2 = c.L / 2, W2 = c.W / 2, xb = -(c.wl / 2 + c.cf), yb = -(c.ww / 2 + c.cf), top = T + c.hf;
    datumG.add(quad([-L2, -W2, T, L2, -W2, T, L2, W2, T, -L2, W2, T], COL.A));
    datumG.add(quad([xb, -W2, T, xb, W2, T, xb, W2, top, xb, -W2, top], COL.B));
    datumG.add(quad([-L2, yb, T, L2, yb, T, L2, yb, top, -L2, yb, top], COL.C));
    labPts = { A: [-L2 + 6, -W2 + 6, T], B: [xb, W2 - 4, top], C: [L2 - 4, yb, top] };
    f.wp_holes.forEach(([x, y, r]) => ringG.add(loop(circlePts(x, y, r, c.T + c.wh), COL.ringHole)));
    f.pins.forEach(([x, y, r], i) => ringJ.add(loop(circlePts(x, y, r, c.T + f.pin_h[i]), COL.ringPin)));
    f.mount_holes.forEach(([x, y, r]) => ringJ.add(loop(circlePts(x, y, r, c.T), COL.ringMount)));
    // wp 구멍 원은 wpMove 그룹 안에 있고 z 값은 assembly 기준 → lift 때 같이 움직인다
    applyFlags();
  }
  function fit(p) {
    const c = core(p), s = Math.max(c.L, c.W * 1.4, 90);
    state.dist = s * 2.0; state.tz = (c.T + c.hf) / 2; state.secPos = c.pins[0][1];
    api.defaultDist = state.dist;
  }
  function applyFlags() {
    jigG.visible = state.mode === 'stl'; wpG.visible = state.mode === 'stl';
    procJ.visible = state.mode === 'proc'; procW.visible = state.mode === 'proc';
    ovl.visible = state.overlay; datumG.visible = state.datum; ringG.visible = ringJ.visible = state.rings;
    wpMove.position.z = state.lift; ovl.children.forEach((o, i) => { if (i === 1) o.position.z = state.lift; });
    plane.normal.set(0, 1, 0); plane.constant = -state.secPos;
    const clip = state.section ? planes : [];
    root.traverse(o => { if (o.material && (o.isMesh || (o.isLineSegments && o.material.depthTest !== false))) o.material.clippingPlanes = clip; });
  }

  /* ---- 외부 제어 ---- */
  api.set = (k, v) => { state[k] = v; if (k === 'mode' && v === 'proc' && state.params) rebuildProc(state.params); applyFlags(); state.dirty = true; kick(); };
  api.get = k => state[k];
  api.view = name => {
    const V = { iso: [-.62, .5], top: [-Math.PI / 2, 1.5], front: [-Math.PI / 2, .08], side: [0, .08], sec: [-Math.PI / 2 + .35, .38] }[name] || [-.62, .5];
    tween(V[0], V[1]);
  };
  api.zoom = k => { state.dist = Math.min(600, Math.max(70, state.dist * k)); state.dirty = true; kick(); };
  api.animateLift = (to, ms = 1400, done) => {
    const from = state.lift, t0 = performance.now(), id = ++state.anim;
    const step = now => {
      if (id !== state.anim) return;
      const u = Math.min(1, (now - t0) / ms), e = u < .5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      state.lift = from + (to - from) * e; applyFlags(); state.dirty = true; draw();
      if (u < 1) requestAnimationFrame(step); else { done && done(); }
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { state.lift = to; applyFlags(); state.dirty = true; kick(); done && done(); } else requestAnimationFrame(step);
  };
  function tween(az, el) {
    const a0 = state.az, e0 = state.el, t0 = performance.now(), id = ++state.anim;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { state.az = az; state.el = el; state.dirty = true; kick(); return; }
    const step = now => { if (id !== state.anim) return; const u = Math.min(1, (now - t0) / 600), e = 1 - (1 - u) ** 3; state.az = a0 + (az - a0) * e; state.el = e0 + (el - e0) * e; state.dirty = true; draw(); if (u < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* ---- 입력: 끌어서 회전(세로 스크롤은 그대로), 키보드 방향키 ---- */
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, pid: e.pointerId }; canvas.setPointerCapture(e.pointerId); state.anim++; });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    state.az -= dx * .008; state.el = Math.min(1.52, Math.max(.02, state.el + dy * .006)); state.dirty = true; kick();
  });
  const end = () => { drag = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('keydown', e => {
    const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (k) { e.preventDefault(); state.az += k[0] * .1; state.el = Math.min(1.52, Math.max(.02, state.el + k[1] * .08)); state.dirty = true; kick(); }
    else if (e.key === '+' || e.key === '=') api.zoom(.9); else if (e.key === '-') api.zoom(1.1);
  });

  /* ---- 그리기 ---- */
  let visible = true, raf = 0, lost = false;
  function size() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); state.dirty = true; }
  }
  const tmp = new THREE.Vector3();
  function draw() {
    if (lost || !state.alive) return; size();
    const cx = Math.cos(state.el), d = state.dist;
    cam.position.set(state.tx + d * cx * Math.cos(state.az), state.ty + d * cx * Math.sin(state.az), state.tz + d * Math.sin(state.el));
    cam.lookAt(state.tx, state.ty, state.tz);
    renderer.render(scene, cam);
    const w = host.clientWidth, h = host.clientHeight;
    for (const k in labels) {
      const pt = labPts[k]; const el = labels[k]; if (!pt) continue;
      tmp.set(pt[0], pt[1], pt[2]).project(cam);
      const on = state.datum && tmp.z < 1;
      el.style.display = on ? 'block' : 'none';
      if (on) el.style.transform = `translate(${(tmp.x * .5 + .5) * w}px, ${(-tmp.y * .5 + .5) * h}px) translate(-50%,-120%)`;
    }
    state.dirty = false; api.onframe && api.onframe();
  }
  function kick() { if (raf || !visible) return; raf = requestAnimationFrame(() => { raf = 0; if (state.dirty) draw(); }); }
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) { state.dirty = true; kick(); } }).observe(host);
  new ResizeObserver(() => { state.dirty = true; kick(); }).observe(host);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; api.onfail && api.onfail(); });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; state.dirty = true; kick(); });
  api.dispose = () => { state.alive = false; renderer.dispose(); };
  api.state = state; api.draw = () => { state.dirty = true; draw(); };
  return api;
}
