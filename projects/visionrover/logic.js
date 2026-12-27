/* VisionRover 쇼케이스 — 원본 코드의 규칙을 그대로 옮긴 순수 계산부.
   protocol.py / protocol.c / arm_ik.py / move.c / main.c(MotorTask·ServoTask) / drive_fsm.c */
(function (root) {
'use strict';
const VR = {};

/* ---------- protocol.py ---------- */
VR.GEARS = ['P', 'R', 'N', 'D'];
VR.CMD = { DRIVE: 1, ARM: 2, PING: 4, ESTOP: 5, PONG: 0x84 };
VR.SERVO_LIMITS = { 1: [500, 2500], 2: [500, 2300], 3: [500, 1500], 4: [1250, 2000] };
VR.SERVO_NAME = { 1: 'S1 BASE', 2: 'S2 SHOULDER', 3: 'S3 ELBOW', 4: 'S4 GRIPPER' };
VR.crc16 = function (bytes) {
  let crc = 0xFFFF;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = (crc & 0x8000) ? (((crc << 1) ^ 0x1021) & 0xFFFF) : ((crc << 1) & 0xFFFF);
  }
  return crc;
};
VR.packet = function (kind, seq, payload) {
  payload = payload || [];
  const body = [kind, payload.length, seq & 255].concat(payload);
  const c = VR.crc16(body);
  return [0xAA, 0x55].concat(body, [c & 255, c >> 8]);
};
const u16 = v => [v & 255, (v >> 8) & 255];
VR.drive = (seq, gear, throttle, brake, steering) =>
  VR.packet(VR.CMD.DRIVE, seq, [0, gear].concat(u16(throttle), u16(brake), u16(steering & 0xFFFF)));
VR.arm = (seq, servo, pulse) => VR.packet(VR.CMD.ARM, seq, [servo].concat(u16(pulse)));
VR.hex = bytes => bytes.map(b => b.toString(16).padStart(2, '0')).join(' ');

/* ---------- protocol.c 파서 (STM32) : 바이트마다 상태를 기록 ---------- */
VR.PSTATES = ['HEADER1', 'HEADER2', 'TYPE', 'LENGTH', 'SEQUENCE', 'PAYLOAD', 'CRC_LOW', 'CRC_HIGH'];
VR.parse = function (bytes) {
  let st = 0, pkt = { payload: [] }, idx = 0, packets = [];
  const trace = [];
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    trace.push(st);
    switch (st) {
      case 0: if (b === 0xAA) st = 1; break;
      case 1: if (b === 0x55) st = 2; else if (b !== 0xAA) st = 0; break;
      case 2: pkt = { type: b, payload: [] }; st = 3; break;
      case 3: if (b > 32) { st = 0; break; } pkt.length = b; idx = 0; st = 4; break;
      case 4: pkt.seq = b; st = pkt.length === 0 ? 6 : 5; break;
      case 5: pkt.payload.push(b); idx++; if (idx >= pkt.length) st = 6; break;
      case 6: pkt.crc = b; st = 7; break;
      case 7: {
        pkt.crc |= b << 8;
        const calc = VR.crc16([pkt.type, pkt.length, pkt.seq].concat(pkt.payload));
        pkt.calc = calc; pkt.ok = calc === pkt.crc;
        packets.push(pkt); st = 0; break;
      }
    }
  }
  return { packets, trace, end: st };
};

/* ---------- main.c HandleDrivePacket / HandleArmServoPacket 검증 ---------- */
VR.validate = function (pkt) {
  const p = pkt.payload;
  if (pkt.type === VR.CMD.DRIVE) {
    if (pkt.length !== 8) return [false, 'LEN이 8이 아님'];
    if (p[0] !== 0) return [false, 'mode 바이트가 0이 아님'];
    const gear = p[1], th = p[2] | (p[3] << 8), br = p[4] | (p[5] << 8);
    let st = p[6] | (p[7] << 8); if (st > 32767) st -= 65536;
    if (gear > 3) return [false, `기어 ${gear} > 3`];
    if (th > 1000 || br > 1000) return [false, `스로틀/브레이크 ${Math.max(th, br)} > 1000`];
    if (st < -100 || st > 100) return [false, `조향 ${st} 이 ±100 밖`];
    return [true, `driveQueue에 적재: 기어 ${VR.GEARS[gear]}, 스로틀 ${th}, 브레이크 ${br}, 조향 ${st}`];
  }
  if (pkt.type === VR.CMD.ARM) {
    if (pkt.length !== 3) return [false, 'LEN이 3이 아님'];
    const id = p[0], pu = p[1] | (p[2] << 8);
    if (id < 1 || id > 4) return [false, `서보 ID ${id} 가 1~4 밖`];
    const [lo, hi] = VR.SERVO_LIMITS[id];
    if (pu < lo || pu > hi) return [false, `${VR.SERVO_NAME[id]} ${pu} µs 가 ${lo}~${hi} 밖 — 보정하지 않고 거부`];
    return [true, `servoQueue에 적재 (HEARTBEAT 유효할 때): ${VR.SERVO_NAME[id]} → ${pu} µs`];
  }
  if (pkt.type === VR.CMD.PING) return pkt.length === 0 ? [true, 'PONG을 같은 SEQ로 즉시 회신'] : [false, 'LEN이 0이 아님'];
  if (pkt.type === VR.CMD.ESTOP) return pkt.length === 0 ? [true, 'E-STOP 래치 — MCU 리셋 전까지 해제 불가'] : [false, 'LEN이 0이 아님'];
  if (pkt.type === VR.CMD.PONG) return [true, 'STM32가 보내는 응답 — ESP32가 이것만 TCP로 되돌려 보냄'];
  return [false, '알 수 없는 TYPE — 무시'];
};

