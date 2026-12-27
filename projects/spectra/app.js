/* SPECTRA showcase. 정적 HTML이 기본이고, 이 스크립트는 확대·계산기·평활 시연만 켭니다. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var pb = $('#printBtn'); if (pb) pb.addEventListener('click', function () { window.print(); });

  /* 라이트박스 */
  var lb = $('#lb'), lbImg = $('#lbImg'), lbCap = $('#lbCap'), lbX = $('#lbX'), lastFocus = null;
  function openLb(img) {
    lastFocus = document.activeElement;
    lbImg.src = img.currentSrc || img.src; lbImg.alt = img.alt; lbCap.textContent = img.getAttribute('data-cap') || '';
    lb.classList.add('on'); lbX.focus();
  }
  function closeLb() { lb.classList.remove('on'); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  $$('.zoomable').forEach(function (i) {
    i.tabIndex = 0;
    i.addEventListener('click', function () { openLb(i); });
    i.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLb(i); } });
  });
  lbX.addEventListener('click', closeLb);
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && lb.classList.contains('on')) closeLb(); });

  /* 장면 2: sculpture.js 의 식 (intensity = I) */
  var mb = $('#mb');
  if (mb) {
    var mm = $('#mm'), mh = $('#mh'), mt = $('#mt'), mi = $('#mi'), mo = $('#mo');
    var calc = function () {
      var b = +mb.value, m = +mm.value, h = +mh.value, t = +mt.value, I = +mi.value;
      $('#mbV').textContent = b.toFixed(2); $('#mmV').textContent = m.toFixed(2); $('#mhV').textContent = h.toFixed(2);
      $('#mtV').textContent = t.toFixed(2); $('#miV').textContent = I.toFixed(2);
      var knot = 1 + b * I * 0.16 + t * I * 0.045;
      var width = 0.30 + m * I * 0.22;
      var bloom = 0.88 + h * I * 0.24 + t * I * 0.15;
      mo.innerHTML = '매듭 배율 <b>' + knot.toFixed(4) + '</b><br>리본 폭(안쪽 층) <b>' + width.toFixed(4) + '</b><br>블룸 강도 <b>' + bloom.toFixed(4) + '</b>';
      /* 막대: 각 식이 가질 수 있는 범위(I 최대 1.5, 입력 최대 1)에 대한 비율 */
      $('#b1').style.width = ((knot - 1) / (0.16 * 1.5 + 0.045 * 1.5) * 100).toFixed(1) + '%';
      $('#b2').style.width = ((width - 0.30) / (0.22 * 1.5) * 100).toFixed(1) + '%';
      $('#b3').style.width = ((bloom - 0.88) / (0.24 * 1.5 + 0.15 * 1.5) * 100).toFixed(1) + '%';
    };
    [mb, mm, mh, mt, mi].forEach(function (e) { e.addEventListener('input', calc); });
    $('#mcal').addEventListener('click', function () { mb.value = 0.43; mm.value = 0.0; mh.value = 0.0; mt.value = 0; mi.value = 1; calc(); });
    calc();
  }

  /* 장면 3: signal.js 의 smooth() 를 그대로 옮김 */
  function smooth(current, target, dt, attack, release) {
    attack = attack === undefined ? 0.055 : attack; release = release === undefined ? 0.28 : release;
    return current + (target - current) * (1 - Math.exp(-Math.max(0, dt) / (target > current ? attack : release)));
  }
  var sIn = $('#sIn');
  if (sIn) {
    var T = 1.6, ON = 1 / 6, OFF = 5 / 6, EPS = 1e-9;
    var X = function (t) { return 40 + t / T * 600; }, Y = function (v) { return 200 - v * 180; };
    var target = function (t) { return (t >= ON - EPS && t < OFF - EPS) ? 1 : 0; };
    var run = function (fps) {
      var dt = 1 / fps, v = 0, out = [], n = Math.floor(T * fps + EPS);
      for (var i = 0; i <= n; i++) { var t = i * dt; v = smooth(v, target(t - dt), dt); out.push([t, v]); }
      return out;
    };
    var a = run(30), b = run(144);
    sIn.setAttribute('points', [[0, 0], [ON, 0], [ON, 1], [OFF, 1], [OFF, 0], [T, 0]].map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' '));
    $('#s144').setAttribute('points', b.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' '));
    var g = $('#s30'), NS = 'http://www.w3.org/2000/svg';
    a.forEach(function (p) { var c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', X(p[0]).toFixed(1)); c.setAttribute('cy', Y(p[1]).toFixed(1)); c.setAttribute('r', 3); c.setAttribute('class', 'c-lo'); g.appendChild(c); });
    /* 두 프레임률이 같은 시각(1/6 s 의 배수)에 가진 값을 비교 */
    var maxd = 0, cnt = 0;
    a.forEach(function (p, i) {
      var k = Math.round(p[0] * 6); if (Math.abs(p[0] * 6 - k) > 1e-6) return;
      var j = Math.round(k / 6 * 144), q = b[j]; if (!q) return;
      maxd = Math.max(maxd, Math.abs(p[1] - q[1])); cnt++;
    });
    var at = function (arr, t, fps) { return arr[Math.round(t * fps)][1]; };
    $('#so').innerHTML = '두 곡선이 겹치는 <b>' + cnt + '개 시각</b>에서 값의 최대 차이: <b>' + maxd.toExponential(1) + '</b><br>1.0 s 시점 값: 30 fps <b>' + at(a, 1, 30).toFixed(4) + '</b> · 144 fps <b>' + at(b, 1, 144).toFixed(4) + '</b>';
  }
})();
