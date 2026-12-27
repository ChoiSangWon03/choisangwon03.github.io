/* CONFLUX 발표 화면. 경로 설명(H·T·ST)과 글자 폭 표(R)는 app.js 원문을 옮긴 것이고,
   흐름 제어는 app.js의 tick() 규칙을 그대로 쓴다. */
(() => {
'use strict';
const Deck = window.Deck;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* 02 키 입력의 길 */
  const H = ['xterm.js', 'WebView2', 'WPF 앱', '익명 파이프', 'Rust 엔진', 'ConPTY', '셸 · 에이전트'];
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
  $('hops').innerHTML = H.map(n => '<li>' + n + '</li>').join('');
Deck.scene('route', step => {
  const [dir, hop, c, n] = ST[Deck.isFlow() ? 0 : Math.min(step, ST.length - 1)];
  [...$('hops').children].forEach((li, k) => { li.className = k === hop ? (dir === 'out' ? 'out on' : 'on') : (dir === 'out' || k < hop ? 'done' : ''); });
  $('hopCode').innerHTML = c.replace(/⇥/g, T); $('hopNote').innerHTML = n;
});
/* 문서 흐름에서는 단계를 눌러 볼 수 있게 한다 */
[...$('hops').children].forEach((li, k) => { li.tabIndex = 0; const go = () => { const [, , c, n] = ST.find(s => s[0] === 'in' && s[1] === k); [...$('hops').children].forEach((x, j) => x.className = j === k ? 'on' : ''); $('hopCode').innerHTML = c.replace(/⇥/g, T); $('hopNote').innerHTML = n; }; li.onclick = () => { if (Deck.isFlow()) go(); }; li.onkeydown = e => { if (Deck.isFlow() && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(); } }; });

/* 03 프로세스 수명 주기 */
const NODES = [['eng', 0, 'conflux-engine.exe', 'Rust 엔진'], ['pty', 1, 'ConPTY 핸들', '엔진이 소유'], ['job', 1, 'Job Object', 'KILL_ON_JOB_CLOSE'], ['sh', 2, 'powershell.exe', 'Job에 편입'], ['ch', 3, 'ping.exe', '셸의 자손']];
const END = {
  stop: [['job', 'ch', 'sh', 'pty'], 'TerminateJobObject(job, 130) — Job 안의 셸과 자손을 한 번에 종료합니다.'],
  self: [['sh', 'ch', 'job', 'pty'], '셸이 끝나도 TerminateJobObject(job, 1)로 남은 자손을 정리합니다.'],
  close: [['job', 'ch', 'sh', 'pty', 'eng'], '입력 파이프가 닫히면 엔진이 모든 세션을 정리하고 끝납니다.']
};
const tree = $('ptree'), lifeV = $('lifeV'), idle = lifeV.textContent;
tree.innerHTML = NODES.map(n => '<li data-id="' + n[0] + '" style="--d:' + n[1] + '">' + n[2] + '<small>' + n[3] + '</small></li>').join('');
[...$('lifeBtns').children].forEach(b => b.onclick = () => {
  const e = END[b.dataset.p];
  [...tree.children].forEach(li => li.classList.toggle('dead', !!e && e[0].includes(li.dataset.id)));
  [...$('lifeBtns').children].forEach(x => x.dataset.p !== 'reset' && x.setAttribute('aria-pressed', String(x === b)));
  lifeV.textContent = e ? e[1] : idle;
});

/* 04 흐름 제어 */
const CH = 8192, WIN = 2560 * 1024, QCAP = 16, PROD = 4, DISP = 8, OLD_BUF = 256 * 1024;
let A, B, slow;
const kb = n => Math.round(n / 1024).toLocaleString('ko-KR');
function tick() {
  for (let l = 0; l < 2; l++) for (let k = 0; k < PROD; k++) if (B.q[l].length < QCAP) B.q[l].push(CH);
  let budget = DISP;
  for (let l = 0; l < 2 && budget > 0; l++) while (budget > 0) {
    const c = B.held[l] || B.q[l].shift(); if (c == null) break;
    if (c > B.credit[l]) { B.held[l] = c; break; }
    B.held[l] = null; B.credit[l] -= c; B.got[l] += c; budget--;
    if (!(l === 1 && slow)) B.credit[l] = Math.min(WIN, B.credit[l] + c);
  }
  for (let k = 0; k < PROD; k++) for (let l = 0; l < 2; l++) if (A.q.length < QCAP) A.q.push(l);
  let b2 = DISP;
  while (b2 > 0 && A.q.length) {
    const l = A.q[0];
    if (l === 1 && slow) { if (A.buf + CH > OLD_BUF) break; A.buf += CH; }
    A.q.shift(); A.got[l] += CH; b2--;
  }
}
function draw() {
  const max = Math.max(A.got[0], B.got[0], WIN * 2);
  $('ab1').style.width = A.got[0] / max * 100 + '%'; $('bb1').style.width = B.got[0] / max * 100 + '%';
  $('a1').textContent = kb(A.got[0]) + ' KB'; $('b1').textContent = kb(B.got[0]) + ' KB';
  $('b2').textContent = 'Pane 2 남은 허용량 ' + kb(B.credit[1]) + ' KB';
}
function reset() { A = { q: [], buf: 0, got: [0, 0] }; B = { q: [[], []], held: [null, null], credit: [WIN, WIN], got: [0, 0] }; slow = false; $('slowBtn').setAttribute('aria-pressed', 'false'); draw(); }
const run = () => { for (let i = 0; i < 80; i++) tick(); draw(); };
$('slowBtn').onclick = () => { slow = !slow; $('slowBtn').setAttribute('aria-pressed', String(slow)); run(); };
$('stepBtn').onclick = run; $('flowReset').onclick = reset; reset();

/* 06 글자 폭 */
  const R = [['A', 'ascii', 1, 1, 1], ['한', 'hangul', 2, 2, 2], ['漢', 'cjk', 2, 2, 2], ['Ａ', 'fullwidth', 2, 2, 2], ['é', 'combining', 2, 1, 2], ['😀', 'emoji', 2, 1, 2], ['👩‍💻', 'zwj', 5, 2, 5], ['👨‍👩‍👧‍👦', 'family', 11, 4, 11], ['🇰🇷', 'flag', 4, 2, 4], ['🇰', 'regional', 2, 1, 2], ['👍🏽', 'skinTone', 4, 2, 4], ['❤', 'heart', 1, 1, 1], ['❤️', 'vs16', 2, 1, 2], ['❤︎', 'vs15', 2, 1, 2], ['1️⃣', 'keycap', 3, 1, 3], ['☀', 'sun', 1, 1, 1], ['☀️', 'sunVs16', 2, 1, 2], ['⌚', 'watch', 2, 1, 2], ['🫠', 'newEmoji', 2, 1, 2], ['A‍B', 'plainZwj', 3, 2, 3], ['A️', 'plainVs16', 2, 1, 2], ['𝄞', 'nonEmojiAstral', 1, 1, 1], ['𠀀', 'supplementaryCjk', 2, 2, 2], ['が', 'decomposedKana', 4, 2, 4], ['한漢Ａé😀👩‍💻🇰🇷👍🏽❤️', 'mixed', 25, 15, 25]];
function widths() {
  const fixed = $('wFix').getAttribute('aria-pressed') === 'true';
  let bad = 0;
  $('glyphs').innerHTML = R.map(r => {
    const shown = fixed ? r[4] : r[3], mis = shown !== r[2], was = r[3] !== r[2];
    bad += mis;
    return '<li class="' + (mis ? 'bad' : was ? 'fixed' : '') + (r[1] === 'mixed' ? ' wide' : '') + '" title="' + r[1] + '"><span>' + esc(r[0]) + '</span><b>ConPTY ' + r[2] + '</b><b>화면 ' + shown + '</b></li>';
  }).join('');
  $('wV').textContent = '불일치 ' + bad + ' / ' + R.length;
}
$('wFix').onclick = () => { $('wFix').setAttribute('aria-pressed', String($('wFix').getAttribute('aria-pressed') !== 'true')); widths(); };
widths();

Deck.start();
})();
