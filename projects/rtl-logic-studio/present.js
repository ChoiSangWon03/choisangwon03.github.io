/* RTL Logic Studio 발표 화면. UART 해석은 present-uart.js(app.js 원문)를 그대로 쓴다. */
(() => {
'use strict';
const Deck = window.Deck, U = window.RTLUart;
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const on = id => $(id).getAttribute('aria-pressed') === 'true';

function run() {
  const bytes = [...$('uTxt').value.replace(/[^\x20-\x7e]/g, '').slice(0, 6)].map(c => c.charCodeAt(0));
  const tb = +$('uTb').value, rb = +$('uRb').value, tp = $('uTp').value, rp = $('uRp').value, bit = 1e12 / tb;
  const sig = U.encode(bytes, { baud: tb, parity: tp, badParity: on('uBp') && tp !== 'none', badStop: on('uBs'), start: bit });
  const gaps = on('uGap') && bytes.length ? [[bit * 5, bit * 7]] : [];
  const res = U.decodeUart({ changes: sig.changes, gaps }, { baud: rb, parity: rp });

  const svg = $('uW'), small = Deck.isFlow(), W = Deck.width(svg, 1600), H = small ? 120 : 220, y1 = small ? 20 : 40, y0 = H - (small ? 34 : 60);
  const total = Math.max(sig.end + bit, 12 * bit), sx = t => 6 + t / total * (W - 12);
  let g = gaps.map(p => '<rect class="gp" x="' + sx(p[0]) + '" y="' + (y1 - 14) + '" width="' + (sx(p[1]) - sx(p[0])) + '" height="' + (y0 - y1 + 28) + '"/>').join('');
  let d = 'M' + sx(0) + ' ' + y1;
  for (let i = 1; i < sig.changes.length; i++) d += 'H' + sx(sig.changes[i][0]) + 'V' + (sig.changes[i][1] === '1' ? y1 : y0);
  g += '<path class="sig" d="' + d + 'H' + (W - 6) + '"/>';
  res.frames.forEach(f => {
    for (let k = 0; k < 9 + (rp === 'none' ? 0 : 1); k++) { const t = f.startPs + (1.5 + k) * (1e12 / rb); if (t < total) g += '<circle class="smp" cx="' + sx(t) + '" cy="' + (y0 + 14) + '" r="' + (small ? 2 : 5) + '"/>'; }
  });
  g += '<text x="6" y="' + (H - 4) + '">점 = 해석 쪽 표본 시각</text>';
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = g;

  $('uF').innerHTML = res.frames.map(f => {
    const st = f.parityError ? '패리티 오류' : f.frameError ? '정지 비트 오류' : '정상';
    return '<li class="' + (st === '정상' ? '' : 'bad') + '">' + esc(f.ascii) + '<small>0x' + f.hex + ' · ' + U.fmt(f.startPs) + ' · ' + st + '</small></li>';
  }).join('');
  const bad = res.unknown.length || res.frames.some(f => f.parityError || f.frameError) || rb !== tb || rp !== tp;
  $('uV').classList.toggle('bad', !!bad);
  $('uV').textContent = res.unknown.length ? '확인 불가 구간 ' + res.unknown.length + '개 — 기록되지 않은 구간은 문자로 채우지 않습니다.'
    : rb !== tb || rp !== tp ? '송신과 해석 설정이 다릅니다.' : bad ? '오류를 표시합니다.' : res.frames.length ? '정상 해석: ' + res.frames.map(f => f.ascii).join('') : '해석된 프레임이 없습니다.';
}
['uTxt', 'uTb', 'uRb', 'uTp', 'uRp'].forEach(id => { $(id).addEventListener('input', run); $(id).addEventListener('change', run); });
['uBp', 'uBs', 'uGap'].forEach(id => { $(id).onclick = () => { $(id).setAttribute('aria-pressed', String(!on(id))); run(); }; });

Deck.onLayout(run);
Deck.start();
})();
