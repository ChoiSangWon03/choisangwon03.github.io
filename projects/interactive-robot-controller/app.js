/* Interactive Robot Controller showcase — 화면 연결부. 계산 규칙은 core.js(window.RC)에 있습니다. */
(function () {
'use strict';
const RC = window.RC, $ = id => document.getElementById(id);
const FX = !!window.__FX, REDUCED = !!window.__REDUCED;
const css = n => `var(--${n})`;
const f1 = n => n.toFixed(1), f2 = n => n.toFixed(2);
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- LCD 그리기: 기록기 목록을 캔버스에 그대로 칠함 ---------- */
class Lcd {
  constructor(cv) { this.cv = cv; this.ctx = cv.getContext('2d'); this.s = cv.width / RC.W; this.col = {}; this.clear(); }
  clear() { this.ctx.fillStyle = '#000'; this.ctx.fillRect(0, 0, this.cv.width, this.cv.height); }
  paint(list) {
    const c = this.ctx, s = this.s;
    for (const o of list.ops) { const k = o[4]; c.fillStyle = this.col[k] || (this.col[k] = RC.rgb565(k)); c.fillRect(o[0] * s, o[1] * s, o[2] * s, o[3] * s); }
  }
  toLogical(ev) { const r = this.cv.getBoundingClientRect(); return { x: clamp(Math.floor((ev.clientX - r.left) / r.width * RC.W), 0, 239), y: clamp(Math.floor((ev.clientY - r.top) / r.height * RC.H), 0, 319) }; }
  mark(el, x, y) { const cv = this.cv; el.style.left = (cv.offsetLeft + x / RC.W * cv.clientWidth) + 'px'; el.style.top = (cv.offsetTop + y / RC.H * cv.clientHeight) + 'px'; }
}
const visible = (el, cb) => { if (!('IntersectionObserver' in window)) { cb(true); return; } new IntersectionObserver(es => cb(es[0].isIntersecting), { rootMargin: '80px' }).observe(el); };
const listKind = l => { const o = l.ops[0]; if (!o) return ''; if (o[2] === 240 && o[3] === 320) return '화면 전체 다시 그리기'; if (o[0] === 24 && o[1] === 60) return '얼굴 영역만 다시 그리기'; if (o[0] === 30 && o[1] === 70) return '눈 영역만 다시 그리기'; return '갱신'; };
const FULL_PX = RC.W * RC.H;

/* ---------- S1: 로봇 얼굴 ---------- */
(function face() {
  const cv = $('cvFace'); if (!cv) return;
  const lcd = new Lcd(cv), r = new RC.Robot(), chips = $('faceChips'), read = $('faceRead');
  let last = null, accum = 0, prev = 0, vis = false;
  const flush = () => { for (const l of r.drain()) { lcd.paint(l); last = l; } show(); };
  const show = () => {
    if (!last) return;
    const ms = RC.spiMs(last.px);
    read.innerHTML = `<dt>표정</dt><dd><b>${r.expr}</b></dd><dt>마지막 갱신</dt><dd>${listKind(last)}</dd><dt>그리기 호출</dt><dd>${last.calls.toLocaleString()}회</dd><dt>픽셀 쓰기</dt><dd>${last.px.toLocaleString()} px (${(last.px / FULL_PX * 100).toFixed(0)}%)</dd><dt>SPI 이론 시간</dt><dd><b>${f1(ms)} ms</b></dd><dt>전체 화면 기준</dt><dd>${f1(RC.spiMs(FULL_PX))} ms</dd>`;
  };
  RC.EXPR.forEach(e => { const b = document.createElement('button'); b.type = 'button'; b.textContent = e; b.setAttribute('aria-pressed', e === 'IDLE'); b.onclick = () => { r.setExpr(e); chips.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); flush(); }; chips.appendChild(b); });
  const tg = (id, set, label) => { const b = $(id); b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.textContent = label + (on ? ' ON' : ' OFF'); set(on); flush(); }; };
  tg('tBlink', v => r.setBlink(v), '자동 깜빡임'); tg('tIdle', v => r.setIdle(v), '대기 눈동자 이동');
  flush();
  window.__face = r;
  if (REDUCED) return;
  visible(cv, v => { vis = v; if (v) { prev = 0; requestAnimationFrame(loop); } });
  function loop(t) {
    if (!vis) return;
    if (prev) { accum += Math.min(100, t - prev) * 2; const n = Math.floor(accum); accum -= n; if (n) { r.advance(n); flush(); } }
    prev = t; requestAnimationFrame(loop);
  }
})();

