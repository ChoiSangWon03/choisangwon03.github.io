/* Basys3 showcase pilot — 의존성 없음(3D만 ./scene3d.js 동적 로드). 연출이 꺼져도 본문은 HTML로 읽힘. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lin = (x, a, b) => clamp((x - a) / (b - a));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n.toLocaleString('en-US');
const root = document.documentElement;
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
let FX = !!window.__FX;
let printing = false;
const NS = 'http://www.w3.org/2000/svg';

/* ========== 데이터 ========== */
// 코드 재현: 상태 머신 전이를 센 값 (mlp64x16x10_train_core.v)
const CY = {
  HF: 16 * (1 + 64 * 4 + 1), OF: 10 * (1 + 16 * 2 + 3), HD: 16 * (1 + 10 * 2 + 1),
  OU: 10 * (1 + 16 * 4 + 3), HU: 16 * (1 + 64 * 6 + 3)
};
const CY_TOTAL = CY.HF + CY.OF + CY.HD + CY.OU + CY.HU + 2; // IDLE→시작, DONE 각 1
const FIX = [ // [새 상태, 추가 클럭, 설명]
  ['(기준)', 0, '기울기 반올림 · 뺄셈 · 포화 · 메모리 쓰기가 갱신의 WRITE 한 클럭에 모여 있습니다.'],
  ['HU_CALC', 16 * 64, '은닉 가중치: 계산(CALC)과 쓰기(WRITE)를 나눠 쓰기는 레지스터 값만 씁니다.'],
  ['HU_BIAS_WRITE', 16, '은닉 바이어스 쓰기를 별도 단계로 뺍니다.'],
  ['OU_CALC', 10 * 16, '출력 가중치에도 같은 분리를 적용합니다.'],
  ['OU_BIAS_WRITE', 10, '출력 바이어스 쓰기를 별도 단계로 뺍니다.'],
  ['OU_BIAS_CALC', 10, '출력 바이어스 계산을 실제 레지스터에 보존합니다(Vivado 최적화 대응, keep).'],
  ['HU_STEP', 16 * 64, '은닉 가중치: 학습률 반올림·시프트(STEP)를 따로 떼어 냅니다.'],
  ['HU_BIAS_CALC', 16, '은닉 바이어스: 피연산자·주소를 먼저 레지스터에 담습니다.'],
  ['OU_STEP', 10 * 16, '출력 가중치의 학습률 단계(STEP)까지 분리 — 최종 구조(timingfix9 = 현재 core).']
];
const BASE_CLK = CY.HF + CY.OF + CY.HD + (10 * (1 + 16 * 2 + 1)) + (16 * (1 + 64 * 4 + 1)) + 2; // 1차 timingfix
const CSV = `1,0.28286985937960374,0.5992928697701827,0.17394683837890626,0.8
2,0.14155714386831542,0.8650559811431938,0.12854248046875,0.88
3,0.11949674733329957,0.8927519151443725,0.11715118408203125,0.87
4,0.108941873382946,0.9010017678255745,0.107105712890625,0.91
5,0.10326585561721972,0.9068945197407189,0.0883038330078125,0.93
6,0.1000951925445179,0.9121979964643488,0.10366851806640626,0.92
7,0.09915671857160614,0.915144372421921,0.09871307373046875,0.93
8,0.09413209014874595,0.9222156747200942,0.11607940673828125,0.89`;
const CD = CSV.split('\n').map(l => l.split(',').map(Number)); // epoch, train_loss, online_acc, test_loss, test_acc
const PB = [
  ['고정소수점 반올림이 부호마다 달랐습니다', '학습이 한쪽으로 치우칠 위험', '학습률을 시프트로 적용할 때 +15/32 → 0, −15/32 → −1로 결과가 달랐습니다.', '산술 시프트는 음수를 항상 아래쪽으로 내립니다.', '절댓값에 오프셋을 더해 시프트한 뒤 부호를 복원하는 대칭 반올림 회로를 직접 구현했습니다.'],
  ['100 MHz 타이밍 위반', 'WNS −5.090 ns, 실패 경로 693', '기울기 계산, 학습률 반올림, 갱신, 포화, 메모리 쓰기가 한 클럭에 몰려 있었습니다.', '10 ns 안에 끝나지 않는 긴 조합 회로 경로였습니다.', 'Loss와 각 가중치·바이어스 갱신 경로를 파이프라인으로 분리해 타이밍을 맞췄습니다(WNS +0.311 ns).'],
  ['파이프라인을 넣어도 타이밍이 그대로', '추가한 레지스터가 효과 없음', '합성 결과에서 추가한 중간 레지스터가 사라졌습니다.', 'Vivado가 결과에 영향이 없다고 보고 중간 레지스터를 제거했습니다.', '중요 레지스터에 (* keep = "true" *) 속성을 붙이고 피연산자와 주소를 먼저 레지스터에 저장하도록 바꿨습니다.'],
  ['코드를 고쳐도 리포트가 바뀌지 않음', '수정이 반영되지 않은 것처럼 보임', '코드를 고쳐도 이전 합성·구현 결과가 계속 표시됐습니다.', 'Vivado가 갱신되지 않은 이전 실행 결과를 보여 주고 있었습니다.', 'RTL을 고칠 때마다 reset_run synth_1과 impl_1을 실행한 뒤 다시 합성·구현하고 보드 시험까지 확인했습니다.'],
  ['전체 흐름 시험에서 train_step = 3201, 기대 1', 'FPGA 학습 오류처럼 보임', 'Model Load 후에도 step 카운터가 이전 값에서 이어졌습니다.', 'Model Load는 가중치와 바이어스만 초기화하므로 step 값이 남는 것이 정상이었고, 원인은 시험 스크립트에 있었습니다.', '현재 step을 읽은 뒤 1회 학습 후 1이 늘었는지 확인하도록 스크립트를 고쳐 전 항목 통과를 확인했습니다.']];
const PT = ['UART 통신', '두 수 전송', '곱셈', 'MAC', '단일 뉴런', '단일 뉴런 학습', '2입력 학습', 'ReLU 순·역방향', '2→2→1 XOR', 'XOR FPGA 역전파', 'Streaming MAC', '64→8 FC', '64→8→10 MLP', '64→8→10 FPGA 학습', '64→16→10 FPGA 학습', '실제 8×8 숫자 학습', '100 MHz 타이밍', 'Python GUI', '온디바이스 추가 학습'];
const MK = new Set([9, 14, 16, 18]);
const VF = ['Signature', 'Prediction', 'Loss', '16 hidden activations', '10 output scores', '16 hidden deltas', '160 output weight updates', '10 output bias updates', '1024 hidden weight updates', '16 hidden bias updates', 'Train step increment', 'Inference no parameter update'];

