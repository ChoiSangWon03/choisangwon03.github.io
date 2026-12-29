/* 첫 화면 움직임: 지금 보는 구간 표시, 위쪽 배경 그림. 비교용 3안.
   기본(?motion=morph)  입자가 모여 네 분야의 모양(톱니·칩·FPGA 격자·신경망)으로 바뀐다.
   ?motion=board        배선이 스스로 그려지고 신호가 가운데 칩으로 모여 켜진다.
   ?motion=wave         점으로 된 입체 신호면이 일렁이고 마우스 자리에 파문이 생긴다.
   "동작 줄이기"를 켠 화면에서는 한 장면만 그린다. 화면 밖이면 멈춘다. */
(() => {
'use strict';
const home = document.getElementById('home');
if (!home) return;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mode = (location.search.match(/[?&]motion=(board|wave|morph)/) || [])[1] || 'morph';

const navs = [...home.querySelectorAll('.hm-bar nav a')];
if ('IntersectionObserver' in window) {
  const spy = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) navs.forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#' + e.target.id ? 'true' : 'false'));
  }), { rootMargin: '-45% 0px -50% 0px' });
  home.querySelectorAll('section[id]').forEach(s => spy.observe(s));
}

const hero = home.querySelector('.hm-hero'), cv = home.querySelector('.hm-wave'), g = cv.getContext('2d');
const txt = hero.querySelector('.hm-txt');
let W = 0, H = 0, raf = 0, seen = true, box = null, stacked = false, mouse = null, start = null;

const isLight = () => document.documentElement.dataset.theme === 'light';
const rgb = name => (isLight()
  ? { silver: '74,80,89', blue: '43,95,158', copper: '138,83,18' }
  : { silver: '206,212,222', blue: '110,170,235', copper: '226,160,88' })[name];
const col = (name, a) => 'rgba(' + rgb(name) + ',' + a + ')';
const rnd = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
const font = px => '700 ' + px + 'px "Pretendard Variable",Pretendard,"Malgun Gothic",sans-serif';

/* 글이 차지하지 않는 자리: 넓으면 오른쪽, 좁으면 아래 */
function layout() {
  const c = cv.getBoundingClientRect(), t = txt.getBoundingClientRect();
  stacked = W < 900;
  if (stacked) box = { x: 8, y: t.bottom - c.top + 4, w: W - 16, h: H - (t.bottom - c.top) - 8 };
  else {
    const left = t.right - c.left + 10, right = Math.min(W - 8, t.left - c.left + 1130);
    box = { x: left, y: 8, w: right - left, h: H - 16 };
  }
  if (mode === 'morph') shapes();
  if (mode === 'board') route();
}

