/* IRC 발표 화면. 모든 규칙·수치 계산은 기술 문서와 같은 core.js(window.RC)를 사용한다. */
(() => {
'use strict';
const Deck = window.Deck, RC = window.RC;
const $ = id => document.getElementById(id), $$ = s => [...document.querySelectorAll(s)];
const fmt = n => n.toLocaleString('en-US');
const ms = us => (us / 1000).toFixed(2) + ' ms';

/* core.js의 그리기 기록을 캔버스에 칠한다 */
function paint(cv, lists) {
  const c = cv.getContext('2d'), s = cv.width / RC.W;
  for (const l of lists) for (const o of l.ops) { c.fillStyle = RC.rgb565(o[4]); c.fillRect(o[0] * s, o[1] * s, o[2] * s, o[3] * s); }
}

/* 01 얼굴 */
const faceBot = new RC.Robot();
function face(name) {
  if (name) faceBot.setExpr(name);
  const lists = faceBot.drain(), last = lists[lists.length - 1];
  paint($('cvFace'), lists);
  if (last) { $('fPx').textContent = fmt(last.px) + ' px'; $('fMs').textContent = RC.spiMs(last.px).toFixed(1) + ' ms'; }
  $$('#exprs button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === faceBot.expr)));
}
$('fFull').textContent = RC.spiMs(RC.W * RC.H).toFixed(1) + ' ms';
RC.EXPR.forEach(name => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.onclick = () => face(name); $('exprs').appendChild(b); });
face();

/* 02 터치 → 서보: 단계마다 처음부터 다시 계산해 앞뒤 이동 결과가 같다 */
const ST = [
  ['대기 — FACE 화면', '터치 인터럽트 없이 PENIRQ(PA3)를 폴링합니다.'],
  ['화면 터치 → KIOSK', '얼굴 화면은 어디를 눌러도 KIOSK로 바뀝니다.', [120, 160]],
  ['ON → 서보 180°', 'UI가 lightControlOn()을 직접 부릅니다. 명령 파서를 거치지 않습니다.', [120, 44]],
  ['500 tick 뒤 중앙 복귀', 'tick 0.5 ms 기준 약 250 ms 뒤 OCR1A = 375.', null, 500],
  ['OFF → 서보 0°', 'lightControlOff() → OCR1A = 250.', [120, 112]],
  ['다시 중앙 복귀', 'OFF에도 같은 500 tick 규칙이 적용됩니다.', null, 500]
];
function touch(k) {
  const r = new RC.Robot(), cv = $('cvTouch');
  let at = null;
  for (let i = 1; i <= k; i++) {
    const [, , p, adv] = ST[i];
    if (p) { r.touch(p[0], p[1]); r.release(); if (i !== k) r.advance(41); }
    if (adv) r.advance(adv);
  }
  at = ST[k][2] || null;
  paint(cv, r.drain());
  const f = $('finger'); f.hidden = !at;
  if (at) { f.style.left = (cv.offsetLeft + cv.clientLeft + at[0] / RC.W * cv.clientWidth) + 'px'; f.style.top = (cv.offsetTop + cv.clientTop + at[1] / RC.H * cv.clientHeight) + 'px'; }
  $('tH').textContent = k ? ST[k][0] : '터치 한 번이 서보 펄스가 되기까지';
  $('tD').textContent = k ? ST[k][1] : '얼굴 화면을 눌러 KIOSK로 가서 ON과 OFF를 누르면, 서보가 동작한 뒤 스스로 중앙에 돌아옵니다.';
  $('tUi').textContent = r.ui; $('tOcr').textContent = r.ocr; $('tUs').textContent = ms(RC.pulseUs(r.ocr));
  $$('#tSteps button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === k)));
}
ST.forEach((s, i) => {
  const li = document.createElement('li'), b = document.createElement('button');
  b.type = 'button'; b.textContent = i + ' · ' + s[0];
  b.onclick = () => Deck.isFlow() ? touch(i) : Deck.go(Deck.cur, i);
  li.appendChild(b); $('tSteps').appendChild(li);
});
/* 문서 흐름에서는 처음 상태에서 시작해 버튼으로 넘긴다 */
Deck.scene('touch', step => touch(Deck.isFlow() ? 0 : step));

/* 03 명령 */
const CMDS = ['LIGHT:ON', 'LIGHT:OFF', 'FACE:LOVE', 'SETTING:BLINK:OFF', 'light:on'];
function send(cmd) {
  const frame = RC.ipdFrame(cmd), head = frame.length - cmd.length, out = new RC.Robot().command(cmd);
  $('frame').innerHTML = [...frame].map((ch, i) => '<li class="' + (i >= head ? 'data' : '') + '">' + ch + '<small>' + (i >= head ? 'DATA' : 'HEAD') + '</small></li>').join('');
  $('ack').textContent = (out.ack + out.lines.join('')).trim();
  $$('#cmds button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === cmd)));
}
CMDS.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.onclick = () => send(c); $('cmds').appendChild(b); });
send('LIGHT:ON');

/* 04 PWM */
function pwm() {
  const a = +$('ang').value, ocr = RC.servoOcr(a), us = RC.pulseUs(ocr), period = RC.periodUs();
  const svg = $('pw'), small = Deck.isFlow(), W = Deck.width(svg, 1600), H = small ? 150 : 300;
  const hi = small ? 34 : 60, lo = small ? 110 : 230, x0 = 4, span = W - 8, w = us / period * span;
  let g = '';
  [0, 5, 10, 15, 20].forEach(t => { const x = x0 + t / 20 * span; g += '<path class="g" d="M' + x + ' ' + (hi - 10) + 'V' + lo + '"/><text x="' + Math.min(W - 24, Math.max(20, x)) + '" y="' + (H - 10) + '">' + t + 'ms</text>'; });
  g += '<path class="w" d="M' + x0 + ' ' + lo + 'V' + hi + 'H' + (x0 + w) + 'V' + lo + 'H' + (x0 + span) + '"/>';
  g += '<text x="' + (x0 + w + (small ? 46 : 100)) + '" y="' + (hi + 4) + '">HIGH ' + ms(us) + '</text>';
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = g;
  $('angV').textContent = a + '°'; $('pOcr').textContent = ocr; $('pUs').textContent = ms(us); $('pDuty').textContent = (us / period * 100).toFixed(1) + ' %';
}
$('ang').oninput = pwm;
$$('[data-a]').forEach(b => b.onclick = () => { $('ang').value = b.dataset.a; pwm(); });

/* 05 중앙값 */
const BASE = [2000, 2010, 1990, 2005, 1996];
function calib(outlier) {
  const xs = BASE.slice(); if (outlier) xs[4] = 2900;
  const med = RC.median5(xs), avg = Math.round(xs.reduce((a, b) => a + b) / 5), y = RC.invCalib(0, 160).y;
  const pm = RC.calib(med, y).x, pa = RC.calib(avg, y).x, mi = xs.indexOf(med);
  $('samples').innerHTML = xs.map((v, i) => '<li class="' + (outlier && i === 4 ? 'bad' : i === mi ? 'med' : '') + '">' + v + '<small>' + (outlier && i === 4 ? '이상치' : i === mi ? '중앙값' : 'raw') + '</small></li>').join('');
  $('cMed').textContent = med + ' → ' + pm; $('cAvg').textContent = avg + ' → ' + pa; $('cDiff').textContent = Math.abs(pm - pa) + ' px';
}
$('calOut').onclick = () => { const on = $('calOut').getAttribute('aria-pressed') !== 'true'; $('calOut').setAttribute('aria-pressed', String(on)); calib(on); };
calib(false);

Deck.onLayout(() => { pwm(); Deck.redraw('touch'); });
Deck.start();
})();
