/* RTL Logic Studio showcase. 정적 HTML이 기본이고, 이 스크립트는 탭과 UART 해석 시연만 켭니다. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- 갤러리 탭 ---------- */
  var tabs = $$('.tabs button'), shots = $$('#gallery .g');
  tabs.forEach(function (b) {
    b.addEventListener('click', function () {
      var i = b.getAttribute('data-shot');
      tabs.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      shots.forEach(function (g) { g.classList.toggle('on', g.getAttribute('data-i') === i); });
    });
  });

  /* ---------- UART 해석 ---------- */
  // 코드 재현: desktop/ui/uart-decode.js 의 valueAt / decodeUart 와 같은 규칙 (틱 단위 ps)
  function valueAt(changes, tick) {
    var left = 0, right = changes.length;
    while (left < right) {
      var mid = (left + right) >>> 1;
      if (changes[mid][0] <= tick) left = mid + 1; else right = mid;
    }
    return left ? changes[left - 1][1] : null;
  }
  function overlaps(gaps, a, b) { return gaps.some(function (g) { return g[0] < b && g[1] > a; }); }
  function asciiOf(byte) { return byte >= 32 && byte < 127 ? String.fromCharCode(byte) : '·'; }
  function decodeUart(signal, o) {
    var changes = signal.changes || [], gaps = signal.gaps || [];
    var baud = o.baud, dataBits = 8, parity = o.parity, stopBits = 1, from = 0, to = signal.end;
    var bit = 1e12 / baud, parityBits = parity === 'none' ? 0 : 1;
    var frames = [], unknown = [], cursor = from, previous = valueAt(changes, from - 1);
    for (var n = 0; n < changes.length; n++) {
      var tick = changes[n][0], value = changes[n][1];
      if (tick < from) continue;
      var edge = previous !== '0' && value === '0';
      previous = value;
      if (!edge || tick < cursor) continue;
      var frameEnd = tick + (1 + dataBits + parityBits + stopBits) * bit;
      if (frameEnd > to) return { frames: frames, unknown: unknown, pending: { startPs: tick } };
      if (overlaps(gaps, tick - bit, frameEnd)) { unknown.push({ startPs: tick, endPs: frameEnd }); cursor = frameEnd; continue; }
      if (valueAt(changes, tick + bit / 2) !== '0') continue;
      var byte = 0, ones = 0, known = true, k, s;
      for (k = 0; k < dataBits; k++) {
        s = valueAt(changes, tick + (1.5 + k) * bit);
        if (s !== '0' && s !== '1') { known = false; break; }
        if (s === '1') { byte |= 1 << k; ones++; }
      }
      var parityError = false, frameError = false;
      if (known && parityBits) {
        s = valueAt(changes, tick + (1.5 + dataBits) * bit);
        if (s !== '0' && s !== '1') known = false;
        else parityError = parity === 'even' ? (ones + Number(s)) % 2 !== 0 : (ones + Number(s)) % 2 !== 1;
      }
      for (var j = 0; known && j < stopBits; j++) {
        s = valueAt(changes, tick + (1.5 + dataBits + parityBits + j) * bit);
        if (s !== '0' && s !== '1') known = false;
        else if (s !== '1') frameError = true;
      }
      if (!known) { unknown.push({ startPs: tick, endPs: frameEnd }); cursor = frameEnd; continue; }
      frames.push({ startPs: tick, endPs: frameEnd, byte: byte, hex: byte.toString(16).toUpperCase().padStart(2, '0'), ascii: asciiOf(byte), parityError: parityError, frameError: frameError });
      cursor = tick + (1 + dataBits + parityBits + stopBits - 0.5) * bit;
    }
    return { frames: frames, unknown: unknown, pending: null };
  }

  // 시연용 가상 신호: tests/uart-decode.test.mjs 의 독립 인코더와 같은 비트 순서
  function encode(bytes, o) {
    var bit = 1e12 / o.baud, changes = [[0, '1']], at = o.start;
    bytes.forEach(function (byte, idx) {
      var bits = [0], ones = 0, i;
      for (i = 0; i < 8; i++) { var b = (byte >> i) & 1; ones += b; bits.push(b); }
      if (o.parity !== 'none') bits.push(((o.parity === 'even' ? ones % 2 : 1 - ones % 2)) ^ ((idx === 0 && o.badParity) ? 1 : 0));
      bits.push((idx === 0 && o.badStop) ? 0 : 1);
      var last = changes[changes.length - 1][1];
      bits.forEach(function (v, k) {
        var t = Math.round(at + k * bit);
        if (String(v) !== last) { changes.push([t, String(v)]); last = String(v); }
      });
      if (last !== '1') changes.push([Math.round(at + bits.length * bit), '1']);
      at += (bits.length + 2) * bit; // 프레임 사이에 유휴(1) 2비트
    });
    return { changes: changes, end: at, bit: bit };
  }

  function fmt(ps) {
    var us = ps / 1e6;
    if (us >= 1000) return (us / 1000).toFixed(3) + ' ms';
    return us.toFixed(2) + ' µs';
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var T = $('#uTxt');
  if (T) {
    var els = ['uTb', 'uRb', 'uTp', 'uRp', 'uBp', 'uBs', 'uGap'].map(function (id) { return document.getElementById(id); });
    var NS = 'http://www.w3.org/2000/svg';
    function run() {
      var text = T.value.replace(/[^\x20-\x7e]/g, '').slice(0, 6);
      var bytes = text.split('').map(function (c) { return c.charCodeAt(0); });
      var tb = +$('#uTb').value, rb = +$('#uRb').value, tp = $('#uTp').value, rp = $('#uRp').value;
      var bitTx = 1e12 / tb;
      var sig = encode(bytes, { baud: tb, parity: tp, badParity: $('#uBp').checked && tp !== 'none', badStop: $('#uBs').checked, start: bitTx });
      var gaps = [];
      if ($('#uGap').checked && bytes.length) gaps.push([bitTx + 4 * bitTx, bitTx + 6 * bitTx]);
      var res = decodeUart({ changes: sig.changes, gaps: gaps, end: Math.max(sig.end + bitTx, 12 * bitTx) }, { baud: rb, parity: rp });

      // 결과 표
      var body = $('#uTab tbody');
      body.innerHTML = res.frames.map(function (f) {
        var st = f.parityError ? '패리티 오류' : f.frameError ? '정지 비트 오류' : '정상';
        return '<tr><td class="num">' + fmt(f.startPs) + '</td><td class="num">' + f.hex + '</td><td>' + esc(f.ascii) + '</td><td class="' + (st === '정상' ? 'ok' : 'bad') + '">' + st + '</td></tr>';
      }).join('') || '<tr><td colspan="4" class="mute">해석된 프레임이 없습니다</td></tr>';
      $('#uText').textContent = res.frames.length ? res.frames.map(function (f) { return f.ascii; }).join('') : '(해석된 문자 없음)';
      $('#uUnk').textContent = res.unknown.length
        ? '확인 불가 구간 ' + res.unknown.length + '개: ' + res.unknown.map(function (u) { return fmt(u.startPs) + ' ~ ' + fmt(u.endPs); }).join(', ') + ' · 기록되지 않은 구간은 문자로 채우지 않습니다.'
        : (rb !== tb || rp !== tp ? '송신과 해석 설정이 다릅니다. 문자가 달라지거나 프레임 오류가 날 수 있습니다.' : '');

      if (res.pending) $('#uUnk').textContent += ($('#uUnk').textContent ? ' · ' : '') + '관측 범위 안에서 완성되지 않은 프레임 후보: ' + fmt(res.pending.startPs) + ' 시작, 확인 불가';

      // 파형
      var svg = $('#uWave'); while (svg.firstChild) svg.removeChild(svg.firstChild);
      var W = 560, X0 = 8, X1 = 552, Y1 = 40, Y0 = 100, total = Math.max(sig.end + bitTx, 12 * bitTx);
      var sx = function (t) { return X0 + (t / total) * (X1 - X0); };
      function add(name, attrs, txt) {
        var e = document.createElementNS(NS, name);
        for (var k in attrs) e.setAttribute(k, attrs[k]);
        if (txt != null) e.textContent = txt;
        svg.appendChild(e); return e;
      }
      add('line', { x1: X0, x2: X1, y1: 128, y2: 128, 'class': 'ax' });
      gaps.forEach(function (g) { add('rect', { x: sx(g[0]), y: 20, width: sx(g[1]) - sx(g[0]), height: 98, 'class': 'gp' }); });
      var d = 'M' + sx(0) + ' ' + Y1, level = '1', ch = sig.changes;
      for (var i = 1; i < ch.length; i++) {
        d += ' H' + sx(ch[i][0]) + ' V' + (ch[i][1] === '1' ? Y1 : Y0);
      }
      d += ' H' + X1;
      add('path', { d: d, 'class': 'sig' });
      add('text', { x: X0, y: 16 }, '1'); add('text', { x: X0, y: 112 }, '0');
      res.frames.forEach(function (f) {
        for (var k = 0; k < 8 + 2 + (rp === 'none' ? 0 : 1) - 1; k++) {
          var t = f.startPs + (1.5 + k) * (1e12 / rb);
          if (t < total) add('circle', { cx: sx(t), cy: 124, r: 2.4, 'class': 'smp' });
        }
      });
      add('text', { x: X0, y: 146 }, '주황 점 = 해석 쪽이 표본을 읽은 시각(비트 중앙)');
      $('#uWaveCap').textContent = '송신 ' + tb + ' baud · 해석 ' + rb + ' baud. 붉은 영역은 기록되지 않은 구간.';
    }
    els.concat([T]).forEach(function (e) { e.addEventListener('input', run); e.addEventListener('change', run); });
    run();
  }

  /* ---------- 인쇄 ---------- */
  var pb = $('#printBtn');
  if (pb) pb.addEventListener('click', function () { $$('details').forEach(function (d) { d.open = true; }); window.print(); });
})();