/* ---------- S2: 터치 → 서보 (고정 스크롤 + 직접 조작) ---------- */
let s2robot = () => null;
const S2 = (function () {
  const cv = $('cvLab'); if (!cv) return null;
  const lcd = new Lcd(cv), finger = $('finger'), chain = $('chain'), lis = [...chain.children], code = k => chain.querySelector(`[data-k=${k}] code`);
  const scope = $('scope'), servo = $('servoSvg'), badges = $('badges'), cap = $('s2cap'), stepsEl = $('s2steps'), trk = $('trk2');
  let r, cur = -1, timers = [], live = false, auto = false, seed = 7, vis = false, prevT = 0, accum = 0;
  const T = (x, y, settle) => ({ x, y, settle });
  /* 재생 단계: 화면 좌표는 버튼 중앙 */
  const STEPS = [
    { t: '대기 중 — FACE 화면', d: 'ATmega128A는 얼굴을 그리며 메인 루프를 돌고 있습니다. 터치 인터럽트는 없고 PENIRQ(PA3)를 계속 폴링합니다.' },
    { t: 'FACE 화면 터치 → KIOSK', d: '어디를 눌러도 KIOSK 화면으로 바뀝니다. 터치 한 번은 놓은 뒤 40 tick(약 20 ms)이 지나야 다시 인식됩니다.', touch: T(120, 160, 41) },
    { t: 'ON 버튼 터치 → 서보 180°', d: 'UI 코드가 lightControlOn()을 직접 호출합니다(명령 파서를 거치지 않음). OCR1A가 500이 되어 HIGH 폭 2.0 ms.', touch: T(120, 44, 0) },
    { t: '500 tick 뒤 자동 중앙 복귀', d: 'lightControlUpdate()가 500 tick(약 250 ms) 경과를 확인해 서보를 CENTER(OCR1A = 375, 1.5 ms)로 되돌립니다.', adv: 500 },
    { t: 'OFF 버튼 터치 → 서보 0°', d: 'lightControlOff() → OCR1A = 250, HIGH 폭 1.0 ms. 서보 혼이 반대쪽 스위치 면을 누릅니다.', touch: T(120, 112, 0) },
    { t: '다시 중앙 복귀', d: '같은 500 tick 규칙이 OFF 쪽에도 적용됩니다.', adv: 500 },
    { t: 'SETTINGS 이동', d: 'KIOSK의 SETTINGS 버튼. 화면 전체를 다시 칠하고 WIFI·TCP 상태는 캐시된 값으로 표시합니다.', touch: T(120, 180, 41) },
    { t: 'BLINK 토글', d: 'robotFaceSetBlink()로 깜빡임 설정을 바꿉니다. 이 값은 EEPROM에 저장되지 않습니다.', touch: T(120, 81, 41) },
    { t: 'BACK → KIOSK', d: 'SETTINGS의 BACK은 KIOSK로, KIOSK의 BACK은 FACE로 돌아갑니다.', touch: T(120, 276, 41) }
  ];
  const N = STEPS.length;
  STEPS.forEach((s, i) => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = i; b.setAttribute('aria-label', `${i}단계: ${s.t}`); b.onclick = () => { stopAuto(); go(i, true); }; li.appendChild(b); stepsEl.appendChild(li); });

  function reset() { r = new RC.Robot(); lcd.clear(); for (const l of r.drain()) lcd.paint(l); live = false; }
  function rawFor(x, y, rand) {
    const c = RC.invCalib(x, y), xs = [], ys = [];
    for (let i = 0; i < 5; i++) { xs.push(Math.round(c.x + (rand() - .5) * 60)); ys.push(Math.round(c.y + (rand() - .5) * 60)); }
    return { xs, ys };
  }
  function doTouch(t, rand) {
    const raw = rawFor(t.x, t.y, rand), mx = RC.median5(raw.xs), my = RC.median5(raw.ys), p = RC.calib(mx, my);
    const res = r.touch(p.x, p.y); r.release();
    if (t.settle) r.advance(t.settle);
    return { raw, mx, my, p, res };
  }
  /* i번 단계까지 처음부터 다시 계산(스크롤을 되돌려도 같은 결과) */
  function compute(i) {
    reset(); let info = null; const rand = rng(seed);
    for (let k = 1; k <= i; k++) { const s = STEPS[k]; info = null; if (s.touch) info = doTouch(s.touch, rand); if (s.adv) r.advance(s.adv); if (k === i) info = info || { adv: s.adv }; }
    for (const l of r.drain()) lcd.paint(l);
    return info;
  }
  function clearT() { timers.forEach(clearTimeout); timers = []; }
  function fillChain(info, animate) {
    lis.forEach(li => li.classList.remove('on', 'done')); lis.forEach(li => li.querySelector('code').textContent = '');
    const set = (k, txt) => { code(k).textContent = txt; };
    if (info && info.raw) {
      const { raw, mx, my, p, res } = info;
      set('irq', 'PA3 = 0 (LOW) → 눌림');
      set('adc', `X ${raw.xs.join(' ')} · Y ${raw.ys.join(' ')}`);
      set('med', `rawX ${mx} · rawY ${my}`);
      set('cal', `(${p.x}, ${p.y})`);
      set('hit', res.hit === 'FACE' ? 'FACE 화면 → 어디든' : res.hit + ' 영역');
      set('cmd', res.cmd ? `${res.cmd} → servoSetAngle(${res.angle})` : res.to ? `화면 전환 → ${res.to}` : res.toggle !== undefined ? `설정 ${res.toggle ? 'ON' : 'OFF'}` : '동작 없음');
      set('pwm', `OCR1A = ${r.ocr} → ${f2(RC.pulseUs(r.ocr) / 1000)} ms`);
      const order = res.cmd ? ['irq', 'adc', 'med', 'cal', 'hit', 'cmd', 'pwm'] : ['irq', 'adc', 'med', 'cal', 'hit'];
      mark(order, animate);
    } else if (info && info.adv) {
      set('cmd', `lightControlUpdate(): ${info.adv} tick 경과 ≥ 500 → lightControlCenter()`);
      set('pwm', `OCR1A = ${r.ocr} → ${f2(RC.pulseUs(r.ocr) / 1000)} ms`);
      mark(['cmd', 'pwm'], animate);
    } else set('pwm', `OCR1A = ${r.ocr} → ${f2(RC.pulseUs(r.ocr) / 1000)} ms`);
  }
  function mark(order, animate) {
    const li = k => chain.querySelector(`[data-k=${k}]`);
    if (!animate || REDUCED) { order.forEach((k, i) => li(k).classList.add(i === order.length - 1 ? 'on' : 'done')); return; }
    order.forEach((k, i) => timers.push(setTimeout(() => { order.forEach((q, j) => li(q).classList.toggle('done', j < i)); li(k).classList.add('on'); order.forEach((q, j) => { if (j !== i) li(q).classList.remove('on'); }); }, 140 * i)));
  }
  function drawScope() {
    const us = RC.pulseUs(r.ocr), x0 = 20, W = 360, w = us / 20000 * W, yh = 30, yl = 88;
    const ticks = [1, 1.5, 2].map(ms => { const x = x0 + ms * 1000 / 20000 * W; return `<line x1="${x}" x2="${x}" y1="22" y2="98" style="stroke:${css('rule')};stroke-dasharray:2 3"/><text x="${x}" y="112" text-anchor="middle" style="fill:${css('ink2')};font:11px var(--mono)">${ms}ms</text>`; }).join('');
    scope.innerHTML = `${ticks}<path d="M${x0} ${yl}V${yh}H${x0 + w}V${yl}H${x0 + W}V${yh}h${0}" style="fill:none;stroke:${css('am')};stroke-width:2.4;stroke-linejoin:round"/><path d="M${x0 + W} ${yl}V${yh}H${x0 + W + 18}" style="fill:none;stroke:${css('am')};stroke-width:2.4;opacity:.45"/><text x="${x0 + w + 6}" y="26" style="fill:${css('am')};font:600 17px var(--mono)">HIGH ${f2(us / 1000)} ms</text>`;
    $('scVal').textContent = f2(us / 1000) + ' ms';
  }
  function drawServo() {
    const ang = (r.ocr - 250) / 250 * 180, rot = (ang - 90) * 0.55;
    servo.innerHTML = `<rect x="215" y="20" width="110" height="150" rx="8" style="fill:${css('panel')};stroke:${css('rule')}"/><text x="270" y="38" text-anchor="middle" style="fill:${css('ink2')};font:600 17px var(--mono)">벽 스위치</text>
      <rect x="244" y="52" width="52" height="86" rx="6" style="fill:${css('bg2')};stroke:${css('ink2')}"/><rect x="250" y="${r.lightCmd === 'ON' ? 58 : r.lightCmd === 'OFF' ? 94 : 76}" width="40" height="38" rx="4" style="fill:${css('ink2')};opacity:.5"/>
      <circle cx="90" cy="96" r="38" style="fill:${css('bg2')};stroke:${css('rule')}"/><text x="90" y="182" text-anchor="middle" style="fill:${css('ink2')};font:600 17px var(--mono)">서보 MG996R</text>
      <g style="transform-origin:90px 96px;transform:rotate(${rot}deg);transition:transform .35s ease-out"><rect x="84" y="90" width="150" height="12" rx="6" style="fill:${css('am')}"/></g><circle cx="90" cy="96" r="9" style="fill:${css('bg')};stroke:${css('am')};stroke-width:3"/>
      <text x="22" y="26" style="fill:${css('am')};font:700 20.4px var(--mono)">${ang.toFixed(0)}°</text>`;
  }
  const uiName = { FACE: 'FACE', KIOSK: 'KIOSK', SETTINGS: 'SETTINGS' };
  function badgesUpdate() {
    badges.innerHTML = `<span>화면 <b>${uiName[r.ui]}</b></span><span class="${r.lightState !== 'IDLE' ? 'hot' : ''}">Light <b>${r.lightState}</b></span><span>latch <b>${r.latched ? 'ON' : 'off'}</b></span><span>OCR1A <b>${r.ocr}</b></span>`;
    fsm();
  }
  function refresh(info, animate) { fillChain(info, animate); drawScope(); drawServo(); badgesUpdate(); }
  function go(i, animate) {
    clearT(); i = clamp(i, 0, N - 1); cur = i;
    const info = i === 0 ? (reset(), null) : compute(i);
    refresh(info, animate);
    cap.innerHTML = `<b>${i}/${N - 1} ${STEPS[i].t}</b><br>${STEPS[i].d}`;
    stepsEl.querySelectorAll('button').forEach((b, k) => { b.setAttribute('aria-current', k === i ? 'step' : 'false'); b.classList.toggle('past', k < i); });
    window.__s2 = { step: i, ui: r.ui, ocr: r.ocr, light: r.lightState };
  }
  function stopAuto() { auto = false; $('s2play').textContent = '▶ 자동 시연'; }
  $('s2play').onclick = () => {
    if (auto) { stopAuto(); return; }
    auto = true; $('s2play').textContent = '■ 멈춤'; let i = cur >= N - 1 ? 0 : cur;
    const next = () => { if (!auto) return; i++; if (i >= N) { stopAuto(); return; } go(i, true); timers.push(setTimeout(next, 2200)); };
    next();
  };
  $('s2reset').onclick = () => { stopAuto(); go(0, false); };
  /* 직접 조작: 같은 계산 경로 */
  function manual(ev) {
    const p = lcd.toLogical(ev); stopAuto(); clearT();
    if (!live) { live = true; }
    const rand = rng(seed += 3);
    if (r.latched) { cap.innerHTML = '<b>직접 조작</b><br>터치 latch가 풀리기 전(놓은 뒤 약 20 ms)에는 새 터치를 받지 않습니다.'; return; }
    lcd.mark(finger, p.x, p.y); finger.classList.add('on'); setTimeout(() => finger.classList.remove('on'), 260);
    const info = doTouch({ x: p.x, y: p.y, settle: 0 }, rand);
    for (const l of r.drain()) lcd.paint(l);
    fillChain(info, true); drawScope(); drawServo(); badgesUpdate();
    cap.innerHTML = `<b>직접 조작</b><br>(${info.p.x}, ${info.p.y}) → ${info.res.hit}${info.res.cmd ? ' · ' + info.res.cmd : ''}`;
  }
  cv.addEventListener('pointerdown', manual);
  cv.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const b = cv.getBoundingClientRect(); manual({ clientX: b.left + b.width / 2, clientY: b.top + b.height * (r.ui === 'KIOSK' ? 0.14 : 0.5) }); } });
  /* 직접 조작 뒤에는 실제 시간으로 tick을 진행 → 서보가 스스로 돌아옴 */
  function rt(t) {
    if (!live) { prevT = 0; return; }
    if (prevT) { accum += Math.min(100, t - prevT) * 2; const n = Math.floor(accum); accum -= n; if (n) { r.advance(n); for (const l of r.drain()) lcd.paint(l); drawScope(); drawServo(); badgesUpdate(); } }
    prevT = t; requestAnimationFrame(rt);
  }
  cv.addEventListener('pointerdown', () => { if (!REDUCED) { prevT = 0; requestAnimationFrame(rt); } });
  /* 스크롤 연동 */
  if (FX) {
    let pend = false;
    const onScroll = () => { if (pend || auto) return; pend = true; requestAnimationFrame(() => { pend = false; const b = trk.getBoundingClientRect(), span = b.height - innerHeight + 56; if (b.top > 56 || b.bottom < innerHeight) { if (b.top > 56 && cur !== 0) { live = false; go(0, false); } return; } const p = clamp(-(b.top - 56) / span, 0, 1), k = Math.min(N - 1, Math.floor(p * N)); if (k !== cur) { live = false; go(k, true); } }); };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }
  s2robot = () => r;
  go(0, false);
  return { go };
})();

