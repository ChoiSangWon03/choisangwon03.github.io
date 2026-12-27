/* Basys3 발표 화면 전용. 클럭·상태 수와 학습 곡선 값은 기술 문서(index.html, app.js)와 같은 기록이다. */
(() => {
'use strict';
const Deck = window.Deck;
const $ = id => document.getElementById(id), $$ = s => [...document.querySelectorAll(s)];
const fmt = n => n.toLocaleString('en-US');

/* 01 UART: 단계 0=시작 비트, 1~8=데이터 b0~b7 샘플, 9=정지 */
let byte = 2, uStep = 0;
function uart(step) {
  if (step != null) uStep = step;
  const k = Deck.isFlow() ? 9 : uStep, svg = $('uWave'), small = Deck.isFlow();
  const W = Deck.width(svg, 1680), H = small ? 130 : 260, hi = small ? 30 : 60, lo = small ? 80 : 170, cell = W / 10;
  const bits = [0, ...Array.from({ length: 8 }, (_, i) => byte >> i & 1), 1];
  let d = '', lit = '', marks = '';
  bits.forEach((bit, i) => {
    const x = i * cell, y = bit ? hi : lo;
    const seg = (i ? ' L' : 'M') + x.toFixed(1) + ' ' + y + ' L' + (x + cell).toFixed(1) + ' ' + y;
    d += seg; if (i <= k) lit += seg;
    const name = i === 0 ? (small ? 'S' : '시작') : i === 9 ? (small ? 'P' : '정지') : 'b' + (i - 1);
    marks += '<line x1="' + x + '" y1="' + (hi - 14) + '" x2="' + x + '" y2="' + (lo + 14) + '"/><text x="' + (x + cell / 2) + '" y="' + (hi - 18) + '">' + name + '</text>';
    if (i <= k) marks += '<circle cx="' + (x + cell / 2) + '" cy="' + (lo + (small ? 16 : 30)) + '" r="' + (small ? 3 : 6) + '"/><text class="v" x="' + (x + cell / 2) + '" y="' + (H - (small ? 6 : 18)) + '">' + bit + '</text>';
  });
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.innerHTML = marks + '<path class="dim" d="' + d + '"/><path class="lit" d="' + lit + '"/>';
  $('uReg').innerHTML = [7, 6, 5, 4, 3, 2, 1, 0].map(i => { const on = k >= i + 1; return '<li class="' + (on ? 'f' : '') + '">' + (on ? byte >> i & 1 : '·') + '</li>'; }).join('');
  const hex = '0x' + byte.toString(16).toUpperCase().padStart(2, '0');
  $('uNote').textContent = k === 0 ? 'START — 선이 0으로 내려가면 수신기가 깨어납니다' : k < 9 ? 'DATA — b' + (k - 1) + ' 샘플 (' + k + '/8)' : 'STOP — ' + hex + ' 수신 완료';
}
Deck.scene('uart', uart);
$$('#uByte button').forEach(b => b.onclick = () => { byte = +b.dataset.b; $$('#uByte button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); uart(); });

/* 02 학습 한 스텝 */
const PH = [
  ['은닉 뉴런 16개를 계산합니다', '그림 64칸에 가중치를 곱해서 더합니다.', ['l1'], 'fw', ['i', 'h']],
  ['출력 점수와 손실을 만듭니다', '점수 10개를 만들고 정답과 얼마나 다른지 잽니다.', ['l2'], 'fw', ['h', 'o']],
  ['오차를 거꾸로 보냅니다', '틀린 정도에 가중치를 곱해 앞 뉴런에 나눠 줍니다.', ['l2'], 'bk', ['o', 'h']],
  ['출력층을 고칩니다', '마지막 층의 가중치 160개와 바이어스 10개를 고칩니다.', ['l2'], 'up', ['o']],
  ['은닉층을 고칩니다', '앞 층의 가중치 1,024개와 바이어스 16개를 고칩니다.', ['l1'], 'up', ['h']],
  ['응답을 보냅니다', '모두 고치면 학습 횟수가 1 늘어납니다.', [], 'fw', ['o']]
];
/* 노드 일부만 대표로 그린다(개념 시각화) */
const net = $('net');
(() => {
  const P = { i: Array.from({ length: 12 }, (_, i) => [90, 40 + i * 29]), h: Array.from({ length: 8 }, (_, i) => [450, 60 + i * 42]), o: Array.from({ length: 10 }, (_, i) => [800, 42 + i * 35]) };
  let g = '';
  const L = (a, b, c) => '<line class="' + c + '" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/>';
  P.i.forEach((a, i) => P.h.forEach((b, j) => { if ((i + j) % 2 === 0) g += L(a, b, 'l1'); }));
  P.h.forEach((a, j) => P.o.forEach((b, k) => { if ((j + k) % 2 === 0) g += L(a, b, 'l2'); }));
  for (const key in P) g += P[key].map(([x, y]) => '<circle class="n' + key + '" cx="' + x + '" cy="' + y + '" r="11"/>').join('');
  g += '<text x="90" y="405">입력 64 (8×8)</text><text x="450" y="405">은닉 16 · ReLU</text><text x="800" y="405">출력 10</text>';
  net.innerHTML = g;
})();
Deck.scene('learn', step => {
  const k = Deck.isFlow() ? -1 : step;
  $('lH').textContent = k < 0 ? '샘플 하나가 1,210개 값을 바꾸기까지' : PH[k][0];
  $('lD').textContent = k < 0 ? '순전파로 답을 계산한 뒤 오차를 역전파해 가중치를 갱신합니다.' : PH[k][1];
  net.querySelectorAll('line,circle').forEach(e => e.classList.remove('fw', 'bk', 'up'));
  if (k >= 0) {
    PH[k][2].forEach(c => net.querySelectorAll('.' + c).forEach(e => e.classList.add(PH[k][3])));
    PH[k][4].forEach(c => net.querySelectorAll('.n' + c).forEach(e => e.classList.add(PH[k][3])));
  }
  $$('#phases li').forEach((li, i) => li.classList.toggle('on', k < 0 || i === k));
  $$('.clkbar i').forEach((s, i) => s.classList.toggle('on', k < 0 || i <= k));
});

/* 03 Q8.8 */
let q = 215;
function bits() {
  const u = q & 0xFFFF;
  $('bits').innerHTML = Array.from({ length: 16 }, (_, i) => {
    const n = 15 - i, on = u >> n & 1, w = n === 15 ? '−128' : n >= 8 ? String(1 << (n - 8)) : '1/' + (1 << (8 - n));
    return '<button type="button" data-k="' + n + '" aria-pressed="' + !!on + '" aria-label="비트 ' + n + ' 값 ' + on + '">' + on + '<small>' + w + '</small></button>';
  }).join('');
  $('qInt').textContent = q; $('qHex').textContent = '0x' + u.toString(16).toUpperCase().padStart(4, '0'); $('qReal').textContent = String(q / 256);
}
$('bits').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const k = +b.dataset.k; q = ((q & 0xFFFF) ^ (1 << k)) << 16 >> 16; bits();
  document.querySelector('#bits [data-k="' + k + '"]').focus();
};
$$('[data-q]').forEach(b => b.onclick = () => { q = +b.dataset.q; bits(); });

/* 04 대칭 반올림 */
let shift = 4;
function rnd() {
  const v = +$('gv').value; $('gvl').textContent = v;
  const sym = x => Math.sign(x) * ((Math.abs(x) + (1 << (shift - 1))) >> shift);
  const sum = (a, b) => a + b;
  $('rnd').tBodies[0].innerHTML = [v, -v].map(x => '<tr><td>' + (x > 0 ? '+' : '−') + v + ' ≫ ' + shift + '</td><td>' + (x >> shift) + '</td><td>' + sym(x) + '</td></tr>').join('') +
    '<tr><td>합 (0이면 균형)</td><td>' + sum(v >> shift, -v >> shift) + '</td><td>' + sum(sym(v), sym(-v)) + '</td></tr>';
}
$('gv').oninput = rnd;
$$('#shSel button').forEach(b => b.onclick = () => { shift = +b.dataset.s; $$('#shSel button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); rnd(); });

/* 05 타이밍: [이름, 새 상태, 상태 수, 1스텝 클럭, 설명] */
const FIX = [
  ['timingfix', '(기준)', 28, 9310, '기울기 반올림·뺄셈·포화·메모리 쓰기가 갱신의 WRITE 한 클럭에 모여 있습니다.'],
  ['fix2', 'HU_CALC', 29, 10334, '은닉 가중치: 계산과 쓰기를 나눕니다.'],
  ['fix3', 'HU_BIAS_WRITE', 30, 10350, '은닉 바이어스 쓰기를 별도 단계로 뺍니다.'],
  ['fix4', 'OU_CALC', 31, 10510, '출력 가중치에도 같은 분리를 적용합니다.'],
  ['fix5', 'OU_BIAS_WRITE', 32, 10520, '출력 바이어스 쓰기를 별도 단계로 뺍니다.'],
  ['fix6', 'OU_BIAS_CALC', 33, 10530, '출력 바이어스 계산을 레지스터에 보존합니다(keep).'],
  ['fix7', 'HU_STEP', 34, 11554, '은닉 가중치의 학습률 반올림·시프트를 따로 뗍니다.'],
  ['fix8', 'HU_BIAS_CALC', 35, 11570, '은닉 바이어스의 피연산자·주소를 먼저 레지스터에 담습니다.'],
  ['fix9', 'OU_STEP', 36, 11730, '출력 가중치의 학습률 단계까지 분리 — 최종 구조입니다.']
];
Deck.scene('timing', step => {
  const k = Deck.isFlow() ? 8 : step, f = FIX[k];
  $('fixes').innerHTML = FIX.map((x, i) => '<li class="' + (i === k && !Deck.isFlow() ? 'cur' : i <= k ? 'done' : '') + '"><b>' + (i + 1) + '</b>' + x[1] + '</li>').join('');
  $('fixNote').textContent = f[0] + ' — ' + f[4];
  $('fixSt').textContent = f[2]; $('fixClk').textContent = fmt(f[3]); $('fixDelta').textContent = '+' + fmt(f[3] - FIX[0][3]);
});

/* 07 학습 곡선: epoch 1~8의 [시험 loss, 시험 정확도] */
const CD = [[0.1739, .80], [0.1285, .88], [0.1172, .87], [0.1071, .91], [0.0883, .93], [0.1037, .92], [0.0987, .93], [0.1161, .89]];
let metric = 'acc';
function chart() {
  const svg = $('chart'), small = Deck.isFlow(), W = Deck.width(svg, 1000), H = small ? 240 : 440;
  const acc = metric === 'acc', min = acc ? .75 : .06, max = acc ? .95 : .18, l = small ? 40 : 80, top = 30, bot = H - 40;
  const X = i => l + 14 + i * (W - l - 34) / 7, Y = v => bot - (v - min) / (max - min) * (bot - top), val = r => r[acc ? 1 : 0];
  const label = v => acc ? Math.round(v * 100) + '%' : v.toFixed(small ? 2 : 4);
  let g = '';
  [min, (min + max) / 2, max].forEach(v => { g += '<path class="g" d="M' + l + ' ' + Y(v) + 'H' + W + '"/><text x="0" y="' + (Y(v) + 5) + '">' + (acc ? Math.round(v * 100) + '%' : v.toFixed(2)) + '</text>'; });
  g += '<path class="l" d="M' + CD.map((r, i) => X(i) + ' ' + Y(val(r))).join(' L') + '"/>';
  CD.forEach((r, i) => {
    g += '<circle class="' + (i === 4 ? 'pick' : '') + '" cx="' + X(i) + '" cy="' + Y(val(r)) + '" r="' + (small ? 4 : 8) + '"><title>epoch ' + (i + 1) + ' ' + label(val(r)) + '</title></circle><text x="' + (X(i) - 4) + '" y="' + (H - 12) + '">' + (i + 1) + '</text>';
    if (i === 4) g += '<text class="v" x="' + (X(i) - 24) + '" y="' + (Y(val(r)) + (acc ? -16 : 28)) + '">' + label(val(r)) + '</text>';
  });
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = g;
}
$$('#mSeg button').forEach(b => b.onclick = () => { metric = b.dataset.m; $$('#mSeg button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); chart(); });

bits(); rnd();
Deck.onLayout(() => { uart(); chart(); });
Deck.start();
})();
