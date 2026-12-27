/* Parametric Jig Studio — 화면 동작. 정적 HTML 위에 3D·계산 장면을 덧붙이는 점진적 향상 방식입니다.
   JavaScript나 WebGL이 없으면 정적 이미지와 표만으로 같은 내용을 읽을 수 있습니다. */
import { REC, TITLES, NEG, DEFECTS, HISTORY, PATHS, FMAP } from './data.js';
import * as C from './core.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const DN = { standard: 'Standard', compact: 'Compact', wide: 'Wide' }, DK = Object.keys(DN);
const REDUCED = !!window.__REDUCED;

/* ---------- STL 불러오기(캐시) ---------- */
const stlCache = {};
function getStl(d) {
  return stlCache[d] || (stlCache[d] = Promise.all(['jig', 'workpiece'].map(n => fetch(`media/cad/${d}-${n}.stl`).then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }))));
}

/* ---------- 기록과 브라우저 계산 비교 ---------- */
const near = (a, b, t) => Math.abs(a - b) <= t;
function matches(js, rec) {
  const m = rec[4];
  let g = js.pass === (rec[2] === 'P');
  if (typeof m === 'number') g = g && near(js.measured, m, rec[3].includes('체적') ? 2e-3 : 1e-6);
  else if (Array.isArray(m)) g = g && js.measured[0] === m[0] && js.measured[1] === m[1];
  else if (m && 'n' in m) g = g && !!js.measured && js.measured.n === m.n && near(js.measured.r_mean, m.r_mean, 2e-5) && near(js.measured.max_dev, m.max_dev, 2e-5) && near(js.measured.off, m.off, 2e-5);
  else if (m && typeof m === 'object') g = g && JSON.stringify(js.measured) === JSON.stringify(m);
  return g;
}
async function verifyDesign(d) {
  const [jb, wb] = await getStl(d), t0 = performance.now();
  const items = C.verifyStl(REC[d].params, jb, wb), recs = REC[d].items.filter(i => i[1] === 'D');
  const rows = recs.map(r => { const js = items.find(i => i.what === r[3]); return { rec: r, js, ok: !!js && matches(js, r) }; });
  return { rows, ok: rows.filter(r => r.ok).length, total: recs.length, ms: performance.now() - t0 };
}
const fmt = v => {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : (Math.abs(v) >= 100 ? v.toFixed(3) : v.toFixed(4).replace(/0+$/, '').replace(/\.$/, ''));
  if (Array.isArray(v)) return v.join(' · ');
  if (typeof v === 'string') return v;
  if ('n' in v) return `n=${v.n} · 중심오차 ${v.off} · 평균반지름 ${v.r_mean} · 최대편차 ${v.max_dev}`;
  return Object.entries(v).map(([k, x]) => `${k}=${x}`).join(' · ');
};

/* ---------- 공통: 머리글, 인쇄 ---------- */
$('#printBtn').addEventListener('click', () => window.print());
addEventListener('beforeprint', () => $$('details.prob').forEach(d => { d.dataset.was = d.open ? '1' : ''; d.open = true; }));
addEventListener('afterprint', () => $$('details.prob').forEach(d => { d.open = !!d.dataset.was; }));
$$('.menu .list a').forEach(a => a.addEventListener('click', () => { a.closest('details').open = false; }));

/* ---------- 3D 뷰어 지연 생성 ---------- */
const viewers = {};
function lazyViewer(id, init) {
  const host = $(id); if (!host) return;
  const io = new IntersectionObserver(async es => {
    if (!es[0].isIntersecting) return; io.disconnect();
    const msg = host.querySelector('.vmsg');
    const fail = t => { host.classList.remove('ready'); if (msg) { msg.textContent = t || '3D를 사용할 수 없어 정적 이미지로 표시합니다.'; msg.hidden = false; } };
    try {
      const mod = await import('./scene3d.js'), v = mod.createViewer(host);
      if (!v) return fail();
      v.onfail = () => fail('그래픽 컨텍스트가 끊겨 정적 이미지로 표시합니다.');
      viewers[id] = v; await init(v); host.classList.add('ready'); v.draw();
    } catch (e) { console.warn('viewer', e); fail(); }
  }, { rootMargin: '240px' });
  io.observe(host);
}