/* ---------- 1) 입자 모양 바꾸기 ---------- */
const NAMES = ['현장 제작·자동화', '임베디드 제어', 'FPGA·디지털 설계', 'AI 자동화·실용 앱'];
const S = 240;
/* 모양마다 포인트 색 하나: 현장 제작은 구리색, 나머지는 스틸 블루 */
const POINT = ['copper', 'blue', 'blue', 'blue'];
const DRAW = [
  c => { /* 톱니 */
    c.translate(120, 120); c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      [[a - .24, 80], [a - .15, 110], [a + .15, 110], [a + .24, 80]].forEach((p, k) =>
        c[i || k ? 'lineTo' : 'moveTo'](Math.cos(p[0]) * p[1], Math.sin(p[0]) * p[1]));
    }
    c.closePath(); c.moveTo(40, 0); c.arc(0, 0, 40, 0, Math.PI * 2, true); c.fill();
  },
  c => { /* 칩 */
    c.lineWidth = 15; c.strokeRect(58, 58, 124, 124); c.fillRect(94, 94, 52, 52);
    c.lineWidth = 10; c.beginPath();
    for (let i = 0; i < 4; i++) {
      const v = 78 + i * 28;
      c.moveTo(v, 16); c.lineTo(v, 50); c.moveTo(v, 190); c.lineTo(v, 224);
      c.moveTo(16, v); c.lineTo(50, v); c.moveTo(190, v); c.lineTo(224, v);
    }
    c.stroke();
  },
  c => { /* FPGA 격자 */
    c.lineWidth = 5; c.beginPath();
    for (let i = 0; i < 3; i++) { const v = 45 + i * 75; c.moveTo(v, 12); c.lineTo(v, 228); c.moveTo(12, v); c.lineTo(228, v); }
    c.stroke();
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) c.fillRect(22 + i * 75, 22 + j * 75, 46, 46);
  },
  c => { /* 신경망 3-4-2 */
    const L = [[30, [50, 120, 190]], [120, [30, 90, 150, 210]], [210, [80, 160]]];
    c.lineWidth = 3.4; c.beginPath();
    for (let l = 0; l < 2; l++) L[l][1].forEach(a => L[l + 1][1].forEach(b => { c.moveTo(L[l][0], a); c.lineTo(L[l + 1][0], b); }));
    c.stroke();
    L.forEach(l => l[1].forEach(y => { c.beginPath(); c.arc(l[0], y, 23, 0, Math.PI * 2); c.fill(); }));
  }
];
let sets = null, N = 0;
function shapes() {
  N = stacked ? 1100 : 2200;
  const off = document.createElement('canvas'); off.width = off.height = S;
  const c = off.getContext('2d', { willReadFrequently: true });
  sets = DRAW.map((draw, k) => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S); c.fillStyle = c.strokeStyle = '#000'; draw(c);
    const d = c.getImageData(0, 0, S, S).data, edge = [], inner = [];
    const on = (x, y) => x >= 0 && y >= 0 && x < S && y < S && d[(y * S + x) * 4 + 3] > 128;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (!on(x, y)) continue;
      const p = [x / S - .5, y / S - .5];
      if (!on(x - 2, y) || !on(x + 2, y) || !on(x, y - 2) || !on(x, y + 2)) edge.push(p);
      else if (x % 3 === 0 && y % 3 === 0) inner.push(p);
    }
    /* 윤곽에 입자를 먼저, 고르게 놓는다 */
    const n = Math.round(N * (inner.length ? .66 : 1));
    return Array.from({ length: N }, (_, i) => i < n
      ? { p: edge[Math.floor((i + .5) / n * edge.length)], edge: true }
      : { p: inner[Math.floor(rnd(i * 7 + k * 991) * inner.length)], edge: false });
  });
}
const MOVE = .85, HOLD = 3.25, STEP = MOVE + HOLD;
function morph(t) {
  const k = Math.floor(t / STEP) % 4, prev = (k + 3) % 4, local = t % STEP;
  const done = ease(local / MOVE);
  const scale = Math.min(box.w * .82, box.h * (stacked ? .84 : .8));
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2 - (stacked ? 10 : 18);
  const turn = Math.sin(t * .8) * .16, cos = Math.cos(turn), sin = Math.sin(turn);
  const paths = { edge: new Path2D(), inner: new Path2D(), point: new Path2D() };
  for (let i = 0; i < N; i++) {
    const e = ease((local - rnd(i + 5) * .25) / (MOVE - .25)), A = sets[prev][i], B = sets[k][i];
    const burst = Math.sin(e * Math.PI), ang = rnd(i + 9) * 6.283 + t;
    const x = A.p[0] + (B.p[0] - A.p[0]) * e + Math.cos(ang) * burst * .16 * rnd(i + 3);
    const y = A.p[1] + (B.p[1] - A.p[1]) * e + Math.sin(ang) * burst * .16 * rnd(i + 4);
    const z = burst * (rnd(i + 12) - .5) * .5;
    const rx = x * cos - z * sin, rz = x * sin + z * cos, p = 1.6 / (1.6 + rz);
    let px = cx + rx * scale * p, py = cy + y * scale * p;
    if (mouse) {
      const dx = px - mouse.x, dy = py - mouse.y, d = Math.hypot(dx, dy);
      if (d < 70 && d > 0) { const f = (70 - d) / 70 * 14 / d; px += dx * f; py += dy * f; }
    }
    /* 글 쪽으로는 넘어가지 않는다 */
    px = Math.min(box.x + box.w - 2, Math.max(box.x + 2, px));
    py = Math.max(box.y + 2, py);
    const kind = i % 5 === 0 ? 'point' : B.edge && done > .9 ? 'edge' : 'inner';
    const size = (stacked ? 1.8 : 2.5) * p * (kind === 'edge' ? 1.08 : 1);
    paths[kind].rect(px - size / 2, py - size / 2, size, size);
  }
  g.globalCompositeOperation = isLight() ? 'source-over' : 'lighter';
  g.fillStyle = col('silver', .5); g.fill(paths.inner);
  g.fillStyle = col('silver', .95); g.fill(paths.edge);
  g.fillStyle = col(POINT[done > .5 ? k : prev], 1); g.fill(paths.point);
  g.globalCompositeOperation = 'source-over';
  g.textAlign = 'center'; g.textBaseline = 'bottom'; g.font = font(stacked ? 14 : 17);
  const alpha = ease((local - MOVE * .7) / .25) * (1 - ease((local - STEP + .3) / .3));
  g.fillStyle = isLight() ? 'rgba(29,29,31,' + alpha + ')' : 'rgba(245,245,247,' + alpha + ')';
  g.fillText(NAMES[k], cx, box.y + box.h - (stacked ? 2 : 10));
}