/* ========== 정적 콘텐츠 렌더 ========== */
const PA = [['은닉 가중치', '64×16', 1024, 'var(--cy)'], ['은닉 바이어스', '16', 16, '#6b7fd9'], ['출력 가중치', '16×10', 160, '#1f8a70'], ['출력 바이어스', '10', 10, '#c63c17']];
$('pbar').innerHTML = PA.map(([n, f, v, c]) => `<div style="flex:${Math.max(v, 28)} 1 0;background:${c}" title="${n} ${v}">${v > 100 ? fmt(v) : ''}</div>`).join('');
$('plg').innerHTML = PA.map(([n, f, v, c]) => `<span><i style="background:${c}"></i>${n} <span class="num">${f} = ${fmt(v)}</span></span>`).join('') + '<span><b class="num">합계 1,210</b></span>';
$('pathList').innerHTML = PT.map((t, i) => `<li class="${MK.has(i) ? 'm' : ''}"><span>${esc(t)}</span></li>`).join('');
$('probs').innerHTML = PB.map(([t, s, sym, cause, fix], i) => `<details class="prob"${i ? '' : ' open'}><summary><span class="n">0${i + 1}</span><b>${esc(t)}</b><span>${esc(s)}</span></summary><div class="in"><div><h4>증상</h4>${esc(sym)}</div><div><h4>원인</h4>${esc(cause)}</div><div><h4>해결</h4>${esc(fix)}</div></div></details>`).join('');
$('pass').innerHTML = VF.map(t => `<li><span>${esc(t)}</span><b>PASS</b></li>`).join('');
const pk = (el, arr) => { el.innerHTML = arr.map(([t, n, c]) => `<div class="${c || ''}" style="flex:${Math.max(n, 5)} 1 0" title="${esc(t)} · ${n}바이트">${esc(t)}</div>`).join(''); };
pk($('pkTrain'), [['0x02', 1, 'a'], ['라벨', 1, 'b'], ['입력 64바이트 (int8)', 64]]);
pk($('pkResp'), [['예측', 1, 'a'], ['손실', 4], ['step', 4, 'a'], ['점수 ×10', 20, 'b'], ['갱신 카운터 4', 16, 'a'], ['은닉 활성 ×16', 32], ['은닉 오차 ×16', 32, 'b'], ['E3', 1, 'a']]);
// 클럭 비중 막대
$('cyc').innerHTML = [['HF', CY.HF, '#0a7ea8'], ['OF·LOSS', CY.OF, '#0a7ea8'], ['HD', CY.HD, '#b81d73'], ['OU', CY.OU, '#9a5f00'], ['HU', CY.HU, '#9a5f00']].map(([n, v, c]) => `<div style="flex:${v} 1 0;background:${c}" title="${n} ${fmt(v)}클럭">${v > 600 ? n + ' ' + fmt(v) : ''}</div>`).join('');

/* 학습 곡선 표 */
$('ctab').innerHTML = CD.map(r => `<tr${r[0] === 5 ? ' style="font-weight:700"' : ''}><td class="r num">${r[0]}${r[0] === 5 ? ' ◀ 채택' : ''}</td><td class="r num">${Math.round(r[4] * 100)}%</td><td class="r num">${r[3].toFixed(4)}</td></tr>`).join('');


/* 학습률 시험 */
$('sweep').innerHTML = [['1/16', 58, 69], ['1/32', 10, 60], ['1/64', 11, 24]].map(([l, a, b]) => `<div><b>${l}</b>${a}% → ${b}%<div class="bar2" title="이전 ${a}%"><i style="width:${a}%"></i></div><div class="bar2" title="대칭 반올림 후 ${b}%"><i class="n" style="width:${b}%"></i></div></div>`).join('');