/* ---------- 상태 기계 표시(S7) ---------- */
function fsm() {
  const el = $('fsms'), r = s2robot(); if (!el || !r) return;
  const row = (title, states, on, note) => `<div class="fsm"><h4>${title}</h4><div class="row">${states.map((s, i) => `${i ? '<span class="ar">→</span>' : ''}<span class="st${s === on ? ' on' : ''}">${s}</span>`).join('')}</div><p>${note}</p></div>`;
  const face = !r.faceVisible ? '숨김' : r.blinkActive ? '깜빡임' : r.idleActive ? '눈동자 이동' : '보통';
  const latch = !r.latched ? '대기' : r.relStart ? '뗌 디바운스' : '눌림 latch';
  el.innerHTML = row('Light (light_control.c)', ['IDLE', 'PRESS_ON', 'PRESS_OFF'], r.lightState, 'ON/OFF 명령 후 500 tick이 지나면 IDLE(중앙)로.')
    + row('얼굴 애니메이션 (robot_face.c)', ['보통', '깜빡임', '눈동자 이동', '숨김'], face, '깜빡임 5,000 / 눈동자 7,000 tick마다. KIOSK·SETTINGS에서는 갱신하지 않음.')
    + row('터치 latch (app.c)', ['대기', '눌림 latch', '뗌 디바운스'], latch, '한 번 처리한 터치는 뗀 뒤 40 tick 동안 무시해 연속 입력을 막음.');
}
fsm();

