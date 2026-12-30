/* VisionRover showcase — 화면 동작. 계산은 logic.js(원본 코드 규칙 재현)를 씁니다. 연출이 꺼져도 본문은 HTML로 읽힙니다. */
(() => {
'use strict';
const VR = window.VR;
const $ = id => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const NS = 'http://www.w3.org/2000/svg';
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const FX = !!window.__FX;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&](reduced|static)\b/.test(location.search);
const hex2 = n => n.toString(16).padStart(2, '0');
const svgEl = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
/* 보이는 동안만 돌리는 도우미 */
function whenVisible(el, on, off) {
  if (!('IntersectionObserver' in window)) { on(); return; }
  new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? on() : off && off()), { threshold: .05 }).observe(el);
}

/* ================= 인쇄 · 영상 ================= */
/* 인쇄 선택: 요약(2쪽)은 html.p-summary 로 구간만 숨긴다. ?print=summary 로도 켤 수 있다. */
const printMode = summary => document.documentElement.classList.toggle('p-summary', summary);
$('printBtn').addEventListener('click', () => { printMode(false); window.print(); });
if (/[?&]print=summary\b/.test(location.search)) printMode(true);
else addEventListener('afterprint', () => printMode(false));
{ let was = []; /* 인쇄할 때는 접힌 항목을 모두 펼침 */
  addEventListener('beforeprint', () => { was = [...document.querySelectorAll('details')].map(d => [d, d.open]); was.forEach(([d]) => d.open = true); });
  addEventListener('afterprint', () => { was.forEach(([d, o]) => d.open = o); }); }
document.querySelectorAll('.pp').forEach(b => {
  const v = $(b.dataset.for);
  let userPaused = false;
  b.addEventListener('click', () => { userPaused = !userPaused; if (userPaused) v.pause(); else v.play().catch(() => {}); b.textContent = userPaused ? '재생' : '일시정지'; });
  if (REDUCED) { v.controls = true; b.hidden = true; return; }
  whenVisible(v, () => { if (!userPaused) v.play().catch(() => {}); }, () => v.pause());
});

/* 영상 아래 단계 띠: 영상 시간과 맞춘 것이 아니라서 모두 켜 둠 */
document.querySelectorAll('.chain li').forEach(x => x.classList.add('on'));