/* ========== 정적 도식(3D 대체) ========== */
(function drawStatic() {
  const svg = $('stfig'); let g = '';
  const inP = i => [40 + (i & 7) * 14, 100 + (i >> 3) * 14];
  const hP = j => [285 + (j & 3) * 22, 110 + (j >> 2) * 22];
  const oP = k => [560, 62 + k * 25];
  const L = (a, b, c, o) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-opacity="${o}" stroke-width="1"/>`;
  for (const j of [0, 5, 10, 15]) for (const i of [0, 9, 18, 27, 36, 45, 54, 63]) g += L(inP(i), hP(j), 'var(--cy)', .28);
  for (const k of [0, 2, 3, 5, 7, 9]) for (const j of [0, 3, 5, 10, 12, 15]) g += L(hP(j), oP(k), 'var(--cy)', .28);
  for (let i = 0; i < 64; i++) { const [x, y] = inP(i); g += `<circle cx="${x}" cy="${y}" r="3.4" fill="var(--cy)" opacity="${[2, 3, 4, 5, 9, 14, 15, 21, 22, 29, 27, 28, 30, 37, 38, 41, 42, 45, 46, 50, 51, 52, 53].includes(i) ? 1 : .3}"/>`; }
  for (let j = 0; j < 16; j++) { const [x, y] = hP(j); g += `<circle cx="${x}" cy="${y}" r="7" fill="var(--panel)" stroke="var(--cy)" stroke-width="2"/>`; }
  for (let k = 0; k < 10; k++) { const [x, y] = oP(k); g += `<circle cx="${x}" cy="${y}" r="9" fill="${k === 3 ? 'var(--mg2)' : 'var(--panel)'}" stroke="${k === 3 ? 'var(--mg)' : 'var(--cy)'}" stroke-width="2"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" fill="var(--ink2)">${k}</text>`; }
  const T = (x, y, t, c, a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="17" fill="${c}" font-weight="600">${t}</text>`;
  g += T(89, 240, '입력 64 (8×8)', 'var(--ink2)') + T(318, 240, '은닉 16 · ReLU', 'var(--ink2)') + T(620, 346, '출력 10 (클래스 0–9)', 'var(--ink2)', 'end');
  g += `<path d="M90 44H540" stroke="var(--cy)" stroke-width="2.5" fill="none" marker-end="url(#ar)"/>` + T(315, 32, '순전파 → 점수 · 손실', 'var(--cy)');
  g += `<path d="M540 282H110" stroke="var(--mg)" stroke-width="2.5" fill="none" stroke-dasharray="7 5"/>` + T(315, 276, '← 오차를 거꾸로 전달 (은닉 오차)', 'var(--mg)');
  g += T(318, 300, '갱신: 출력층 160+10 → 은닉층 1,024+16', 'var(--am)');
  svg.innerHTML = `<defs><marker id="ar" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4L0 8z" fill="var(--cy)"/></marker></defs>` + g;
})();

/* ========== UART 파형 ========== */
const BW = 80, WV_W = 960, T_CLK = 868 * 12;
const WAVES = [
  { id: 'w0', dir: 'rx', byte: 0x02, title: 'PC → FPGA · 명령 Train', note: '첫 바이트가 명령입니다.' },
  { id: 'w1', dir: 'rx', byte: 0x03, title: 'PC → FPGA · 정답 라벨 (숫자 3)', note: '라벨 바이트는 하위 4비트를 씁니다.' },
  { id: 'w2', dir: 'tx', byte: 0xE3, title: 'FPGA → PC · 응답의 마지막 바이트', note: '서명 0xE3으로 응답이 끝났음을 알립니다.' }
];
const bitsOf = b => Array.from({ length: 8 }, (_, k) => (b >> k) & 1);
function svgEl(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
function buildWave(w, idx) {
  const card = document.createElement('div'); card.className = 'wv panel idle'; card.id = w.id;
  const bits = bitsOf(w.byte), hex = '0x' + w.byte.toString(16).toUpperCase().padStart(2, '0'), bin = w.byte.toString(2).padStart(8, '0');
  card.innerHTML = `<header><b>${hex}</b><span>${esc(w.title)}</span><i class="ev">시뮬레이션</i><span class="small mute">${bin.slice(0, 4)} ${bin.slice(4)} · 보내는 순서(하위 비트부터) 시작 0 · ${bits.join(' ')} · 정지 1</span></header>
  <div class="svgw"><svg viewBox="0 0 ${WV_W} 124" role="img" aria-label="${hex} 바이트의 UART 파형"></svg></div>
  <div class="fsm"><span class="small mute">${w.dir === 'rx' ? 'uart_rx' : 'uart_tx'}</span><span class="st" data-s="IDLE">IDLE</span><span class="st" data-s="START">START</span><span class="st" data-s="DATA">DATA</span><span class="st" data-s="STOP">STOP</span><span class="ctr num" data-ctr></span>
  <span class="reg" aria-hidden="true"><small>${w.dir === 'rx' ? 'data[7:0] ←' : 'data_reg →'}</small>${[7, 6, 5, 4, 3, 2, 1, 0].map(k => `<b data-r="${k}">${w.dir === 'rx' ? '·' : bits[k]}</b>`).join('')}</span></div>`;
  const svg = card.querySelector('svg'), hi = 30, lo = 78;
  const seq = [1, 0, ...bits, 1, 1]; // idle, start, d0..d7, stop, idle
  const xs = i => i * BW, ys = v => v ? hi : lo;
  let d = `M0 ${ys(1)}`; let prev = 1;
  seq.forEach((v, i) => { if (v !== prev) d += `V${ys(v)}`; d += `H${xs(i + 1)}`; prev = v; });
  const defs = svgEl('defs', {}, svg), cp = svgEl('clipPath', { id: 'cp' + idx }, defs), rect = svgEl('rect', { x: 0, y: 0, width: 0, height: 124 }, cp);
  for (let i = 1; i < 12; i++) svgEl('line', { x1: xs(i), x2: xs(i), y1: 20, y2: 96, stroke: 'var(--rule)', 'stroke-width': 1, 'stroke-dasharray': '3 4' }, svg);
  const labs = ['대기', '시작', 'b0', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', '정지', '대기'];
  labs.forEach((t, i) => { const e = svgEl('text', { x: xs(i) + BW / 2, y: 13, 'text-anchor': 'middle', 'font-size': 13, fill: 'var(--ink2)' }, svg); e.textContent = t; });
  svgEl('path', { d, fill: 'none', stroke: 'var(--ink2)', 'stroke-opacity': .45, 'stroke-width': 2.5 }, svg);
  svgEl('path', { d, fill: 'none', stroke: 'var(--cy)', 'stroke-width': 3, 'clip-path': `url(#cp${idx})` }, svg);
  // 표본 지점(비트 한가운데): 시작 비트 중앙 확인 + 데이터 8개 + 정지 비트
  const samples = [];
  for (let k = -1; k <= 8; k++) {
    const x = xs(1) + BW * (k + 1) + BW / 2, v = k < 0 ? 0 : k < 8 ? bits[k] : 1;
    const c = svgEl('circle', { cx: x, cy: 101, r: 4, fill: 'var(--am)', opacity: 0 }, svg);
    const t = svgEl('text', { x, y: 119, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--am)', opacity: 0, 'font-weight': 700 }, svg); t.textContent = v;
    samples.push({ x, c, t });
  }
  const cur = svgEl('line', { x1: 0, x2: 0, y1: 20, y2: 96, stroke: 'var(--mg)', 'stroke-width': 2, opacity: 0 }, svg);
  const regs = [...card.querySelectorAll('[data-r]')], sts = [...card.querySelectorAll('.st')], ctr = card.querySelector('[data-ctr]');
  function update(t) { // t: 클럭(0..T_CLK) | null = 시작 전 | Infinity = 끝
    const none = t === null, done = t === Infinity, tt = none ? 0 : done ? T_CLK : clamp(t, 0, T_CLK);
    const px = tt / 868 * BW;
    rect.setAttribute('width', none ? 0 : px);
    cur.setAttribute('x1', px); cur.setAttribute('x2', px); cur.setAttribute('opacity', (none || done) ? 0 : 1);
    const u = tt - 868; // 시작 엣지 기준
    let st = 'IDLE', bi = -1, clk = 0;
    if (!none && !done) {
      if (u >= 0 && u < 434) { st = 'START'; clk = u; }
      else if (u >= 434 && u < 868 * 8.5 + 1) { st = 'DATA'; bi = clamp(Math.floor((u - 434) / 868), 0, 7); clk = (u - 434) % 868; }
      else if (u >= 868 * 8.5 + 1 && u < 868 * 9.5) { st = 'STOP'; clk = u - 868 * 8.5; }
    }
    sts.forEach(s => s.classList.toggle('on', !none && !done && s.dataset.s === st));
    ctr.textContent = none ? '' : done ? '완료' : `clk_count ${Math.round(clk)}${st === 'DATA' ? ' / 867 · bit ' + bi : ''}`;
    samples.forEach((s, i) => { const k = i - 1, tk = 868 + 868 * (k + 1) + 434 + (k < 0 ? 0 : 0); const on = done || (!none && tt >= (k < 0 ? 868 + 434 : 868 + 868 * (k + 1.5))); s.c.setAttribute('opacity', on ? 1 : 0); s.t.setAttribute('opacity', on ? 1 : 0); });
    regs.forEach(r => {
      const k = +r.dataset.r;
      if (w.dir === 'rx') { const sampled = done || (!none && u >= 868 * (k + 1.5)); r.textContent = sampled ? bits[k] : '·'; r.classList.toggle('f', sampled); }
      else { const sending = !none && !done && u >= 868 * (k + 1) && u < 868 * (k + 2); r.classList.toggle('f', done || sending); }
    });
    card.classList.toggle('idle', none && FX);
  }
  update(FX ? null : Infinity);
  return { card, update };
}
const waveCards = WAVES.map(buildWave);
$('waves').innerHTML = ''; waveCards.forEach(c => $('waves').appendChild(c.card));
const uartScene = {
  p(p) {
    const n = WAVES.length, idx = Math.min(n - 1, Math.floor(p * n)), f = p * n - idx;
    waveCards.forEach((c, i) => c.update(i < idx ? Infinity : i > idx ? null : (f > .97 ? Infinity : T_CLK * lin(f, .04, .94))));
    return [idx === 2 ? 'TX' : 'RX'];
  },
  static() { waveCards.forEach(c => c.update(Infinity)); }
};

/* ========== 학습 한 스텝 ========== */
const PHN = ['HF', 'OF', 'HD', 'OU', 'HU', 'DONE'];
const SUBN = [['SET_ADDR', 'WAIT', 'MULT', 'ACC'], ['MULT', 'ACC'], ['MULT', 'ACC'], ['MULT', 'STEP', 'CALC', 'WRITE'], ['SET_ADDR', 'WAIT', 'MULT', 'STEP', 'CALC', 'WRITE']];
const CFG = [[16, 64, 4], [10, 16, 2], [16, 10, 2], [10, 16, 4], [16, 64, 6]];
const BND = [.04, .32, .42, .55, .68, .96];
const S10 = [.05, .1, .12, .45, .3, .08, .02, .1, .07, .04], TGT = 3;
function learnState(p) {
  if (p < BND[0]) return { ph: -1, a: 0, b: 0, sub: 0 };
  if (p >= BND[5]) return { ph: 5, a: 0, b: 0, sub: 0 };
  let ph = 0; while (ph < 4 && p >= BND[ph + 1]) ph++;
  const q = (p - BND[ph]) / (BND[ph + 1] - BND[ph]), [N, M, S] = CFG[ph], x = q * N;
  const a = Math.min(N - 1, Math.floor(x)), u = Math.floor((x - a) * M * S);
  return { ph, a, b: Math.min(M - 1, Math.floor(u / S)), sub: u % S };
}
const PHKEY = [['RX'], ['HF'], ['OF'], ['HD'], ['OU'], ['HU'], ['TX']];
const dom = { tick: $('tick'), sub: $('tickSub'), sc: $('sc10'), c: [1, 2, 3, 4, 5].map(i => $('c' + i)), lis: [...document.querySelectorAll('#phases li')] };
dom.sc.innerHTML = S10.map((v, i) => `<i class="${i === TGT ? 't' : ''}" style="height:${Math.round(v * 90)}%"></i>`).join('');
const CAPD = dom.lis.map(li => ({ t: li.querySelector('b').textContent, d: (li.querySelector('.d') || {}).textContent || '', r: (li.querySelector('small') || {}).textContent || '' }));
const cap = { el: $('cap'), t: $('capT'), d: $('capD'), q: $('capQ'), r: $('capR'), btn: $('rtlBtn') };
const macEl = { box: $('mac'), a: $('macA'), b: $('macB'), x: $('macX'), o: $('macO'), o2: $('macO2') };
const clk = { txt: $('clkTxt'), time: $('clkTime'), head: $('clkHead'), segs: [...document.querySelectorAll('#clkBar i')] };
const L3 = $('lab3'), L4 = $('lab4');
// 상태 머신 위치 → 학습 시작부터 센 클럭 (뉴런당 클럭 258·36·22·68·388, 단계 시작 클럭 1·4,129·4,489·4,841·5,521)
const PER = [258, 36, 22, 68, 388], PST = [1, 4129, 4489, 4841, 5521];
function clockOf(st) { const { ph, a, b, sub } = st; if (ph < 0) return 0; if (ph >= 5) return CY_TOTAL; return PST[ph] + a * PER[ph] + 1 + b * CFG[ph][2] + sub; }
const FORM = [
  (a, b) => [`acc[${a}] += W₁[${a}][${b}] × x[${b}]`], (a, b) => [`acc[${a}] += W₂[${a}][${b}] × h[${b}]`],
  (a, b) => [`acc[${a}] += δo[${b}] × W₂[${b}][${a}]`],
  (a, b) => [`grad = δo[${a}] × h[${b}]`, `W₂[${a}][${b}] −= round(grad ≫ 4)`],
  (a, b) => [`grad = δh[${a}] × x[${b}]`, `W₁[${a}][${b}] −= round(grad ≫ 4)`]];
const OPER = [ // 곱셈기 두 입력 (RTL case 문), 결과, 앞뒤 뉴런 이름표
  (a, b) => ['W₁[' + a + '][' + b + '] 가중치', 'x[' + b + '] 입력', '누산기에 더함', 'Q16.16', 'x[' + b + ']', 'h[' + a + ']'],
  (a, b) => ['W₂[' + a + '][' + b + '] 가중치', 'h[' + b + '] 은닉값', '누산기에 더함', 'Q16.16', 'h[' + b + ']', 'y[' + a + ']'],
  (a, b) => ['δo[' + b + '] 출력 오차', 'W₂[' + b + '][' + a + '] 갱신 전 값', '누산기에 더함', 'Q16.16', 'y[' + b + ']', 'h[' + a + ']'],
  (a, b) => ['δo[' + a + '] 출력 오차', 'h[' + b + '] 은닉값', '기울기', '→ 갱신 계산', 'h[' + b + ']', 'y[' + a + ']'],
  (a, b) => ['δh[' + a + '] 은닉 오차', 'x[' + b + '] 입력', '기울기', '→ 갱신 계산', 'x[' + b + ']', 'h[' + a + ']']];
let lastMac = '';
cap.btn.addEventListener('click', () => { const on = !cap.el.classList.contains('rtl'); cap.el.classList.toggle('rtl', on); cap.btn.setAttribute('aria-pressed', on); cap.btn.textContent = on ? 'RTL 상태 숨기기' : 'RTL 상태 보기'; });
let gl = null; // scene3d 인스턴스
function counters(st) {
  const { ph, a, b } = st; let ow = 0, ob = 0, hw = 0, hb = 0;
  if (ph >= 5) { ow = 160; ob = 10; hw = 1024; hb = 16; }
  else if (ph === 3) { ow = a * 16 + b + 1; ob = a + (b >= 15 ? 1 : 0); }
  else if (ph === 4) { ow = 160; ob = 10; hw = a * 64 + b + 1; hb = a + (b >= 63 ? 1 : 0); }
  return [ow, ob, hw, hb];
}
function learnUI(st) {
  const { ph, a, b, sub } = st;
  dom.lis.forEach((li, i) => li.classList.toggle('on', i === ph));
  const kind = ph === 2 ? 'bk' : (ph === 3 || ph === 4) ? 'up' : '';
  dom.tick.className = 'tick ' + kind;
  if (ph < 0) { dom.tick.firstChild.nodeValue = '대기'; dom.sub.textContent = '샘플의 64개 입력과 정답 라벨이 도착했습니다'; }
  else if (ph === 5) { dom.tick.firstChild.nodeValue = 'DONE_STATE'; dom.sub.textContent = 'train step +1 · 응답 110바이트 송신'; }
  else {
    dom.tick.firstChild.nodeValue = `${PHN[ph]}_${SUBN[ph][sub]}`;
    dom.sub.textContent = [`은닉 ${a + 1}/16 · 입력 ${b + 1}/64`, `출력 ${a + 1}/10 · 은닉 ${b + 1}/16`, `은닉 ${a + 1}/16 · 출력 ${b + 1}/10`, `출력 ${a + 1}/10 · 가중치 ${b + 1}/16`, `은닉 ${a + 1}/16 · 입력 ${b + 1}/64`][ph];
  }
  cap.el.classList.toggle('k-bk', ph === 2); cap.el.classList.toggle('k-up', ph === 3 || ph === 4);
  macEl.box.classList.toggle('k-bk', ph === 2); macEl.box.classList.toggle('k-up', ph === 3 || ph === 4);
  const cl = clockOf(st), tot = CY_TOTAL;
  clk.txt.textContent = `클럭 ${fmt(cl)} / ${fmt(tot)}`; clk.time.textContent = `≈ ${(cl / 100).toFixed(1)} µs`;
  clk.head.style.left = (cl / tot * 100).toFixed(2) + '%'; clk.segs.forEach((s, i) => s.classList.toggle('on', i === ph));
  if (ph >= 0 && ph < 5) {
    const [A, B, R, R2, s3, s4] = OPER[ph](a, b); const mk = ph + ':' + a + ':' + b;
    cap.q.innerHTML = FORM[ph](a, b).map(esc).join('<br>');
    macEl.a.textContent = A; macEl.b.textContent = B; macEl.o.textContent = R; macEl.o2.textContent = R2;
    macEl.x.classList.toggle('on', SUBN[ph][sub] === 'MULT');
    if (mk !== lastMac) { lastMac = mk; L3.textContent = s3; L4.textContent = s4; }
  } else { cap.q.textContent = ''; macEl.a.textContent = macEl.b.textContent = macEl.o.textContent = macEl.o2.textContent = ''; macEl.x.classList.remove('on'); lastMac = ''; }
  cap.q.hidden = !cap.q.textContent;
  if (ph < 0) { cap.t.textContent = '샘플 도착'; cap.d.textContent = '그림 64칸과 정답이 들어왔습니다. 스크롤하면 학습이 한 번 진행됩니다.'; cap.r.textContent = 'IDLE → 학습 시작'; }
  else { cap.t.textContent = CAPD[ph].t; cap.d.textContent = CAPD[ph].d; cap.r.textContent = (CAPD[ph].r ? CAPD[ph].r + '\n' : '') + '현재: ' + dom.tick.firstChild.nodeValue + ' · ' + dom.sub.textContent; }
  const bars = dom.sc.children; // OF에서 점수가 쌓임(개념 값)
  for (let i = 0; i < 10; i++) bars[i].style.opacity = ph < 1 ? .12 : ph === 1 ? (i <= a ? 1 : .12) : 1;
  const c = counters(st); c.forEach((v, i) => dom.c[i].textContent = fmt(v)); dom.c[4].textContent = fmt(c[0] + c[1] + c[2] + c[3]);
}
const learnScene = {
  p(p) {
    const st = learnState(p);
    learnUI(st);
    if (gl) gl.render(st, p);
    return PHKEY[st.ph + 1];
  },
  static() {}
};
async function initGL() {
  if (!FX || params.has('nogl')) return;
  try {
    const m = await import('./scene3d.js?v=10');
    const canvas = $('gl'), viewer = $('viewer');
    gl = m.create(canvas, viewer, [$('lab0'), $('lab1'), $('lab2'), L3, L4]);
    canvas.hidden = false; root.classList.add('gl');
    gl.onfail = () => { gl = null; canvas.hidden = true; root.classList.remove('gl'); };
    gl.resize(); schedule(true);
  } catch (e) { console.warn('3D 장면을 쓸 수 없어 정지 도식으로 대체합니다:', e); gl = null; root.classList.remove('gl'); $('gl').hidden = true; }
}

/* ========== Q8.8 ========== */
let raw = 215;
const WT = ['−128', '64', '32', '16', '8', '4', '2', '1', '½', '¼', '⅛', '1/16', '1/32', '1/64', '1/128', '1/256'];
function qRender() {
  const u = raw & 0xFFFF, s = u >= 32768 ? u - 65536 : u;
  $('bits').innerHTML = Array.from({ length: 16 }, (_, i) => { const k = 15 - i; const on = (u >> k) & 1; return (i === 8 ? '<span class="sp"></span>' : '') + `<button type="button" class="${on ? 'one' : ''} ${k === 15 ? 'sg' : ''}" data-k="${k}" aria-pressed="${!!on}" aria-label="비트 ${k} 값 ${on}">${on}</button>`; }).join('');
  $('wts').innerHTML = WT.map((t, i) => (i === 8 ? '<span class="sp"></span>' : '') + `<span>${t}</span>`).join('');
  $('qout').innerHTML = `<dt>16비트 정수</dt><dd>${s}</dd><dt>16진수</dt><dd>0x${u.toString(16).toUpperCase().padStart(4, '0')}</dd><dt>실수 값 (÷256)</dt><dd>${s / 256}</dd>`;
  const terms = []; for (let k = 15; k >= 0; k--) if ((u >> k) & 1) terms.push(k === 15 ? -128 : 2 ** (k - 8));
  $('qeq').innerHTML = terms.length ? `켜진 비트의 값을 더하면 ${terms.slice(0, 7).join(' + ').replace(/\+ -/g, '− ')}${terms.length > 7 ? ' + …' : ''} = <b>${s / 256}</b> (정수 ${s} ÷ 256)` : '켜진 비트 없음 = <b>0</b>';
  document.querySelectorAll('#qpre button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === s));
}
$('qpre').innerHTML = [['1.0', 256], ['0.5', 128], ['0.8398 (클래스 3 점수)', 215], ['−1.0', -256], ['1/256', 1]].map(([l, v]) => `<button type="button" data-v="${v}" aria-pressed="false">${l}</button>`).join('');
$('qpre').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { raw = +b.dataset.v & 0xFFFF; qRender(); } });
$('bits').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { raw ^= 1 << +b.dataset.k; qRender(); } });
qRender();
let SH = 4; // RTL 채택값: 학습률 1/16 (≫4)
function rRender() {
  const g = +$('gv').value, div = 1 << SH, off = div >> 1; $('gvl').textContent = g;
  const fl = n => Math.floor(n / div), hu = n => Math.floor((n + off) / div), sy = n => Math.sign(n) * Math.floor((Math.abs(n) + off) / div);
  const row = (n) => [fl(n), hu(n), sy(n)];
  const P = row(g), N = row(-g), sum = P.map((v, i) => v + N[i]);
  $('rnd').innerHTML = `<div class="h l"></div><div class="h">시프트만 (≫${SH})</div><div class="h">절반 더하고 시프트</div><div class="h">대칭 반올림 (RTL)</div>`
    + `<div class="l">+${g} / ${div}</div>${P.map(v => `<div class="num">${v}</div>`).join('')}`
    + `<div class="l">−${g} / ${div}</div>${N.map(v => `<div class="num">${v}</div>`).join('')}`
    + `<div class="l">합 (0이면 균형)</div>${sum.map((v, i) => `<div class="num ${v ? 'bad' : 'good'}">${v > 0 ? '+' : ''}${v}${v ? ' ✗' : ' ✓'}</div>`).join('')}`;
  document.querySelectorAll('#shSel button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === SH));
  nlRender(g, div);
}
function nlRender(g, div) {
  const q = g / div, Rg = Math.max(1.5, Math.ceil(q) + .5), X = v => 320 + v / Rg * 270, el = $('nline');
  const sy = v => Math.sign(v) * Math.floor(Math.abs(v) + .5), fl = v => Math.floor(v);
  let o = `<line x1="30" x2="610" y1="60" y2="60" stroke="var(--rule)" stroke-width="2"/>`;
  for (let i = -Math.floor(Rg); i <= Math.floor(Rg); i++) o += `<line x1="${X(i)}" x2="${X(i)}" y1="52" y2="68" stroke="var(--ink2)" stroke-width="2"/><text x="${X(i)}" y="86" text-anchor="middle" font-size="14" fill="var(--ink2)">${i}</text>`;
  [[q, 'var(--cy)', '+'], [-q, 'var(--mg)', '−']].forEach(([v, c, sg]) => {
    const x = Math.min(560, Math.max(80, X(v)));
    o += `<circle cx="${X(v)}" cy="60" r="6" fill="${c}"/><text x="${x}" y="40" text-anchor="middle" font-size="14" font-weight="700" fill="${c}">${sg}${g}/${div} = ${sg}${(g / div).toFixed(2)}</text>`;
    o += `<text x="${x}" y="104" text-anchor="middle" font-size="13" fill="var(--ink2)">시프트만 → ${fl(v)}</text><text x="${x}" y="120" text-anchor="middle" font-size="13" font-weight="700" fill="var(--am)">대칭 반올림 → ${sy(v)}</text>`;
  });
  el.innerHTML = o;
}
$('gv').addEventListener('input', rRender);
$('shSel').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { SH = +b.dataset.s; rRender(); } });
rRender();