/* ---------- S3: 구조도 ---------- */
(function arch() {
  const svg = $('arch'); if (!svg) return;
  const N = {
    L1: [10, 40, 112, '손가락', '저항막 패널'], L2: [140, 40, 150, 'XPT2046', 'PENIRQ(PA3) · 1 MHz'], L3: [310, 40, 170, 'touchRead()', '중앙값 5개 → 보정'], L4: [500, 40, 220, 'kioskUiHandleTouch()', '버튼 히트 테스트'],
    R1: [10, 360, 100, 'PC GUI', 'Tkinter'], R2: [125, 360, 95, 'TCP :5000', 'Wi-Fi'], R3: [235, 360, 110, 'ESP-01S', 'AT · UART1'], R4: [360, 360, 125, 'esp01sRxFeed()', '+IPD 파서'], R5: [500, 360, 220, 'commandParse()', '→ handleCommand()'],
    M1: [500, 200, 220, 'lightControlOn/Off()', 'robotFace*() · 두 경로 합류'], M2: [750, 200, 160, 'servoSetAngle()', 'Timer1 OC1A (PB5)'], M3: [930, 200, 100, '벽 스위치', '서보가 누름']
  };
  const H = 56, P = { loc: ['L1', 'L2', 'L3', 'L4', 'M1', 'M2', 'M3'], rem: ['R1', 'R2', 'R3', 'R4', 'R5', 'M1', 'M2', 'M3'] };
  const TX = {
    loc: ['손가락이 TFT 위의 저항막 패널을 누릅니다.', 'XPT2046이 PENIRQ를 LOW로 내립니다. AVR은 PA3를 폴링합니다.', 'SPI를 1 MHz로 낮춰 X·Y ADC를 읽고, 유효 5개의 중앙값을 선형 보정합니다.', 'FACE이면 KIOSK로, KIOSK이면 눌린 버튼에 맞는 Light·Face 함수를 직접 호출합니다.', '두 경로가 같은 API에서 합류합니다. 터치 쪽은 명령 문자열을 만들지 않습니다.', 'servoSetAngle()이 OCR1A를 갱신합니다.', 'OC1A의 펄스 폭이 바뀌고 서보 혼이 스위치를 누릅니다.'],
    rem: ['GUI 버튼이 "LIGHT:ON" 같은 문자열을 소켓으로 보냅니다(줄바꿈 없음).', 'PC 서버(0.0.0.0:5000)에 로봇이 TCP 클라이언트로 붙어 있습니다.', 'ESP-01S가 수신 데이터에 "+IPD,<길이>:" 머리를 붙여 UART1로 전달합니다.', 'esp01sRxFeed()가 한 글자씩 상태 전이로 머리를 검증하고 페이로드를 프레임 큐에 넣습니다.', 'commandParse()가 14개 문자열과 정확 일치를 비교하고 handleCommand()가 실행한 뒤 ACK와 STATE를 돌려보냅니다.', '터치 경로와 같은 lightControlOn/Off()로 합류합니다.', 'servoSetAngle() → OCR1A.', 'OC1A 펄스가 서보를 움직여 스위치를 누릅니다.']
  };
  const c = id => { const n = N[id]; return { x: n[0], y: n[1], w: n[2] }; };
  const anchor = (a, b) => { const A = c(a), B = c(b); if (Math.abs(A.y - B.y) < 20) { const right = B.x > A.x; return [right ? A.x + A.w : A.x, A.y + H / 2, right ? B.x : B.x + B.w, B.y + H / 2, 'h']; } const down = B.y > A.y; return [A.x + A.w / 2, down ? A.y + H : A.y, B.x + B.w / 2, down ? B.y : B.y + H, 'v']; };
  const edges = []; for (const k in P) for (let i = 0; i < P[k].length - 1; i++) { const e = [P[k][i], P[k][i + 1]]; if (!edges.some(q => q[0] === e[0] && q[1] === e[1])) edges.push(e); }
  function build() {
    let s = `<defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" style="fill:context-stroke"/></marker></defs>`;
    s += `<text x="20" y="22" style="fill:${css('cy')};font:700 12px var(--mono)">로컬 경로 — 터치</text><text x="20" y="434" style="fill:${css('vi')};font:700 12px var(--mono)">원격 경로 — PC GUI (Wi-Fi · TCP)</text>`;
    edges.forEach(e => { const [x1, y1, x2, y2, d] = anchor(...e), m = d === 'h' ? `M${x1} ${y1}L${x2} ${y2}` : `M${x1} ${y1}C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}`; s += `<path data-e="${e[0]}-${e[1]}" d="${m}" marker-end="url(#ah)" style="fill:none;stroke:${css('rule')};stroke-width:2"/>`; });
    for (const id in N) { const [x, y, w, t, sub] = N[id], k = id[0] === 'L' ? 'cy' : id[0] === 'R' ? 'vi' : 'am'; s += `<g data-n="${id}"><rect x="${x}" y="${y}" width="${w}" height="${H}" rx="8" style="fill:${css('panel')};stroke:${css(k)};stroke-width:1.5"/><text x="${x + w / 2}" y="${y + 24}" text-anchor="middle" style="fill:${css('ink')};font:700 13px var(--sans)">${t}</text><text x="${x + w / 2}" y="${y + 42}" text-anchor="middle" style="fill:${css('ink2')};font:10.5px var(--sans)">${sub}</text></g>`; }
    svg.innerHTML = s;
  }
  build();
  let path = 'loc', step = 0, timer = 0;
  const box = $('archStep');
  function show(i) {
    step = i; const seq = P[path], col = path === 'loc' ? 'cy' : 'vi', id = seq[i];
    svg.querySelectorAll('[data-n]').forEach(g => { const n = g.dataset.n, idx = seq.indexOf(n), r = g.firstChild; r.style.opacity = idx < 0 ? .3 : 1; r.style.fill = n === id ? `color-mix(in srgb, ${css(col)} 22%, ${css('panel')})` : css('panel'); r.style.strokeWidth = n === id ? 3 : 1.5; });
    svg.querySelectorAll('[data-e]').forEach(p => { const [a, b] = p.dataset.e.split('-'), ia = seq.indexOf(a), ib = seq.indexOf(b), on = ia >= 0 && ib === ia + 1, done = on && ib <= i; p.style.stroke = done ? css(col) : css('rule'); p.style.opacity = on ? 1 : .25; p.style.strokeWidth = done ? 3 : 2; });
    box.innerHTML = `<b class="num">${i + 1}/${seq.length}</b><div><div class="t">${N[id][3]}</div><p>${TX[path][i]}</p></div>`;
  }
  function stop() { clearInterval(timer); timer = 0; $('pathPlay').textContent = '▶ 재생'; }
  $('pathPlay').onclick = () => { if (timer) { stop(); return; } $('pathPlay').textContent = '■ 멈춤'; let i = step >= P[path].length - 1 ? -1 : step; const adv = () => { i++; if (i >= P[path].length) { stop(); return; } show(i); }; adv(); timer = setInterval(adv, 1300); };
  document.querySelectorAll('.seg [data-p]').forEach(b => b.onclick = () => { stop(); path = b.dataset.p; document.querySelectorAll('.seg [data-p]').forEach(x => x.setAttribute('aria-pressed', x === b)); show(0); });
  svg.addEventListener('click', e => { const g = e.target.closest('[data-n]'); if (!g) return; const k = P[path].indexOf(g.dataset.n); if (k >= 0) { stop(); show(k); } });
  show(0);
})();

