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
$('printSum').addEventListener('click', () => { printMode(true); window.print(); });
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

/* 영상 아래 단계 띠: 영상이 재생 중일 때만 한 단계씩 짚음 */
document.querySelectorAll('.chain').forEach(ch => {
  const v = $(ch.dataset.for), li = [...ch.children]; let i = -1;
  if (REDUCED) return;
  setInterval(() => { if (v.paused) { li.forEach(x => x.classList.remove('on')); i = -1; return; } i = (i + 1) % li.length; li.forEach((x, k) => x.classList.toggle('on', k === i)); }, 900);
});

/* ================= S1 명령의 길 · 영상의 길 ================= */
(() => {
  const trk = $('trk1'), caps = [...document.querySelectorAll('#sysCap li')];
  const pkts = $('pkts');
  const P = id => $(id);
  const ctrlPaths = ['pC1', 'pC2', 'pMa', 'pSa'], vidPaths = ['pV1', 'pV2'];
  const ctrlCls = { pC1: 'l', pC2: 'l', pMa: 'l', pSa: 'l' };
  let step = FX ? 0 : 2, cut = 'ok';
  const dots = [];
  const mk = (id, n, cls, rev) => { const path = P(id), len = path.getTotalLength(); for (let i = 0; i < n; i++) { const c = svgEl('circle', { r: 5.5, class: 'pk', fill: cls === 'v' ? '#4cc3ff' : '#b9f23c' }, pkts); dots.push({ c, path, len, off: i / n, rev: rev, cls }); } };
  ctrlPaths.forEach(id => mk(id, 3, 'l', false)); mk('pPong', 2, 'l', true); vidPaths.forEach(id => mk(id, 4, 'v', false));
  const state = () => ({ ctrl: cut !== 'ctrl' && (step === 0 || step === 2), vid: cut !== 'video' && (step === 1 || step === 2) });
  function apply() {
    const s = state();
    ctrlPaths.forEach(id => P(id).style.opacity = s.ctrl ? .9 : .16);
    P('pPong').style.opacity = s.ctrl ? .35 : .08;
    vidPaths.forEach(id => P(id).style.opacity = s.vid ? .9 : .16);
    $('xV').style.opacity = cut === 'video' ? 1 : 0; $('xC').style.opacity = cut === 'ctrl' ? 1 : 0;
    caps.forEach((li, i) => li.classList.toggle('on', FX ? i === step : true));
    dots.forEach(d => d.c.style.opacity = (d.cls === 'v' ? s.vid : s.ctrl) ? 1 : 0);
  }
  const OUT = {
    ok: '<b>정상</b>입니다. 주행 명령은 100 ms마다, 연결 확인은 약 200 ms마다 갑니다. 영상은 따로 계속 들어옵니다.',
    video: '<b>영상이 끊긴 상태</b>입니다. 조종에 쓰는 TCP 9000 연결은 따로라서 살아 있습니다. 다만 2초 넘게 화면이 멈추면 PC가 스스로 정지 명령을 보냅니다. 5초가 지나면 영상에 다시 접속합니다. 접속에 실패하면 1초, 2초, 4초, 8초, 10초로 간격을 늘립니다.',
    ctrl: '<b>조종이 끊긴 상태</b>입니다. ESP32는 450 ms 동안 신호가 없으면 정지 명령을 한 번 보냅니다. STM32는 500 ms가 지나면 모터를 멈춥니다. HTTP 81로 받는 영상은 계속 들어옵니다.'
  };
  document.querySelectorAll('[data-cut]').forEach(b => b.addEventListener('click', () => {
    cut = b.dataset.cut; document.querySelectorAll('[data-cut]').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('cutOut').innerHTML = OUT[cut]; if (FX && cut !== 'ok') step = 2; apply();
  }));
  function onScroll() {
    if (!FX) return;
    const r = trk.getBoundingClientRect(), tot = trk.offsetHeight - innerHeight + 56;
    const p = clamp(-r.top / Math.max(1, tot)), ns = p < .3 ? 0 : p < .62 ? 1 : 2;
    if (ns !== step && cut === 'ok') { step = ns; apply(); } else if (cut !== 'ok') { /* 끊기 실험 중에는 고정 */ }
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll(); apply();
  let raf = 0, vis = false, t0 = performance.now();
  function frame(now) {
    raf = 0; if (!vis) return;
    const t = (now - t0) / 1000;
    dots.forEach(d => {
      let u = ((t * (d.cls === 'v' ? .22 : .4) + d.off) % 1); if (d.rev) u = 1 - u;
      const pt = d.path.getPointAtLength(u * d.len); d.c.setAttribute('cx', pt.x); d.c.setAttribute('cy', pt.y);
    });
    raf = requestAnimationFrame(frame);
  }
  if (REDUCED) { dots.forEach(d => { const pt = d.path.getPointAtLength(d.off * d.len * .9 + d.len * .05); d.c.setAttribute('cx', pt.x); d.c.setAttribute('cy', pt.y); }); }
  else whenVisible($('sysfig'), () => { vis = true; if (!raf) raf = requestAnimationFrame(frame); }, () => { vis = false; });
})();

/* ================= S2 프레임 ================= */
(() => {
  const el = id => $(id);
  let over = {}, sel = 0, frame = [];
  const types = { drive: 1, arm: 2, ping: 4, estop: 5, pong: 0x84 };
  function build() {
    const t = el('fType').value, seq = +el('fSeq').value;
    el('pDrive').hidden = t !== 'drive'; el('pArm').hidden = t !== 'arm';
    el('vSeq').textContent = seq;
    if (t === 'drive') {
      const th = +el('fTh').value, br = +el('fBr').value, st = +el('fSt').value;
      el('vTh').textContent = th; el('vBr').textContent = br; el('vSt').textContent = st;
      return VR.drive(seq, +el('fGear').value, th, br, st);
    }
    if (t === 'arm') { const pu = +el('fPu').value; el('vPu').textContent = pu; return VR.packet(2, seq, [+el('fSv').value, pu & 255, pu >> 8]); }
    return VR.packet(types[t], seq, []);
  }
  const fieldOf = (i, f) => {
    if (i < 2) return 'hdr'; if (i === 2) return 'typ'; if (i === 3) return 'len'; if (i === 4) return 'seq';
    if (i >= f.length - 2) return 'crc'; return 'pay';
  };
  const NM = { hdr: 'HDR', typ: 'TYPE', len: 'LEN', seq: 'SEQ', pay: 'DATA', crc: 'CRC' };
  function render() {
    const orig = build();
    if (orig.length !== frame.length) { over = {}; }
    frame = orig;
    const bytes = frame.map((b, i) => (over[i] !== undefined ? b ^ over[i] : b));
    if (sel >= bytes.length) sel = 0;
    el('fBytes').innerHTML = bytes.map((b, i) => `<button type="button" data-i="${i}" data-f="${fieldOf(i, bytes)}" aria-pressed="${i === sel}" class="${over[i] ? 'bad' : ''}" aria-label="바이트 ${i + 1}, 값 0x${hex2(b)}, ${NM[fieldOf(i, bytes)]}">${hex2(b).toUpperCase()}<small>${NM[fieldOf(i, bytes)]}</small></button>`).join('');
    const res = VR.parse(bytes), pk = res.packets[0];
    const crcOrig = VR.crc16(frame.slice(2, -2));
    el('fCrc').innerHTML = `CRC16 = <b>0x${crcOrig.toString(16).toUpperCase().padStart(4, '0')}</b> (TYPE~PAYLOAD ${frame.length - 4} 바이트, poly 0x1021, init 0xFFFF) → 하위 바이트 ${hex2(crcOrig & 255).toUpperCase()}, 상위 ${hex2(crcOrig >> 8).toUpperCase()} 순으로 전송`;
    const secs = frame.length * 10 / 115200;
    el('fKv').innerHTML = `<dt>프레임 길이</dt><dd>${frame.length} 바이트 (ESP32 버퍼 한도 39)</dd><dt>UART 전송 시간</dt><dd>${(secs * 1000).toFixed(2)} ms (${frame.length}×10 비트 ÷ 115200)</dd><dt>16진</dt><dd style="word-break:break-all">${VR.hex(frame)}</dd>`;
    const v = el('fVerdict');
    if (!pk) { v.className = 'verdict no'; v.innerHTML = '<b>프레임 없음</b> — 헤더·길이가 깨져 파서가 완성된 프레임을 만들지 못합니다. 다음 0xAA 0x55를 다시 기다립니다.'; }
    else if (!pk.ok) { v.className = 'verdict no'; v.innerHTML = `<b>CRC 불일치</b> — 수신 0x${pk.crc.toString(16).padStart(4, '0')} ≠ 계산 0x${pk.calc.toString(16).padStart(4, '0')}. 프레임을 폐기하고 아무 동작도 하지 않습니다.`; }
    else { const [ok, msg] = VR.validate(pk); v.className = 'verdict' + (ok ? '' : ' no'); v.innerHTML = `<b>${ok ? 'CRC 일치 · 수락' : 'CRC 일치 · 값 검증에서 거부'}</b> — ${msg}`; }
    const pi = el('fParser'); const cur = res.trace[sel];
    pi.innerHTML = VR.PSTATES.map((s, i) => `<span class="${i === cur ? 'on' : ''}">${s}</span>`).join('');
    pi.setAttribute('aria-hidden', 'false'); pi.setAttribute('aria-label', `선택한 바이트는 ${VR.PSTATES[cur]} 상태에서 처리됩니다`);
    drawWave(bytes[sel]);
    el('wvT').textContent = `UART 파형 — 바이트 ${sel + 1}: 0x${hex2(bytes[sel]).toUpperCase()}`;
    el('fFlip').innerHTML = Array.from({ length: 8 }, (_, k) => `<button type="button" data-b="${k}" aria-pressed="${!!((over[sel] || 0) & (1 << k))}" title="D${k} 뒤집기">D${k}</button>`).join('') + `<button type="button" data-b="r" title="모두 되돌리기">되돌리기</button>`;
  }
  function drawWave(b) {
    const s = el('wave'); const bw = 48, x0 = 70, yH = 40, yL = 100;
    const bits = [0].concat(Array.from({ length: 8 }, (_, k) => (b >> k) & 1), [1]);   // start, D0..D7(LSB 먼저), stop
    let d = `M${x0 - 36} ${yH}H${x0}`, x = x0, lvl = 1;
    bits.forEach(v => { const y = v ? yH : yL; d += `V${y}H${x + bw}`; x += bw; });
    d += `V${yH}H${x + 36}`;
    let g = '';
    for (let i = 0; i <= 10; i++) g += `<line class="gd" x1="${x0 + i * bw}" x2="${x0 + i * bw}" y1="22" y2="118"/>`;
    const lab = ['START', ...Array.from({ length: 8 }, (_, k) => 'D' + k), 'STOP'];
    let t = lab.map((l, i) => `<text x="${x0 + i * bw + bw / 2}" y="16" text-anchor="middle">${l}</text>`).join('');
    t += bits.map((v, i) => `<text class="bt" x="${x0 + i * bw + bw / 2}" y="${(v ? yH : yL) + (v ? 18 : -8)}" text-anchor="middle">${i === 0 ? '0' : i === 9 ? '1' : v}</text>`).join('');
    t += `<text x="6" y="${yH + 4}">HIGH</text><text x="6" y="${yL + 4}">LOW</text><text x="${x0}" y="140">비트 1개 = 1 ÷ 115200 ≈ 8.68 µs · 바이트 1개 = 10 비트 ≈ 86.8 µs · D0(LSB)가 먼저 나갑니다</text>`;
    s.innerHTML = g + `<path class="ln" d="${d}"/>` + t;
  }
  ['fType', 'fSeq', 'fGear', 'fSt', 'fTh', 'fBr', 'fSv', 'fPu'].forEach(i => el(i).addEventListener('input', () => { over = {}; render(); }));
  el('fSv').addEventListener('input', () => { const [lo, hi] = VR.SERVO_LIMITS[+el('fSv').value]; el('fPu').value = Math.round((lo + hi) / 2 / 10) * 10; over = {}; render(); });
  el('fBytes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sel = +b.dataset.i; render(); } });
  el('fFlip').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.b === 'r') over = {}; else { over[sel] = (over[sel] || 0) ^ (1 << +b.dataset.b); if (!over[sel]) delete over[sel]; }
    render();
  });
  render();
  window.__frame = () => frame;
})();