/* ---------- 히어로 ---------- */
lazyViewer('#v0', async v => {
  const [j, w] = await getStl('standard');
  v.setStl(j, w, REC.standard.params); v.view('iso');
  if (REDUCED) { v.set('lift', 0); return; }
  v.set('lift', 34); setTimeout(() => v.animateLift(0, 2200), 700);
  let spin = true, vis = true;
  $('#v0 canvas').addEventListener('pointerdown', () => { spin = false; });
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe($('#v0'));
  const tick = () => { if (spin && vis && !document.hidden) { v.state.az += .0022; v.state.dirty = true; v.draw(); } requestAnimationFrame(tick); };
  setTimeout(() => requestAnimationFrame(tick), 3200);
});

/* ---------- 장면 1: 실제 STL 조립 ---------- */
let d1 = 'standard';
function seg(el, items, cur, on) {
  el.innerHTML = items.map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${k === cur}">${t}</button>`).join('');
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); on(b.dataset.k); });
}
function showDl(d) {
  const p = REC[d].params, c = C.core(p), a = REC[d].analysis, f = n => (+n).toString();
  $('#dDl').innerHTML = `<dt>부품 L×W×H</dt><dd>${c.wl} × ${c.ww} × ${c.wh} mm</dd><dt>구멍 Ø × 2</dt><dd>${f(c.holes[0][2] * 2)} mm</dd><dt>핀 Ø × 2</dt><dd>${f(c.pins[0][2] * 2)} mm, 높이 ${c.pin_h[0]}</dd><dt>핀·구멍 위치</dt><dd>(${c.holes[0][0]}, ${c.holes[0][1]}) (${c.holes[1][0]}, ${c.holes[1][1]})</dd><dt>지그 베이스</dt><dd>${c.L} × ${c.W} × ${c.T} mm</dd><dt>펜스 두께/높이</dt><dd>${c.tf} / ${c.hf} mm</dd><dt>펜스 간격</dt><dd>${c.cf} mm</dd><dt>반지름 간격</dt><dd>${a.radial_clearance_nominal} mm</dd><dt>최악 최소 → 여유</dt><dd>${(+a.radial_clearance_min_worst).toFixed(3)} → ${(+a.margin_vs_stack).toFixed(3)} mm</dd><dt>회전 유격(기록)</dt><dd>약 ${(+a.max_rotation_play_deg).toFixed(2)}°</dd>`;
}
async function loadScene1(v, d) {
  const [j, w] = await getStl(d); v.setStl(j, w, REC[d].params); showDl(d);
  const W2 = REC[d].params.jig.base.width / 2, sr = $('#secR'); sr.min = -W2; sr.max = W2; sr.value = v.get('secPos'); $('#secO').textContent = (+sr.value).toFixed(1) + ' mm';
  $('#liftR').value = 0; $('#liftO').textContent = '0 mm'; v.set('lift', 0);
}
showDl('standard');
lazyViewer('#v1', async v => {
  await loadScene1(v, d1); $('#c1').hidden = false; v.view('sec' in {} ? 'sec' : 'iso');
  seg($('#dSeg'), DK.map(k => [k, DN[k]]), d1, async k => { d1 = k; await loadScene1(v, k); });
  const lift = $('#liftR');
  lift.addEventListener('input', () => { v.set('lift', +lift.value); $('#liftO').textContent = (+lift.value).toFixed(1) + ' mm'; });
  $('#insertBtn').onclick = () => { lift.value = 0; $('#liftO').textContent = '0 mm'; v.set('lift', 40); v.view('iso'); v.animateLift(0, 2000); };
  $('#liftZero').onclick = () => { lift.value = 0; $('#liftO').textContent = '0 mm'; v.set('lift', 0); };
  $('#secT').onchange = e => { const on = e.target.checked; v.set('section', on); $('#secR').disabled = !on; $('#secPin').disabled = !on; if (on) { v.set('secPos', REC[d1].params.jig.pins[0].y); $('#secR').value = v.get('secPos'); $('#secO').textContent = (+$('#secR').value).toFixed(1) + ' mm'; v.view('sec'); } };
  $('#secR').oninput = e => { v.set('secPos', +e.target.value); $('#secO').textContent = (+e.target.value).toFixed(1) + ' mm'; };
  $('#secPin').onclick = () => { const y = REC[d1].params.jig.pins[0].y; v.set('secPos', y); $('#secR').value = y; $('#secO').textContent = y.toFixed(1) + ' mm'; };
  $('#datumT').onchange = e => v.set('datum', e.target.checked);
  $('#ringT').onchange = e => v.set('rings', e.target.checked);
  $('#vSeg').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) v.view(b.dataset.view); });
  $$('#c1 [data-zoom]').forEach(b => b.onclick = () => v.zoom(+b.dataset.zoom));
});