/* ---------- S4: 명령 · UART · +IPD ---------- */
(function packet() {
  const chips = $('cmdChips'); if (!chips) return;
  const R = new RC.Robot(), free = $('cmdFree'), res = $('cmdRes'), uc = $('uartChars'), wave = $('uartWave'), pc = $('pChars'), pn = $('pNote'), ack = $('ackBox'), an = $('ackNote');
  let cmd = 'LIGHT:ON', ci = 0, timer = 0;
  RC.COMMANDS.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.onclick = () => { free.value = c; send(); }; chips.appendChild(b); });
  $('uartInfo').textContent = `${Math.round(RC.uartBaud()).toLocaleString()} bps · 비트당 ${f1(1e6 / RC.uartBaud())} µs`;
  function drawWave() {
    const ch = cmd[ci] || 'L', byte = ch.charCodeAt(0) & 255, bits = RC.uartFrame(byte), x0 = 20, bw = 52; let d = '', lbl = '';
    const lab = ['START', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'STOP'];
    bits.forEach((b, i) => { const y = b ? 40 : 90, x = x0 + i * bw; d += (i === 0 ? `M0 40H${x}V${y}` : `V${y}`) + `H${x + bw}`; lbl += `<text x="${x + bw / 2}" y="22" text-anchor="middle" style="fill:${css('ink2')};font:600 10.8px var(--mono)">${lab[i]}</text><text x="${x + bw / 2}" y="${b ? 34 : 110}" text-anchor="middle" style="fill:${css('ink')};font:700 13.2px var(--mono)">${b}</text><line x1="${x}" x2="${x}" y1="28" y2="96" style="stroke:${css('rule')};stroke-dasharray:2 3"/>`; });
    wave.innerHTML = `${lbl}<path d="${d}H${x0 + 10 * bw + 20}" style="fill:none;stroke:${css('cy')};stroke-width:2.4"/><text x="20" y="126" style="fill:${css('ink2')};font:13.2px var(--mono)">'${ch}' = 0x${byte.toString(16).toUpperCase().padStart(2, '0')} = ${byte.toString(2).padStart(8, '0')} → LSB(D0)부터 전송</text>`;
  }
  function chars() { uc.innerHTML = ''; [...cmd].forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.setAttribute('aria-pressed', i === ci); b.onclick = () => { ci = i; chars(); drawWave(); }; uc.appendChild(b); }); }
  function parser(frame) {
    clearInterval(timer); const st = RC.ipdStates(frame); pc.innerHTML = '';
    const cls = s => s === 'LENGTH' ? 'len' : s === 'DATA' ? 'dat' : 'hdr';
    const els = st.map(([ch, s]) => { const e = document.createElement('span'); e.className = cls(s); e.innerHTML = `${ch === ' ' ? '␠' : ch.replace('<', '&lt;')}<i>${s.replace('WAIT_', '')}</i>`; pc.appendChild(e); return e; });
    const fin = () => { els.forEach(e => e.classList.remove('cur')); };
    if (REDUCED) return; let i = 0; timer = setInterval(() => { fin(); if (i >= els.length) { clearInterval(timer); return; } els[i++].classList.add('cur'); }, 70);
  }
  function send() {
    cmd = free.value; ci = Math.min(ci, Math.max(0, cmd.length - 1)); chars(); drawWave();
    const ok = RC.parse(cmd), L = cmd.length;
    if (!cmd) { res.className = 'cmdres bad'; res.textContent = '빈 문자열은 +IPD 길이 규칙(1–32)에 맞지 않아 프레임이 만들어지지 않습니다.'; pc.innerHTML = ''; ack.textContent = ''; return; }
    const frame = RC.ipdFrame(cmd); parser(frame);
    pn.textContent = L > 32 ? `페이로드 ${L}바이트 — 수신 프레임 길이 허용 범위(1–32)를 넘어 드라이버가 프레임을 버립니다.` : `전달 프레임 ${frame.length}바이트: 머리 "+IPD,${L}:" + 페이로드 ${L}바이트. 데이터 단계는 선언된 길이만큼만 읽습니다.`;
    if (L > 32) { res.className = 'cmdres bad'; res.textContent = '프레임 거부 (길이 > 32)'; ack.textContent = ''; an.textContent = ''; return; }
    const out = R.command(cmd), lines = out.lines.join('');
    res.className = 'cmdres ' + (ok ? 'ok' : 'bad'); res.textContent = ok ? `✔ 정확히 일치: ${cmd} → handleCommand() 실행` : `✘ 일치하는 명령 없음 → ACK:ERROR:UNKNOWN`;
    ack.innerHTML = `<span class="${ok ? 'a' : 'e'}">${out.ack.trim()}</span>\n${lines.trim()}`;
    const bytes = out.ack.length + lines.length;
    an.textContent = ok ? `응답 ${bytes}바이트(ACK + STATE 6줄). STATE:LIGHT는 마지막 ON/OFF 명령이며 광센서 값이 아닙니다.` : `응답 ${bytes}바이트. 대소문자·공백·줄바꿈이 다르면 모두 UNKNOWN입니다.`;
  }
  $('cmdSend').onclick = send; free.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  send();
})();