/* ---------- 2) 배선이 그려지고 칩이 켜진다 ---------- */
let wires = [], chip = null;
function route() {
  const b = box, size = Math.min(stacked ? 70 : 130, b.h * .34);
  chip = { x: b.x + b.w / 2, y: b.y + b.h / 2, s: size };
  wires = [];
  const PER = stacked ? 4 : 7;
  for (let side = 0; side < 4; side++) for (let i = 0; i < PER; i++) {
    const o = (i - (PER - 1) / 2) * (size / PER), spread = (i - (PER - 1) / 2) / ((PER - 1) / 2);
    const horiz = side < 2, dir = side % 2 ? 1 : -1, seed = side * 10 + i;
    const pin = horiz ? { x: chip.x + dir * size / 2, y: chip.y + o } : { x: chip.x + o, y: chip.y + dir * size / 2 };
    const reach = (horiz ? b.w : b.h) / 2 - size / 2, lead = reach * (.18 + .3 * rnd(seed));
    const half = (horiz ? b.h : b.w) / 2 * .92, far = spread * half - o;
    const slant = Math.min(Math.abs(far), reach - lead - 6), s = Math.sign(far);
    const at = (along, across) => horiz ? { x: pin.x + dir * along, y: pin.y + across } : { x: pin.x + across, y: pin.y + dir * along };
    const end = reach * (.72 + .28 * rnd(seed + 40));
    const pts = [at(Math.max(end, lead + slant), s * slant), at(lead + slant, s * slant), at(lead, 0), pin];
    const len = []; let L = 0;
    for (let k = 1; k < pts.length; k++) { len.push(L); L += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y); }
    wires.push({ pts, len, L, delay: rnd(seed + 7) * .9, phase: rnd(seed + 21), speed: .28 + .3 * rnd(seed + 33) });
  }
}
function along(w, s) {
  const p = w.pts;
  for (let k = p.length - 2; k >= 0; k--) if (s >= w.len[k]) {
    const f = Math.min(1, (s - w.len[k]) / (Math.hypot(p[k + 1].x - p[k].x, p[k + 1].y - p[k].y) || 1));
    return { x: p[k].x + (p[k + 1].x - p[k].x) * f, y: p[k].y + (p[k + 1].y - p[k].y) * f };
  }
  return p[0];
}
function stroke(w, from, to) {
  const a = along(w, from);
  g.beginPath(); g.moveTo(a.x, a.y);
  for (let k = 1; k < w.pts.length - 1; k++) if (w.len[k] > from && w.len[k] < to) g.lineTo(w.pts[k].x, w.pts[k].y);
  const b = along(w, to); g.lineTo(b.x, b.y); g.stroke();
}
function board(t) {
  let hit = 0;
  g.lineJoin = 'round'; g.lineCap = 'round';
  wires.forEach(w => {
    const built = ease((t - w.delay) / 1.3);
    if (!built) return;
    const near = mouse ? Math.max(0, 1 - Math.hypot(w.pts[1].x - mouse.x, w.pts[1].y - mouse.y) / 120) : 0;
    g.lineWidth = 1.4; g.strokeStyle = col(near ? 'blue' : 'silver', .26 + near * .7); stroke(w, 0, built * w.L);
    g.fillStyle = col('copper', .9); g.beginPath(); g.arc(w.pts[0].x, w.pts[0].y, 3.4, 0, 7); g.fill();
    if (t < 1.6) return;
    const u = ((t - 1.6) * w.speed + w.phase) % 1, head = u * w.L;
    g.shadowColor = col('blue', 1); g.shadowBlur = 14; g.strokeStyle = col('blue', .5); g.lineWidth = 2;
    stroke(w, Math.max(0, head - 60), head);
    g.strokeStyle = col('blue', 1); g.lineWidth = 3.2; stroke(w, Math.max(0, head - 18), head);
    g.shadowBlur = 0;
    if (u > .9) hit += (u - .9) * 10 / wires.length * 4;
  });
  const on = ease((t - 1.4) / .7), glow = Math.min(1, hit), x = chip.x - chip.s / 2, y = chip.y - chip.s / 2;
  if (on) for (let i = 0; i < 3; i++) {
    const r = ((t * .55 + i / 3) % 1);
    g.strokeStyle = col('blue', (1 - r) * .4 * on); g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(x - r * 46, y - r * 46, chip.s + r * 92, chip.s + r * 92, 14 + r * 26); g.stroke();
  }
  g.fillStyle = isLight() ? '#fff' : '#101216';
  g.strokeStyle = col(on ? 'blue' : 'silver', .5 + .5 * on); g.lineWidth = 2;
  g.shadowColor = col('blue', 1); g.shadowBlur = on * (18 + 30 * glow);
  g.beginPath(); g.roundRect(x, y, chip.s, chip.s, 12); g.fill(); g.stroke(); g.shadowBlur = 0;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font(chip.s * .26);
  g.fillStyle = col('silver', .3 + .7 * on); g.fillText('CSW', chip.x, chip.y + 1);
}

