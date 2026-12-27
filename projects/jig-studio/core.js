/* Parametric Jig Studio - 브라우저 계산 모듈 (표준 라이브러리 없이 순수 JS).
   저장소 s2_model / s2_schema / s2_constraints / verify_stl / s2_verify_stl 의 계산을 같은 식으로 옮긴 것입니다.
   DOM과 three.js에 의존하지 않으므로 Node에서도 그대로 불러 자체 테스트를 돌릴 수 있습니다. */

export const SCHEMA_ID = 'jigstudio.stage2/1';
const H = { x: [-100, 100], y: [-100, 100], diameter: [2, 20] };
const PN = { x: [-150, 150], y: [-150, 150], diameter: [2, 20], height: [2, 50] };
export const STRUCT = {
  workpiece: { length: [10, 200], width: [10, 150], height: [1, 50], holes: ['list', 2, H] },
  jig: {
    base: { length: [60, 300], width: [40, 200], thickness: [3, 25] },
    pins: ['list', 2, PN],
    fence: { thickness: [2, 15], height: [2, 30] },
    mount_holes: { diameter: [2, 12], spacing_x: [20, 280], spacing_y: [15, 180] }
  },
  clearance: { fence: [0.05, 2.0], pin_radial: [0.02, 1.0] },
  margins: { edge_margin: [2, 30], min_wall: [1.5, 10] },
  tolerances: { hole_diameter: [0, 0.5], pin_diameter: [0, 0.5], hole_position: [0, 0.5], pin_position: [0, 0.5] }
};

const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
const V = (code, key, msg) => ({ code, key, message: msg });

function walk(obj, spec, path, out) {
  if (Array.isArray(spec) && spec[0] === 'list') {
    const [, n, item] = spec;
    if (!Array.isArray(obj)) { out.push(V('S2-TYPE', path, '리스트가 아님')); return; }
    if (obj.length !== n) out.push(V('S2-COUNT', path, `항목 ${n}개 필요, 실제 ${obj.length}개`));
    obj.slice(0, n).forEach((it, i) => walk(it, item, `${path}[${i}]`, out));
    return;
  }
  if (isObj(spec)) {
    if (!isObj(obj)) { out.push(V('S2-TYPE', path, '객체가 아님')); return; }
    for (const k in spec) if (!(k in obj)) out.push(V('S2-MISSING', path ? `${path}.${k}` : k, '필수 키 누락'));
    for (const k in obj) if (!(k in spec)) out.push(V('S2-UNKNOWN', path ? `${path}.${k}` : k, '알 수 없는 키'));
    for (const k in spec) if (k in obj) walk(obj[k], spec[k], path ? `${path}.${k}` : k, out);
    return;
  }
  const [lo, hi] = spec;
  if (typeof obj !== 'number') out.push(V('S2-TYPE', path, '숫자가 아님'));
  else if (!Number.isFinite(obj)) out.push(V('S2-NONFINITE', path, 'NaN/Inf는 허용되지 않음'));
  else if (obj < lo || obj > hi) out.push(V('S2-RANGE', path, `${obj} 범위 [${lo}, ${hi}] 밖`));
}

export function validateSchema(o) {
  if (!isObj(o)) return [V('S2-NOT-OBJECT', null, '최상위 값이 JSON 객체가 아님')];
  const out = [];
  for (const k of ['schema', 'units']) if (!(k in o)) out.push(V('S2-MISSING', k, '필수 키 누락'));
  if ('schema' in o && o.schema !== SCHEMA_ID) out.push(V('S2-SCHEMA-VERSION', 'schema', String(o.schema)));
  if ('units' in o && o.units !== 'mm') out.push(V('S2-SCHEMA-VERSION', 'units', String(o.units)));
  for (const k in o) if (!(k in STRUCT) && k !== 'schema' && k !== 'units') out.push(V('S2-UNKNOWN', k, '알 수 없는 키'));
  for (const k in STRUCT) { if (!(k in o)) out.push(V('S2-MISSING', k, '필수 키 누락')); else walk(o[k], STRUCT[k], k, out); }
  return out;
}