/* ---------- S5: PWM ---------- */
(function pwm() {
  const w = $('pwmWave'); if (!w) return;
  const rg = $('angR'), out = $('svOut'), seg = $('svSeg');
  function draw(a) {
    const ocr = RC.servoOcr(a), us = RC.pulseUs(ocr), x0 = 40, W = 560, xm = x0 + us / 3000 * W, yT = c => 110 - c / 750 * 90, yO = yT(ocr);
    const xt = [0, 1, 2, 3].map(ms => { const x = x0 + ms / 3 * W; return `<line x1="${x}" x2="${x}" y1="14" y2="200" style="stroke:${css('rule')};stroke-dasharray:2 4"/><text x="${x}" y="214" text-anchor="middle" style="fill:${css('ink2')};font:12.5px var(--mono)">${ms} ms</text>`; }).join('');
    w.innerHTML = `${xt}<text x="40" y="12" style="fill:${css('ink2')};font:600 12.5px var(--mono)">TCNT1 (카운트 · 4 µs/step)</text><path d="M${x0} 110L${x0 + W} 20" style="fill:none;stroke:${css('vi')};stroke-width:2"/><line x1="${x0}" x2="${x0 + W}" y1="${yO}" y2="${yO}" style="stroke:${css('am')};stroke-width:2;stroke-dasharray:6 4"/><text x="${x0 + W - 4}" y="${yO - 6}" text-anchor="end" style="fill:${css('am')};font:700 13.8px var(--mono)">OCR1A = ${ocr}</text><circle cx="${xm}" cy="${yO}" r="5" style="fill:${css('am')}"/><line x1="${xm}" x2="${xm}" y1="${yO}" y2="190" style="stroke:${css('am')};opacity:.6"/>
      <text x="40" y="136" style="fill:${css('ink2')};font:600 12.5px var(--mono)">OC1A (PB5) — 비교 일치에서 LOW, BOTTOM에서 HIGH</text><path d="M${x0} 190V150H${xm}V190H${x0 + W}" style="fill:none;stroke:${css('am')};stroke-width:2.6"/><text x="${(x0 + xm) / 2}" y="144" text-anchor="middle" style="fill:${css('am')};font:700 13.8px var(--mono)">${f2(us / 1000)} ms</text><text x="${x0 + W - 6}" y="172" text-anchor="end" style="fill:${css('ink2')};font:12.5px var(--mono)">… 20 ms 주기로 반복</text>`;
    $('angV').textContent = a + '°'; rg.value = a;
    out.innerHTML = `<dt>OCR1A</dt><dd><b>${ocr}</b></dd><dt>HIGH 폭</dt><dd><b>${f2(us / 1000)} ms</b></dd><dt>주기</dt><dd>${RC.periodUs() / 1000} ms (ICR1 = 4999)</dd><dt>주파수</dt><dd>${RC.freqHz()} Hz</dd><dt>듀티</dt><dd>${(us / RC.periodUs() * 100).toFixed(1)} %</dd><dt>명령 이름</dt><dd>${a === 0 ? 'LIGHT:OFF' : a === 180 ? 'LIGHT:ON' : a === 90 ? 'LIGHT:CENTER' : '(임의 각도)'}</dd>`;
    seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.a === a));
  }
  rg.oninput = () => draw(+rg.value); seg.querySelectorAll('button').forEach(b => b.onclick = () => draw(+b.dataset.a)); draw(90);
  const rw = $('retWave'), x0 = 40, W = 330, tx = t => x0 + t / 800 * W, py = ms => 100 - (ms - 1) * 70;
  rw.innerHTML = `<path d="M${x0} ${py(1.5)}H${x0 + 6}V${py(2)}H${tx(500)}V${py(1.5)}H${x0 + W}" style="fill:none;stroke:${css('am')};stroke-width:2.6"/><line x1="${tx(500)}" x2="${tx(500)}" y1="14" y2="114" style="stroke:${css('rule')};stroke-dasharray:3 3"/>` + [1, 1.5, 2].map(m => `<text x="${x0 - 6}" y="${py(m) + 3}" text-anchor="end" style="fill:${css('ink2')};font:12.5px var(--mono)">${m}</text>`).join('') + `<text x="${tx(500) + 5}" y="26" style="fill:${css('ink')};font:600 12.5px var(--mono)">500 tick (≈250 ms)</text><text x="${x0}" y="126" style="fill:${css('ink2')};font:12.5px var(--mono)">ON 명령</text><text x="${x0 + W}" y="126" text-anchor="end" style="fill:${css('ink2')};font:12.5px var(--mono)">tick →</text><text x="10" y="12" style="fill:${css('ink2')};font:12.5px var(--mono)">HIGH 폭(ms)</text>`;
})();