/* ---------- 장면 2: 숫자 → 형상 → 규칙 ---------- */
let d2 = 'standard', p2 = null, base2 = null;
const SL = [
  { id: 'wl', t: '부품 길이', u: 'mm', st: .5, rg: b => [b.workpiece.length - 25, b.workpiece.length + 60], g: p => p.workpiece.length, s: (p, v) => { p.workpiece.length = v; } },
  { id: 'hd', t: '구멍 지름 (두 구멍)', u: 'mm', st: .05, rg: b => [b.jig.pins[0].diameter - .6, b.workpiece.holes[0].diameter + .9], g: p => p.workpiece.holes[0].diameter, s: (p, v) => { p.workpiece.holes.forEach(h => { h.diameter = v; }); } },
  { id: 'pd', t: '핀 지름 (두 핀)', u: 'mm', st: .05, rg: b => [b.jig.pins[0].diameter - .9, b.jig.pins[0].diameter + .9], g: p => p.jig.pins[0].diameter, s: (p, v) => { p.jig.pins.forEach(q => { q.diameter = v; }); } },
  { id: 'ph', t: '핀 높이 (두 핀)', u: 'mm', st: .5, rg: b => [3, b.jig.pins[0].height + 14], g: p => p.jig.pins[0].height, s: (p, v) => { p.jig.pins.forEach(q => { q.height = v; }); } },
  { id: 'px', t: '핀0 x 이동', u: 'mm', st: .01, rg: () => [-1, 1], g: (p, b) => p.jig.pins[0].x - b.jig.pins[0].x, s: (p, v, b) => { p.jig.pins[0].x = +(b.jig.pins[0].x + v).toFixed(4); } },
  { id: 'cf', t: '펜스 간격', u: 'mm', st: .05, rg: () => [.05, 1.5], g: p => p.clearance.fence, s: (p, v) => { p.clearance.fence = v; } },
  { id: 'cr', t: '선언한 반지름 간격 (clearance.pin_radial)', u: 'mm', st: .005, rg: () => [.05, .8], g: p => p.clearance.pin_radial, s: (p, v) => { p.clearance.pin_radial = v; } },
  { id: 'th', t: '구멍 위치 공차', u: 'mm', st: .005, rg: () => [0, .3], g: p => p.tolerances.hole_position, s: (p, v) => { p.tolerances.hole_position = v; } }
];
const rnd = (v, st) => +(Math.round(v / st) * st).toFixed(4);
function buildSliders() {
  $('#sliders').innerHTML = SL.map(s => { const [lo, hi] = s.rg(base2); return `<div class="sl" data-id="${s.id}"><label class="gl" for="sl_${s.id}"><span>${s.t}</span><output></output></label><input type="range" id="sl_${s.id}" min="${rnd(lo, s.st)}" max="${rnd(hi, s.st)}" step="${s.st}"></div>`; }).join('') + '<button type="button" class="btn sm" id="crFix">선언 간격을 형상에서 계산해 맞추기</button>';
  SL.forEach(s => $('#sl_' + s.id).addEventListener('input', () => { s.s(p2, +$('#sl_' + s.id).value, base2); update2(); }));
  $('#crFix').onclick = () => { const r = (p2.workpiece.holes[0].diameter - p2.jig.pins[0].diameter) / 2; p2.clearance.pin_radial = rnd(r, .005); syncSliders(); update2(); };
  syncSliders();
}
function syncSliders() { SL.forEach(s => { const i = $('#sl_' + s.id); i.value = s.g(p2, base2); }); }
let raf2 = 0;
function update2() { if (!raf2) raf2 = requestAnimationFrame(() => { raf2 = 0; render2(); }); }
function render2() {
  const same = JSON.stringify(p2) === JSON.stringify(base2);
  SL.forEach(s => { const i = $('#sl_' + s.id), box = i.closest('.sl'), v = s.g(p2, base2); i.closest('.sl').querySelector('output').textContent = (+v).toFixed(s.st < .01 ? 3 : 2) + ' ' + s.u; box.classList.toggle('chg', Math.abs(v - rnd(s.g(base2, base2), s.st)) > 1e-9); });
  const v = viewers['#v2']; if (v) { v.setParams(p2); }
  const res = C.validate(p2), list = [...res.schema.map(x => ({ code: x.code, message: `${x.key}: ${x.message}` })), ...res.rules];
  const codes = [...new Set(list.map(x => x.code))];
  $('#ruleOut').innerHTML = (same ? '<p class="small mute">저장소에 기록된 입력값입니다.</p>' : '<p class="small mute">값을 바꾼 가상 설계입니다. 이 조합으로 CAD를 생성·검증한 기록은 없습니다.</p>') +
    (list.length ? `<p><b>${codes.length}개 규칙 위반</b> → 이 입력은 CAD 엔진을 호출하기 전에 거부됩니다.</p><ul class="viol">${list.map(x => `<li><code>${x.code}</code> ${x.message}${x.measured !== undefined && x.measured !== null ? ` <span class="mute">(측정 ${x.measured}, 기준 ${x.limit})</span>` : ''}</li>`).join('')}</ul>` : '<p class="okmsg">스키마와 설계 규칙 20종을 모두 통과했습니다. 이 입력은 CAD 생성 단계로 넘어갑니다.</p>');
  const c = C.core(p2), g = (c.holes[0][2] - c.pins[0][2]), mn = g - (c.td + c.tp) / 2, need = c.th + c.tq, mg = mn - need;
  $('#fitOut').innerHTML = `<div><b>${g.toFixed(3)}</b><span>반지름 간격 노미널 (mm)</span></div><div><b>${mn.toFixed(3)}</b><span>최악 최소 간격 (mm)</span></div><div><b>${need.toFixed(3)}</b><span>필요 위치 누적 (mm)</span></div><div class="${mg < 0 ? 'bad' : ''}"><b>${mg.toFixed(3)}</b><span>${mg < 0 ? '여유 부족 · 과구속 위험' : '여유 (mm)'}</span></div>`;
  $('#v2tag').textContent = same ? '코드 재현 형상 · 기록 입력' : '코드 재현 형상 · 변경된 입력';
}
async function load2(d) {
  d2 = d; base2 = JSON.parse(JSON.stringify(REC[d].params)); p2 = JSON.parse(JSON.stringify(base2));
  const v = viewers['#v2']; const [j, w] = await getStl(d);
  if (v) { v.setStl(j, w, p2); v.set('mode', 'proc'); v.set('overlay', $('#ovT').checked); }
  buildSliders(); render2();
}
lazyViewer('#v2', async v => {
  const [j, w] = await getStl(d2); base2 = JSON.parse(JSON.stringify(REC[d2].params)); p2 = JSON.parse(JSON.stringify(base2));
  v.setStl(j, w, p2); v.set('mode', 'proc'); v.view('iso'); $('#c2').hidden = false;
  seg($('#d2Seg'), DK.map(k => [k, DN[k]]), d2, k => load2(k));
  $('#ovT').onchange = e => v.set('overlay', e.target.checked);
  $('#p2Reset').onclick = () => { p2 = JSON.parse(JSON.stringify(base2)); syncSliders(); update2(); };
  buildSliders(); render2();
});

