/* CONFLUX showcase — 의존성 없음. 연출이 꺼져도(JS 꺼짐·움직임 줄이기·좁은 화면) 본문은 HTML로 읽힙니다.
   자료 종류: 기록(실측·기존 기록) / 코드 재현(원본 코드 규칙을 그대로 다시 계산) / 시뮬레이션 / 개념(설명용 도식) */
(() => {
'use strict';
const FX = !!window.__FX;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SVGNS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs, parent) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

/* ========== 스크롤 트랙 엔진 ========== */
const tracks = [];
function track(id, fn) { const el = document.getElementById(id); if (el) tracks.push({ el, fn, last: -1 }); }
let raf = 0;
function frame() {
  raf = 0;
  if (!FX) return;
  for (const t of tracks) {
    const r = t.el.getBoundingClientRect();
    const stick = t.el.firstElementChild.clientHeight || innerHeight;
    const p = clamp(-r.top / Math.max(1, r.height - stick));
    if (Math.abs(p - t.last) > 0.0005) { t.last = p; t.fn(p); }
  }
}
const schedule = () => { if (!raf) raf = requestAnimationFrame(frame); };
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', () => { tracks.forEach(t => t.last = -1); schedule(); });

/* ========== 히어로: 세 줄기가 하나로 모이는 배경 (장식, 데이터 아님) ========== */
(function hero() {
  const cv = $('#streams'); if (!cv) return;
  const host = cv.parentElement, ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, parts = [], vis = true, t0 = performance.now();
  const col = n => getComputedStyle(host).getPropertyValue(n).trim() || '#888';
  function size() { dpr = Math.min(2, devicePixelRatio || 1); W = host.clientWidth; H = host.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  const lanes = () => {
    const ex = W * .66, ey = H * .42;
    return [['--am', H * .12], ['--vi', H * .34], ['--mt', H * .72]].map(([c, y]) => ({ c: col(c), p0: [-20, y], p1: [W * .3, y], p2: [W * .42, ey], p3: [ex, ey] }));
  };
  const bez = (l, t) => { const u = 1 - t; const f = i => u * u * u * l.p0[i] + 3 * u * u * t * l.p1[i] + 3 * u * t * t * l.p2[i] + t * t * t * l.p3[i]; return [f(0), f(1)]; };
  function draw(ts) {
    ctx.clearRect(0, 0, W, H);
    const L = lanes();
    ctx.lineWidth = 1;
    for (const l of L) { ctx.strokeStyle = l.c; ctx.globalAlpha = .13; ctx.beginPath(); ctx.moveTo(...l.p0); ctx.bezierCurveTo(...l.p1, ...l.p2, ...l.p3); ctx.stroke(); }
    const tt = (ts - t0) / 1000;
    L.forEach((l, i) => { for (let k = 0; k < 9; k++) { const t = ((tt * .09 * (1 + i * .12) + k / 9) % 1); const [x, y] = bez(l, t); ctx.globalAlpha = .75 * Math.sin(Math.PI * t); ctx.fillStyle = l.c; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); } });
    ctx.globalAlpha = 1;
  }
  function loop(ts) { if (vis) draw(ts); requestAnimationFrame(loop); }
  size(); draw(performance.now());
  addEventListener('resize', () => { size(); draw(performance.now()); });
  if (FX) { new IntersectionObserver(e => vis = e[0].isIntersecting).observe(host); requestAnimationFrame(loop); }
  const st = $('#stage'); if (st && FX) addEventListener('scroll', () => { st.classList.toggle('live', scrollY > 40); }, { passive: true });
})();

/* ========== S1 앱 화면 투어 ========== */
(function tour() {
  const pan = $('#pan'), ring = $('#ring'), steps = $$('#tsteps .tstep');
  if (!pan) return;
  const IW = 1750, IH = 1020;
  const S = [
    { img: 'ov', r: [318, 190, 1050, 780] },
    { img: 'tree', r: [14, 88, 700, 590] },
    { img: 'pane', r: [318, 450, 1050, 520] },
    { img: 'strip', r: [318, 195, 1050, 250] },
    { img: 'strip', r: [318, 455, 800, 32] }
  ];
  let cur = -1;
  function set(i) {
    if (i === cur) return; cur = i;
    const s = S[i];
    $$('img', pan).forEach(im => im.classList.toggle('on', im.dataset.k === s.img));
    const [x, y, w, h] = s.r;
    const sc = i === 0 ? 1 : clamp(Math.min(IW / (w + 90), IH / (h + 90)), 1, 2.4);
    const left = clamp(x + w / 2 - IW / (2 * sc), 0, IW - IW / sc), top = clamp(y + h / 2 - IH / (2 * sc), 0, IH - IH / sc);
    pan.style.transform = `scale(${sc.toFixed(3)}) translate(${(-left / IW * 100).toFixed(3)}%,${(-top / IH * 100).toFixed(3)}%)`;
    Object.assign(ring.style, { left: x / IW * 100 + '%', top: y / IH * 100 + '%', width: w / IW * 100 + '%', height: h / IH * 100 + '%' });
    ring.classList.add('show');
    steps.forEach((el, k) => el.classList.toggle('on', k === i));
  }
  set(0);
  track('tr1', p => set(Math.min(S.length - 1, Math.floor(p * S.length))));
  steps.forEach((el, i) => { el.tabIndex = 0; el.setAttribute('role', 'button'); const go = () => set(i); el.addEventListener('click', go); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
})();

/* ========== S2 구조도 ========== */
(function arch() {
  const svg = $('#archsvg'), det = $('#archdetail'); if (!svg) return;
  const N = [
    { id: 'web', x: 20, y: 20, w: 220, h: 62, t: 'WebView2 · xterm.js', s: 'desktop/terminal/', c: '', d: { t: 'WebView2 · xterm.js (터미널 화면)', f: 'desktop/TerminalHost.cs · desktop/terminal/terminal.js', p: '터미널 렌더링을 직접 만들지 않고 xterm.js 6.0.0을 WebView2 창에 올렸습니다.', l: ['로컬 출처·자원만 허용하고 권한 요청은 거절', '키 입력은 <code>onData</code> → 웹 메시지로 WPF에 전달', '한글·이모지 폭은 로컬 provider(78줄)로 ConPTY에 맞춤', 'WPF와는 웹 메시지로만 통신'] } },
    { id: 'wpf', x: 270, y: 20, w: 220, h: 62, t: 'WPF 앱 (.NET 10)', s: 'desktop/*.cs · *.xaml', c: '', d: { t: 'WPF 앱 (.NET 10)', f: 'desktop/MainWindow*.cs · EngineClient.cs · PaneLayout.cs · SessionTree.cs', p: '작업 공간·그룹·Pane 레이아웃 UI와 엔진 프로세스 관리를 맡습니다. 세션 상태와 사용량 카드도 여기서 그립니다.', l: ['엔진을 자식 프로세스로 실행, 표준 입출력으로 한 줄씩 통신', 'Pane 이동·최소 크기·세션 트리는 순수 로직으로 분리해 시험', '엔진이 보낸 출력은 WebView2로, ACK는 엔진으로 되돌림'] } },
    { id: 'cdx', x: 540, y: 20, w: 200, h: 62, t: 'Codex App Server', s: 'CodexClient.cs · JSON-RPC', c: 'vi', d: { t: 'Codex App Server (공식 JSON-RPC)', f: 'desktop/CodexClient.cs · CodexLaunchPolicy.cs · FileChangeApproval.cs', p: 'Codex의 구독 사용량 조회와 구조화된 채팅(고급)을 공식 app-server 경로로 사용합니다.', l: ['승인 요청은 현재 연결·thread·turn과 일치할 때만 표시', '파일 변경 승인은 조건을 모두 만족할 때만 1회', '프로젝트 신뢰 등록은 하지 않음'] } },
    { id: 'hook', x: 20, y: 150, w: 220, h: 62, t: 'Hook · 상태줄 파일', s: 'profile/claude-hooks/*.jsonl', c: 'am', d: { t: 'Claude Hook · 상태줄 수집', f: 'engine/src/hook.rs · statusline.rs · desktop/ClaudeHookEvents.cs', p: 'Claude가 공식 Hook으로 넘겨주는 JSON에서 허용 목록 필드만 한 줄로 저장합니다. WPF는 이 파일을 읽기 전용으로 확인해 카드와 한도를 그립니다.', l: ['<code>conflux-engine.exe hook</code>는 항상 성공하고 출력하지 않음', '프롬프트·응답·transcript 경로는 저장하지 않음', '파일마다 크기 상한, 링크 파일에는 쓰지 않음'] } },
    { id: 'eng', x: 270, y: 150, w: 220, h: 62, t: 'Rust 엔진 프로세스', s: 'conflux-engine.exe', c: '', d: { t: 'Rust 엔진 (conflux-engine)', f: 'engine/src/main.rs · output.rs · state.rs · layout.rs · transport.rs', p: '세션 수명·입출력·저장을 맡는 독립 프로세스입니다. UI가 멈춰도 세션 관리는 영향받지 않습니다. 외부 crate가 없습니다.', l: ['명령 한 줄 = 탭 구분 문자열, 데이터는 hex', '세션별 출력 대기열과 전송 허용량(Scene 05)', '세션 카탈로그 <code>workspaces.v3</code> · 배치 <code>layouts.v1</code>', '살아 있는 터미널 24개까지'] } },
    { id: 'pty', x: 270, y: 280, w: 220, h: 62, t: 'Job Object + ConPTY', s: 'engine/src/pty.rs', c: '', d: { t: 'Job Object + ConPTY (세션마다 1세트)', f: 'engine/src/pty.rs', p: '세션마다 Job Object와 ConPTY를 만들고 셸을 그 안에서 실행합니다. 종료 때 Job 전체를 정리해 자손 프로세스가 남지 않게 합니다.', l: ['<code>KILL_ON_JOB_CLOSE</code>로 엔진이 사라져도 정리', '입력 큐 64, 크기 조절 큐 8', 'Ctrl+C 무시 상태 상속을 셸 생성 전에 해제'] } },
    { id: 'cl', x: 20, y: 400, w: 220, h: 58, t: 'claude.exe', s: 'Claude Code 공식 TUI', c: 'am', d: { t: 'Claude Code (공식 TUI)', f: 'engine/src/agents.rs · pty.rs', p: '공식 대화형 TUI를 PTY에서 그대로 실행합니다. 화면을 흉내 내거나 가로채지 않고, 상태는 Hook·상태줄로만 받습니다.', l: ['Safe / Normal 시작 모드', '모델·한도를 받지 못하면 "미확인"으로 표시'] } },
    { id: 'cx', x: 270, y: 400, w: 220, h: 58, t: 'codex.exe', s: 'Codex 공식 TUI', c: 'vi', d: { t: 'Codex CLI (공식 TUI)', f: 'engine/src/pty.rs (codex_command_line)', p: '공식 TUI를 기본으로 실행합니다. 재개는 UUID 형식 ID만 허용하고 임의 인수 삽입을 시험으로 거절합니다.', l: ['시작 방식은 두 가지(tui · resume:UUID)만 허용'] } },
    { id: 'ps', x: 520, y: 400, w: 220, h: 58, t: 'powershell.exe', s: '일반 셸', c: '', d: { t: 'PowerShell · CMD (일반 셸)', f: 'engine/src/state.rs (SessionKind)', p: '일반 셸도 같은 경로로 실행합니다. 에이전트와 셸이 한 그룹에서 나란히 돌 수 있습니다.', l: ['Ctrl+C 시험은 CMD·PowerShell의 ping으로 확인'] } }
  ];
  const map = {}; N.forEach(n => map[n.id] = n);
  const defs = sv('defs', {}, svg), mk = sv('marker', { id: 'ar', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs); sv('path', { d: 'M0 0L8 4L0 8z', class: 'arrow' }, mk);
  const link = (d, dashed, lab, lx, ly, both) => { const p = sv('path', { d, class: 'lnk' + (dashed ? ' d' : ''), 'marker-end': 'url(#ar)' }, svg); if (both) p.setAttribute('marker-start', 'url(#ar)'); if (lab) { const t = sv('text', { x: lx, y: ly, class: 'lbl' }, svg); t.textContent = lab; } };
  link('M240 42H270', 0, '', 0, 0, true);
  link('M490 42H540', 0, 'JSON-RPC', 492, 36, true);
  link('M380 82V150', 0, '익명 파이프 · 한 줄 = 한 메시지', 388, 120, true);
  link('M380 212V280', 0, '세션 ≤ 24', 388, 250, false);
  link('M130 400V212', 1, 'Hook JSON(stdin)', 28, 300, false);
  link('M240 168H255V62H270', 1, '읽기 전용 확인', 150, 131, false);
  link('M380 342V372H130V400', 0); link('M380 342V400', 0); link('M380 342V372H630V400', 0);
  N.forEach(n => {
    const g = sv('g', { class: 'nd ' + n.c, tabindex: 0, role: 'button', 'aria-label': n.d.t, 'data-id': n.id }, svg);
    sv('rect', { x: n.x, y: n.y, width: n.w, height: n.h, rx: 8 }, g);
    sv('text', { x: n.x + 14, y: n.y + 26 }, g).textContent = n.t;
    sv('text', { x: n.x + 14, y: n.y + 46, class: 'sub' }, g).textContent = n.s;
    const pick = () => show(n.id); g.addEventListener('click', pick); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
  });
  function show(id) {
    $$('.nd', svg).forEach(g => g.classList.toggle('sel', g.dataset.id === id));
    const d = map[id].d;
    det.innerHTML = `<h3>${esc(d.t)}</h3><div class="files">${esc(d.f)}</div><p>${d.p}</p><ul>${d.l.map(x => `<li>${x}</li>`).join('')}</ul><p class="small" style="margin-top:12px"><i class="ev cr">설명용 그림</i></p>`;
  }
  show('eng');
})();

/* ========== S3 키 입력 하나의 길 ========== */
(function route() {
  const rt = $('#route'); if (!rt) return;
  const H = ['xterm.js', 'WebView2', 'WPF 앱', '익명 파이프', 'Rust 엔진', 'ConPTY', '셸 · 에이전트'];
  rt.innerHTML = H.map((n, i) => `<div class="hop" data-i="${i}"><b>${String(i + 1).padStart(2, '0')}</b>${n}</div>`).join('');
  const T = '<span class="c">⇥</span>';
  const ST = [
    ['in', 0, '<span class="c">// desktop/terminal/terminal.js</span>\n<span class="k">terminal.onData</span>(text =&gt; …)   <span class="c">// 사용자가 "ls" + Enter를 입력 → "ls\\r"</span>', '키 입력은 xterm.js의 <code>onData</code>에서 문자열로 나옵니다.'],
    ['in', 1, '<span class="c">// terminal.js:14</span>\n<span class="k">const</span> send = message =&gt; chrome.webview.<span class="k">postMessage</span>(message)', '페이지는 WebView2 웹 메시지로만 WPF에 말합니다. 파일·네트워크 권한은 주지 않습니다.'],
    ['in', 2, '<span class="c">// desktop/MainWindow.xaml.cs</span>\nSend(<span class="v">"INPUT"</span>, id, EngineClient.<span class="k">Pack</span>(text))\n<span class="c">// Pack = UTF-8 바이트의 hex 문자열</span>  "ls\\r" → <span class="h">6C730D</span>', 'WPF가 입력을 hex로 포장합니다. 바이트가 무엇이든 한 줄 프로토콜이 깨지지 않습니다.'],
    ['in', 3, '<span class="v">INPUT</span>' + T + '3' + T + '<span class="h">6C730D</span>\\n\n<span class="c">// 엔진 표준 입력으로 가는 한 줄 (세션 3은 예시)</span>', '명령은 탭으로 나눈 한 줄입니다. 입력은 128 KiB까지, 인자 형식이 틀리면 <code>ERROR</code> 이벤트가 돌아옵니다.'],
    ['in', 4, '<span class="c">// engine/src/main.rs</span>\n[<span class="v">"INPUT"</span>, id, data] <span class="k">if</span> data.len() &lt;= 131_072 =&gt; {\n  live.get(&amp;number(id)?)…<span class="k">.input</span>(decode(data)?)?;\n}', '엔진이 hex를 바이트로 되돌려 해당 세션의 입력 큐(용량 64)에 넣습니다. 큐가 가득 차면 거절합니다.'],
    ['in', 5, '<span class="c">// engine/src/pty.rs — 입력 전용 스레드</span>\n<span class="k">for</span> bytes <span class="k">in</span> writes { input.<span class="k">write_all</span>(&amp;bytes) }', '세션마다 입력 전용 스레드가 ConPTY 입력 파이프에 씁니다. 한 세션의 쓰기가 다른 세션을 막지 않습니다.'],
    ['in', 6, '<span class="c">// 셸 · Claude Code · Codex 프로세스</span>\n프로세스는 자기 콘솔에서 <span class="h">ls\\r</span>을 키 입력으로 받습니다.', '프로세스는 진짜 콘솔에 앉아 있다고 믿으므로 공식 TUI가 변형 없이 동작합니다.'],
    ['out', 6, '<span class="c">// 프로세스가 콘솔에 출력</span>\nls\\r\\n …(결과)', '이제 반대 방향입니다. 프로세스가 출력하면 ConPTY가 이를 VT 시퀀스 바이트로 바꿉니다.'],
    ['out', 5, '<span class="c">// pty.rs — 출력 전용 스레드</span>\n<span class="k">let mut</span> buffer = [0; <span class="h">8192</span>];\n<span class="k">while let</span> Ok(count) = output.read(&amp;mut buffer) { on_output(&amp;buffer[..count]) }', '8 KiB 단위로 읽어 세션의 출력 대기열(용량 16)에 넣습니다. 대기열이 차면 읽기가 멈춰 프로세스 쪽으로 압력이 전달됩니다.'],
    ['out', 4, '<span class="c">// output.rs — 전송 허용량이 남아 있을 때만 내보냄</span>\n<span class="k">if</span> bytes.len() &gt; credit { held = Some(bytes); <span class="k">return</span> Empty }\ncredit -= bytes.len();\nwriteln!(file, <span class="v">"OUTPUT"</span>⇥id⇥encode(&amp;bytes))', '세션별 허용량(2,560 KiB)을 넘지 않을 때만 <code>OUTPUT</code> 줄을 내보냅니다. 한 세션이 막혀도 다른 세션은 계속 나갑니다.'],
    ['out', 3, '<span class="v">OUTPUT</span>' + T + '3' + T + '<span class="h">6c730d0a…</span>\\n\n<span class="c">// 엔진 표준 출력의 한 줄 (hex는 소문자, 내용은 예시)</span>', 'WPF가 한 줄씩 읽어 세션 번호로 Pane을 찾습니다.'],
    ['out', 2, '<span class="c">// MainWindow.xaml.cs · TerminalHost.cs</span>\n<span class="k">case</span> <span class="v">"OUTPUT"</span>: … view.CoreWebView2.<span class="k">PostWebMessageAsJson</span>(json)\n…화면에 처리한 뒤: Send(<span class="v">"OUTPUT_ACK"</span>, id, bytes)', 'WPF는 출력을 웹 메시지로 넘기고, 처리한 바이트 수를 <code>OUTPUT_ACK</code>로 엔진에 돌려줘 허용량을 회복시킵니다.'],
    ['out', 1, '<span class="c">// desktop/terminal/terminal.js</span>\n세션별 스트리밍 <span class="k">TextDecoder</span> → <span class="k">terminal.write</span>(text)', '분할된 UTF-8 문자를 세션별 디코더로 이어 붙인 뒤 xterm.js에 씁니다.'],
    ['out', 0, '<span class="c">// xterm.js + 로컬 폭 규칙 (unicodewidth.js)</span>\n화면에 결과가 그려집니다.', 'ConPTY와 같은 칸 수 규칙으로 그려 한글·이모지 줄이 어긋나지 않습니다.']
  ];
  const pkt = $('#pkt'), code = $('#hopcode'), note = $('#hopnote'), stepEls = $$('#steps3 li');
  let cur = -1;
  function set(i) {
    i = clamp(i, 0, ST.length - 1); if (i === cur) return; cur = i;
    const [dir, hop, c, n] = ST[i];
    $$('.hop', rt).forEach((h, k) => { const on = k === hop; h.classList.toggle('on', on); h.classList.toggle('out', dir === 'out'); h.classList.toggle('done', dir === 'in' ? k < hop : k > hop); });
    pkt.style.left = ((hop + .5) / 7 * 100) + '%'; pkt.classList.toggle('out', dir === 'out');
    code.innerHTML = c.replace(/⇥/g, T); note.textContent = ''; note.innerHTML = n;
    stepEls.forEach((s, k) => { s.classList.toggle('on', (k === 0) === (dir === 'in')); s.classList.toggle('done', k === 0 && dir === 'out'); });
  }
  set(0);
  track('tr3', p => set(Math.min(ST.length - 1, Math.floor(p * ST.length))));
  if (!FX) {
    const ctl = document.createElement('div'); ctl.className = 'ctl';
    ctl.innerHTML = '<label class="small mute" for="rs">단계 선택</label><input id="rs" type="range" min="0" max="' + (ST.length - 1) + '" value="0" style="flex:1;min-width:160px;accent-color:var(--mt)">';
    rt.after(ctl); $('#rs').addEventListener('input', e => set(+e.target.value));
  }
  $$('.hop', rt).forEach(h => h.addEventListener('click', () => { if (!FX) { const i = ST.findIndex(s => s[0] === 'in' && s[1] === +h.dataset.i); $('#rs') && ($('#rs').value = i); set(i); } }));
  window.__routeSet = set;
})();

/* ========== S4 프로세스 수명 주기 ========== */
(function life() {
  const tree = $('#ptree'), ol = $('#lsteps'); if (!tree) return;
  const NODES = [
    { id: 'eng', d: 0, t: 'conflux-engine.exe', s: 'Rust 엔진 (세션 3개 예시)' },
    { id: 'pty', d: 1, t: 'ConPTY 핸들', s: '엔진이 소유' },
    { id: 'job', d: 1, t: 'Job Object · 세션 3', s: 'KILL_ON_JOB_CLOSE' },
    { id: 'sh', d: 2, t: 'powershell.exe', s: 'Job에 편입' },
    { id: 'ch', d: 3, t: 'ping.exe', s: '셸의 자손' }
  ];
  const STEPS = [
    ['요청 확인', 'START 3 80 24 · live.len() &lt; 24', '살아 있는 터미널이 24개 미만인지, 작업 폴더가 있는 드라이브 경로인지 확인'],
    ['Job Object 생성', 'CreateJobObjectW + KILL_ON_JOB_CLOSE', 'Job이 닫히면 안의 프로세스를 모두 종료하도록 설정'],
    ['ConPTY 생성', 'CreatePseudoConsole(cols, rows, in, out)', '입출력 파이프에 연결된 가상 콘솔'],
    ['프로세스 생성 (정지 상태)', 'CreateProcessW(… CREATE_SUSPENDED | EXTENDED_STARTUPINFO)', '셸을 멈춘 채로 만들어 두고'],
    ['Job에 편입 후 재개', 'AssignProcessToJobObject → ResumeThread', '편입 실패 시 즉시 종료. 자손은 자동으로 같은 Job에 속함'],
    ['실행 중', 'reader · writer · wait 스레드', '출력·입력·종료 감시를 스레드로 분리']
  ];
  const PATHS = {
    stop: ['사용자가 중지(STOP)', 'TerminateJobObject(job, 130)', 'Job 안 셸과 자손을 한 번에 종료'],
    self: ['셸이 스스로 종료', 'WaitForSingleObject → TerminateJobObject(job, 1)', '셸이 끝나도 남은 자손을 Job 종료로 정리'],
    close: ['앱 창을 닫음', 'stdin EOF → Message::End → drop(live) → Terminal::drop → stop()', '엔진이 입력 파이프 종료를 감지해 모든 세션을 정리하고 끝남']
  };
  ol.innerHTML = STEPS.map(s => `<li class="on"><b>${s[0]}</b><code>${s[1]}</code><span class="small mute">${s[2]}</span></li>`).join('') +
    Object.entries(PATHS).map(([k, v]) => `<li data-p="${k}"><b>종료 ${k === 'stop' ? '①' : k === 'self' ? '②' : '③'} · ${v[0]}</b><code>${v[1]}</code><span class="small mute">${v[2]}</span></li>`).join('');
  tree.innerHTML = NODES.map(n => `<span class="pn live" data-id="${n.id}" style="--d:${n.d}">${n.t}<small>${n.s}</small></span>`).join('') + '<div class="small" style="margin-top:12px;color:var(--ink2)">남은 프로세스: <b id="alive">5</b> / 5 <i class="ev sim">시뮬레이션</i></div>';
  const alive = () => $('#alive').textContent = $$('.pn.live', tree).length;
  const ORDER = { stop: ['job', 'ch', 'sh', 'pty'], self: ['sh', 'ch', 'job', 'pty'], close: ['job', 'ch', 'sh', 'pty', 'eng'] };
  let timers = [];
  function reset() { timers.forEach(clearTimeout); timers = []; $$('.pn', tree).forEach(n => n.className = 'pn live'); $$('#lsteps li').forEach((li, k) => li.classList.toggle('on', k < STEPS.length)); $$('#lifeBtns button').forEach(b => b.setAttribute('aria-pressed', 'false')); alive(); }
  function run(p) {
    reset(); $$('#lifeBtns button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === p)));
    $$('#lsteps li').forEach((li, k) => li.classList.toggle('on', k >= STEPS.length ? li.dataset.p === p : true));
    ORDER[p].forEach((id, k) => timers.push(setTimeout(() => { const n = tree.querySelector(`[data-id=${id}]`); if (n) n.className = 'pn dead'; alive(); }, FX ? 450 * (k + 1) : 0)));
  }
  $$('#lifeBtns button').forEach(b => b.addEventListener('click', () => b.dataset.p === 'reset' ? reset() : run(b.dataset.p)));
  reset();
})();

/* ========== S5 출력 흐름 제어 시뮬레이션 ========== */
(function flow() {
  if (!$('#slowBtn')) return;
  const CH = 8192, WIN = 2560 * 1024, QCAP = 16, PROD = 4, DISP = 8, OLD_BUF = 256 * 1024;
  const kb = n => Math.round(n / 1024).toLocaleString('ko-KR');
  let A, B, slow, timer = 0;
  const mkB = () => ({ q: [[], []], held: [null, null], credit: [WIN, WIN], got: [0, 0] });
  const mkA = () => ({ q: [], buf: [0, 0], got: [0, 0], blocked: false });
  function reset() { A = mkA(); B = mkB(); slow = false; $('#slowBtn').setAttribute('aria-pressed', 'false'); $('#slowBtn').textContent = 'Pane 2 소비 지연 시작'; render(); }
  function tick() {
    /* 후: output.rs Lane 규칙 — 대기열 16, 허용량 credit, 넘는 조각은 1개 보류 */
    for (let l = 0; l < 2; l++) for (let k = 0; k < PROD; k++) if (B.q[l].length + (B.held[l] ? 1 : 0) < QCAP + 1 && B.q[l].length < QCAP) B.q[l].push(CH);
    let budget = DISP;
    for (let l = 0; l < 2 && budget > 0; l++) {
      while (budget > 0) {
        const c = B.held[l] || B.q[l].shift(); if (c == null) break;
        if (c > B.credit[l]) { B.held[l] = c; break; }
        B.held[l] = null; B.credit[l] -= c; B.got[l] += c; budget--;
        if (!(l === 1 && slow)) B.credit[l] = Math.min(WIN, B.credit[l] + c); /* ACK: 소비가 정상이면 즉시 반환 */
      }
    }
    /* 전: 하나의 공유 선로 — 맨 앞 조각을 받을 수 없으면 모두 대기 (개념 모델) */
    for (let k = 0; k < PROD; k++) for (let l = 0; l < 2; l++) if (A.q.length < QCAP) A.q.push(l);
    let b2 = DISP;
    while (b2 > 0 && A.q.length) {
      const l = A.q[0];
      if (l === 1 && slow) { if (A.buf[1] + CH > OLD_BUF) { A.blocked = true; break; } A.buf[1] += CH; }
      A.q.shift(); A.got[l] += CH; b2--;
    }
  }
  function render() {
    $('#a1').textContent = kb(A.got[0]) + ' KB'; $('#a2').textContent = '수신 ' + kb(A.got[1]) + ' KB';
    $('#ab1').style.width = clamp(A.got[0] / (WIN * 2)) * 100 + '%'; $('#ab2').style.width = clamp(A.buf[1] / OLD_BUF) * 100 + '%';
    $('#ao').textContent = kb(A.got[0]); $('#ab2').parentElement.classList.toggle('stall', A.blocked);
    $('#b1').textContent = kb(B.got[0]) + ' KB'; $('#b2').textContent = '남은 허용량 ' + kb(B.credit[1]) + ' KB';
    $('#bb1').style.width = clamp(B.got[0] / (WIN * 2)) * 100 + '%'; $('#bb2').style.width = clamp(B.credit[1] / WIN) * 100 + '%';
    $('#bo').textContent = kb(B.got[0]); $('#bb2').parentElement.classList.toggle('stall', B.credit[1] < CH);
  }
  function loop() { tick(); render(); }
  const sec = $('#s5'); let vis = false;
  new IntersectionObserver(e => { vis = e[0].isIntersecting; clearInterval(timer); if (vis && FX) timer = setInterval(loop, 60); }).observe(sec);
  $('#slowBtn').addEventListener('click', () => { slow = !slow; $('#slowBtn').setAttribute('aria-pressed', String(slow)); $('#slowBtn').textContent = slow ? 'Pane 2 소비 지연 해제' : 'Pane 2 소비 지연 시작'; if (!FX) { for (let i = 0; i < 80; i++) tick(); render(); } });
  $('#flowReset').addEventListener('click', reset);
  if (!FX) { const st = $('#slowBtn'); const adv = document.createElement('button'); adv.className = 'btn'; adv.type = 'button'; adv.textContent = '+ 5초 진행'; adv.addEventListener('click', () => { for (let i = 0; i < 80; i++) tick(); render(); }); st.after(adv); }
  reset();
  window.__flowPrint = () => { reset(); slow = true; for (let i = 0; i < 160; i++) tick(); render(); };
  window.__flowReset = reset;
})();

/* ========== S6 Hook 허용 목록 ========== */
(function hook() {
  const hk = $('#hk'); if (!hk) return;
  const input = { session_id: 's9', prompt_id: 'p3', transcript_path: 'C:\\Users\\x\\t.jsonl', cwd: 'C:\\w', hook_event_name: 'SubagentStop', last_assistant_message: 'he said "agent_id":"evil" and {"agent_type":"x"}', background_tasks: [{ agent_id: 'nested' }], agent_id: 'real', agent_type: 'Explore', stop_hook_active: false };
  const KEEP = { hook_event_name: 'e', session_id: 's', agent_id: 'a', agent_type: 't' };
  const lines = Object.entries(input).map(([k, v]) => { const keep = k in KEEP; return `<div><span class="${keep ? 'keep' : 'drop'}">  "${esc(k)}": ${esc(JSON.stringify(v))}</span>,</div>`; });
  $('#hkin').innerHTML = '<div>{</div>' + lines.join('') + '<div>}</div>';
  const out = {}; for (const k of Object.keys(KEEP)) out[KEEP[k]] = input[k]; const ordered = { e: out.e, s: out.s, a: out.a, t: out.t, at: 1764000000000 };
  $('#hkout').innerHTML = esc(JSON.stringify(ordered)) + '<div class="c" style="margin-top:8px">// 저장 대상: e 이벤트 · s 세션 · a 에이전트 ID · t 종류 · at 시각(ms)</div>';
  const run = on => hk.classList.toggle('run', on);
  $('#hkRun').addEventListener('click', () => run(true)); $('#hkReset').addEventListener('click', () => run(false));
  window.__hkRun = run;
})();

/* ========== S7 글자 폭 (scripts/terminal-unicode-check.mjs 실행 결과, ConPTY 칸 수 / xterm.js 기본 / 로컬 규칙) ========== */
(function width() {
  const tb = $('#wtab tbody'); if (!tb) return;
  const R = [['A', 'ascii', 1, 1, 1], ['한', 'hangul', 2, 2, 2], ['漢', 'cjk', 2, 2, 2], ['Ａ', 'fullwidth', 2, 2, 2], ['é', 'combining', 2, 1, 2], ['😀', 'emoji', 2, 1, 2], ['👩‍💻', 'zwj', 5, 2, 5], ['👨‍👩‍👧‍👦', 'family', 11, 4, 11], ['🇰🇷', 'flag', 4, 2, 4], ['🇰', 'regional', 2, 1, 2], ['👍🏽', 'skinTone', 4, 2, 4], ['❤', 'heart', 1, 1, 1], ['❤️', 'vs16', 2, 1, 2], ['❤︎', 'vs15', 2, 1, 2], ['1️⃣', 'keycap', 3, 1, 3], ['☀', 'sun', 1, 1, 1], ['☀️', 'sunVs16', 2, 1, 2], ['⌚', 'watch', 2, 1, 2], ['🫠', 'newEmoji', 2, 1, 2], ['A‍B', 'plainZwj', 3, 2, 3], ['A️', 'plainVs16', 2, 1, 2], ['𝄞', 'nonEmojiAstral', 1, 1, 1], ['𠀀', 'supplementaryCjk', 2, 2, 2], ['が', 'decomposedKana', 4, 2, 4], ['한漢Ａé😀👩‍💻🇰🇷👍🏽❤️', 'mixed', 25, 15, 25]];
  let bad = 0;
  tb.innerHTML = R.map(r => { const mis = r[2] !== r[3]; bad += mis; return `<tr class="${mis ? 'bad' : ''}"><td class="s">${esc(r[0])}</td><td><code>${r[1]}</code></td><td class="r num">${r[2]}</td><td class="r num x">${r[3]}</td><td class="r num">${r[4]}${r[4] === r[2] ? ' <span class="tick">✓</span>' : ''}</td><td class="mute small">${mis ? '불일치' : ''}</td></tr>`; }).join('');
  tb.dataset.bad = bad;
  $('#wOnly').addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); $$('tr:not(.bad)', tb).forEach(tr => tr.hidden = on); });
})();

/* ========== 인쇄 ========== */
function toPrint() { $$('details').forEach(d => d.open = true); window.__flowPrint && window.__flowPrint(); window.__hkRun && window.__hkRun(true); window.__routeSet && window.__routeSet(3); }
function fromPrint() { window.__flowReset && window.__flowReset(); window.__hkRun && window.__hkRun(false); tracks.forEach(t => t.last = -1); schedule(); }
addEventListener('beforeprint', toPrint); addEventListener('afterprint', fromPrint);
$('#printBtn') && $('#printBtn').addEventListener('click', () => print());
schedule();
})();
