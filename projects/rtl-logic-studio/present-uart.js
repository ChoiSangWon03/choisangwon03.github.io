/* app.js 의 valueAt ~ fmt 를 그대로 옮김 (생성: 기술 문서 시연과 같은 규칙) */
window.RTLUart = (function () {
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
    var baud = o.baud, dataBits = 8, parity = o.parity, stopBits = 1, from = 0, to = Infinity;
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
  return { decodeUart: decodeUart, encode: encode, fmt: fmt };
})();