/* ========== 타이밍 단계 ========== */
let fixN = 9;
const fixRows = (() => { let c = BASE_CLK; return FIX.map((f, i) => { c += f[1]; return { n: i + 1, st: f[0], cl: c, ns: 28 + i, d: f[1] }; }); })();
if (fixRows[8].cl !== CY_TOTAL) console.warn('클럭 합계 불일치', fixRows[8].cl, CY_TOTAL);
$('steps').innerHTML = fixRows.map(r => `<button type="button" data-n="${r.n}" aria-label="timingfix ${r.n}단계"><span>${r.n}</span><small>${r.n === 1 ? '1차' : r.n === 9 ? '최종' : 'fix' + r.n}</small></button>`).join('');
$('fixT').tBodies[0].innerHTML = fixRows.map(r => `<tr data-n="${r.n}"><td class="num">${r.n === 1 ? 'timingfix' : 'timingfix' + r.n}</td><td class="num">${r.st}</td><td class="r num">${r.ns}</td><td class="r num">${fmt(r.cl)}</td></tr>`).join('');
const O = { addr: ['주소 지정', 'addr'], wait: ['읽기 대기', 'wait'], mul: ['곱셈', 'mul'], sel: ['피연산자 선택', 'sel'], step: ['학습률 반올림·시프트', 'step'], sub: ['뺄셈 w−Δ', 'sub'], sat: ['16비트 포화', 'sat'], wr: ['메모리 쓰기', 'wr'] };
const PATHS = [['hw', '은닉 가중치', 1024], ['hb', '은닉 바이어스', 16], ['ow', '출력 가중치', 160], ['ob', '출력 바이어스', 10]];
const S = (n, ...ops) => ({ n, o: ops });
function chainOf(path, n) { // 갱신 경로별 상태 사슬 — 각 timingfix의 실제 RTL 상태 구성 (ops = 그 상태에서 이어 계산하는 연산)
  if (path === 'hw') { const m = [S('HU_SET_ADDR', 'addr'), S('HU_WAIT', 'wait'), S('HU_MULT', 'mul')];
    if (n < 2) return [...m, S('HU_WRITE', 'step', 'sub', 'sat', 'wr')];
    if (n < 7) return [...m, S('HU_CALC', 'step', 'sub', 'sat'), S('HU_WRITE', 'wr')];
    return [...m, S('HU_STEP', 'step'), S('HU_CALC', 'sub', 'sat'), S('HU_WRITE', 'wr')]; }
  if (path === 'hb') { if (n < 3) return [S('HU_BIAS', 'sel', 'step', 'sub', 'sat', 'wr')];
    if (n < 8) return [S('HU_BIAS', 'sel', 'step', 'sub', 'sat'), S('HU_BIAS_WRITE', 'wr')];
    return [S('HU_BIAS', 'sel'), S('HU_BIAS_CALC', 'step', 'sub', 'sat'), S('HU_BIAS_WRITE', 'wr')]; }
  if (path === 'ow') { const m = [S('OU_MULT', 'mul')];
    if (n < 4) return [...m, S('OU_WRITE', 'step', 'sub', 'sat', 'wr')];
    if (n < 9) return [...m, S('OU_CALC', 'step', 'sub', 'sat'), S('OU_WRITE', 'wr')];
    return [...m, S('OU_STEP', 'step'), S('OU_CALC', 'sub', 'sat'), S('OU_WRITE', 'wr')]; }
  if (n < 5) return [S('OU_BIAS', 'sel', 'step', 'sub', 'sat', 'wr')];
  if (n === 5) return [S('OU_BIAS', 'sel', 'step', 'sub', 'sat'), S('OU_BIAS_WRITE', 'wr')];
  return [S('OU_BIAS', 'sel'), S('OU_BIAS_CALC', 'step', 'sub', 'sat'), S('OU_BIAS_WRITE', 'wr')];
}
const NEWPATH = { HU_CALC: 'hw', HU_STEP: 'hw', HU_BIAS_WRITE: 'hb', HU_BIAS_CALC: 'hb', OU_CALC: 'ow', OU_STEP: 'ow', OU_BIAS_WRITE: 'ob', OU_BIAS_CALC: 'ob' };
let pathK = 'hw', lastLane = '';
$('paths').innerHTML = PATHS.map(([k, t, v]) => `<button type="button" data-k="${k}" aria-pressed="${k === pathK}">${t}<span class="mute"> ${fmt(v)}</span></button>`).join('');
$('paths').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pathK = b.dataset.k; fixRender(true); } });
function laneHTML(path, n) {
  const ch = chainOf(path, n), nw = FIX[n - 1][0];
  const after = ch.map(x => { const heavy = x.o.filter(k => k !== 'mul' && k !== 'addr' && k !== 'wait' && k !== 'sel').length; return { ...x, heavy }; });
  return '<div class="rg" title="레지스터"></div>' + after.map(x => {
    const cls = ['st']; if (x.heavy >= 4) cls.push('heavy'); if (x.n === nw) cls.push('fresh');
    const ft = x.heavy >= 4 ? `연산 ${x.heavy}개가 한 클럭에` : x.heavy >= 2 ? `연산 ${x.heavy}개` : x.o.includes('mul') ? '곱셈기 1개' : '';
    return `<div class="${cls.join(' ')}"><svg class="sq" viewBox="0 0 20 14" preserveAspectRatio="none" aria-hidden="true"><path d="M0 12H5V2H15V12H20"/></svg><div class="nm">${x.n}</div>${x.n === nw ? '<span class="nw">NEW</span>' : ''}<div class="chain">${x.o.map(k => `<div class="op ${O[k][1]}">${O[k][0]}</div>`).join('')}</div><div class="ft">${ft}</div></div><div class="rg" title="레지스터"></div>`;
  }).join('');
}
function fixRender(userPath) {
  document.querySelectorAll('#steps button').forEach(b => { const n = +b.dataset.n; b.classList.toggle('cur', n === fixN); b.classList.toggle('done', n < fixN); b.setAttribute('aria-pressed', n === fixN); });
  document.querySelectorAll('#fixT tbody tr').forEach(tr => { const n = +tr.dataset.n; tr.style.opacity = n <= fixN ? 1 : .35; tr.style.fontWeight = n === fixN ? 700 : 400; });
  const r = fixRows[fixN - 1];
  if (!userPath && NEWPATH[r.st]) pathK = NEWPATH[r.st]; // 새로 생긴 상태가 속한 경로를 자동으로 보여 줌
  document.querySelectorAll('#paths button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === pathK));
  $('fixName').textContent = fixN === 1 ? '1차' : fixN === 9 ? '최종 (fix9)' : 'fix' + fixN;
  $('fixNote').innerHTML = `<b class="num">${esc(r.st)}</b> — ${esc(FIX[fixN - 1][2])}`;
  $('fixClk').textContent = fmt(r.cl); $('fixSt').textContent = r.ns;
  $('fixDelta').textContent = '+' + fmt(r.cl - BASE_CLK); $('fixBar').style.width = ((r.cl - BASE_CLK) / (CY_TOTAL - BASE_CLK) * 100).toFixed(1) + '%';
  const key = pathK + ':' + fixN, h = laneHTML(pathK, fixN);
  if (key !== lastLane) { lastLane = key; $('lane').innerHTML = h; if (FX && !matchMedia('(prefers-reduced-motion: reduce)').matches) $('lane').querySelectorAll('.st.fresh').forEach(e => e.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'ease-out' })); }
}
$('steps').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { fixN = +b.dataset.n; fixRender(); } });
fixRender();
const timingScene = { p(p) { const n = 1 + Math.min(8, Math.floor(lin(p, .06, .94) * 9)); if (n !== fixN) { fixN = n; fixRender(); } return ['HF', 'OF', 'HD', 'OU', 'HU']; }, static() { fixN = 9; fixRender(); } };