/* ================= S1 명령의 길 · 영상의 길 ================= */
(() => {
  const trk = $('trk1'), caps = [...document.querySelectorAll('#sysCap li')];
  const pkts = $('pkts');
  const P = id => $(id);
  const ctrlPaths = ['pC1', 'pC2', 'pMa', 'pSa'], vidPaths = ['pV1', 'pV2'];
  const ctrlCls = { pC1: 'l', pC2: 'l', pMa: 'l', pSa: 'l' };
  let step = 2, cut = 'ok';
  const dots = [];
  const mk = (id, n, cls, rev) => { const path = P(id), len = path.getTotalLength(); for (let i = 0; i < n; i++) { const c = svgEl('circle', { r: 5.5, class: 'pk', fill: cls === 'v' ? '#6ea0dc' : '#d49a52' }, pkts); dots.push({ c, path, len, off: i / n, rev: rev, cls }); } };
  ctrlPaths.forEach(id => mk(id, 3, 'l', false)); vidPaths.forEach(id => mk(id, 4, 'v', false));
  // PING and PONG travel along explicitly directed, separate segments.
  // Slow schematic animation: two in-flight heartbeats offset from one another.
  const hbIds = ['pPing1','pPing2','pPong2','pPong1'];
  const heartbeat = hbIds.map((id,i) => ({
    path:P(id),
    dot:svgEl('circle',{r:4.6,class:'vr-hb-dot',fill:i<2?'#080809':'#d49a52',stroke:'#d49a52','stroke-width':i<2?2:1,'data-hb':id},pkts)
  }));
  let heartbeatTime=0;
  function renderHeartbeat(t,enabled) {
    const phase = ((t * .95) % 2 + 2) % 2;
    heartbeat.forEach((h,i) => {
      const active = REDUCED || (i % 2 === Math.floor(phase));
      const u= REDUCED ? .5 : phase % 1;
      const pt=h.path.getPointAtLength((.04 + .92*u)*h.path.getTotalLength());
      h.dot.setAttribute('cx',pt.x); h.dot.setAttribute('cy',pt.y);
      h.dot.style.opacity=enabled&&active ? 1 : 0;
    });
  }
  const state = () => ({ ctrl: cut !== 'ctrl' && (step === 0 || step === 2), vid: cut !== 'video' && (step === 1 || step === 2) });
  function apply() {
    const s = state();
    ctrlPaths.forEach(id => P(id).style.opacity = s.ctrl ? .9 : .16);
    hbIds.forEach(id => P(id).style.opacity = s.ctrl ? .9 : .12); renderHeartbeat(heartbeatTime,s.ctrl);
    vidPaths.forEach(id => P(id).style.opacity = s.vid ? .9 : .16);
    $('xV').style.opacity = cut === 'video' ? 1 : 0; $('xC').style.opacity = cut === 'ctrl' ? 1 : 0;
    caps.forEach((li, i) => li.classList.toggle('on', FX ? i === step : true));
    dots.forEach(d => d.c.style.opacity = (d.cls === 'v' ? s.vid : s.ctrl) ? 1 : 0);
  }
  const OUT = {
    ok: '<b>정상</b>: 조종 명령과 카메라 영상이 함께 흐릅니다. (코드의 끊김 대응 규칙을 재현한 시뮬레이션입니다.)',
    video: '<b>영상이 끊김</b>: 조종 연결은 살아 있습니다. 화면이 2초 넘게 멈추면 PC GUI가 조작을 차단하고 중립(P) 정지 명령을 보내도록 설계한 규칙을 재현한 시뮬레이션입니다.',
    ctrl: '<b>조종이 끊김</b>: 0.5초 무응답 시 보드가 모터를 멈추고 팔은 현재 위치를 유지하도록 설계한 규칙을 재현한 시뮬레이션입니다. 영상 경로는 별도로 유지됩니다.'
  };
  document.querySelectorAll('[data-cut]').forEach(b => b.addEventListener('click', () => {
    cut = b.dataset.cut; document.querySelectorAll('[data-cut]').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('cutOut').innerHTML = OUT[cut]; if (FX && cut !== 'ok') step = 2; apply();
  }));
  function onScroll() {
    if (!FX || !trk) return;
    const r = trk.getBoundingClientRect(), tot = trk.offsetHeight - innerHeight + 56;
    const p = clamp(-r.top / Math.max(1, tot)), ns = p < .3 ? 0 : p < .62 ? 1 : 2;
    if (ns !== step && cut === 'ok') { step = ns; apply(); } else if (cut !== 'ok') { /* 끊기 실험 중에는 고정 */ }
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll(); apply();
  let raf = 0, vis = false, t0 = performance.now();
  function frame(now) {
    raf = 0; if (!vis) return;
    const t = (now - t0) / 1000; heartbeatTime=t; renderHeartbeat(t,state().ctrl);
    dots.forEach(d => {
      let u = ((t * (d.cls === 'v' ? .22 : .4) + d.off) % 1); if (d.rev) u = 1 - u;
      const pt = d.path.getPointAtLength(u * d.len); d.c.setAttribute('cx', pt.x); d.c.setAttribute('cy', pt.y);
    });
    raf = requestAnimationFrame(frame);
  }
  if (REDUCED) { dots.forEach(d => { const pt = d.path.getPointAtLength(d.off * d.len * .9 + d.len * .05); d.c.setAttribute('cx', pt.x); d.c.setAttribute('cy', pt.y); }); }
  else whenVisible($('sysfig'), () => { vis = true; if (!raf) raf = requestAnimationFrame(frame); }, () => { vis = false; });
})();

/* ================= S5 역기구학 ================= */
(() => {
  const svg = $('ik');
  const grid = []; for (let p2 = 500; p2 <= 2300; p2 += 50) for (let p3 = 500; p3 <= 1500; p3 += 50) grid.push(VR.forward(p2, p3).tip);
  const xs = grid.map(p => p[0]), ys = grid.map(p => p[1]);
  const bx0 = Math.floor(Math.min(...xs) / 50) * 50 - 30, bx1 = Math.ceil(Math.max(...xs) / 50) * 50 + 30, by0 = Math.floor(Math.min(...ys) / 50) * 50 - 30, by1 = Math.ceil(Math.max(...ys) / 50) * 50 + 30;
  svg.setAttribute('viewBox', `${bx0} ${-by1} ${bx1 - bx0} ${by1 - by0}`);
  let tgt = [143, 18], pose = VR.inverse(143, 18), valid = true;
  const S = v => v.toFixed(0);
  function render() {
    let g = '';
    for (let x = Math.ceil(bx0 / 50) * 50; x <= bx1; x += 50) g += `<line x1="${x}" x2="${x}" y1="${-by1}" y2="${-by0}" stroke="var(--rule)" stroke-width="${x === 0 ? 1.4 : .6}"/>`;
    for (let y = Math.ceil(by0 / 50) * 50; y <= by1; y += 50) g += `<line y1="${-y}" y2="${-y}" x1="${bx0}" x2="${bx1}" stroke="var(--rule)" stroke-width="${y === 0 ? 1.4 : .6}"/>`;
    g += `<path d="${grid.map(p => `M${p[0].toFixed(1)} ${(-p[1]).toFixed(1)}h0`).join('')}" stroke="var(--ink2)" stroke-width="3" stroke-linecap="round" opacity=".35"/>`;
    const f = VR.forward(pose[0], pose[1]);
    g += `<line class="link1" x1="0" y1="0" x2="${f.elbow[0]}" y2="${-f.elbow[1]}"/><line class="link2" x1="${f.elbow[0]}" y1="${-f.elbow[1]}" x2="${f.tip[0]}" y2="${-f.tip[1]}"/>`;
    g += `<circle cx="0" cy="0" r="7" fill="var(--panel)" stroke="var(--lime)" stroke-width="3"/><circle cx="${f.elbow[0]}" cy="${-f.elbow[1]}" r="6" fill="var(--panel)" stroke="var(--lime)" stroke-width="3"/><circle cx="${f.tip[0]}" cy="${-f.tip[1]}" r="5" fill="var(--sky)"/>`;
    const col = valid ? 'var(--lime)' : 'var(--red)';
    if (!valid) g += `<line x1="${f.tip[0]}" y1="${-f.tip[1]}" x2="${tgt[0]}" y2="${-tgt[1]}" stroke="var(--red)" stroke-dasharray="4 4"/>`;
    g += `<circle cx="${tgt[0]}" cy="${-tgt[1]}" r="10" fill="none" stroke="${col}" stroke-width="2.4"/><circle cx="${tgt[0]}" cy="${-tgt[1]}" r="3" fill="${col}"/>`;
    g += `<text x="${bx0 + 6}" y="${-by0 - 6}">원점 = 어깨 · 단위 mm · 격자 50 mm</text><text x="8" y="14">S2 어깨</text>`;
    svg.innerHTML = g;
    const [A, B] = valid ? [pose[2], pose[3]] : (a => [a[0], -a[1]])(VR.angles(pose[0], pose[1]));
    $('ikKv').innerHTML = `<dt>목표 위치</dt><dd>${S(tgt[0])}, ${S(tgt[1])} mm</dd><dt>어깨 (S2)</dt><dd>${A.toFixed(1)}° · ${pose[0]} µs</dd><dt>팔꿈치 (S3)</dt><dd>${B.toFixed(1)}° · ${pose[1]} µs</dd>`;
    const o = $('ikOut');
    o.className = 'verdict' + (valid ? '' : ' no');
    o.innerHTML = valid ? '<b>도달 가능</b>: 계산된 펄스 폭으로 어깨·팔꿈치를 이동합니다.' : '<b>도달 불가</b>: 허용 범위 밖 좌표이므로 팔을 움직이지 않습니다.';
    }
  function setTarget(x, y) { tgt = [Math.round(x), Math.round(y)]; const r = VR.inverse(tgt[0], tgt[1]); valid = !!r; if (r) pose = r; render(); }
  function pt(e) { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(svg.getScreenCTM().inverse()); return [q.x, -q.y]; }
  let drag = false;
  svg.addEventListener('pointerdown', e => { drag = true; svg.setPointerCapture(e.pointerId); const [x, y] = pt(e); setTarget(x, y); });
  svg.addEventListener('pointermove', e => { if (drag) { const [x, y] = pt(e); setTarget(x, y); } });
  svg.addEventListener('pointerup', () => drag = false); svg.addEventListener('pointercancel', () => drag = false);
  svg.addEventListener('keydown', e => { const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key]; if (d) { e.preventDefault(); setTarget(tgt[0] + d[0], tgt[1] + d[1]); } });
  render();
})();

if (DEBUG) { const d = document.createElement('div'); d.className = 'dbg'; document.body.appendChild(d); let n = 0, t0 = performance.now(); (function f(now) { n++; if (now - t0 > 1000) { d.textContent = `FPS ${n}`; n = 0; t0 = now; } requestAnimationFrame(f); })(t0); }
})();