/* ---------- s2_model ---------- */
export function core(p) {
  const w = p.workpiece, j = p.jig, c = p.clearance, m = p.margins, t = p.tolerances;
  return {
    wl: w.length, ww: w.width, wh: w.height,
    holes: w.holes.map(h => [h.x, h.y, h.diameter / 2]),
    L: j.base.length, W: j.base.width, T: j.base.thickness,
    pins: j.pins.map(q => [q.x, q.y, q.diameter / 2]), pin_h: j.pins.map(q => q.height),
    tf: j.fence.thickness, hf: j.fence.height,
    dm: j.mount_holes.diameter, sx: j.mount_holes.spacing_x, sy: j.mount_holes.spacing_y,
    cf: c.fence, cr: c.pin_radial, em: m.edge_margin, mw: m.min_wall,
    td: t.hole_diameter, tp: t.pin_diameter, th: t.hole_position, tq: t.pin_position
  };
}

export function features(p) {
  const c = core(p), { wl, ww, cf, tf } = c;
  const mount = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) mount.push([a * c.sx / 2, b * c.sy / 2, c.dm / 2]);
  return {
    plate: [-c.L / 2, c.L / 2, -c.W / 2, c.W / 2, 0, c.T],
    mount_holes: mount,
    fence_x: [-(wl / 2 + cf + tf), -(wl / 2 + cf), -(ww / 2 + cf), ww / 2],
    fence_y: [-(wl / 2 + cf + tf), wl / 2, -(ww / 2 + cf + tf), -(ww / 2 + cf)],
    workpiece: [-wl / 2, wl / 2, -ww / 2, ww / 2, c.T, c.T + c.wh],
    wp_footprint: [-wl / 2, wl / 2, -ww / 2, ww / 2],
    wp_holes: c.holes, pins: c.pins, pin_h: c.pin_h
  };
}

const sum = a => a.reduce((s, v) => s + v, 0);
export function expectedJigVolume(p) {
  const c = core(p);
  return c.L * c.W * c.T - 4 * Math.PI * (c.dm / 2) ** 2 * c.T + c.tf * c.hf * (c.ww + c.cf) + c.tf * c.hf * (c.wl + c.cf + c.tf)
    + sum(c.pins.map(([, , r], i) => Math.PI * r * r * c.pin_h[i]));
}
export function expectedWorkpieceVolume(p) {
  const c = core(p);
  return (c.wl * c.ww - sum(c.holes.map(([, , r]) => Math.PI * r * r))) * c.wh;
}
export function expectedContactArea(p) {
  const c = core(p);
  return c.wl * c.ww - sum(c.holes.map(([, , r]) => Math.PI * r * r));
}
export function expectedJigBbox(p) {
  const c = core(p);
  return [-c.L / 2, c.L / 2, -c.W / 2, c.W / 2, 0, c.T + Math.max(c.hf, ...c.pin_h)];
}
export const expectedWorkpieceBbox = p => features(p).workpiece;

export function distCircleRect(cx, cy, r, rect) {
  const [x0, x1, y0, y1] = rect;
  return Math.hypot(Math.max(x0 - cx, 0, cx - x1), Math.max(y0 - cy, 0, cy - y1)) - r;
}
export const distCircleCircle = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) - a[2] - b[2];

export function fitAnalysis(p) {
  const c = core(p);
  const crMin = c.cr - (c.td + c.tp) / 2, crMax = c.cr + (c.td + c.tp) / 2, need = c.th + c.tq;
  const hs = Math.hypot(c.holes[0][0] - c.holes[1][0], c.holes[0][1] - c.holes[1][1]);
  const ps = Math.hypot(c.pins[0][0] - c.pins[1][0], c.pins[0][1] - c.pins[1][1]);
  return {
    radial_clearance_nominal: c.cr, radial_clearance_min_worst: crMin, radial_clearance_max_worst: crMax,
    position_stack_required: need, margin_vs_stack: crMin - need, overconstraint_risk: crMin < need - 1e-12,
    hole_spacing: hs, pin_spacing: ps, max_rotation_play_deg: hs > 0 ? Math.atan2(2 * crMax, hs) * 180 / Math.PI : null
  };
}