/* ---------- 장면 3: STL 브라우저 재검증 ---------- */
let d3 = 'standard';
async function run3() {
  const tb = $('#stlTbl'); $('#s3Sum').textContent = '계산 중…';
  try {
    const r = await verifyDesign(d3); let last = '';
    tb.innerHTML = r.rows.map(x => { const F = x.rec[0], h = F !== last ? `<tr class="sub"><td colspan="5">${F} · ${TITLES[F] || ''}</td></tr>` : ''; last = F;
      return h + `<tr><td class="num">${F}</td><td>${x.rec[3]}</td><td class="r">${x.js ? fmt(x.js.measured) : '—'}</td><td class="r">${fmt(x.rec[4])}</td><td class="${x.ok ? 'ok' : 'no'}">${x.ok ? '일치' : '불일치'}</td></tr>`; }).join('');
    $('#s3Sum').textContent = `${DN[d3]}: ${r.ok} / ${r.total} 항목 일치`; $('#s3Sum').style.color = r.ok === r.total ? '' : 'var(--bad)';
    $('#s3Time').textContent = `계산 ${r.ms.toFixed(0)} ms`;
  } catch (e) { $('#s3Sum').textContent = 'STL을 읽지 못했습니다.'; console.warn(e); }
}
seg($('#s3Seg'), DK.map(k => [k, DN[k]]), d3, k => { d3 = k; run3(); });
$('#s3Run').onclick = run3;
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); run3(); } }, { rootMargin: '200px' }).observe($('#s3'));

