/* VisionArm 발표 화면. 판정 규칙은 기술 문서 2·3절(uart_control.c, servo.c)을 옮긴 것이며 실제 장치와 연결하지 않는다. */
(() => {
'use strict';
const Deck = window.Deck;
const $ = id => document.getElementById(id), $$ = s => [...document.querySelectorAll(s)];
const hex = c => c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0');
const JOINTS = [
  ['S1 바닥 회전', 'PB9 · TIM11_CH1', 500, 2500, 1500],
  ['S2 어깨', 'PA6 · TIM3_CH1', 500, 2200, 800],
  ['S3 팔꿈치', 'PA7 · TIM3_CH2', 500, 2500, 800],
  ['S4 왼쪽 손가락', 'PB0 · TIM3_CH3', 500, 2500, 1500],
  ['S5 오른쪽 손가락', 'PB1 · TIM3_CH4', 500, 2500, 1500],
  ['S6 손목', 'PB6 · TIM4_CH1', 500, 2500, 2500]
];

/* STM32의 명령 판정 */
function judge(line) {
  if (line.length > 31) return { res: 'ERR: TOO LONG', ok: false };
  if (line === 'PING') return { res: 'PONG', ok: true };
  if (line === 'OPEN') return { res: 'OK: OPEN', ok: true };
  if (line === 'CLOSE') return { res: 'OK: CLOSE', ok: true };
  const m = /^S\s*(\d+):\s*(\d+)$/.exec(line);
  if (!m) return { res: 'ERR: UNKNOWN CMD', ok: false };
  const id = +m[1], us = +m[2];
  if (id < 1 || id > 6 || us < 500 || us > 2500 || (id === 2 && us > 2200)) return { res: 'ERR: RANGE', ok: false };
  return { res: 'OK: SERVO', ok: true };
}

/* 파형: 20 ms 중 us 만큼 HIGH */
function wave(svg, us, W, H, small) {
  const hi = small ? 34 : 60, lo = H - (small ? 40 : 70), x0 = 4, span = W - 8, w = us / 20000 * span;
  let g = '';
  [0, 5, 10, 15, 20].forEach(t => { const x = x0 + t / 20 * span; g += '<path class="g" d="M' + x + ' ' + (hi - 10) + 'V' + lo + '"/><text x="' + Math.min(W - 36, Math.max(20, x)) + '" y="' + (H - 10) + '">' + t + 'ms</text>'; });
  g += '<path class="w" d="M' + x0 + ' ' + lo + 'V' + hi + 'H' + (x0 + w) + 'V' + lo + 'H' + (x0 + span) + '"/>';
  g += '<text x="' + (x0 + w + (small ? 50 : 110)) + '" y="' + (hi + 6) + '">' + us + ' µs</text>';
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = g;
}

/* 01 한 줄의 길 */
const LINE = 'S2:1200\n';
const bytes = [...LINE].map(c => hex(c)).join(' ');
const uart = () => { /* 'S'=0x53, 8N1, 하위 비트부터 */
  const bits = [0]; for (let i = 0; i < 8; i++) bits.push((0x53 >> i) & 1); bits.push(1);
  let d = 'M0 ' + (bits[0] ? 20 : 100), g = '';
  bits.forEach((b, i) => { d += 'V' + (b ? 20 : 100) + 'H' + (i + 1) * 100; g += '<text x="' + (i * 100 + 50) + '" y="140">' + (i === 0 ? 'START' : i === 9 ? 'STOP' : b) + '</text>'; });
  return '<svg viewBox="0 0 1000 150" role="img" aria-label="첫 글자 S의 UART 파형"><path d="' + d + '"/>' + g + '</svg>';
};
const PATH = [
  ['S2:1200 한 줄의 길', '어깨 모터를 움직이는 명령이 다섯 곳을 지나갑니다.', '<span class="huge">S2:1200</span><p>GUI 입력: 서보 2번, 펄스 폭 1200 µs</p>'],
  ['줄 끝을 붙여 TCP로', 'PC GUI는 개행을 붙여 TCP 3333으로 보냅니다.', '<span class="huge">' + bytes + '</span><p>ASCII 8바이트 · 마지막 0A가 줄의 끝</p>'],
  ['ESP32-CAM은 뜻을 읽지 않습니다', '길이와 글자 모양만 확인합니다.', '<span class="huge">S2:1200 → UART</span><p>31자 이하 · 출력 가능한 ASCII만 통과</p>'],
  ['UART 115200 8N1', 'GPIO13 → PA10. 첫 글자 S(0x53)의 선 위 모양입니다.', uart() + '<p>1비트 약 8.7 µs (계산값)</p>'],
  ['여기서 처음 뜻을 읽습니다', '글자를 모은 다음에 번호와 범위를 확인합니다.', '<span class="huge">OK: SERVO</span><p>번호 2는 1–6 범위, 1200 µs는 S2 허용 500–2200 안 · 응답: RX: S2:1200 → OK: SERVO</p>'],
  ['1초에 50번, 1.2 ms씩', '모터는 신호가 켜져 있는 시간을 목표 위치로 받아들입니다.', '<svg id="pathW" role="img" aria-label="1200 마이크로초 PWM 파형"></svg><p>PA6 · TIM3_CH1 · 주기 20 ms</p>']
];
Deck.scene('path', step => {
  const x = $('pathX'), k = Deck.isFlow() ? flowStep : step;
  $('pH').textContent = PATH[k][0]; $('pD').textContent = PATH[k][1];
  x.innerHTML = '<div class="step">' + PATH[k][2] + '</div>';
  const w = $('pathW'); if (w) wave(w, 1200, 1200, 220, false);
  $$('#pipe li').forEach((li, i) => { li.className = i === k ? 'on' : i < k ? 'done' : ''; });
});
let flowStep = 0;
$$('#pipe li').forEach((li, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = li.textContent; li.textContent = ''; li.appendChild(b);
  b.onclick = () => { if (Deck.isFlow()) { flowStep = i; Deck.redraw('path'); } else Deck.go(Deck.cur, i); };
});

/* 02 명령 만들기 */
function send(line) {
  const r = judge(line), shown = line.slice(0, 31);
  $('bytes').innerHTML = [...shown, '\n'].map(c => '<li>' + (c === '\n' ? '↵' : c === ' ' ? '␠' : c.replace('<', '&lt;').replace('&', '&amp;')) + '<small>' + hex(c) + '</small></li>').join('') + (line.length > 31 ? '<li>…<small>' + line.length + '자</small></li>' : '');
  $('reply').textContent = 'TX  ' + line + '\nRX  ' + (r.res === 'ERR: TOO LONG' ? '' : 'RX: ' + line + '\nRX  ') + r.res;
  $('reply').classList.toggle('bad', !r.ok);
}
['PING', 'OPEN', 'CLOSE', 'S2:1200', 'S2:2300', 'S7:1500', 'HELLO'].forEach(c => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = c;
  b.onclick = () => { $('cmdText').value = c; send(c); }; $('presets').appendChild(b);
});
$('cmdForm').onsubmit = e => { e.preventDefault(); send($('cmdText').value); };
send('S2:1200');

/* 03 수신 버퍼 */
function buffer(line) {
  const over = line.length > 31, n = Math.min(line.length, 31);
  $('cells').innerHTML = Array.from({ length: 32 }, (_, i) => i < n ? '<li class="f">' + line[i] + '</li>' : i === n ? '<li class="z">\\0</li>' : '<li></li>').join('');
  $('bufV').textContent = over ? '32번째부터 넘침 → 줄 전체 폐기 → ERR: TOO LONG' : n + '바이트 저장 → 줄바꿈 → 메인 루프가 해석 → ' + judge(line).res;
  $('bufV').classList.toggle('bad', over);
}
$$('[data-line]').forEach(b => b.onclick = () => buffer(b.dataset.line));
buffer('S2:1200');

/* 04 PWM */
JOINTS.forEach((j, i) => $('servo').add(new Option(j[0], i)));
$('servo').value = 1;
function pwm() {
  const j = JOINTS[+$('servo').value], id = +$('servo').value + 1, req = +$('width').value;
  const inRange = req >= 500 && req <= 2500, cmd = inRange && !(id === 2 && req > 2200);
  const fn = !inRange ? null : Math.min(req, j[3]);
  const shown = fn === null ? j[4] : fn, small = Deck.isFlow();
  wave($('pw'), shown, Deck.width($('pw'), 1600), small ? 150 : 300, small);
  $('widthV').textContent = req + ' µs';
  $('wCmd').textContent = cmd ? 'OK: SERVO → ' + req + ' µs' : 'ERR: RANGE (변화 없음)';
  $('wFn').textContent = fn === null ? '범위 밖 → 무시' : fn < req ? fn + ' µs로 제한' : fn + ' µs';
  $('wDuty').textContent = (shown / 200).toFixed(1) + ' %' + (fn === null ? ' (초기값)' : '');
}
$('servo').onchange = pwm; $('width').oninput = pwm;

/* 05 관절: GUI의 연속 이동(80 ms마다 20 µs) */
const now = JOINTS.map(j => j[4]);
let timer = 0;
const paintJ = () => now.forEach((v, i) => { $('j' + i).textContent = v + ' µs'; });
const nudge = (i, d) => { now[i] = Math.max(JOINTS[i][2], Math.min(JOINTS[i][3], now[i] + d)); paintJ(); };
const stop = () => { clearInterval(timer); timer = 0; };
$('jRows').innerHTML = JOINTS.map((j, i) => '<tr><td>' + j[0] + '</td><td>' + j[1] + '</td><td class="w" id="j' + i + '"></td><td><button type="button" data-j="' + i + '" data-d="-20" aria-label="' + j[0] + ' 감소">−</button> <button type="button" data-j="' + i + '" data-d="20" aria-label="' + j[0] + ' 증가">＋</button></td></tr>').join('');
$$('[data-j]').forEach(b => {
  const go = () => nudge(+b.dataset.j, +b.dataset.d);
  b.addEventListener('pointerdown', e => { if (e.button) return; stop(); go(); timer = setInterval(go, 80); });
  b.addEventListener('pointerleave', stop);
  b.addEventListener('click', e => { if (e.detail === 0) go(); }); /* 키보드 */
});
['pointerup', 'pointercancel', 'blur'].forEach(t => addEventListener(t, stop));
$('gOpen').onclick = () => { now[3] = 2200; now[4] = 800; paintJ(); };
$('gClose').onclick = () => { now[3] = 1200; now[4] = 1850; paintJ(); };
paintJ();

Deck.onLayout(() => { pwm(); stop(); });
Deck.start();
})();