/* ---------- S6: 보정 ---------- */
(function cal() {
  const bx = $('rawX'); if (!bx) return;
  const cv = $('cvCal'), lcd = new Lcd(cv), dot = $('calDot'), read = $('calRead'), bits = $('calBits');
  let tgt = { x: 120, y: 44 }, seed = 11, X = [], Y = [], ix = [], iy = [];
  lcd.paint(RC.kioskOps());
  function mk(box, arr, ins, axis) { box.innerHTML = ''; arr.forEach((v, i) => { const e = document.createElement('input'); e.type = 'number'; e.value = v; e.setAttribute('aria-label', `${axis} 샘플 ${i + 1}`); e.oninput = () => { arr[i] = +e.value; calc(); }; box.appendChild(e); ins[i] = e; }); }
  function gen() { const r = rng(seed++), c = RC.invCalib(tgt.x, tgt.y); X = []; Y = []; for (let i = 0; i < 5; i++) { X.push(Math.round(c.x + (r() - .5) * 70)); Y.push(Math.round(c.y + (r() - .5) * 70)); } mk(bx, X, ix, 'X'); mk(iy_box(), Y, iy, 'Y'); calc(); }
  const iy_box = () => $('rawY');
  function calc() {
    const okc = X.map((x, i) => RC.validRaw(x, Y[i]));
    ix.forEach((e, i) => e.classList.toggle('out', !okc[i])); iy.forEach((e, i) => e.classList.toggle('out', !okc[i]));
    const n = okc.filter(Boolean).length;
    if (n < 5) { read.innerHTML = `<dt>유효 샘플</dt><dd>${n}/5 — 100 이하·4000 이상은 버려집니다. 원본은 최대 15번까지 다시 읽어 5개를 채웁니다.</dd>`; bits.innerHTML = ''; return; }
    const mx = RC.median5(X), my = RC.median5(Y), ax = Math.round(X.reduce((a, b) => a + b) / 5), ay = Math.round(Y.reduce((a, b) => a + b) / 5), pm = RC.calib(mx, my), pa = RC.calib(ax, ay);
    const d = Math.hypot(pm.x - pa.x, pm.y - pa.y);
    read.innerHTML = `<dt>중앙값 (원본)</dt><dd>rawX <b>${mx}</b> · rawY <b>${my}</b></dd><dt>보정 후</dt><dd><b>(${pm.x}, ${pm.y})</b></dd><dt>평균으로 했다면</dt><dd>rawX ${ax} · rawY ${ay} → (${pa.x}, ${pa.y})</dd><dt>차이</dt><dd>${f1(d)} px</dd><dt>눌린 영역</dt><dd>${hit(pm.x, pm.y)}</dd><dt>식</dt><dd>x = (3500 − rawX) × 239 / 3000<br>y = (3650 − rawY) × 319 / 3300</dd>`;
    const { hi, lo } = RC.adcBytes(mx), b = v => v.toString(2).padStart(8, '0'), cell = (s, i) => `<span class="${i === 0 || i > 12 ? 'u' : 'v'}">${s}</span>`;
    const all = b(hi) + b(lo);
    bits.innerHTML = `<span class="gap">수신 2바이트 0x${hi.toString(16).toUpperCase().padStart(2, '0')} 0x${lo.toString(16).toUpperCase().padStart(2, '0')} →</span>` + [...all].map(cell).join('') + `<span class="gap">→ ((hi&lt;&lt;8)|lo)&gt;&gt;3 = ${RC.adc12(hi, lo)}</span>`;
    lcd.mark(dot, pm.x, pm.y); dot.classList.add('on');
  }
  const hit = (x, y) => { const B = RC.BTN; return [['ON', B.ON], ['OFF', B.OFF], ['SETTINGS', B.SET], ['BACK', B.BACK]].filter(([, y0]) => RC.inside(x, y, B.X, y0, B.W, B.H)).map(a => a[0] + ' 버튼')[0] || '버튼 없음 (KIOSK 기준)'; };
  $('calNoise').onclick = gen;
  $('calOut').onclick = () => { const i = Math.floor(rng(seed++)() * 5); X[i] += (seed % 2 ? 1 : -1) * 900; Y[i] += (seed % 3 ? -1 : 1) * 700; mk(bx, X, ix, 'X'); mk(iy_box(), Y, iy, 'Y'); calc(); };
  cv.addEventListener('pointerdown', e => { tgt = lcd.toLogical(e); gen(); });
  gen();
})();

/* ---------- S7: 루프 ---------- */
(function loop() {
  const s = $('loopSvg'); if (!s) return;
  const B = [['1', 'lightControlUpdate()', '서보 복귀 시간 확인', 0], ['2', 'robotFaceUpdate()', '깜빡임 · 눈동자 이동 타이머', 1], ['3', 'esp01sReceive → commandParse → handleCommand', '응답 송신은 AT 대기(blocking)', 1], ['4', '터치 폴링 → touchRead()', 'PENIRQ · latch · 화면 그리기(blocking)', 1]];
  let h = `<defs><marker id="ah2" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" style="fill:${css('ink2')}"/></marker></defs>`;
  B.forEach((b, i) => { const y = 14 + i * 66; h += `<rect x="20" y="${y}" width="330" height="50" rx="8" style="fill:${css('panel')};stroke:${i > 1 ? css('am') : css('cy')};stroke-width:1.6;${i > 1 ? 'stroke-dasharray:5 3' : ''}"/><text x="34" y="${y + 21}" style="fill:${css('ink')};font:700 12px var(--mono)">${b[0]}  ${b[1]}</text><text x="34" y="${y + 38}" style="fill:${css('ink2')};font:11px var(--sans)">${b[2]}</text>`; if (i < 3) h += `<path d="M185 ${y + 50}V${y + 66}" marker-end="url(#ah2)" style="stroke:${css('ink2')};stroke-width:1.6"/>`; });
  h += `<path d="M350 ${14 + 3 * 66 + 25}H400V39H356" marker-end="url(#ah2)" style="fill:none;stroke:${css('ink2')};stroke-width:1.6"/><text x="408" y="150" style="fill:${css('ink2')};font:11px var(--sans)" transform="rotate(90 408 150)">무한 반복</text>`;
  h += `<rect x="20" y="284" width="330" height="36" rx="8" style="fill:none;stroke:${css('ink2')};stroke-dasharray:4 4"/><text x="34" y="306" style="fill:${css('ink2')};font:12px var(--mono)">//networkUpdate();  호출 안 함 (재연결 비활성)</text>`;
  s.innerHTML = h;
})();