/* ---------- 3) 입체 신호면 ---------- */
let ripples = [], lastRipple = 0;
function wave(t) {
  const cols = stacked ? 34 : 70, rows = stacked ? 14 : 24;
  const top = stacked ? box.y : H * .24, depth = stacked ? box.h : H * .74;
  ripples = ripples.filter(r => t - r.t < 2.2);
  g.globalCompositeOperation = isLight() ? 'source-over' : 'lighter';
  for (let j = 0; j < rows; j++) {
    const v = j / (rows - 1), persp = .45 + .75 * v, y0 = top + depth * v * v * .86 + depth * .1;
    let prev = null;
    for (let i = 0; i < cols; i++) {
      const u = i / (cols - 1) - .5, x = W / 2 + u * W * 1.25 * persp;
      let h = Math.sin(u * 13 + t * 1.7 + v * 3) * .45 + Math.sin(u * 6 - t * 1.1 + v * 9) * .35;
      const bump = Math.exp(-Math.pow((u - .28 - .12 * Math.sin(t * .5)) * 5, 2) - Math.pow((v - .55) * 3, 2));
      h += bump * 2.2 * (.7 + .3 * Math.sin(t * 2));
      ripples.forEach(r => {
        const d = Math.hypot(x - r.x, (y0 - r.y) * 2), age = t - r.t, ring = d - age * 260;
        h += Math.exp(-ring * ring / 900) * 1.6 * (1 - age / 2.2);
      });
      const y = y0 - h * 26 * persp;
      const clear = stacked ? 1 : ease((x - box.x + 140) / 220) * .82 + .18;
      const hot = Math.min(1, Math.max(0, (h - .4) / 1.6));
      const name = h > 1.9 ? 'copper' : hot > .15 ? 'blue' : 'silver';
      const a = (.18 + .5 * v + .35 * hot) * clear;
      if (prev) { g.strokeStyle = col(name, a * .45); g.lineWidth = 1; g.beginPath(); g.moveTo(prev.x, prev.y); g.lineTo(x, y); g.stroke(); }
      const s = (1.2 + 2.2 * v) * (1 + hot * .6);
      g.fillStyle = col(name, Math.min(1, a)); g.fillRect(x - s / 2, y - s / 2, s, s);
      prev = { x, y };
    }
  }
  g.globalCompositeOperation = 'source-over';
}

function paint(t) {
  g.clearRect(0, 0, W, H);
  if (!box || box.w < 200 || box.h < 40) return;
  if (mode === 'board') board(calm ? 9 : t - start);
  else if (mode === 'wave') wave(t);
  else morph(calm ? 2.6 : Math.max(0, t - start));
}
const now = () => calm ? 6 : performance.now() / 1000;
function step(ms) {
  raf = 0;
  if (!seen || document.hidden) return;
  paint(ms / 1000);
  raf = requestAnimationFrame(step);
}
const run = () => { if (!calm && !raf) raf = requestAnimationFrame(step); };
function size() {
  const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  if (!r.width) return;
  W = Math.round(r.width); H = Math.round(r.height);
  cv.width = W * dpr; cv.height = H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (start === null) start = performance.now() / 1000;
  layout();
  paint(now());
  run();
}
if (!calm) {
  hero.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    const t = performance.now() / 1000;
    if (mode === 'wave' && t - lastRipple > .28) { lastRipple = t; ripples.push({ x: mouse.x, y: mouse.y, t }); }
  });
  hero.addEventListener('pointerleave', () => { mouse = null; });
}
if ('ResizeObserver' in window) new ResizeObserver(size).observe(cv); else addEventListener('resize', size);
size();
if (document.fonts) document.fonts.ready.then(size);
if ('IntersectionObserver' in window) new IntersectionObserver(es => { seen = es[0].isIntersecting; if (seen) run(); }).observe(hero);
document.addEventListener('visibilitychange', run);
new MutationObserver(() => paint(now())).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
})();