/* ========== 틀린 답 고치기 ========== */
const ARR = ['↖', '↑', '↗', '←', '원본', '→', '↙', '↓', '↘'];
$('t9').innerHTML = ARR.map((a, i) => `<span class="${i === 4 ? 'c' : ''}">${a}</span>`).join('');
let tN = -1, tTimer = 0;
function teachRender(n) {
  if (n === tN) return; tN = n;
  [...$('t9').children].forEach((c, i) => c.classList.toggle('on', i < n));
  $('tstep').firstChild.nodeValue = fmt(62015 + n);
  $('tpred').textContent = '4'; $('tpred2').textContent = n >= 9 ? '3' : '?';
  $('b3').style.width = n >= 9 ? '83.98%' : '0'; $('b4').style.width = n >= 9 ? '12.11%' : '0';
}
let tF = -1;
function tFlow(i) { if (i === tF) return; tF = i; [...document.querySelectorAll('#tflow li')].forEach((li, k) => { li.classList.toggle('on', k === i); li.classList.toggle('done', k < i); }); }
function teachPlay() { clearInterval(tTimer); if (!FX) { teachRender(9); tFlow(3); return; } tN = -1; teachRender(0); tFlow(2); let n = 0; tTimer = setInterval(() => { n++; teachRender(n); if (n >= 9) { clearInterval(tTimer); tFlow(3); } }, 420); }
$('tPlay').addEventListener('click', teachPlay);
teachRender(9); tFlow(3);
const teachScene = { p(p) { clearInterval(tTimer); const n = Math.min(9, Math.floor(lin(p, .2, .8) * 9.999)); teachRender(n); tFlow(p < .07 ? 0 : p < .2 ? 1 : n < 9 ? 2 : 3); return []; }, static() { teachRender(9); tFlow(3); } };

