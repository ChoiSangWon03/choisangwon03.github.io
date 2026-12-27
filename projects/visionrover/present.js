/* VisionRover 발표 화면 전용. 계산은 logic.js(기술 문서와 같은 파일), 장면 진행은 assets/deck/deck.js. */
(() => {
'use strict';
const VR = window.VR, Deck = window.Deck;
const $ = id => document.getElementById(id), $$ = s => [...document.querySelectorAll(s)];
const hex = b => b.toString(16).padStart(2, '0').toUpperCase();

/* 실물 */
const pins = on => $$('#hw [data-pin]').forEach(e => e.classList.toggle('on', on(+e.dataset.pin)));
Deck.scene('hw', step => {
  pins(p => Deck.isFlow() || p === step);
  $$('#hw [data-part]').forEach(e => e.classList.toggle('on', !Deck.isFlow() && +e.dataset.part === step));
});
$$('#hw [data-part]').forEach(li => li.onmouseenter = () => pins(p => p === +li.dataset.part));

/* 구조 */
const cut = { vid: false, cmd: false };
function arch() {
  for (const k in cut) {
    document.querySelector('#arch .w.' + k).classList.toggle('cut', cut[k]);
    document.querySelector('#arch [data-cut=' + k + ']').setAttribute('aria-pressed', String(cut[k]));
  }
  $('cutNote').textContent = cut.vid && cut.cmd ? '둘 다 끊김 — STM32는 500 ms 뒤 정지합니다.' : cut.vid ? '영상이 끊겼습니다. 2초 뒤에 PC가 조작을 막습니다. 조종 연결은 살아 있습니다.' : cut.cmd ? '조종이 끊겼습니다. 500 ms 뒤에 차가 멈춥니다. 영상은 계속 옵니다.' : '지금은 두 길 모두 정상입니다.';
}
$$('#arch [data-cut]').forEach(b => b.onclick = () => { cut[b.dataset.cut] = !cut[b.dataset.cut]; arch(); });

/* 명령 흐름 */
const FH = [['키 입력이 값이 됩니다', 'PC는 100 ms마다 기어, 스로틀, 조향 값을 보냅니다. 모터 PWM은 STM32가 결정합니다.'], ['15바이트 한 줄로 만듭니다', 'TCP 9000으로 보냅니다. 영상과는 다른 연결입니다.'], ['맞는 프레임만 통과합니다', 'ESP32와 STM32가 각각 오류 검사값을 다시 계산합니다.'], ['최신 명령 하나만 남깁니다', '1칸짜리 driveQueue에 덮어씁니다.'], ['갑자기 튀지 않게 올립니다', '10 ms마다 램프 규칙을 적용합니다.'], ['바퀴가 돕니다', '10 kHz PWM, 안쪽 바퀴 값을 줄여 조향합니다.']];
let flowStep = 0;
function flowRender(step) {
  if (step != null) flowStep = step;
  const thr = +$('fThr').value, str = +$('fStr').value, f = VR.drive(5, 3, thr, 0, str), p = VR.parse(f).packets[0], d = VR.diff(thr, str);
  $('fThrO').textContent = thr; $('fStrO').textContent = str;
  const k = Deck.isFlow() ? -1 : flowStep;
  $('flowH').textContent = k < 0 ? '키 입력에서 바퀴까지' : FH[k][0];
  $('flowP').textContent = k < 0 ? '입력에서 바퀴까지 여섯 단계입니다.' : FH[k][1];
  $$('#pipe li').forEach((li, i) => { li.className = k < 0 || i < k ? 'done' : i === k ? 'on' : ''; });
  let ramp = 0, ms = 0; const pts = [0];
  while (ramp !== thr && ms < 2000) { ramp = VR.rampNext(ramp, thr); ms += 10; pts.push(ramp); }
  pts.push(ramp, ramp, ramp, ramp, ramp, ramp);
  const W = Deck.isFlow() ? 340 : 1000, H = Deck.isFlow() ? 180 : 300;
  const view = [
    () => '<div><div class="keys" aria-hidden="true">' + [['W', thr], ['A', str < 0], ['S', 0], ['D', str > 0]].map(([n, on]) => '<kbd class="' + (on ? 'on' : '') + '">' + n + '</kbd>').join('') + '</div><div class="huge">D · ' + thr + ' · ' + str + '</div><p>기어 · 스로틀 · 조향</p></div>',
    () => '<div><div class="huge" style="font-size:1.9em;line-height:1.9">' + f.map((b, i) => '<span style="color:var(--' + (i < 2 ? 'mute' : i < 5 ? 'a2' : i >= f.length - 2 ? 'a3' : 'a1') + ')">' + hex(b) + '</span>').join(' ') + '</div><p>머리 · 종류/길이/순번 · 기어/스로틀/브레이크/조향 · CRC16</p></div>',
    () => '<div><div class="huge">' + p.crc.toString(16).toUpperCase() + ' = ' + p.calc.toString(16).toUpperCase() + '</div><p>받은 CRC와 다시 계산한 CRC가 같아야 UART로 넘어갑니다 · 15 B ≈ 1.3 ms</p></div>',
    () => '<div><div class="huge" style="color:var(--a1)">driveQueue ← {D, ' + thr + ', ' + str + '}</div><p>자리가 차 있으면 옛 명령을 버리고 새 명령을 넣습니다.</p></div>',
    () => '<div style="width:100%"><svg class="graph" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="램프 곡선"><path class="g" d="M10 ' + H * .1 + 'H' + (W - 10) + 'M10 ' + H * .5 + 'H' + (W - 10) + 'M10 ' + H * .9 + 'H' + (W - 10) + '"/><path class="l" d="M' + pts.map((v, i) => (10 + i / (pts.length - 1) * (W - 20)).toFixed(1) + ' ' + (H * .9 - v * H * .8 / 1000).toFixed(1)).join(' L') + '"/></svg><p>' + (thr ? '목표 ' + thr + '까지 약 ' + ms + ' ms (기어 전환 500 ms 제외)' : '스로틀 0 — 정지') + '</p></div>',
    () => '<div class="wheels">' + [['좌', d.left], ['우', d.right]].map(([n, v]) => '<div><i style="--d:' + (v ? (500 / v).toFixed(2) : 0) + 's" aria-hidden="true"></i><b>' + v + '</b>' + n + '</div>').join('') + '</div>'
  ];
  $('flowX').innerHTML = k < 0 ? view.map(v => v()).join('') : view[k]();
}
Deck.scene('flow', flowRender);
['fThr', 'fStr'].forEach(id => $(id).oninput = () => flowRender());

/* 프레임·CRC. 좁은 화면에서는 파형 눈금 글자를 S/P/비트값만 남겨 겹치지 않게 한다. */
let broken = false, sel = 0;
function frame() {
  const t = $('cType').value, seq = +$('cSeq').value & 255;
  document.querySelector('#frame .stage').dataset.type = t;
  let f = t === 'drive' ? VR.drive(seq, +$('cGear').value, +$('cThr').value, 0, 30) : t === 'arm' ? VR.arm(seq, +$('cSv').value, +$('cPu').value) : VR.packet({ ping: 4, estop: 5, pong: 0x84 }[t], seq, []);
  if (broken) { f = f.slice(); f[f.length > 7 ? 7 : 4] ^= 1; }
  sel = Math.min(sel, f.length - 1);
  const n = f.length, label = i => i < 2 ? ['머리', 'mute'] : i === 2 ? ['종류', 'a2'] : i === 3 ? ['길이', 'a2'] : i === 4 ? ['SEQ', 'a2'] : i >= n - 2 ? ['CRC', 'a3'] : ['내용', 'a1'];
  $('cBytes').innerHTML = f.map((b, i) => '<li><button type="button" style="--c:var(--' + label(i)[1] + ')" data-i="' + i + '" aria-pressed="' + (i === sel) + '">' + hex(b) + '<small>' + label(i)[0] + '</small></button></li>').join('');
  const p = VR.parse(f).packets[0], v = $('cVerdict');
  const res = !p ? [false, '완성된 프레임이 없음'] : !p.ok ? [false, 'CRC 불일치 (받음 ' + p.crc.toString(16).toUpperCase() + ' / 계산 ' + p.calc.toString(16).toUpperCase() + ') → 폐기'] : VR.validate(p);
  v.textContent = (res[0] ? '수락 — ' : '거부 — ') + res[1]; v.classList.toggle('bad', !res[0]);
  const svg = $('wave'), small = Deck.isFlow();
  const W = Deck.width(svg, 1600), H = small ? 110 : 190, hi = small ? 20 : 40, lo = small ? 70 : 130, idle = small ? 8 : 100, cell = (W - idle - 8) / 10;
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  const bits = [0, ...Array.from({ length: 8 }, (_, i) => f[sel] >> i & 1), 1];
  let d = 'M0 ' + hi + ' L' + idle + ' ' + hi, grid = '';
  bits.forEach((bit, i) => {
    const x = idle + i * cell, y = bit ? hi : lo;
    d += ' L' + x.toFixed(1) + ' ' + y + ' L' + (x + cell).toFixed(1) + ' ' + y;
    const name = i === 0 ? (small ? 'S' : 'START') : i === 9 ? (small ? 'P' : 'STOP') : (small ? String(bit) : 'D' + (i - 1) + '=' + bit);
    grid += '<line x1="' + x + '" y1="' + (hi - 8) + '" x2="' + x + '" y2="' + (lo + 8) + '"/><text x="' + (x + cell / 2) + '" y="' + (H - 12) + '">' + name + '</text>';
  });
  svg.innerHTML = grid + '<path d="' + d + '"/>';
  $('waveT').textContent = '선택한 바이트 0x' + hex(f[sel]) + ' · start 1 + data 8(LSB 먼저) + stop 1 · 1비트 8.68 µs' + (small ? ' (S=start, 가운데 8칸 D0→D7, P=stop)' : '');
}
$('cBytes').onclick = e => { const b = e.target.closest('button'); if (b) { sel = +b.dataset.i; frame(); $$('#cBytes button')[sel].focus(); } };
['cType', 'cSeq', 'cGear', 'cThr', 'cSv', 'cPu'].forEach(id => $(id).oninput = frame);
$('cBreak').onclick = () => { broken = !broken; $('cBreak').setAttribute('aria-pressed', String(broken)); frame(); };

/* 큐 */
function queues(one, eight, note) {
  $('q1').innerHTML = '<li class="' + (one ? 'full' : '') + '">' + (one || '비어 있음') + '</li>';
  $('q8').innerHTML = Array.from({ length: 8 }, (_, i) => '<li class="' + (eight[i] ? 'full' : '') + '">' + (eight[i] || '·') + '</li>').join('');
  if (note) $('qNote').textContent = note;
}
$('qDrive').onclick = () => queues('DRIVE #3', [], 'DRIVE 3개 도착 → 큐 1칸: #1, #2는 버려지고 MotorTask는 #3만 처리합니다.');
$('qArm').onclick = () => queues('', Array.from({ length: 8 }, (_, i) => 'ARM #' + (i + 5)), 'ARM 12개 도착 → 8칸이 차면 오래된 것부터 버림(#1~#4). ServoTask는 비운 뒤 마지막 목표만 반영합니다.');

/* 모터 */
let gear = 3;
function motor() {
  const thr = +$('mThr').value, str = +$('mStr').value;
  $('mThrO').textContent = thr; $('mStrO').textContent = str;
  const drive = gear === 1 || gear === 3, pts = []; let v = 0;
  for (let t = 0; t <= 2000; t += 10) { const target = !drive ? 0 : t < 1400 ? thr : 0; v = t < 500 && drive ? 0 : VR.rampNext(v, target); pts.push(v); }
  const svg = $('mGraph'), W = Deck.width(svg, 1000), H = Deck.isFlow() ? 230 : 380;
  const l = Deck.isFlow() ? 34 : 60, top = 30, bot = H - 36, X = t => l + t / 2000 * (W - l - 10), Y = y => bot - y / 1000 * (bot - top);
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.innerHTML = '<path class="g" d="M' + l + ' ' + top + 'H' + W + 'M' + l + ' ' + Y(500) + 'H' + W + 'M' + l + ' ' + bot + 'H' + W + 'M' + X(500) + ' ' + top + 'V' + bot + 'M' + X(1400) + ' ' + top + 'V' + bot + '"/><text x="0" y="' + (top + 5) + '">1000</text><text x="0" y="' + (bot + 5) + '">0</text><text x="' + (l + 4) + '" y="' + (H - 10) + '">' + (drive ? '전환 대기 500 ms' : 'P·N: 즉시 정지') + '</text><text x="' + (X(1400) + 4) + '" y="' + (H - 10) + '">놓음</text><path class="l" d="M' + pts.map((y, i) => X(i * 10).toFixed(1) + ' ' + Y(y).toFixed(1)).join(' L') + '"/>';
  const d = VR.diff(thr, str);
  [['L', d.left], ['R', d.right]].forEach(([k, val]) => { $('bar' + k).style.height = val / 1000 * 75 + '%'; $('val' + k).textContent = val; });
}
$$('#mGear button').forEach(b => b.onclick = () => { gear = +b.dataset.g; $$('#mGear button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); motor(); });
['mThr', 'mStr'].forEach(id => $(id).oninput = motor);

/* 역기구학 */
let tgt = [143, 18], pose = VR.inverse(143, 18);
const reach = (() => { let d = ''; for (let p2 = 500; p2 <= 2300; p2 += 50) for (let p3 = 500; p3 <= 1500; p3 += 50) { const t = VR.forward(p2, p3).tip; d += 'M' + t[0].toFixed(1) + ' ' + (-t[1]).toFixed(1) + 'h.1'; } return '<path d="' + d + '" stroke="#3d4a3f" stroke-width="3" stroke-linecap="round" fill="none"/>'; })();
function ik(x, y) {
  tgt = [Math.round(x), Math.round(y)];
  const sol = VR.inverse(...tgt); if (sol) pose = sol;
  const f = VR.forward(pose[0], pose[1]), e = f.elbow, t = f.tip;
  $('ikS').innerHTML = reach + '<g stroke-linecap="round" stroke-width="9" fill="none"><path d="M0 0L' + e[0] + ' ' + -e[1] + '" stroke="#b9f23c"/><path d="M' + e[0] + ' ' + -e[1] + 'L' + t[0] + ' ' + -t[1] + '" stroke="#4cc3ff"/></g><circle r="9" fill="#f1f4ee"/><circle cx="' + tgt[0] + '" cy="' + -tgt[1] + '" r="12" fill="none" stroke="' + (sol ? '#b9f23c' : '#ff6a45') + '" stroke-width="4"/>';
  $('ikKv').innerHTML = '<dt>목표 (X, Y)</dt><dd>' + tgt[0] + ', ' + tgt[1] + ' mm</dd><dt>S2 어깨</dt><dd>' + pose[0] + ' µs</dd><dt>S3 팔꿈치</dt><dd>' + pose[1] + ' µs</dd><dt>끝점</dt><dd>' + t[0].toFixed(1) + ', ' + t[1].toFixed(1) + ' mm</dd>';
  $('ikV').textContent = sol ? '해 있음 → 펄스 갱신' : '해 없음 → 목표를 바꾸지 않고 거부'; $('ikV').classList.toggle('bad', !sol);
}
const ikAt = e => { const m = $('ikS').getScreenCTM(); if (!m) return; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); ik(p.x, -p.y); };
$('ikS').onpointerdown = e => { $('ikS').setPointerCapture(e.pointerId); ikAt(e); };
$('ikS').onpointermove = e => { if ($('ikS').hasPointerCapture(e.pointerId)) ikAt(e); };
$('ikS').onkeydown = e => { const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key]; if (d) { e.preventDefault(); ik(tgt[0] + d[0], tgt[1] + d[1]); } };
$$('[data-ik]').forEach(b => b.onclick = () => ik(...b.dataset.ik.split(',').map(Number)));

/* 안전 정지 */
let rover, throttle, wifi, hist, marks, logAt, timer = 0;
function sDraw() {
  const card = (k, v, c) => '<div class="' + (c || '') + '"><dt>' + k + '</dt><dd>' + v + '</dd></div>';
  $('sState').innerHTML = card('모터 PWM', rover.motor) + card('기어', VR.GEARS[rover.fsmGear] + (rover.shifting ? '→' + VR.GEARS[rover.fsmTarget] : '')) + card('재출발 잠금', rover.interlock ? '걸림' : '해제', rover.interlock ? 'bad' : 'ok') + card('E-STOP', rover.estop ? '래치' : '없음', rover.estop ? 'bad' : '') + card('마지막 명령 이후', (rover.now - rover.last) + ' ms');
  const svg = $('sGraph'), W = Deck.width(svg, 1600), H = Deck.isFlow() ? 200 : 340;
  const l = Deck.isFlow() ? 34 : 60, top = 20, bot = H - 40, span = W - l - 10, start = rover.now - 8000;
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  const x = i => l + (i + 800 - hist.length) / 800 * span;
  svg.innerHTML = '<path class="g" d="M' + l + ' ' + top + 'H' + W + 'M' + l + ' ' + (top + bot) / 2 + 'H' + W + 'M' + l + ' ' + bot + 'H' + W + '"/><text x="0" y="' + (top + 5) + '">1000</text><text x="0" y="' + (bot + 5) + '">0</text><text x="' + l + '" y="' + (H - 12) + '">최근 8초 (모델 시간)</text>' + marks.filter(m => m.at > start).map(m => { const X = l + (m.at - start) / 8000 * span; return '<line class="mk" x1="' + X + '" y1="' + top + '" x2="' + X + '" y2="' + bot + '"/>'; }).join('') + (hist.length ? '<path class="l" d="M' + hist.map((v, i) => x(i).toFixed(1) + ' ' + (bot - v / 1000 * (bot - top)).toFixed(1)).join(' L') + '"/>' : '');
}
function sReset(note) { rover = new VR.Rover(); throttle = 0; wifi = true; hist = []; marks = []; logAt = 0; $('sWifi').setAttribute('aria-pressed', 'false'); $('sWifi').textContent = 'Wi-Fi 끊기'; if (note) $('sNote').textContent = note; sDraw(); }
function sTick() { // 10 ms
  if (wifi && rover.now % 100 === 0) rover.putDrive({ gear: 3, throttle, brake: 0, steering: 0 });
  rover.motorStep(); hist.push(rover.motor); if (hist.length > 800) hist.shift();
  while (logAt < rover.log.length) { marks.push({ at: rover.now, k: rover.log[logAt] }); $('sNote').textContent = rover.log[logAt++]; }
}
$('sGo').onclick = () => {
  if (!rover.estop && wifi) { throttle = 0; rover.putDrive({ gear: 3, throttle: 0, brake: 0, steering: 0 }); for (let i = 0; i < 10; i++) sTick(); throttle = 800; }
  $('sNote').textContent = rover.estop ? 'E-STOP 상태 — MCU를 리셋해야 합니다.' : wifi ? '스로틀 800 — 기어 전환 500 ms 뒤 출발' : '연결이 끊겨 명령이 가지 않습니다.';
};
$('sWifi').onclick = () => { wifi = !wifi; if (wifi) { throttle = 0; rover.ev('재연결 — 중립 프레임부터'); } else rover.ev('Wi-Fi 끊김'); $('sWifi').setAttribute('aria-pressed', String(!wifi)); $('sWifi').textContent = wifi ? 'Wi-Fi 끊기' : '다시 연결'; };
$('sUart').onclick = () => { rover.uartError(); throttle = 0; };
$('sStop').onclick = () => rover.eStop();
$('sReset').onclick = () => sReset('MCU 리셋 — 처음 상태');
function sLoop(on) {
  if (on && !timer) timer = setInterval(() => { for (let i = 0; i < 4; i++) sTick(); sDraw(); }, 80); // 화면은 2배 느림
  if (!on && timer) { clearInterval(timer); timer = 0; }
}
setInterval(() => sLoop(Deck.visible('safety')), 400);

/* 시작 */
sReset(); queues('', []); ik(143, 18); arch();
Deck.onLayout(() => { flowRender(); frame(); motor(); sDraw(); });
Deck.start();
})();