/* ---------- s2_constraints (설계 규칙 S2-*) ---------- */
const ALIGN_TOL = 0.01, SPACING_TOL = 0.01, CLEAR_TOL = 0.005, PIN_FENCE_MIN = 0.05, ENGAGE_RATIO = 0.5;
const r6 = v => Math.round(v * 1e6) / 1e6;

export function checkConstraints(p) {
  const out = [], c = core(p), f = features(p);
  const { wl, ww, wh, L, W, T, em, mw, cf, cr, tf } = c;
  const [h0, h1] = c.holes, [p0, p1] = c.pins;
  const v = (code, msg, measured, limit) => out.push({ code, message: msg, measured, limit });
  c.holes.forEach((h, i) => {
    const q = c.pins[i];
    if (2 * h[2] <= 2 * q[2]) v('S2-HOLE-LT-PIN', `구멍${i} 지름이 핀 지름보다 크지 않음`, 2 * h[2], `> ${2 * q[2]}`);
    const rad = h[2] - q[2];
    if (Math.abs(rad - cr) > CLEAR_TOL) v('S2-CLEARANCE-MISMATCH', `구멍${i}: (구멍지름-핀지름)/2 ≠ clearance.pin_radial`, r6(rad), cr);
    const off = Math.hypot(h[0] - q[0], h[1] - q[1]);
    if (off > ALIGN_TOL) v('S2-ALIGN', `핀${i} 중심과 구멍${i} 중심이 동심이 아님`, r6(off), ALIGN_TOL);
    if (q[2] * 2 < 2 * mw) v('S2-PIN-DIAM', `핀${i} 지름 < 2*min_wall`, 2 * q[2], 2 * mw);
    const eng = Math.min(c.pin_h[i], wh);
    if (eng < ENGAGE_RATIO * wh - 1e-9) v('S2-PIN-ENGAGE', `핀${i} 맞물림 < 부품 두께의 50%`, eng, ENGAGE_RATIO * wh);
    const e = Math.min(h[0] + wl / 2, wl / 2 - h[0], h[1] + ww / 2, ww / 2 - h[1]) - h[2];
    if (e < mw) v('S2-WP-HOLE-EDGE', `부품 구멍${i} ↔ 부품 외곽 거리 부족`, r6(e), mw);
  });
  const hs = Math.hypot(h0[0] - h1[0], h0[1] - h1[1]), ps = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]);
  if (Math.abs(hs - ps) > SPACING_TOL) v('S2-HOLE-SPACING', '구멍 쌍 거리와 핀 쌍 거리가 다름', r6(Math.abs(hs - ps)), SPACING_TOL);
  const web = distCircleCircle(h0, h1);
  if (web < mw) v('S2-WP-HOLE-WEB', '부품 구멍 사이 웹 < min_wall', r6(web), mw);
  const fa = fitAnalysis(p);
  if (fa.overconstraint_risk) v('S2-TOL-OVERCONSTRAINT', '최악 공차 조합에서 두 핀이 동시에 들어가지 못할 위험', r6(fa.radial_clearance_min_worst), `>= ${fa.position_stack_required}`);
  if (T < mw) v('S2-THICKNESS', 'base.thickness < min_wall', T, mw);
  if (tf < mw) v('S2-FENCE-WALL', 'fence.thickness < min_wall', tf, mw);
  const ex = L / 2 - wl / 2, ey = W / 2 - ww / 2, fx = L / 2 - (wl / 2 + cf + tf), fy = W / 2 - (ww / 2 + cf + tf);
  if (Math.min(ex, fx) < em) v('S2-ENVELOPE-X', '부품/펜스가 베이스 X 엔벨로프를 벗어남', r6(Math.min(ex, fx)), em);
  if (Math.min(ey, fy) < em) v('S2-ENVELOPE-Y', '부품/펜스가 베이스 Y 엔벨로프를 벗어남', r6(Math.min(ey, fy)), em);
  const need = Math.max(em, mw);
  const mex = L / 2 - c.sx / 2 - c.dm / 2, mey = W / 2 - c.sy / 2 - c.dm / 2;
  if (mex < need) v('S2-MOUNT-EDGE-X', '장착 구멍-가장자리(X) 여유 부족', r6(mex), need);
  if (mey < need) v('S2-MOUNT-EDGE-Y', '장착 구멍-가장자리(Y) 여유 부족', r6(mey), need);
  const mweb = Math.min(c.sx, c.sy) - c.dm;
  if (mweb < mw) v('S2-MOUNT-WEB', '장착 구멍 사이 웹 < min_wall', r6(mweb), mw);
  f.mount_holes.forEach((h, i) => {
    for (const [name, rect] of [['FENCE', f.fence_x], ['FENCE', f.fence_y], ['WORKPIECE', f.wp_footprint]]) {
      const d = distCircleRect(h[0], h[1], h[2], rect);
      if (d < mw) v(`S2-COLLIDE-MOUNT-${name}`, `장착 구멍${i} ↔ ${name.toLowerCase()} 거리 부족`, r6(d), mw);
    }
    c.pins.forEach((q, j) => {
      const d = distCircleCircle(h, q);
      if (d < mw) v('S2-COLLIDE-MOUNT-PIN', `장착 구멍${i} ↔ 핀${j} 거리 부족`, r6(d), mw);
    });
  });
  c.pins.forEach((q, j) => {
    for (const rect of [f.fence_x, f.fence_y]) {
      const d = distCircleRect(q[0], q[1], q[2], rect);
      if (d < PIN_FENCE_MIN) v('S2-COLLIDE-PIN-FENCE', `핀${j} ↔ 펜스 거리 부족/겹침`, r6(d), PIN_FENCE_MIN);
    }
  });
  return out;
}