/* 히어로 숫자: 세 설계 전체를 다시 계산 */
(async () => {
  try {
    let ok = 0, tot = 0; for (const d of DK) { const r = await verifyDesign(d); ok += r.ok; tot += r.total; }
    const el = $('#proofJs'); el.textContent = `${ok} / ${tot}`; if (ok !== tot) el.style.color = 'var(--bad)';
  } catch (e) { const el = $('#proofJs'); el.textContent = '—'; $('#proofJsEv').textContent = '계산 실패'; }
})();

/* ---------- 장면 4: 경로 × 항목 ---------- */
let d4 = 'standard', pSel = '', cell = null;
const FL = Object.keys(FMAP);
function renderMx() {
  const it = REC[d4].items;
  $('#mxB').innerHTML = FL.map(F => `<tr><td class="num">${F}</td><td>${TITLES[F] || ''}</td>${PATHS.map(([p]) => { const n = it.filter(i => i[0] === F && i[1] === p).length; return `<td class="c ${n ? 'on' : ''}" data-p="${p}" data-f="${F}" ${n ? `tabindex="0" role="button" aria-label="${F} 경로 ${p}: 기록 ${n}개"` : ''}>${n || ''}</td>`; }).join('')}</tr>`).join('');
  pick(pSel); $('#recBox').hidden = true;
}
function pick(p) {
  pSel = p; $$('#pSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === p));
  const mx = $('#mx'); $$('#mx [data-p],#pipe .p').forEach(x => x.classList.toggle('hit', !!p && x.dataset.p === p));
  if (!p) { mx.removeAttribute('data-p'); $('#pInfo').textContent = '13개 항목 × 4개 경로. 칸의 숫자는 이 설계에서 그 경로가 남긴 기록 항목 수입니다. 칸을 누르면 기록을 볼 수 있습니다.'; return; }
  mx.dataset.p = p; const n = FL.filter(F => FMAP[F].includes(p)).length, rec = REC[d4].items.filter(i => i[1] === p).length, nm = PATHS.find(x => x[0] === p);
  $('#pInfo').textContent = `경로 ${p} · ${nm[1]}: ${n}개 항목을 확인, 기록 ${rec}개 (${nm[2]})`;
}
function showRec(F, p) {
  const it = REC[d4].items.filter(i => i[0] === F && i[1] === p);
  $('#recT').innerHTML = `${DN[d4]} · ${F} ${TITLES[F] || ''} · 경로 ${p} 기록 ${it.length}개 <span class="ev rec">기록</span>` + (p === 'D' ? ' <a href="#s3">브라우저 재계산 보기</a>' : '');
  $('#recList').innerHTML = it.map(i => `<tr><td>${i[2] === 'P' ? 'PASS' : i[2]}</td><td>${i[3]}</td><td>${fmt(i[4])}</td></tr>`).join('');
  $('#recBox').hidden = false;
}
seg($('#s4Seg'), DK.map(k => [k, DN[k]]), d4, k => { d4 = k; renderMx(); });
seg($('#pSeg'), [['', '전체'], ...PATHS.map(([p, n]) => [p, `${p} · ${n}`])], '', pick);
$('#mx').addEventListener('click', e => { const td = e.target.closest('td.c.on'); if (!td) return; $$('#mx td.sel').forEach(x => x.classList.remove('sel')); td.classList.add('sel'); showRec(td.dataset.f, td.dataset.p); });
$('#mx').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const td = e.target.closest('td.c.on'); if (td) { e.preventDefault(); td.click(); } } });
$$('#pipe .p').forEach(x => x.onclick = () => pick(pSel === x.dataset.p ? '' : x.dataset.p));
renderMx();
const SN = ['PASS', 'FAIL', 'NV'], SLB = { PASS: 'PASS', FAIL: 'FAIL', NV: 'NOT VERIFIED' }, st = { A: 'PASS', B: 'PASS', C: 'PASS', D: 'PASS' };
function sim() {
  $('#sim').innerHTML = PATHS.map(([p, n]) => `<button type="button" data-p="${p}" data-s="${st[p]}" aria-label="경로 ${p} ${n}: ${SLB[st[p]]}. 누르면 바뀝니다"><span>${p} · ${n}</span><b>${SLB[st[p]]}</b></button>`).join('');
  const v = Object.values(st), f = v.includes('FAIL'), nv = v.includes('NV'), res = f ? 'FAIL' : nv ? 'NOT VERIFIED' : 'PASS', el = $('#verdict');
  el.className = 'verdict ' + (res === 'PASS' ? 'pass' : res === 'FAIL' ? 'fail' : '');
  el.textContent = `판정: ${res} · ${res === 'PASS' ? 'export 진행' : 'export 하지 않음'}` + (nv && !f ? ' (도구가 없으면 PASS가 아니라 NOT VERIFIED)' : '');
}
$('#sim').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const p = b.dataset.p; st[p] = SN[(SN.indexOf(st[p]) + 1) % 3]; sim(); $(`#sim button[data-p=${p}]`).focus(); });
sim();

