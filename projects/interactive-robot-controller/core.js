/* Interactive Robot Controller showcase — 순수 계산부 (DOM 없음, node로 시험 가능).
   모든 규칙은 펌웨어 소스(app/*.c, driver/*.c)의 값과 순서를 그대로 옮긴 것입니다.
   어떤 값이 어느 파일에서 왔는지는 각 블록 위 주석에 적었습니다. */
(function (g) {
'use strict';
const C = {};

/* ---------- RGB565 (driver/ili9341.h, app/robot_face.c, app/kiosk_ui.c) ---------- */
C.rgb565 = v => {
  const r = (v >> 11) & 31, gg = (v >> 5) & 63, b = v & 31;
  const R = (r << 3) | (r >> 2), G = (gg << 2) | (gg >> 4), B = (b << 3) | (b >> 2);
  return '#' + [R, G, B].map(n => n.toString(16).padStart(2, '0')).join('');
};
C.W = 240; C.H = 320;
C.FACE = { BG: 0x0841, CYAN: 0x07FF, WHITE: 0xFFFF, PINK: 0xF81F, RED: 0xF800, YELLOW: 0xFFE0, BLUE: 0x001F };
C.UI = { BLACK: 0, GREEN: 0x07E0, RED: 0xF800, BLUE: 0x001F, WHITE: 0xFFFF, YELLOW: 0xFFE0, GRAY: 0x8410 };

/* ---------- 그리기 기록기: ili9341FillRect/FillCircle/FillRoundRect와 같은 규칙 ---------- */
class Gfx {
  constructor() { this.ops = []; this.px = 0; this.calls = 0; }
  fillRect(x, y, w, h, c) {            // driver/ili9341.c 의 클리핑 순서 그대로
    if (x < 0) { w += x; x = 0; }
    if (y < 0) { h += y; y = 0; }
    if (x >= C.W || y >= C.H) return;
    if (x + w > C.W) w = C.W - x;
    if (y + h > C.H) h = C.H - y;
    if (w <= 0 || h <= 0) return;
    this.ops.push([x, y, w, h, c]); this.px += w * h; this.calls++;
  }
  fillScreen(c) { this.fillRect(0, 0, C.W, C.H, c); }
  fillCircle(cx, cy, r, c) {
    for (let y = -r; y <= r; y++) {
      let x = r;
      while (x * x + y * y > r * r) x--;
      this.fillRect(cx - x, cy + y, x * 2 + 1, 1, c);
    }
  }
  fillRoundRect(x, y, w, h, c) {       // 반지름 = h/2 (정수 나눗셈)
    const r = Math.trunc(h / 2);
    this.fillRect(x + r, y, w - r * 2, h, c);
    this.fillCircle(x + r, y + r, r, c);
    this.fillCircle(x + w - r - 1, y + r, r, c);
  }
  thickLine(x0, y0, x1, y1, c) {       // app/robot_face.c drawThickLine (Bresenham, 5×5 점)
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.fillRect(x0 - 2, y0 - 2, 5, 5, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
}
C.Gfx = Gfx;

/* ---------- 5×7 글꼴 (app/kiosk_ui.c font5x7, A–Z만) ---------- */
const F57 = [[0x0E,0x11,0x11,0x1F,0x11,0x11,0x11],[0x1E,0x11,0x11,0x1E,0x11,0x11,0x1E],[0x0F,0x10,0x10,0x10,0x10,0x10,0x0F],[0x1E,0x11,0x11,0x11,0x11,0x11,0x1E],[0x1F,0x10,0x10,0x1E,0x10,0x10,0x1F],[0x1F,0x10,0x10,0x1E,0x10,0x10,0x10],[0x0F,0x10,0x10,0x17,0x11,0x11,0x0F],[0x11,0x11,0x11,0x1F,0x11,0x11,0x11],[0x1F,0x04,0x04,0x04,0x04,0x04,0x1F],[0x07,0x02,0x02,0x02,0x12,0x12,0x0C],[0x11,0x12,0x14,0x18,0x14,0x12,0x11],[0x10,0x10,0x10,0x10,0x10,0x10,0x1F],[0x11,0x1B,0x15,0x15,0x11,0x11,0x11],[0x11,0x19,0x15,0x13,0x11,0x11,0x11],[0x0E,0x11,0x11,0x11,0x11,0x11,0x0E],[0x1E,0x11,0x11,0x1E,0x10,0x10,0x10],[0x0E,0x11,0x11,0x11,0x15,0x12,0x0D],[0x1E,0x11,0x11,0x1E,0x14,0x12,0x11],[0x0F,0x10,0x10,0x0E,0x01,0x01,0x1E],[0x1F,0x04,0x04,0x04,0x04,0x04,0x04],[0x11,0x11,0x11,0x11,0x11,0x11,0x0E],[0x11,0x11,0x11,0x11,0x11,0x0A,0x04],[0x11,0x11,0x11,0x15,0x15,0x1B,0x11],[0x11,0x11,0x0A,0x04,0x0A,0x11,0x11],[0x11,0x11,0x0A,0x04,0x04,0x04,0x04],[0x1F,0x01,0x02,0x04,0x08,0x10,0x1F]];
function drawChar(gf, x, y, ch, s, c) {
  if (ch === ' ' || ch < 'A' || ch > 'Z') return;
  const gl = F57[ch.charCodeAt(0) - 65];
  for (let r = 0; r < 7; r++) for (let q = 0; q < 5; q++) if (gl[r] & (1 << (4 - q))) gf.fillRect(x + q * s, y + r * s, s, s, c);
}
function drawTextCentered(gf, rx, ry, rw, rh, text, s, c) {
  const len = text.length, cw = 5 * s, sp = s;
  const tw = len === 0 ? 0 : len * (cw + sp) - sp, th = 7 * s;
  let sx = rx, sy = ry;
  if (rw > tw) sx += Math.trunc((rw - tw) / 2);
  if (rh > th) sy += Math.trunc((rh - th) / 2);
  for (let i = 0; i < len; i++) drawChar(gf, sx + i * (cw + sp), sy, text[i], s, c);
}
C.drawTextCentered = drawTextCentered;

/* ---------- 로봇 표정 (app/robot_face.c) ---------- */
const FC = C.FACE;
const LEX = 72, REX = 168, EY = 112, MX = 120, MY = 205;
const EXPR = ['IDLE', 'HAPPY', 'SAD', 'ANGRY', 'SURPRISED', 'SLEEPY', 'LOVE'];
C.EXPR = EXPR;
function openEyeOff(gf, cx, cy, off) {
  gf.fillRoundRect(cx - 22, cy - 28, 44, 56, FC.CYAN);
  gf.fillRoundRect(cx - 9 + off, cy - 17, 18, 34, FC.BG);
  gf.fillCircle(cx - 5 + off, cy - 9, 4, FC.WHITE);
}
const openEye = (gf, cx, cy) => openEyeOff(gf, cx, cy, 0);
const closedEye = (gf, cx, cy) => gf.fillRoundRect(cx - 24, cy - 3, 48, 7, FC.CYAN);
function happyEye(gf, cx, cy) { gf.thickLine(cx - 24, cy + 8, cx, cy - 8, FC.CYAN); gf.thickLine(cx, cy - 8, cx + 24, cy + 8, FC.CYAN); }
function heart(gf, cx, cy) {
  gf.fillCircle(cx - 10, cy - 6, 13, FC.PINK); gf.fillCircle(cx + 10, cy - 6, 13, FC.PINK);
  for (let row = 0; row < 22; row++) { const hw = 22 - row; gf.fillRect(cx - hw, cy + row - 2, hw * 2, 2, FC.PINK); }
}
const neutralMouth = gf => gf.fillRoundRect(MX - 32, MY, 64, 8, FC.CYAN);
function smile(gf) {
  gf.thickLine(MX - 42, MY - 6, MX - 24, MY + 11, FC.CYAN); gf.thickLine(MX - 24, MY + 11, MX, MY + 18, FC.CYAN);
  gf.thickLine(MX, MY + 18, MX + 24, MY + 11, FC.CYAN); gf.thickLine(MX + 24, MY + 11, MX + 42, MY - 6, FC.CYAN);
}
function frown(gf) {
  gf.thickLine(MX - 40, MY + 17, MX - 22, MY, FC.CYAN); gf.thickLine(MX - 22, MY, MX, MY - 7, FC.CYAN);
  gf.thickLine(MX, MY - 7, MX + 22, MY, FC.CYAN); gf.thickLine(MX + 22, MY, MX + 40, MY + 17, FC.CYAN);
}
const DRAW = {
  IDLE(gf) { openEye(gf, LEX, EY); openEye(gf, REX, EY); neutralMouth(gf); },
  HAPPY(gf) { happyEye(gf, LEX, EY); happyEye(gf, REX, EY); gf.fillCircle(42, 163, 9, FC.PINK); gf.fillCircle(198, 163, 9, FC.PINK); smile(gf); },
  SAD(gf) {
    openEye(gf, LEX, EY + 4); openEye(gf, REX, EY + 4);
    gf.thickLine(47, 78, 94, 92, FC.CYAN); gf.thickLine(146, 92, 193, 78, FC.CYAN);
    gf.fillCircle(94, 154, 6, FC.BLUE); gf.fillRoundRect(90, 154, 8, 18, FC.BLUE); frown(gf);
  },
  ANGRY(gf) {
    gf.fillRoundRect(45, 105, 52, 22, FC.RED); gf.fillRoundRect(143, 105, 52, 22, FC.RED);
    gf.thickLine(45, 79, 96, 98, FC.RED); gf.thickLine(144, 98, 195, 79, FC.RED);
    gf.fillRoundRect(82, 203, 76, 10, FC.RED);
  },
  SURPRISED(gf) {
    gf.fillCircle(LEX, EY, 29, FC.CYAN); gf.fillCircle(REX, EY, 29, FC.CYAN);
    gf.fillCircle(LEX, EY, 13, FC.BG); gf.fillCircle(REX, EY, 13, FC.BG);
    gf.fillCircle(MX, MY + 2, 25, FC.CYAN); gf.fillCircle(MX, MY + 2, 14, FC.BG);
  },
  SLEEPY(gf) {
    closedEye(gf, LEX, EY); closedEye(gf, REX, EY); gf.fillRoundRect(MX - 18, MY, 36, 7, FC.CYAN);
    gf.thickLine(174, 165, 205, 165, FC.YELLOW); gf.thickLine(205, 165, 174, 193, FC.YELLOW); gf.thickLine(174, 193, 205, 193, FC.YELLOW);
  },
  LOVE(gf) { heart(gf, LEX, EY); heart(gf, REX, EY); smile(gf); gf.fillCircle(39, 165, 9, FC.PINK); gf.fillCircle(201, 165, 9, FC.PINK); }
};
C.faceOps = (name, full) => {            // renderExpression(fullClear)
  const gf = new Gfx();
  if (full) gf.fillScreen(FC.BG); else gf.fillRect(24, 60, 192, 190, FC.BG);
  DRAW[name](gf); return gf;
};
C.blinkOps = () => { const gf = new Gfx(); gf.fillRect(30, 70, 180, 92, FC.BG); closedEye(gf, LEX, EY); closedEye(gf, REX, EY); return gf; };
C.glanceOps = dir => {
  const off = dir > 0 ? 6 : -6, gf = new Gfx();
  gf.fillRect(30, 70, 180, 92, FC.BG); openEyeOff(gf, LEX, EY, off); openEyeOff(gf, REX, EY, off); return gf;
};

/* ---------- KIOSK / SETTINGS 화면 (app/kiosk_ui.c) ---------- */
const BTN = { X: 20, W: 200, H: 52, ON: 18, OFF: 86, SET: 154, BACK: 236, S_X: 20, S_W: 200, S_H: 52, S_BLINK: 55, S_IDLE: 125, S_BACK: 250 };
C.BTN = BTN;
function button(gf, y, h, color, text, s) {
  gf.fillRoundRect(BTN.X, y, BTN.W, h, color);
  drawTextCentered(gf, BTN.X, y, BTN.W, h, text, s, C.UI.WHITE);
}
C.kioskOps = () => {
  const gf = new Gfx(); gf.fillScreen(C.UI.BLACK);
  button(gf, BTN.ON, BTN.H, C.UI.GREEN, 'ON', 3); button(gf, BTN.OFF, BTN.H, C.UI.RED, 'OFF', 3);
  button(gf, BTN.SET, BTN.H, C.UI.YELLOW, 'SETTINGS', 2); button(gf, BTN.BACK, BTN.H, C.UI.BLUE, 'BACK', 3);
  return gf;
};
C.settingsOps = (blink, idle, wifi, tcp) => {
  const gf = new Gfx(); gf.fillScreen(C.UI.BLACK);
  drawTextCentered(gf, 0, 8, 240, 30, 'SETTINGS', 2, C.UI.WHITE);
  button(gf, BTN.S_BLINK, BTN.S_H, blink ? C.UI.GREEN : C.UI.RED, blink ? 'BLINK ON' : 'BLINK OFF', 2);
  button(gf, BTN.S_IDLE, BTN.S_H, idle ? C.UI.GREEN : C.UI.RED, idle ? 'IDLE ANIM ON' : 'IDLE ANIM OFF', 2);
  drawTextCentered(gf, 0, 195, 240, 20, wifi ? 'WIFI ON' : 'WIFI OFF', 2, wifi ? C.UI.GREEN : C.UI.RED);
  drawTextCentered(gf, 0, 220, 240, 20, tcp ? 'TCP ON' : 'TCP OFF', 2, tcp ? C.UI.GREEN : C.UI.RED);
  button(gf, BTN.S_BACK, BTN.S_H, C.UI.BLUE, 'BACK', 3);
  return gf;
};
const inside = (x, y, rx, ry, rw, rh) => x >= rx && x < rx + rw && y >= ry && y < ry + rh;
C.inside = inside;

/* ---------- XPT2046 터치 (driver/xpt2046.c) ---------- */
C.TOUCH = { XL: 3500, XR: 500, YT: 3650, YB: 350, CMD_X: 0xD0, CMD_Y: 0x90, VALID_MIN: 100, VALID_MAX: 4000, NEED: 5, MAX_TRY: 15 };
C.median5 = a => [...a].sort((p, q) => p - q)[2];     // 원본은 선택 정렬 후 values[2]
C.calib = (rawX, rawY) => {
  const T = C.TOUCH;
  let x = Math.trunc(((T.XL - rawX) * 239) / (T.XL - T.XR));   // int32 나눗셈은 0쪽으로 버림
  let y = Math.trunc(((T.YT - rawY) * 319) / (T.YT - T.YB));
  x = Math.max(0, Math.min(239, x)); y = Math.max(0, Math.min(319, y));
  return { x, y };
};
C.invCalib = (x, y) => ({ x: Math.round(C.TOUCH.XL - (x * (C.TOUCH.XL - C.TOUCH.XR)) / 239), y: Math.round(C.TOUCH.YT - (y * (C.TOUCH.YT - C.TOUCH.YB)) / 319) });
C.validRaw = (x, y) => !(x <= 100 || x >= 4000 || y <= 100 || y >= 4000);
/* 12비트 값 ← 16비트 수신(상위 바이트, 하위 바이트): ((hi<<8)|lo) >> 3 */
C.adc12 = (hi, lo) => ((hi << 8) | lo) >> 3;
C.adcBytes = v12 => { const w = (v12 << 3) & 0xFFFF; return { hi: w >> 8, lo: w & 0xFF }; };

/* ---------- 서보 PWM (driver/servo.c) ---------- */
C.SERVO = { MIN: 250, CENTER: 375, MAX: 500, TOP: 4999, TICK_US: 4, PRESCALE: 64, F_CPU: 16e6 };
C.servoOcr = angle => { angle = Math.max(0, Math.min(180, angle)); return 250 + Math.trunc((angle * 250) / 180); };
C.pulseUs = ocr => ocr * 4;
C.periodUs = () => (C.SERVO.TOP + 1) * 4;
C.freqHz = () => C.SERVO.F_CPU / C.SERVO.PRESCALE / (C.SERVO.TOP + 1);

/* ---------- 시스템 tick (driver/system_tick.c) ----------
   OCR0=249, TCCR0=WGM01|CS01|CS00. ATmega128A Timer0에서 CS02:0=011 은 /32.
   → 인터럽트 주기 = (249+1)×32/16 MHz = 0.5 ms (주석은 /64, 1 ms라고 적혀 있음). */
C.TICK_MS = (249 + 1) * 32 / 16000;
C.TICK_THRESH = [
  ['서보 중앙 복귀', 500, 'light_control.c'], ['터치 뗌 디바운스', 40, 'app.c'],
  ['눈 깜빡임 간격', 5000, 'robot_face.c'], ['눈 깜빡임 길이', 150, 'robot_face.c'],
  ['눈동자 이동 간격', 7000, 'robot_face.c'], ['눈동자 이동 유지', 650, 'robot_face.c']
];

/* ---------- UART 프레임 (driver/uart.c: 8데이터비트, 패리티 없음, 정지 1비트 = 8N1) ---------- */
C.UART = { UBRR: 16, U2X: 1, F_CPU: 16e6 };
C.uartBaud = () => C.UART.F_CPU / (8 * (C.UART.UBRR + 1));       // U2X=1 일 때 f/(8·(UBRR+1))
C.uartFrame = byte => { const b = [0]; for (let i = 0; i < 8; i++) b.push((byte >> i) & 1); b.push(1); return b; };   // 시작(0) + LSB 먼저 8비트 + 정지(1)

/* ---------- 명령 (app/command.c, 정확 일치 strcmp 14개) ---------- */
C.COMMANDS = ['FACE:IDLE', 'FACE:HAPPY', 'FACE:SAD', 'FACE:ANGRY', 'FACE:SURPRISED', 'FACE:SLEEPY', 'FACE:LOVE', 'LIGHT:OFF', 'LIGHT:CENTER', 'LIGHT:ON', 'SETTING:BLINK:ON', 'SETTING:BLINK:OFF', 'SETTING:IDLE:ON', 'SETTING:IDLE:OFF'];
C.parse = s => (C.COMMANDS.includes(s) ? s : null);

/* ---------- ESP 수신 파서 상태 (driver/esp01s.c: +IPD,<len>:<data>) ---------- */
C.ipdFrame = payload => `+IPD,${payload.length}:${payload}`;
C.ipdStates = frame => {
  const out = []; let st = 'WAIT_PLUS', len = '', cnt = 0, want = 0;
  for (const ch of frame) {
    if (st === 'WAIT_PLUS') { out.push([ch, 'WAIT_PLUS']); if (ch === '+') st = 'WAIT_I'; }
    else if (st === 'WAIT_I') { out.push([ch, 'WAIT_I']); st = 'WAIT_P'; }
    else if (st === 'WAIT_P') { out.push([ch, 'WAIT_P']); st = 'WAIT_D'; }
    else if (st === 'WAIT_D') { out.push([ch, 'WAIT_D']); st = 'WAIT_COMMA'; }
    else if (st === 'WAIT_COMMA') { out.push([ch, 'WAIT_COMMA']); st = 'LENGTH'; }
    else if (st === 'LENGTH') { out.push([ch, 'LENGTH']); if (ch === ':') { want = +len; st = 'DATA'; } else len += ch; }
    else if (st === 'DATA') { out.push([ch, 'DATA']); cnt++; if (cnt >= want) st = 'WAIT_PLUS'; }
  }
  return out;
};

/* ---------- 로봇 상태 + 상태 전송 문자열 (app/app.c appendControllerState) ---------- */
C.stateLines = r => [
  'STATE:FACE:' + r.expr, 'STATE:LIGHT:' + r.lightCmd, 'STATE:BLINK:' + (r.blink ? 'ON' : 'OFF'),
  'STATE:IDLE_ANIM:' + (r.idle ? 'ON' : 'OFF'), 'STATE:WIFI:' + (r.wifi ? 'ON' : 'OFF'), 'STATE:TCP:' + (r.tcp ? 'ON' : 'OFF')
].map(s => s + '\n');
C.ackText = cmd => 'ACK:' + cmd + '\n';

/* ---------- Robot: UI 모드 · 표정 타이머 · Light 상태 기계 · 터치 latch (app/*.c) ---------- */
const LATCH_RELEASE = 40, BLINK_I = 5000, BLINK_T = 150, IDLE_I = 7000, IDLE_H = 650, PRESS_TICKS = 500;
class Robot {
  constructor(opt = {}) {
    this.ui = 'FACE'; this.expr = 'IDLE'; this.faceVisible = true; this.blink = true; this.idle = true;
    this.wifi = opt.wifi !== false; this.tcp = opt.tcp !== false;
    this.tick = 0; this.lightState = 'IDLE'; this.lightCmd = 'UNKNOWN'; this.pressStart = 0; this.ocr = C.SERVO.CENTER;
    this.blinkActive = false; this.lastBlink = 0; this.blinkStart = 0;
    this.idleActive = false; this.lastIdle = 0; this.idleStart = 0; this.dir = 1;
    this.latched = false; this.relStart = 0; this.pending = [];   // pending: 그리기 기록기 목록
    this.log = [];
    this.pending.push(C.faceOps(this.expr, true));
  }
  _servo(angle) { this.ocr = C.servoOcr(angle); this.log.push({ t: this.tick, k: 'servo', ocr: this.ocr, angle }); }
  lightOn() { this._servo(180); this.pressStart = this.tick; this.lightState = 'PRESS_ON'; this.lightCmd = 'ON'; }
  lightOff() { this._servo(0); this.pressStart = this.tick; this.lightState = 'PRESS_OFF'; this.lightCmd = 'OFF'; }
  lightCenter() { this._servo(90); this.lightState = 'IDLE'; }
  setExpr(e) {
    this.expr = e; this.blinkActive = false; this.idleActive = false; this.lastBlink = this.tick; this.lastIdle = this.tick;
    if (this.faceVisible) this.pending.push(C.faceOps(e, false));
  }
  setBlink(on) { this.blink = on; this.blinkActive = false; this.lastBlink = this.tick; if (this.faceVisible) this.pending.push(C.faceOps(this.expr, false)); }
  setIdle(on) { this.idle = on; this.idleActive = false; this.lastIdle = this.tick; if (this.faceVisible && this.expr === 'IDLE') this.pending.push(C.faceOps(this.expr, false)); }
  showFace() { this.ui = 'FACE'; this.faceVisible = true; this.blinkActive = false; this.idleActive = false; this.lastBlink = this.tick; this.lastIdle = this.tick; this.pending.push(C.faceOps(this.expr, true)); }
  _hideFace() { this.faceVisible = false; this.blinkActive = false; this.idleActive = false; }
  showKiosk() { this.ui = 'KIOSK'; this._hideFace(); this.pending.push(C.kioskOps()); }
  showSettings() { this.ui = 'SETTINGS'; this._hideFace(); this.pending.push(C.settingsOps(this.blink, this.idle, this.wifi, this.tcp)); }
  /* kioskUiHandleTouch(x,y) — 결과: 어느 영역이 눌렸는지 */
  handleTouch(x, y) {
    const B = C.BTN;
    if (this.ui === 'FACE') { this.showKiosk(); return { hit: 'FACE', to: 'KIOSK', desc: 'FACE 어디든 누르면 KIOSK로' }; }
    if (this.ui === 'KIOSK') {
      if (inside(x, y, B.X, B.ON, B.W, B.H)) { this.lightOn(); return { hit: 'ON', cmd: 'lightControlOn()', angle: 180 }; }
      if (inside(x, y, B.X, B.OFF, B.W, B.H)) { this.lightOff(); return { hit: 'OFF', cmd: 'lightControlOff()', angle: 0 }; }
      if (inside(x, y, B.X, B.SET, B.W, B.H)) { this.showSettings(); return { hit: 'SETTINGS', to: 'SETTINGS' }; }
      if (inside(x, y, B.X, B.BACK, B.W, B.H)) { this.showFace(); return { hit: 'BACK', to: 'FACE' }; }
      return { hit: '빈 영역' };
    }
    if (inside(x, y, B.S_X, B.S_BLINK, B.S_W, B.S_H)) { this.setBlink(!this.blink); this.showSettings(); return { hit: 'BLINK', toggle: this.blink }; }
    if (inside(x, y, B.S_X, B.S_IDLE, B.S_W, B.S_H)) { this.setIdle(!this.idle); this.showSettings(); return { hit: 'IDLE ANIM', toggle: this.idle }; }
    if (inside(x, y, B.S_X, B.S_BACK, B.S_W, B.S_H)) { this.showKiosk(); return { hit: 'BACK', to: 'KIOSK' }; }
    return { hit: '빈 영역' };
  }
  /* 성공적으로 읽힌 터치 1회. latch 중이면 무시(appMain 의 touchLatched) */
  touch(x, y) {
    if (this.latched) return { ignored: true, hit: 'latch' };
    const r = this.handleTouch(x, y); this.latched = true; this.relStart = 0; r.sent = true; return r;
  }
  release() { if (this.latched && this.relStart === 0) this.relStart = this.tick || 1; }
  /* PC 명령(handleCommand). 반환: ACK 문자열 + 상태 */
  command(s) {
    const c = C.parse(s);
    if (!c) return { ack: 'ACK:ERROR:UNKNOWN\n', lines: [] };
    const [a, b, d] = c.split(':');
    if (a === 'FACE') this.setExpr(b);
    else if (a === 'LIGHT') { if (b === 'ON') this.lightOn(); else if (b === 'OFF') this.lightOff(); else this.lightCenter(); }
    else if (a === 'SETTING') {
      if (b === 'BLINK') this.setBlink(d === 'ON'); else this.setIdle(d === 'ON');
      if (this.ui === 'SETTINGS') this.showSettings();
    }
    return { ack: C.ackText(c), lines: C.stateLines(this) };
  }
  /* appMain 한 바퀴에 해당: tick 을 dt 만큼 진행 */
  advance(dt) {
    for (let i = 0; i < dt; i++) { this.tick++; this._step(); }
  }
  _step() {
    const t = this.tick;
    if (this.lightState !== 'IDLE' && t - this.pressStart >= PRESS_TICKS) this.lightCenter();
    if (this.latched && this.relStart && t - this.relStart >= LATCH_RELEASE) { this.latched = false; this.relStart = 0; }
    if (!this.faceVisible) return;
    if (this.blinkActive) { if (t - this.blinkStart >= BLINK_T) { this.blinkActive = false; this.pending.push(C.faceOps(this.expr, false)); } return; }
    if (this.idleActive) { if (t - this.idleStart >= IDLE_H) { this.idleActive = false; this.lastBlink = t; this.pending.push(C.faceOps(this.expr, false)); } return; }
    if (this.expr !== 'SLEEPY' && this.blink && t - this.lastBlink >= BLINK_I) { this.lastBlink = t; this.blinkStart = t; this.blinkActive = true; this.pending.push(C.blinkOps()); return; }
    if (this.expr === 'IDLE' && this.idle && t - this.lastIdle >= IDLE_I) { this.lastIdle = t; this.idleStart = t; this.idleActive = true; this.pending.push(C.glanceOps(this.dir)); this.dir = -this.dir; }
  }
  drain() { const p = this.pending; this.pending = []; return p; }
}
C.Robot = Robot;

/* ---------- SPI 전송 시간의 이론 하한 (픽셀당 2바이트 × 8클럭, 8 MHz) ---------- */
C.spiMs = px => (px * 2 * 8) / 8e6 * 1000;

g.RC = C;
if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