/* ---------- arm_ik.py ---------- */
const L1 = 130, L2 = 120;
VR.L1 = L1; VR.L2 = L2;
VR.ELBOW_CAL = [[500, 70], [1000, 120], [1500, 165]];
VR.IK_S2 = [500, 2300]; VR.IK_S3 = [500, 1500];
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
VR.interp = function (value, points) {
  const eps = 1e-8;
  if (Math.abs(value - points[0][0]) <= eps) value = points[0][0];
  if (Math.abs(value - points[points.length - 1][0]) <= eps) value = points[points.length - 1][0];
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i], [x1, y1] = points[i + 1];
    if (x0 <= value && value <= x1) return y0 + (value - x0) * (y1 - y0) / (x1 - x0);
  }
  throw new Error('Outside calibrated range');
};
VR.angles = (p2, p3) => [230 - 0.1 * p2, -VR.interp(p3, VR.ELBOW_CAL)];
VR.forward = function (p2, p3) {
  const [A, B] = VR.angles(p2, p3), a = rad(A), b = rad(B);
  const ex = L1 * Math.cos(a), ey = L1 * Math.sin(a);
  return { elbow: [ex, ey], tip: [ex + L2 * Math.cos(a + b), ey + L2 * Math.sin(a + b)] };
};
const pyRound = x => { const r = Math.round(x); return (Math.abs(x % 1) === 0.5 && r % 2 !== 0) ? r - 1 : r; }; // Python round(): 짝수 쪽 반올림
VR.inverse = function (x, y) {
  if (!isFinite(x) || !isFinite(y)) return null;
  const c = (x * x + y * y - L1 * L1 - L2 * L2) / (2 * L1 * L2);
  if (!(c >= -1 && c <= 1)) return null;
  const b = -Math.acos(c);
  let a = Math.atan2(y, x) - Math.atan2(L2 * Math.sin(b), L1 + L2 * Math.cos(b));
  a = deg(a) % 360; if (a < 0) a += 360;
  if (Math.abs(a - 360) < 1e-8) a = 0;
  const bend = -deg(b), p2 = (230 - a) * 10;
  let p3;
  try { p3 = VR.interp(bend, VR.ELBOW_CAL.map(([pu, an]) => [an, pu])); } catch (e) { return null; }
  const eps = 1e-8;
  if (!(VR.IK_S2[0] - eps <= p2 && p2 <= VR.IK_S2[1] + eps && VR.IK_S3[0] - eps <= p3 && p3 <= VR.IK_S3[1] + eps)) return null;
  return [pyRound(p2), pyRound(p3), a, bend];
};
VR.pulseStep = (cur, tgt, max = 80) => cur + Math.max(-max, Math.min(max, tgt - cur));

/* ---------- move.c Motor_SetDrive ---------- */
VR.diff = function (throttle, steering) {
  throttle = Math.min(1000, throttle); steering = Math.max(-100, Math.min(100, steering));
  const MIN = 410; let left = throttle, right = throttle;
  const amount = Math.abs(steering);
  if (amount === 100) { if (steering < 0) left = 0; else right = 0; }
  else if (amount > 0) {
    let inner = throttle;
    if (throttle > MIN) inner = throttle - Math.trunc((throttle - MIN) * amount / 100);
    if (steering < 0) left = inner; else right = inner;
  }
  return { left, right };
};

/* ---------- main.c MotorRamp_Update (10 ms) ---------- */
VR.RAMP = { START: 700, UP: 8, DOWN: 15 };
VR.rampNext = function (cur, target) {
  if (cur < target) {
    if (cur === 0 && target >= VR.RAMP.START) return VR.RAMP.START;
    return (target - cur > VR.RAMP.UP) ? cur + VR.RAMP.UP : target;
  }
  if (cur > target) {
    if (target === 0 && cur <= VR.RAMP.START) return 0;
    return (cur - target > VR.RAMP.DOWN) ? cur - VR.RAMP.DOWN : target;
  }
  return cur;
};