/* ================= S3 RTOS 타임라인 ================= */
(() => {
  const svg = $('lanes'), WIN = 200, X0 = 120, X1 = 790, PX = (X1 - X0) / WIN;
  const lanes = [['GUI → UART', 36], ['DMA 링 버퍼', 76], ['CommTask 1 ms', 116], ['MotorTask 10 ms', 156], ['ServoTask 10 ms', 196]];
  let t = 0, speed = .12, paused = REDUCED, marks = [], arrivals = [], dq = null, sq = [];
  const C = { dIn: 0, dDrop: 0, dRun: 0, aIn: 0, aDrop: 0, tgt: 750 };
  let seq = 0, logs = [], servoTarget = 750;
  const log = (m, w) => { logs.push(`<div class="${w ? 'w' : ''}"><b>${String(t | 0).padStart(4, ' ')} ms</b> ${m}</div>`); if (logs.length > 60) logs.shift(); };
  const mark = (lane, kind, label) => marks.push({ t, lane, kind, label });
  function frameArrive(kind, at, data) { arrivals.push({ at, kind, data }); }
  function step1() {
    t += 1;
    if (t % 100 === 0) frameArrive('DRIVE', t, ++seq);
    if (t % 200 === 50) frameArrive('PING', t, ++seq);
    // 링 버퍼 도착 → CommTask(1 ms)
    const now = arrivals.filter(a => a.at <= t); arrivals = arrivals.filter(a => a.at > t);
    now.forEach(a => {
      mark(0, a.kind === 'ARM' ? 'a' : a.kind === 'PING' ? 'p' : 'd', a.kind); mark(1, 'r', '');
      mark(2, 'c', a.kind === 'PING' ? 'PONG' : '파싱');
      if (a.kind === 'DRIVE') { C.dIn++; if (dq) { C.dDrop++; log(`CommTask: DRIVE #${a.data} — 큐가 차 있어 <b>#${dq}를 버리고</b> 교체`, true); mark(2, 'x', 'drop'); } else log(`CommTask: DRIVE #${a.data} → driveQueue`); dq = a.data; }
      else if (a.kind === 'ARM') { C.aIn++; if (sq.length >= 8) { sq.shift(); C.aDrop++; log(`CommTask: ARM ${a.data} µs — servoQueue 가득, <b>가장 오래된 명령 폐기</b>`, true); mark(2, 'x', 'drop'); } else log(`CommTask: ARM ${a.data} µs → servoQueue`); sq.push(a.data); }
      else log('CommTask: PING → PONG 회신 (같은 SEQ)');
    });
    if (t % 10 === 0) {
      mark(3, 'm', ''); mark(4, 'm', '');
      if (dq) { C.dRun++; log(`MotorTask: driveQueue에서 DRIVE #${dq} 꺼냄 → 램프 갱신`); mark(3, 'g', 'get'); dq = null; }
      let n = 0; while (n < 8 && sq.length) { servoTarget = sq.shift(); n++; }
      if (n) { log(`ServoTask: 큐에서 ${n}개를 비워 <b>마지막 목표 ${servoTarget} µs</b>만 반영`); mark(4, 'g', n + '개'); }
    }
  }
  function draw() {
    const lo = t - WIN; let h = '';
    h += `<rect x="${X0}" y="14" width="${X1 - X0}" height="214" fill="none" stroke="var(--rule)"/>`;
    lanes.forEach(([n, y], i) => { h += `<text x="8" y="${y + 4}">${n}</text><line x1="${X0}" x2="${X1}" y1="${y}" y2="${y}" stroke="var(--rule)" stroke-dasharray="2 4"/>`; });
    // 틱
    let tick1 = '', tick10 = '';
    for (let k = Math.ceil(lo); k <= t; k++) { const x = X0 + (k - lo) * PX; if (k % 10 === 0) { tick10 += `M${x} 142v28M${x} 182v28`; } if (PX >= 2.5 || k % 2 === 0) tick1 += `M${x} 108v16`; }
    h += `<path d="${tick1}" stroke="var(--ink2)" stroke-width=".8" opacity=".55"/><path d="${tick10}" stroke="var(--amb)" stroke-width="1.6"/>`;
    // 100 ms 눈금
    for (let k = Math.ceil(lo / 100) * 100; k <= t; k += 100) { const x = X0 + (k - lo) * PX; h += `<text x="${x}" y="242" text-anchor="middle">${k}</text>`; }
    marks = marks.filter(m => m.t >= lo - 5);
    marks.forEach(m => {
      const x = X0 + (m.t - lo) * PX, y = lanes[m.lane][1]; if (x < X0 || x > X1) return;
      const col = { d: 'var(--lime)', a: 'var(--amb)', p: 'var(--sky)', r: 'var(--ink2)', c: 'var(--lime)', x: 'var(--red)', g: 'var(--amb)', m: 'var(--amb)' }[m.kind];
      if (m.kind === 'm') return;
      h += `<circle cx="${x}" cy="${y}" r="${m.kind === 'x' ? 5 : 4}" fill="${col}"/>`;
      if (m.label && m.kind !== 'r') h += `<text x="${x + 6}" y="${y - 8}" style="fill:${col}">${m.label}</text>`;
    });
    h += `<line x1="${X1}" x2="${X1}" y1="14" y2="228" stroke="var(--lime)" stroke-width="2"/><text x="${X1 - 4}" y="10" text-anchor="end">지금</text>`;
    svg.innerHTML = h;
    $('qD').innerHTML = `<i class="${dq ? 'f' : ''}">${dq ? '#' + dq : '비어 있음'}</i>`.replace('<i ', '<i style="flex:none;width:92px;max-width:none" ');
    $('qS').innerHTML = Array.from({ length: 8 }, (_, i) => `<i class="${i < sq.length ? 'f' : ''}">${i < sq.length ? sq[i] : ''}</i>`).join('');
    $('rtKv').innerHTML = `<dt>DRIVE 수신 / 버림</dt><dd>${C.dIn} / ${C.dDrop}</dd><dt>MotorTask가 처리</dt><dd>${C.dRun}</dd><dt>ARM 수신 / 버림</dt><dd>${C.aIn} / ${C.aDrop}</dd><dt>서보 목표 (S2 예)</dt><dd>${servoTarget} µs</dd>`;
    const L = $('rtLog'); L.innerHTML = logs.slice(-14).join(''); L.scrollTop = L.scrollHeight;
  }
  let last = performance.now(), acc = 0, vis = false, raf = 0;
  function loop(now) {
    raf = 0; if (!vis) return;
    const dt = Math.min(60, now - last); last = now;
    if (!paused) { acc += dt * speed; while (acc >= 1) { step1(); acc -= 1; } draw(); }
    raf = requestAnimationFrame(loop);
  }
  $('rtBurst').addEventListener('click', () => { const base = Math.ceil((t + 1) / 10) * 10 + 1; for (let i = 0; i < 3; i++) frameArrive('DRIVE', base + i, ++seq); log('GUI: DRIVE 3개를 ms 간격으로 연달아 전송'); if (paused) manual(30); });
  $('rtArm').addEventListener('click', () => { const base = Math.ceil((t + 1) / 10) * 10 + 1; for (let i = 0; i < 12; i++) frameArrive('ARM', base + i, 800 + i * 20); log('GUI: ARM 12개를 연달아 전송 (800, 820, … µs)'); if (paused) manual(30); });
  function manual(ms) { for (let i = 0; i < ms; i++) step1(); draw(); }
  $('rtPause').textContent = paused ? '재생' : '일시정지'; $('rtPause').setAttribute('aria-pressed', paused);
  $('rtPause').addEventListener('click', e => { paused = !paused; e.currentTarget.setAttribute('aria-pressed', paused); e.currentTarget.textContent = paused ? '재생' : '일시정지'; });
  document.querySelectorAll('[data-sp]').forEach(b => b.addEventListener('click', () => { speed = +b.dataset.sp; document.querySelectorAll('[data-sp]').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
  manual(230); logs = []; log('시작: GUI가 DRIVE를 100 ms마다, PING을 200 ms마다 보냅니다.');
  draw();
  whenVisible($('s3'), () => { vis = true; last = performance.now(); if (!raf) raf = requestAnimationFrame(loop); }, () => { vis = false; });
})();

/* ================= S4 모터 ================= */
(() => {
  /* 기어 FSM */
  let cur = 'P', tg = 'P', shiftAt = 0, shifting = false, raf = 0;
  const gOut = $('gOut'), bar = $('gBar');
  const setG = g => {
    if (g === 'P' || g === 'N') { cur = tg = g; shifting = false; gOut.textContent = `${g}: 즉시 적용, 모터 정지.`; bar.style.width = '0'; }
    else if (!shifting && cur === g) { gOut.textContent = `이미 ${g} 기어입니다.`; }
    else if (shifting && tg === g) { return; }
    else { tg = g; shifting = true; shiftAt = performance.now(); gOut.textContent = `${g} 요청: 모터 정지 → 500 ms 대기 중… 이 동안 출력 금지.`; tick(); }
    paint();
  };
  const paint = () => document.querySelectorAll('#gears button').forEach(b => { b.classList.toggle('cur', b.dataset.g === cur); b.classList.toggle('tg', shifting && b.dataset.g === tg); });
  function tick() { cancelAnimationFrame(raf); const f = now => { const k = clamp((now - shiftAt) / 500); bar.style.width = k * 100 + '%'; if (k >= 1) { cur = tg; shifting = false; gOut.textContent = `${cur} 기어 적용 완료. 이제 램프가 모터 출력을 만들 수 있습니다.`; paint(); } else raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
  $('gears').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setG(b.dataset.g); });

  /* 램프 */
  const rs = $('ramp');
  function ramp() {
    const tgt = +$('fRt').value, brake = $('fRb').checked; $('vRt').textContent = tgt;
    const X = t => 34 + t / 1.6 * 350, Y = v => 160 - v / 1000 * 140;
    let cur = 0, pc = '', pt = '', t90 = null, tStop = null, tUp = null, started = null;
    for (let i = 0; i <= 160; i++) {
      const t = i * .01; const target = (t >= .2 && t < .8) ? tgt : 0;
      if (brake && t >= .8) cur = 0; else cur = VR.rampNext(cur, target);
      if (t >= .2 && started === null && cur > 0) started = t;
      if (t >= .2 && t < .8 && cur === tgt && tUp === null && tgt > 0) tUp = t;
      if (t >= .8 && cur === 0 && tStop === null) tStop = t;
      pc += (i ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(cur).toFixed(1); pt += (i ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(target).toFixed(1);
    }
    let h = `<line class="ax" x1="34" x2="388" y1="160" y2="160"/><line class="ax" x1="34" x2="34" y1="14" y2="160"/>`;
    [0, 500, 1000].forEach(v => h += `<text x="30" y="${Y(v) + 3}" text-anchor="end">${v}</text>`);
    [0, .4, .8, 1.2, 1.6].forEach(t => h += `<text x="${X(t)}" y="176" text-anchor="middle">${t.toFixed(1)} s</text>`);
    h += `<path class="a2" d="${pt}"/><path class="a1" d="${pc}"/><line x1="${Y(700) && 34}" x2="388" y1="${Y(700)}" y2="${Y(700)}" stroke="var(--rule)" stroke-dasharray="2 3"/><text x="388" y="${Y(700) - 3}" text-anchor="end">RAMP_START 700</text>`;
    rs.innerHTML = h;
    const up = tUp !== null ? Math.round((tUp - .2) * 1000) + 10 : null, dn = tStop !== null ? Math.round((tStop - .8) * 1000) + 10 : null;
    $('rampOut').innerHTML = tgt === 0 ? '목표가 0입니다.' : `출발: 첫 주기에 <b>700</b>으로 점프한 뒤 +8/10 ms로 올라 목표 ${tgt}까지 <b>${up ?? '—'} ms</b>. ${brake ? '브레이크는 램프 없이 <b>즉시 0</b>.' : `페달을 놓으면 −15/10 ms로 내려와 700 이하에서 0이 되기까지 <b>${dn ?? '—'} ms</b>.`}`;
  }
  $('fRt').addEventListener('input', ramp); $('fRb').addEventListener('change', ramp); ramp();

  /* 차동 */
  function diff() {
    const th = +$('fDt').value, st = +$('fDs').value; $('vDt').textContent = th; $('vDs').textContent = st;
    const { left, right } = VR.diff(th, st);
    const wh = (x, v, name) => `<rect x="${x}" y="40" width="34" height="130" rx="4" fill="none" stroke="var(--rule)"/><rect class="w" x="${x}" y="${170 - v / 1000 * 130}" width="34" height="${v / 1000 * 130}" rx="4"/><text x="${x + 17}" y="30" text-anchor="middle">${name}</text><text x="${x + 17}" y="190" text-anchor="middle">${v}</text><text x="${x + 17}" y="203" text-anchor="middle">${(v / 10).toFixed(1)} %</text>`;
    $('rover').innerHTML = `<rect class="bd" x="108" y="48" width="84" height="118" rx="10"/><text x="150" y="112" text-anchor="middle">${st < 0 ? '◀ 좌' : st > 0 ? '우 ▶' : '직진'}</text>` + wh(54, left, '좌 CH2') + wh(212, right, '우 CH1');
    $('diffOut').innerHTML = st === 0 ? '조향 0: 양쪽 같은 PWM.' : Math.abs(st) === 100 ? `조향 ±100: <b>안쪽 모터 정지</b>, 바깥 ${th}.` : `안쪽 = 스로틀 − (스로틀 − 410) × |조향| ÷ 100 = <b>${st < 0 ? left : right}</b> (스로틀이 410 이하면 그대로).`;
  }
  ['fDt', 'fDs'].forEach(i => $(i).addEventListener('input', diff)); diff();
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
    $('ikKv').innerHTML = `<dt>목표 (X, Y)</dt><dd>${S(tgt[0])}, ${S(tgt[1])} mm</dd><dt>S2 SHOULDER</dt><dd>${pose[0]} µs → ${A.toFixed(1)}°</dd><dt>S3 ELBOW</dt><dd>${pose[1]} µs → ${B.toFixed(1)}°</dd><dt>순기구학 끝점</dt><dd>${f.tip[0].toFixed(1)}, ${f.tip[1].toFixed(1)} mm</dd>`;
    const o = $('ikOut');
    o.className = 'verdict' + (valid ? '' : ' no');
    o.innerHTML = valid ? '<b>해 있음</b> — 두 펄스 모두 서보 한계 안이라 GUI가 이 값을 단계적으로 보냅니다.' : '<b>해 없음</b> — 도달 불가이거나 보정·서보 한계 밖입니다. 관절을 따로 잘라내지 않고 목표를 바꾸지 않습니다(팔은 이전 자세 유지).';
    // PWM 파형
    const row = (y, p, name) => { const X = ms => 20 + ms * 15.5; let d = `M${X(0)} ${y}V${y - 24}H${X(p / 1000)}V${y}H${X(20)}V${y - 24}H${X(20 + p / 1000)}V${y}H${X(22)}`; return `<path class="hi" d="${d}"/><text x="20" y="${y + 13}">${name} · ${p} µs</text>`; };
    $('pwm').innerHTML = `<line x1="${20 + 20 * 15.5}" x2="${20 + 20 * 15.5}" y1="8" y2="120" stroke="var(--rule)" stroke-dasharray="3 3"/><text x="${20 + 20 * 15.5 - 3}" y="12" text-anchor="end">20 ms</text>` + row(52, pose[0], 'S2') + row(110, pose[1], 'S3');
    $('chk143').textContent = (() => { const r = VR.inverse(143, 18); return `S2 ${r[0]} / S3 ${r[1]}`; })();
  }
  function setTarget(x, y) { tgt = [Math.round(x), Math.round(y)]; const r = VR.inverse(tgt[0], tgt[1]); valid = !!r; if (r) pose = r; render(); }
  function pt(e) { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(svg.getScreenCTM().inverse()); return [q.x, -q.y]; }
  let drag = false;
  svg.addEventListener('pointerdown', e => { drag = true; svg.setPointerCapture(e.pointerId); const [x, y] = pt(e); setTarget(x, y); });
  svg.addEventListener('pointermove', e => { if (drag) { const [x, y] = pt(e); setTarget(x, y); } });
  svg.addEventListener('pointerup', () => drag = false); svg.addEventListener('pointercancel', () => drag = false);
  svg.addEventListener('keydown', e => { const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key]; if (d) { e.preventDefault(); setTarget(tgt[0] + d[0], tgt[1] + d[1]); } });
  render();
  /* 이중 제한 시뮬레이션 */
  const sv = $('slew'); let sraf = 0;
  function slewSeries() {
    const from = 750, to = pose[0]; let cmd = from, cur = from; const S = [];
    const T = Math.max(300, Math.abs(to - from) / 80 * 100 + 400);
    for (let ms = 0; ms <= T; ms += 10) { if (ms % 100 === 0) cmd = VR.pulseStep(cmd, to, 80); if (cur < cmd) cur = Math.min(cmd, cur + 10); else if (cur > cmd) cur = Math.max(cmd, cur - 10); S.push([ms, cmd, cur]); }
    return { S, T, from, to };
  }
  function drawSlew(frac) {
    const { S, T, from, to } = slewSeries(); const lo = Math.min(from, to) - 40, hi = Math.max(from, to) + 40;
    const X = ms => 36 + ms / T * 350, Y = v => 130 - (v - lo) / Math.max(1, hi - lo) * 110;
    const n = Math.max(2, Math.floor(S.length * frac));
    const pc = S.slice(0, n).map((s, i) => (i ? 'L' : 'M') + X(s[0]).toFixed(1) + ' ' + Y(s[1]).toFixed(1)).join(''), pu = S.slice(0, n).map((s, i) => (i ? 'L' : 'M') + X(s[0]).toFixed(1) + ' ' + Y(s[2]).toFixed(1)).join('');
    sv.innerHTML = `<line class="ax" x1="36" x2="390" y1="130" y2="130"/><line class="ax" x1="36" x2="36" y1="14" y2="130"/><text x="32" y="${Y(from) + 3}" text-anchor="end">${from}</text><text x="32" y="${Y(to) + 3}" text-anchor="end">${to}</text><text x="388" y="146" text-anchor="end">${(T / 1000).toFixed(1)} s</text><path class="a2" d="${pc}"/><path class="a1" d="${pu}"/><text x="42" y="26" style="fill:var(--lime)">명령(GUI, 100 ms마다 ≤80 µs)</text><text x="42" y="38" style="fill:var(--amb)">실제 PWM(STM32, ≤1000 µs/s)</text>`;
  }
  drawSlew(1);
  $('slewGo').addEventListener('click', () => { cancelAnimationFrame(sraf); if (REDUCED) { drawSlew(1); return; } const t0 = performance.now(); const f = now => { const k = clamp((now - t0) / 2200); drawSlew(k); if (k < 1) sraf = requestAnimationFrame(f); }; sraf = requestAnimationFrame(f); });
  $('ikBox').addEventListener('pointerup', () => drawSlew(1));
})();

/* ================= S6 안전 정지 ================= */
(() => {
  const R = new VR.Rover(); let W = false, link = true, vis = false, raf = 0, acc = 0, last = performance.now(), hist = [], msgs = [];
  const WIN = 8000; let hb = 0;
  const NAMES = ['P', 'R', 'N', 'D'];
  function tick10() {
    hb += 10;
    if (link && hb >= 100) { hb = 0; R.putDrive({ gear: 3, throttle: W ? 1000 : 0, brake: 0, steering: 0 }); }
    R.motorStep();
    if (R.now % 50 === 0) hist.push([R.now, R.motor, R.servoCur]);
    if (hist.length > WIN / 50 + 4) hist.shift();
  }
  function say() {
    let m;
    if (R.estop) m = '<b>비상 정지 상태</b>입니다. 보드를 다시 켤 때까지 어떤 명령도 받지 않습니다.';
    else if (!link) m = R.now - R.last >= 500 ? '<b>명령이 끊겨 멈췄습니다.</b> 500 ms 동안 명령이 없었습니다. 모터를 세우고 팔의 다음 목표를 지웠습니다. 팔은 지금 자세를 버팁니다.' : '링크가 끊겼습니다. STM32가 500 ms를 재는 중…';
    else if (R.interlock && W) m = '<b>다시 출발하지 못하게 잠갔습니다.</b> 가속과 브레이크에서 손을 떼야 풀립니다.';
    else if (R.interlock) m = '인터락 상태입니다. 스로틀을 놓은 DRIVE가 오면 풀립니다.';
    else if (R.shifting) m = `기어 D 전환 대기 중 (${Math.max(0, 500 - (R.now - R.shiftStart))} ms) — 이 동안 모터 출력 금지.`;
    else if (W && R.motor > 0) m = '주행 중. 아래 버튼으로 장애를 만들어 보세요.';
    else m = '스로틀 W를 누르면 기어 D 전환(500 ms) 뒤 출발합니다.';
    $('fsOut').innerHTML = m; $('fsOut').className = 'verdict' + (R.estop || (!link && R.now - R.last >= 500) ? ' no' : '');
  }
  function draw() {
    const card = (k, v, cls) => `<div class="${cls || ''}"><small>${k}</small><b>${v}</b></div>`;
    $('fsState').innerHTML = card('모터 PWM', R.motor, R.motor ? 'ok' : '') + card('기어 (현재→목표)', R.shifting ? `${NAMES[R.fsmGear]}→${NAMES[R.fsmTarget]}` : NAMES[R.fsmGear]) +
      card('재출발 인터락', R.interlock ? '걸림' : '해제', R.interlock ? 'bad' : 'ok') + card('ARM 허가 (heartbeat)', R.armLinkOk ? '유효' : '없음', R.armLinkOk ? 'ok' : 'bad') +
      card('E-STOP 래치', R.estop ? '래치됨' : '없음', R.estop ? 'bad' : '') + card('마지막 DRIVE 이후', Math.min(9999, R.now - R.last) + ' ms', (R.now - R.last) >= 500 ? 'bad' : '');
    const t1 = R.now, t0 = t1 - WIN, X = t => 40 + (t - t0) / WIN * 590, Y = v => 200 - v / 1000 * 170, Ys = v => 200 - clamp((v - 700) / 700) * 170;
    let g = `<line x1="40" x2="632" y1="200" y2="200" stroke="var(--rule)"/><text x="36" y="34" text-anchor="end">1000</text><text x="36" y="203" text-anchor="end">0</text>`;
    const pm = hist.filter(h => h[0] >= t0).map((h, i) => (i ? 'L' : 'M') + X(h[0]).toFixed(1) + ' ' + Y(h[1]).toFixed(1)).join('');
    const ps = hist.filter(h => h[0] >= t0).map((h, i) => (i ? 'L' : 'M') + X(h[0]).toFixed(1) + ' ' + Ys(h[2]).toFixed(1)).join('');
    g += `<path d="${ps}" fill="none" stroke="var(--amb)" stroke-dasharray="4 3" stroke-width="1.4" opacity=".7"/><path d="${pm}" fill="none" stroke="var(--amb)" stroke-width="2.4"/>`;
    R.events = R.events.filter(e => e.t >= t0 - 100);
    let lastLabelX = -99;
    R.events.forEach(e => { const x = X(e.t); if (x < 40) return; g += `<line x1="${x}" x2="${x}" y1="22" y2="200" stroke="var(--red)" stroke-dasharray="2 3"/>`; const lx = Math.max(x, lastLabelX + 90); g += `<text x="${Math.min(lx + 3, 560)}" y="${14 + (lastLabelX > x - 90 ? 10 : 0)}" style="fill:var(--red)">${e.k}</text>`; lastLabelX = lx; });
    if (!link) g += `<rect x="${X(Math.max(t0, R.last))}" y="196" width="${Math.max(0, 630 - X(Math.max(t0, R.last)))}" height="4" fill="var(--red)" opacity=".6"/>`;
    $('fsTl').innerHTML = g; say();
  }
  function loop(now) { raf = 0; if (!vis) return; acc += Math.min(100, now - last); last = now; while (acc >= 10) { tick10(); acc -= 10; } draw(); raf = requestAnimationFrame(loop); }
  const after = () => { if (REDUCED) { for (let i = 0; i < 150; i++) tick10(); draw(); } else draw(); };
  $('fsW').addEventListener('click', e => { W = !W; e.currentTarget.setAttribute('aria-pressed', W); after(); });
  $('fsLink').addEventListener('click', e => { link = !link; e.currentTarget.setAttribute('aria-pressed', !link); e.currentTarget.textContent = link ? 'Wi-Fi 끊기' : 'Wi-Fi 복구'; after(); });
  $('fsUart').addEventListener('click', () => { R.uartError(); after(); });
  $('fsEs').addEventListener('click', () => { R.eStop(); after(); });
  $('fsArm').addEventListener('click', () => { R.putServo(R.servoCur + 400); after(); });
  $('fsReset').addEventListener('click', () => { R.reset(); hist = []; hb = 0; $('fsW').setAttribute('aria-pressed', false); W = false; link = true; $('fsLink').setAttribute('aria-pressed', false); $('fsLink').textContent = 'Wi-Fi 끊기'; after(); });
  /* 처음 화면(인쇄·모션 없음 포함)에도 파형이 보이도록 한 번 미리 돌려 둠: 주행 → Wi-Fi 끊김 → 복구 */
  [[60, 0, 1], [240, 1, 1], [90, 1, 0], [110, 0, 1]].forEach(([n, w, l]) => { W = !!w; link = !!l; for (let i = 0; i < n; i++) tick10(); });
  W = false; link = true; draw();
  if (!REDUCED) whenVisible($('s6'), () => { vis = true; last = performance.now(); if (!raf) raf = requestAnimationFrame(loop); }, () => { vis = false; });
  /* 계층별 감시 시간 */
  const WD = [['GUI PING 간격', 200, 'var(--lime)', 'main.py'], ['ESP32 유효 패킷 없음', 450, 'var(--lime)', '.ino'], ['STM32 DRIVE 무응답', 500, 'var(--lime)', 'main.c'], ['GUI PONG 무응답', 800, 'var(--lime)', 'main.py'], ['GUI 영상 정지 → 조작 차단', 2000, 'var(--sky)', 'main.py'], ['GUI 영상 정지 → 재접속', 5000, 'var(--sky)', 'main.py']];
  $('wd').innerHTML = WD.map(([n, ms, c, f]) => `<div class="r"><span class="n">${n}</span><div class="bg"><i style="width:${ms / 50}%;background:${c}"></i></div><em>${ms >= 1000 ? ms / 1000 + ' s' : ms + ' ms'}</em></div>`).join('') + '<p class="small mute" style="margin:6px 0 0">막대 길이는 5 s 기준 비례. 짧은 감시가 먼저 반응하고, 긴 감시는 더 큰 장애(영상 정지)를 맡습니다.</p>';
})();

if (DEBUG) { const d = document.createElement('div'); d.className = 'dbg'; document.body.appendChild(d); let n = 0, t0 = performance.now(); (function f(now) { n++; if (now - t0 > 1000) { d.textContent = `FPS ${n}`; n = 0; t0 = now; } requestAnimationFrame(f); })(t0); }
})();