/* ---------- 기술 상세 표·문제 ---------- */
(function deep() {
  const tb = document.querySelector('#tickTbl tbody');
  if (tb) tb.innerHTML = RC.TICK_THRESH.map(t => `<tr><td>${t[0]}</td><td class="r num">${t[1].toLocaleString()}</td><td class="r num">${t[1] * RC.TICK_MS >= 1000 ? f2(t[1] * RC.TICK_MS / 1000) + ' s' : (t[1] * RC.TICK_MS).toFixed(t[1] * RC.TICK_MS % 1 ? 1 : 0) + ' ms'}</td><td><code>${t[2]}</code></td></tr>`).join('');
  const P = [
    ['01', '터치 RAW 값이 계속 0', '터치 신호가 아예 읽히지 않음', 'rec', '현상', 'X·Y RAW가 항상 0이었고 PB3(MISO)의 전압이 약 1.5 V에 머물렀습니다.', '원인', 'LCD 모듈의 SDO와 XPT2046의 T_DO가 같은 MISO 선에 연결돼 서로 구동하고 있었습니다.', '해결', 'LCD는 쓰기만 하므로 SDO를 떼어 T_DO만 MISO에 남겼습니다. 이후 터치 값이 읽혔습니다. 마감 배선은 LCD SDO를 연결하지 않고 터치 T_DO만 MISO(PB3)에 둡니다.'],
    ['02', '서보가 움직이면 MCU가 리셋', 'USB 전원에서 서보 구동 시 COM 포트가 끊김', 'rec', '현상', 'USB 전원으로 서보를 구동하면 MCU와 COM 포트가 함께 리셋됐습니다.', '원인', '서보 3선을 분리하면 리셋이 사라져, 서보 전류에 의한 전원 문제로 좁혔습니다(전류는 측정하지 않음).', '해결', '서보에 외부 전원을 쓰자 동작 중 연결이 유지됐습니다. 공통 GND 등 전원 회로 전체는 검증하지 않았습니다.'],
    ['03', '재연결이 터치를 굼뜨게 함', '네트워크 기능이 입력 응답성을 해침', 'rec', '현상', '연결이 끊긴 상태에서 재연결을 시도하면 터치 반응이 눈에 띄게 느렸습니다.', '원인', 'AT 명령이 응답을 기다리는 blocking 방식이라 그동안 메인 루프가 멈춥니다.', '해결', '재연결 함수는 구현해 두되 메인 루프의 호출을 주석 처리해 터치 반응성을 우선했습니다. 비차단 구조는 후속 과제입니다.'],
    ['04', '시간 기준이 주석의 절반', '레지스터 값에서 다시 계산한 tick 길이', 'code', '현상', 'Timer0 주석은 "/64 → 1 ms"인데 esp01s.c의 주석은 0.5 ms 단위를 전제하고 있어 서로 달랐습니다.', '원인', 'TCCR0 = WGM01 | CS01 | CS00에서 ATmega128A의 CS02:0 = 011은 /32입니다(Timer1의 011이 /64라서 혼동하기 쉬움).', '해결', '(249+1) × 32 / 16 MHz = 0.5 ms로 모든 tick 임계값의 실제 시간을 다시 계산했습니다. 실측은 하지 않았습니다.']
  ];
  const pr = $('probs'); if (!pr) return;
  pr.innerHTML = P.map((p, i) => `<details class="prob"${i === 0 ? ' open' : ''}><summary><span class="n">${p[0]}</span><b>${p[1]}</b><span class="s">${p[2]} <em class="ev k-${p[3]}">${p[3] === 'rec' ? '기록' : '코드 재현'}</em></span></summary><div class="in"><div><h4>${p[4]}</h4>${p[5]}</div><div><h4>${p[6]}</h4>${p[7]}</div><div><h4>${p[8]}</h4>${p[9]}</div></div></details>`).join('');
  const V = [['LCD 얼굴·KIOSK 표시', 'ok', '하드웨어 시연 기록'], ['터치 좌표 → 버튼 동작', 'ok', '하드웨어 시연 기록'], ['서보 ON/OFF · 자동 중앙 복귀', 'ok', '영상 기록(복귀 시간은 측정 안 함)'], ['ESP-01S Wi-Fi · TCP 연결과 명령 수신', 'ok', '영상 기록'], ['PC GUI ↔ 로봇 ACK/STATE 동기화', 'part', '대표 PC 명령(조명 ON/OFF, 기본 표정)의 ACK/STATE 응답은 시연 영상으로 확인. 7종 표정 전체, 모든 GUI 버튼 조합, 설정 토글, 장시간 동작은 전수 검증하지 않음'], ['UART1 수신 링 버퍼 · +IPD 프레임 큐', 'part', '소스에만 구현, 실물 검증 전'], ['자동 TCP 재연결', 'part', '구현됨 · 호출 비활성'], ['펌웨어 전체 빌드(avr-gcc)', 'off', '확인되지 않음'], ['Timer0 주기 · 서보 복귀 시간 실측', 'off', '측정하지 않음(이론 0.5 ms)'], ['전송 지연 · 처리량', 'off', '측정하지 않음']];
  const L = { ok: '확인', part: '부분', off: '미확인' };
  document.querySelector('#vt tbody').innerHTML = V.map(v => `<tr><td>${v[0]}</td><td><span class="st ${v[1]}">${L[v[1]]}</span> ${v[2]}</td></tr>`).join('');
})();

/* ---------- 공통: 라이트박스 · 메뉴 · 인쇄 · 영상 ---------- */
(function ui() {
  const lb = $('lb'), img = $('lbImg'), capEl = $('lbCap');
  const close = () => { lb.classList.remove('on'); img.removeAttribute('src'); };
  document.querySelectorAll('.zoomable').forEach(i => { i.tabIndex = 0; const open = () => { img.src = i.currentSrc || i.src; img.alt = i.alt; capEl.textContent = i.alt; lb.classList.add('on'); $('lbX').focus(); }; i.onclick = open; i.onkeydown = e => { if (e.key === 'Enter') open(); }; });
  $('lbX').onclick = close; lb.onclick = e => { if (e.target === lb) close(); }; addEventListener('keydown', e => { if (e.key === 'Escape') { close(); document.querySelector('.menu')?.removeAttribute('open'); } });
  document.querySelector('.menu')?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => document.querySelector('.menu').removeAttribute('open')));
  document.addEventListener('click', e => { const m = document.querySelector('.menu'); if (m && !m.contains(e.target)) m.removeAttribute('open'); });
  $('printBtn').onclick = () => print();
  addEventListener('beforeprint', () => document.querySelectorAll('details').forEach(d => { d.dataset.was = d.open; d.open = true; }));
  addEventListener('afterprint', () => document.querySelectorAll('details[data-was]').forEach(d => { if (d.dataset.was !== 'true') d.open = false; }));
  /* 화면 밖 영상은 멈춰 CPU를 아낍니다 */
  document.querySelectorAll('video[autoplay]').forEach(v => { if (REDUCED) { v.pause(); v.removeAttribute('autoplay'); v.controls = true; return; } visible(v, on => on ? v.play().catch(() => {}) : v.pause()); });
  if (/[?&]debug\b/.test(location.search)) { const o = document.createElement('div'); o.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:99;background:#000c;color:#0f0;font:12px monospace;padding:4px 8px'; document.body.appendChild(o); let n = 0, t0 = performance.now(); (function f(t) { n++; if (t - t0 >= 1000) { o.textContent = n + ' fps'; window.__fps = n; n = 0; t0 = t; } requestAnimationFrame(f); })(t0); }
})();
})();