/* ========== 학습 곡선 ========== */
let metric = 'acc', chartP = 1;
function chartDraw(p = chartP) {
  chartP = p; const svg = $('chart'), W = 640, H = 330, L = 48, R = 18, T = 34, B = 36;
  const cfg = metric === 'acc' ? { lo: .5, hi: 1, a: 4, b: 2, na: '시험 정확도', nb: '학습 중 정확도', ticks: [.5, .6, .7, .8, .9, 1], f: v => Math.round(v * 100) + '%' } : { lo: 0, hi: .3, a: 3, b: 1, na: '시험 loss', nb: '학습 loss', ticks: [0, .1, .2, .3], f: v => v.toFixed(1) };
  const x = e => L + (e - 1) / 7 * (W - L - R), y = v => T + (1 - (v - cfg.lo) / (cfg.hi - cfg.lo)) * (H - T - B);
  let g = `<defs><clipPath id="cc"><rect x="0" y="0" width="${L + p * (W - L)}" height="${H}"/></clipPath></defs>`;
  g += cfg.ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="var(--rule)"/><text x="${L - 8}" y="${y(t) + 5}" text-anchor="end" font-size="13" fill="var(--ink2)">${cfg.f(t)}</text>`).join('');
  g += CD.map(r => `<text x="${x(r[0])}" y="${H - 12}" text-anchor="middle" font-size="13" fill="var(--ink2)">${r[0]}</text>`).join('') + `<text x="${W - R}" y="${H - 1}" text-anchor="end" font-size="11" fill="var(--ink2)">epoch</text>`;
  g += `<rect x="${x(5) - 16}" y="${T - 8}" width="32" height="${H - T - B + 8}" fill="var(--cy2)"/><text x="${x(5)}" y="${T - 12}" text-anchor="middle" font-size="13" fill="var(--cy)" font-weight="700">채택</text>`;
  g += '<g clip-path="url(#cc)">';
  [[cfg.b, 'var(--ink2)', 1], [cfg.a, 'var(--cy)', 0]].forEach(([k, c, dash]) => {
    g += `<polyline fill="none" stroke="${c}" stroke-width="2.6" ${dash ? 'stroke-dasharray="6 5"' : ''} points="${CD.map(r => x(r[0]) + ',' + y(r[k])).join(' ')}"/>` + CD.map(r => `<circle cx="${x(r[0])}" cy="${y(r[k])}" r="${dash ? 3 : 4.5}" fill="${dash ? c : 'var(--panel)'}" stroke="${c}" stroke-width="2"><title>epoch ${r[0]} ${dash ? cfg.nb : cfg.na} ${metric === 'acc' ? (r[k] * 100).toFixed(1) + '%' : r[k].toFixed(4)}</title></circle>`).join('');
  });
  g += '</g>';
  const v5 = CD[4][cfg.a]; g += `<text x="${x(5) + 20}" y="${y(v5) + (metric === 'acc' ? -8 : 20)}" font-size="16" font-weight="700" fill="var(--ink)" opacity="${p > .55 ? 1 : 0}">${metric === 'acc' ? '93%' : '0.0883'}</text>`;
  g += `<text x="${x(8) - 4}" y="${y(CD[7][cfg.a]) + (metric === 'acc' ? 22 : -10)}" text-anchor="end" font-size="14" fill="var(--ink2)" opacity="${p > .95 ? 1 : 0}">${metric === 'acc' ? '89%' : '0.1161'}</text>`;
  g += `<g font-size="13"><line x1="${L}" x2="${L + 20}" y1="12" y2="12" stroke="var(--cy)" stroke-width="2.6"/><text x="${L + 26}" y="16" fill="var(--ink)">${cfg.na}</text><line x1="${L + 130}" x2="${L + 150}" y1="12" y2="12" stroke="var(--ink2)" stroke-width="2.6" stroke-dasharray="6 5"/><text x="${L + 156}" y="16" fill="var(--ink)">${cfg.nb}</text></g>`;
  svg.innerHTML = g;
}
$('mSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; metric = b.dataset.m; document.querySelectorAll('#mSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); chartDraw(); });
chartDraw(1);
// 결과 그래프는 고정 스크롤이 아니라, 화면에 들어올 때 한 번 그려집니다.
if (FX && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  chartDraw(0);
  new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { io.disconnect(); const t0 = performance.now(), step = now => { const k = clamp((now - t0) / 1100); chartDraw(1 - Math.pow(1 - k, 3)); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); } }, { threshold: .35 }).observe($('chart'));
}

/* ========== 트랙·스크롤 엔진 ========== */
const SCENES = { uart: uartScene, learn: learnScene, timing: timingScene, teach: teachScene };
const tracks = [...document.querySelectorAll('[data-track]')].map(el => ({ el, sec: el.closest('section'), name: el.dataset.track, sc: SCENES[el.dataset.track], last: -1, keys: null }));
tracks.forEach(t => t.el.style.setProperty('--len', t.el.dataset.len));
let raf = 0, forced = false;
const TOP = 56;
function frameUpdate() {
  raf = 0; if (printing) return;
  const vh = innerHeight;
  for (const t of tracks) {
    const r = t.el.getBoundingClientRect();
    if (!FX) continue;
    const near = r.bottom > -vh * .3 && r.top < vh * 1.3;
    const p = clamp((TOP - r.top) / Math.max(1, r.height - (vh - TOP)));
    if (near && (forced || Math.abs(p - t.last) > 1e-4)) { t.last = p; t.keys = t.sc.p(p); }
  }
  forced = false;
}
function schedule(force) { if (force) forced = true; if (!raf) raf = requestAnimationFrame(frameUpdate); }
addEventListener('scroll', () => schedule(), { passive: true });
function fit() { if (!FX) return; document.querySelectorAll('.stick').forEach(st => { const ch = [...st.children]; ch.forEach(c => c.style.zoom = ''); let z = 1; for (let k = 0; k < 6 && st.scrollHeight > st.clientHeight + 1 && z > .62; k++) { z = Math.max(.62, z * Math.min(.97, st.clientHeight / st.scrollHeight)); ch.forEach(c => c.style.zoom = z.toFixed(3)); } }); }
window.__fit = fit;
addEventListener('resize', () => {
  const was = FX; const now = innerWidth >= 900 && !matchMedia('(prefers-reduced-motion: reduce)').matches && !/[?&](reduced|static)\b/.test(location.search);
  if (now !== was) { location.reload(); return; }
  if (gl) gl.resize(); fit(); chartDraw(); schedule(true);
});
if (!FX) { Object.values(SCENES).forEach(s => s.static()); }
else { uartScene.p(0); teachRender(0); fixN = 1; fixRender(); }
initGL();
fit(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit); addEventListener('load', fit);
schedule(true);

/* ========== 인쇄 ========== */
function toPrint() { printing = true; document.querySelectorAll('details').forEach(d => d.open = true); Object.values(SCENES).forEach(s => s.static()); chartDraw(1); }
function fromPrint() { printing = false; if (FX) { forced = true; tracks.forEach(t => t.last = -1); } schedule(true); }
addEventListener('beforeprint', toPrint); addEventListener('afterprint', fromPrint);
$('printBtn').addEventListener('click', () => print());

/* ========== 히어로 ========== */
(function hero() {
  const v = $('vGui'), img = v.parentElement.querySelector('.printimg');
  v.addEventListener('error', () => { v.hidden = true; if (img) img.style.display = 'block'; });
  if (!FX || matchMedia('(prefers-reduced-motion: reduce)').matches) { v.removeAttribute('autoplay'); v.controls = true; v.pause(); }
  else {
    const p = v.play(); if (p && p.catch) p.catch(() => { v.controls = true; });
    new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? v.play().catch(() => {}) : v.pause())).observe(v);
  }
})();

/* ========== 디버그: 장면별 프레임 측정 ========== */
if (DEBUG) {
  const box = document.createElement('div'); box.className = 'dbg'; document.body.appendChild(box);
  const perf = window.__perf = {}; let last = performance.now(), n = 0, acc = 0;
  const sceneAt = () => { const mid = innerHeight * .5; const s = [...document.querySelectorAll('main > section')].find(s => { const r = s.getBoundingClientRect(); return r.top < mid && r.bottom > mid; }); return s ? s.id : '-'; };
  const loop = now => { const dt = now - last; last = now; const id = sceneAt(); const o = perf[id] || (perf[id] = { frames: 0, ms: 0, over50: 0, max: 0 }); o.frames++; o.ms += dt; if (dt > 50) o.over50++; if (dt > o.max) o.max = dt; n++; acc += dt; if (acc > 500) { box.textContent = `${(n / acc * 1000).toFixed(0)} fps · ${id}${gl ? ' · WebGL' : ''}`; n = 0; acc = 0; } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  window.__app = { sceneP: (name, p) => { const t = tracks.find(t => t.name === name); if (t) { const vh = innerHeight; const top = t.el.getBoundingClientRect().top + scrollY; scrollTo(0, top - TOP + p * (t.el.offsetHeight - (vh - TOP))); } }, get gl() { return !!gl; }, FX };
}
})();