/* 반환: {schema:[...], rules:[...]} 스키마 위반이 있으면 규칙은 평가하지 않는다. */
export function validate(o) {
  const s = validateSchema(o);
  return s.length ? { schema: s, rules: [] } : { schema: [], rules: checkConstraints(o) };
}
export const RULE_CODES = ['S2-HOLE-LT-PIN', 'S2-CLEARANCE-MISMATCH', 'S2-ALIGN', 'S2-PIN-DIAM', 'S2-PIN-ENGAGE', 'S2-WP-HOLE-EDGE', 'S2-HOLE-SPACING', 'S2-WP-HOLE-WEB', 'S2-TOL-OVERCONSTRAINT', 'S2-THICKNESS', 'S2-FENCE-WALL', 'S2-ENVELOPE-X', 'S2-ENVELOPE-Y', 'S2-MOUNT-EDGE-X', 'S2-MOUNT-EDGE-Y', 'S2-MOUNT-WEB', 'S2-COLLIDE-MOUNT-FENCE', 'S2-COLLIDE-MOUNT-WORKPIECE', 'S2-COLLIDE-MOUNT-PIN', 'S2-COLLIDE-PIN-FENCE'];

/* --set a.b.0.c=값 */
export function applySets(obj, sets) {
  const out = JSON.parse(JSON.stringify(obj));
  for (const s of sets) {
    const i = s.indexOf('='), key = s.slice(0, i), raw = s.slice(i + 1);
    let val; try { val = JSON.parse(raw); } catch { val = raw; }
    let node = out; const parts = key.split('.');
    parts.forEach((part, k) => {
      if (k === parts.length - 1) node[part] = val; else node = node[part];
    });
  }
  return out;
}