/* ---------- 장면 5: 결함 사례 ---------- */
let gSel = 'C', dSel = null;
function defList() {
  const L = DEFECTS.filter(x => x.g === gSel);
  $('#defList').innerHTML = L.map(x => { const tag = x.kind === 'policy' ? ['거부', 'r'] : x.fail.length ? [`FAIL ${x.fail.length}개`, 'f'] : ['PASS(경계)', 'p']; return `<li><button type="button" data-id="${x.id}" aria-pressed="${dSel === x.id}"><b>${String(x.id).padStart(2, '0')}</b><span>${x.t}</span><span class="pf ${tag[1]}">${tag[0]}</span></button></li>`; }).join('');
}
const W = (x, k, o) => o + x * k;
function defSvg(x) {
  const p = REC.standard.params, c = C.core(p), f = C.features(p); let s = '';
  const txt = (X, Y, t, col = '#97a7bf', a = 'middle') => `<text x="${X}" y="${Y}" fill="${col}" font-size="11" text-anchor="${a}" font-family="ui-monospace,monospace">${t}</text>`;
  if (x.kind === 'pair') {
    const k = 24, cx = 160, cy = 100, hd = x.holeD || c.holes[0][2] * 2, pd = x.pinD || c.pins[0][2] * 2, dx = (x.dx || 0) * k, dy = -(x.dy || 0) * k;
    s += `<circle cx="${cx}" cy="${cy}" r="${hd / 2 * k}" fill="#0a1424" stroke="#ffc24d" stroke-width="2"/><circle cx="${cx + dx}" cy="${cy + dy}" r="${pd / 2 * k}" fill="#2fd0ff55" stroke="#2fd0ff" stroke-width="2"/>`;
    s += txt(160, 16, `구멍 Ø${hd} · 핀 Ø${pd}${x.dx ? ' · x ' + (x.dx > 0 ? '+' : '') + x.dx + ' mm' : ''}${x.dy ? ' · y +' + x.dy + ' mm' : ''}`) + txt(160, 194, x.dx && x.dx < .01 ? '0.004 mm는 이 축척에서 거의 보이지 않습니다 (24배 확대 평면도)' : '핀0–구멍0 평면도, 실제 비율 24배 확대');
  } else if (x.kind === 'env') {
    const k = 2.15, ox = 160, oy = 100; s += `<rect x="${ox - 60 * k}" y="${oy - 40 * k}" width="${120 * k}" height="${80 * k}" fill="#6f8fb433" stroke="#6f8fb4"/>`;
    const wl = 125 * k, ww = 40 * k; s += `<rect x="${ox - wl / 2}" y="${oy - ww / 2}" width="${wl}" height="${ww}" fill="#ffc24d33" stroke="#ff6b6b" stroke-width="2"/>` + txt(160, 16, '부품 125 mm가 베이스 120 mm 밖으로 나감') + txt(160, 194, '베이스(청) · 부품(호박, 빨강 외곽) 평면도, 2.15배');
  } else if (x.kind === 'fence') {
    const k = 40; s += `<rect x="40" y="30" width="60" height="150" fill="#6f8fb455" stroke="#6f8fb4"/>` + txt(70, 110, '펜스'); const wx = 100 + 0.3 * k + x.dx * k;
    s += `<rect x="${wx}" y="50" width="150" height="110" fill="#ffc24d33" stroke="#ff6b6b" stroke-width="2"/><line x1="100" y1="30" x2="100" y2="180" stroke="#ff58b2" stroke-dasharray="4 3"/>` + txt(160, 16, '기준 간격 0.3 mm → 부품이 −0.5 mm 이동하면 펜스 안쪽으로 겹침', '#ffb3b3') + txt(160, 194, 'Datum B 부근 평면도 (40배, 설명용)');
  } else if (x.kind === 'lift') {
    const k = 40, y0 = 150, z = x.dz * k; s += `<rect x="30" y="${y0}" width="260" height="30" fill="#6f8fb455" stroke="#6f8fb4"/><line x1="30" y1="${y0}" x2="290" y2="${y0}" stroke="#2fd0ff" stroke-dasharray="4 3"/>` + txt(60, y0 - 4, 'Datum A', '#2fd0ff');
    s += `<rect x="60" y="${y0 - 60 - z}" width="200" height="60" fill="#ffc24d33" stroke="#ff6b6b" stroke-width="2"/>` + txt(160, 16, x.dz > 0 ? '부품이 0.5 mm 떠서 접촉이 사라짐' : '부품이 0.5 mm 파고들어 베이스와 겹침', '#ffb3b3') + txt(160, 194, '옆면 단면 (40배, 설명용)');
  } else if (x.kind === 'mount') {
    const k = 2.15, ox = 160, oy = 100, X = v => ox + v * k, Y = v => oy - v * k;
    s += `<rect x="${X(-60)}" y="${Y(40)}" width="${120 * k}" height="${80 * k}" fill="#6f8fb422" stroke="#6f8fb4"/>`;
    for (const r of [f.fence_x, f.fence_y]) s += `<rect x="${X(r[0])}" y="${Y(r[3])}" width="${(r[1] - r[0]) * k}" height="${(r[3] - r[2]) * k}" fill="#6f8fb488" stroke="#6f8fb4"/>`;
    f.mount_holes.forEach(([mx, my, mr], i) => { const bad = i === 0, hx = bad ? mx + 18 : mx, hy = bad ? my + 7 : my; s += `<circle cx="${X(hx)}" cy="${Y(hy)}" r="${mr * k}" fill="none" stroke="${bad ? '#ff6b6b' : '#9fb4d0'}" stroke-width="${bad ? 2 : 1}"/>`; });
    s += txt(160, 16, '장착 구멍0이 (+18, +7) mm 이동해 펜스 근처로') + txt(160, 194, '베이스 평면도, 2.15배 (설명용)');
  } else {
    s += `<rect x="110" y="48" width="100" height="84" rx="8" fill="#101c31" stroke="#97a7bf"/><path d="M130 82h60M130 100h60M130 116h38" stroke="#97a7bf" stroke-width="3"/>` + txt(160, 160, x.kind === 'file' ? '파일 단위 결함: 형상으로 그리지 않았습니다' : '출력 폴더 정책 사례: 형상이 없습니다', '#ffc24d') + txt(160, 180, '판정과 변경 내용은 기록입니다');
  }
  return s;
}
function showDef(id) {
  dSel = id; const x = DEFECTS.find(v => v.id === id);
  $('#defT').textContent = `${String(x.id).padStart(2, '0')} · ${x.t}`; $('#defCh').textContent = x.ch;
  $('#defSvg').innerHTML = defSvg(x);
  $('#fStrip').innerHTML = FL.map(F => `<span class="${x.fail.includes(F) ? 'f' : ''}" title="${TITLES[F]}">${F.slice(1)}</span>`).join('');
  $('#defNote').innerHTML = (x.fail.length ? `<b>FAIL 항목:</b> ${x.fail.join(', ')} <i class="ev rec">기록</i><br>` : x.kind === 'policy' ? '<b>결과:</b> 거부 <i class="ev rec">기록</i><br>' : '<b>결과:</b> PASS(기대값) <i class="ev rec">기록</i><br>') + x.note;
  defList();
}
$('#defList').addEventListener('click', e => { const b = e.target.closest('button'); if (b) showDef(+b.dataset.id); });
$('#gSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#gSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); gSel = b.dataset.g; dSel = DEFECTS.find(v => v.g === gSel).id; showDef(dSel); });
showDef(1);
const GN = { D: '설계 거부', C: '결함 CAD', A: '산출물 변조', P: '경로 정책', H: '검토 후 추가' };
$('#counts').innerHTML = Object.entries(NEG).map(([g, v]) => `<div><b>${v.passed} / ${v.total}</b><span>${g} · ${GN[g]}</span><i style="width:${v.passed / v.total * 100}%"></i></div>`).join('');

/* ---------- 장면 6: 보정 이력 ---------- */
$('#hist').innerHTML = HISTORY.map(h => `<li><div class="a">${h.a}</div><div><h3>${h.t}</h3><p class="w">${h.d} · ${h.when}</p><p>${h.what}</p>${h.gate ? `<p class="g">${h.gate}</p>` : ''}</div></li>`).join('');
const BARS = [['M16 최종 게이트', 43, 43, 0], ['A-4 수정 전: 새 대조군 H 11건 중 검출', 5, 11, 1], ['A-4 게이트', 44, 44, 0], ['A-5 수정 전: 안전 대조군', 8, 22, 1], ['A-5 안전 대조군', 22, 22, 0], ['A-5 전체 게이트', 47, 47, 0], ['Stage 1 회귀', 28, 28, 0]];
$('#bars').innerHTML = BARS.map(b => `<div class="bar"><span>${b[0]}</span><div><i class="${b[3] ? 'hatch' : ''}" style="width:${b[1] / b[2] * 100}%"></i></div><b>${b[1]}/${b[2]}</b></div>`).join('');