/* ---------- MotorTask / ServoTask / DriveFSM 전체 (main.c, drive_fsm.c) ---------- */
VR.Rover = class {
  constructor() { this.reset(); }
  reset() {
    this.now = 0; this.last = 0; this.estop = false; this.interlock = true; this.armLinkOk = false;
    this.fsmGear = 0; this.fsmTarget = 0; this.shifting = false; this.shiftStart = 0;
    this.rampCur = 0; this.rampTarget = 0; this.rampSteer = 0; this.rampGear = 0;
    this.motor = 0; this.flags = 0; this.q = null; this.events = [];
    this.servoCur = 750; this.servoTgt = 750; this.armCancel = false; this.servoQ = [];
    this.log = [];
  }
  ev(t) { this.events.push({ t: this.now, k: t }); this.log.push(t); }
  _stop() { this.motor = 0; }
  _rampReset() { this.rampCur = 0; this.rampTarget = 0; this.rampSteer = 0; this.rampGear = 0; }
  _armLost() { this.armLinkOk = false; this.armCancel = true; }
  _setGear(g) {
    if (g === 0 || g === 2) { this._stop(); this.fsmGear = g; this.fsmTarget = g; this.shifting = false; return; }
    if (!this.shifting && this.fsmGear === g) return;
    if (this.shifting && this.fsmTarget === g) return;
    this._stop(); this.fsmTarget = g; this.shiftStart = this.now; this.shifting = true;
  }
  _fsmUpdate() { if (this.shifting && this.now - this.shiftStart >= 500) { this.fsmGear = this.fsmTarget; this.shifting = false; } }
  _apply(c) {
    if (this.estop) { this._rampReset(); this._stop(); return; }
    if (this.interlock) {
      if (c.throttle === 0 && c.brake === 0) { this.interlock = false; this.ev('인터락 해제'); }
      else { this._rampReset(); this._stop(); return; }
    }
    if (c.gear !== this.rampGear) { this._rampReset(); this._stop(); this._setGear(c.gear); this.rampGear = c.gear; }
    if (c.gear === 0 || c.gear === 2 || c.brake > 0) { this._rampReset(); this.rampGear = c.gear; this._stop(); return; }
    this.rampTarget = c.throttle; this.rampSteer = c.steering;
  }
  _rampUpdate() {
    if (this.rampGear !== 3 && this.rampGear !== 1) { this.rampCur = 0; this._stop(); return; }
    if (this.fsmGear !== this.rampGear) { this.rampCur = 0; this._stop(); return; }
    this.rampCur = VR.rampNext(this.rampCur, this.rampTarget);
    if (this.rampCur === 0 || this.shifting) this._stop(); else this.motor = this.rampCur;
  }
  /* GUI가 보낸 프레임이 CommTask를 거쳐 driveQueue(1칸)에 들어감 */
  putDrive(c) { this.q = c; }
  uartError() { this.flags |= 2; }
  eStop() { this.flags |= 1; }
  /* MotorTask 한 번(10 ms) */
  motorStep() {
    this.now += 10;
    const fl = this.flags;
    if (fl & 1) { this.estop = true; this.interlock = true; this.ev('E-STOP 래치'); }
    if (fl & 2) { this.interlock = true; this.ev('UART 오류'); }
    if (fl & 3) {
      this._armLost(); this._rampReset(); this._setGear(0); this._stop(); this.q = null; this.flags = 0;
      this._servoStep(); return;
    }
    if (this.estop) { this._rampReset(); this._stop(); this._servoStep(); return; }
    this._fsmUpdate();
    if (this.q) { const c = this.q; this.q = null; this.last = this.now; this.armLinkOk = true; this._apply(c); }
    if (this.now - this.last >= 500) {
      if (!this.interlock || this.armLinkOk) this.ev('500 ms 무응답 → 정지');
      this.interlock = true;
      if (this.armLinkOk) this._armLost();
      this._rampReset(); this._setGear(0); this._stop(); this._servoStep(); return;
    }
    if (this.interlock) { this._rampReset(); this._stop(); this._servoStep(); return; }
    this._rampUpdate();
    this._servoStep();
  }
  /* servoQueue → ServoTask (같은 10 ms) */
  putServo(us) { if (this.estop || !this.armLinkOk) { this.ev('팔 명령 거부(링크 없음)'); return false; } this.servoQ.push(us); return true; }
  _servoStep() {
    if (this.armCancel) { this.armCancel = false; this.servoQ.length = 0; this.servoTgt = this.servoCur; }
    let n = 0;
    while (n < 8 && this.servoQ.length) { n++; const v = this.servoQ.shift(); if (!this.estop && this.armLinkOk) this.servoTgt = v; }
    if (this.estop || !this.armLinkOk) this.servoTgt = this.servoCur;
    const step = 10;
    if (this.servoCur < this.servoTgt) this.servoCur = Math.min(this.servoTgt, this.servoCur + step);
    else if (this.servoCur > this.servoTgt) this.servoCur = Math.max(this.servoTgt, this.servoCur - step);
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = VR; else root.VR = VR;
})(typeof window !== 'undefined' ? window : globalThis);