/* ---------- STL: 바이너리 읽기와 메쉬 해석 (verify_stl.read_triangles / analyze) ---------- */
export function readTriangles(buf) {
  const dv = new DataView(buf), len = buf.byteLength;
  if (len < 84) return { tris: [], fmt: 'invalid' };
  const n = dv.getUint32(80, true);
  if (len !== 84 + 50 * n || n === 0) return { tris: [], fmt: 'invalid' };
  const t = new Float64Array(n * 12);
  for (let i = 0; i < n; i++) for (let k = 0; k < 12; k++) t[i * 12 + k] = dv.getFloat32(84 + 50 * i + 4 * k, true);
  return { tris: t, n, fmt: 'binary' };
}

const q4 = v => Math.round(v * 1e4) / 1e4 + 0;
export function analyze(t, n) {
  const mn = [1e300, 1e300, 1e300], mx = [-1e300, -1e300, -1e300];
  let vol = 0, degenerate = 0, bad = 0;
  const dir = new Map(), key = (x, y, z) => `${q4(x)},${q4(y)},${q4(z)}`;
  for (let i = 0; i < n; i++) {
    const o = i * 12, nx = t[o], ny = t[o + 1], nz = t[o + 2];
    const a = [t[o + 3], t[o + 4], t[o + 5]], b = [t[o + 6], t[o + 7], t[o + 8]], c = [t[o + 9], t[o + 10], t[o + 11]];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) { if (v[k] < mn[k]) mn[k] = v[k]; if (v[k] > mx[k]) mx[k] = v[k]; }
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (Math.sqrt(cx * cx + cy * cy + cz * cz) < 1e-9) degenerate++;
    else if (cx * nx + cy * ny + cz * nz <= 0) bad++;
    vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    const ka = key(...a), kb = key(...b), kc = key(...c);
    for (const e of [ka + '|' + kb, kb + '|' + kc, kc + '|' + ka]) dir.set(e, (dir.get(e) || 0) + 1);
  }
  let open = 0, nonman = 0;
  for (const [e, cnt] of dir) {
    if (cnt > 1) nonman++;
    const [A, B] = e.split('|');
    if ((dir.get(B + '|' + A) || 0) !== cnt) open++;
  }
  return { triangles: n, bbox: [mn[0], mx[0], mn[1], mx[1], mn[2], mx[2]], signed_volume: vol, degenerate, bad_normals: bad, open_edges: open, nonmanifold_edges: nonman };
}

/* ---------- s2_verify_stl: 정점에서 원·평면 복원 ---------- */
export const STL_BBOX = 0.01, STL_VOL_REL = 1e-3, STL_RING_TOL = 0.01, STL_RING_BAND = 0.25, STL_RING_MIN_VERTS = 8;
export function uniqueVerts(t, n) {
  const s = new Map();
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    const o = i * 12 + 3 + 3 * k, x = q4(t[o]), y = q4(t[o + 1]), z = q4(t[o + 2]);
    s.set(`${x},${y},${z}`, [x, y, z]);
  }
  return [...s.values()];
}
export function ring(verts, cx, cy, r, z) {
  const pts = verts.filter(([x, y, zz]) => Math.abs(zz - z) <= 1e-3 && Math.abs(Math.hypot(x - cx, y - cy) - r) <= STL_RING_BAND);
  if (pts.length < STL_RING_MIN_VERTS) return null;
  const mx = sum(pts.map(p => p[0])) / pts.length, my = sum(pts.map(p => p[1])) / pts.length;
  const d = pts.map(([x, y]) => Math.hypot(x - mx, y - my));
  return { n: pts.length, off: r6(Math.hypot(mx - cx, my - cy)), r_mean: r6(sum(d) / d.length), max_dev: r6(Math.max(...d.map(v => Math.abs(v - r)))) };
}
const ringOk = (rg, r) => rg !== null && rg.off <= STL_RING_TOL && Math.abs(rg.r_mean - r) <= STL_RING_TOL && rg.max_dev <= STL_RING_TOL;
const f3 = v => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3);

/* 설계 입력 p + 두 STL(ArrayBuffer) → 32개 항목. 항목 형식: {f, what, measured, expected, pass} */
export function verifyStl(p, jigBuf, wpBuf) {
  const items = [], add = (f, pass, what, measured, expected) => items.push({ f, pass, what, measured, expected });
  const c = core(p), f = features(p);
  const plan = [
    ['jig.stl', '지그', expectedJigBbox(p), expectedJigVolume(p), 'F04', 'F06', jigBuf],
    ['workpiece.stl', '부품', expectedWorkpieceBbox(p), expectedWorkpieceVolume(p), 'F03', 'F05', wpBuf]
  ];
  const names = ['xmin', 'xmax', 'ymin', 'ymax', 'zmin', 'zmax'];
  for (const [name, label, bbox, vol, cid, fid, buf] of plan) {
    const rd = readTriangles(buf);
    add('F01', rd.fmt !== 'invalid' && rd.n > 0, `${name} STL 형식·삼각형 존재`, [rd.fmt, rd.n], null);
    if (!rd.n) continue;
    const a = analyze(rd.tris, rd.n);
    a.bbox.forEach((mv, i) => add(cid, Math.abs(mv - bbox[i]) <= STL_BBOX, `${label} STL bbox ${names[i]}`, mv, bbox[i]));
    const rel = Math.abs(a.signed_volume - vol) / vol;
    add(cid, rel <= STL_VOL_REL && a.signed_volume > 0, `${label} STL 부호 있는 체적 vs 공식 체적`, a.signed_volume, vol);
    const vs = uniqueVerts(rd.tris, rd.n), exp = r => ({ off: `<= ${STL_RING_TOL}`, r });
    if (name === 'jig.stl') {
      f.pins.forEach(([px, py, pr], i) => {
        const rg = ring(vs, px, py, pr, c.T + f.pin_h[i]);
        add('F06', ringOk(rg, pr), `STL 핀${i} 윗면 원 (${f3(px)}, ${f3(py)}) Ø${f3(2 * pr)}`, rg, exp(pr));
      });
      f.mount_holes.forEach(([hx, hy, hr], i) => {
        const rg = ring(vs, hx, hy, hr, c.T);
        add('F06', ringOk(rg, hr), `STL 장착 구멍${i} 윗면 가장자리 원 (${f3(hx)}, ${f3(hy)}) Ø${f3(2 * hr)}`, rg, exp(hr));
      });
      const L = c.wl / 2 + c.cf, Wd = c.ww / 2 + c.cf;
      for (const [lb, ax, val] of [['X-펜스 안쪽', 0, -L], ['X-펜스 바깥', 0, -(L + c.tf)], ['Y-펜스 안쪽', 1, -Wd], ['Y-펜스 바깥', 1, -(Wd + c.tf)]]) {
        const cnt = vs.filter(v => Math.abs(v[ax] - val) <= STL_RING_TOL && v[2] >= c.T - 1e-3 && v[2] <= c.T + c.hf + 1e-3).length;
        add('F06', cnt >= 4, `STL ${lb} 평면 ${'xy'[ax]}=${f3(val)} 위 정점(펜스 높이 범위)`, cnt, '>= 4');
      }
    } else {
      f.wp_holes.forEach(([hx, hy, hr], i) => {
        const rg = ring(vs, hx, hy, hr, c.T + c.wh);
        add('F05', ringOk(rg, hr), `STL 부품 구멍${i} 윗면 가장자리 원 (${f3(hx)}, ${f3(hy)}) Ø${f3(2 * hr)}`, rg, exp(hr));
      });
    }
    add('F12', a.open_edges === 0 && a.nonmanifold_edges === 0, `${label} 수밀성(모든 간선이 정/역 한 쌍)`, { open_edges: a.open_edges, nonmanifold_edges: a.nonmanifold_edges }, { open_edges: 0, nonmanifold_edges: 0 });
    add('F12', a.degenerate === 0 && a.bad_normals === 0, `${label} 퇴화 삼각형 0, 법선 일관`, { degenerate: a.degenerate, bad_normals: a.bad_normals }, { degenerate: 0, bad_normals: 0 });
  }
  return items;
}
