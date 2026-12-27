/* AURELIA showcase. 정적 HTML이 기본이고, 이 스크립트는 확대·지역 탭·스캔 시연·필터만 켭니다. */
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

  /* 장면 2: 지역 탭 */
  var bt = $('#bTabs');
  if (bt) {
    var bs = $$('.biome');
    var showB = function (n) {
      bs.forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-b') === n); });
      $$('button', bt).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-b') === n ? 'true' : 'false'); });
    };
    $$('button', bt).forEach(function (b) { b.addEventListener('click', function () { showB(b.getAttribute('data-b')); }); });
    showB('0');
  }

  /* 장면 3: biomeEngine.js 의 scanDuration = 1.35 s, 진행 += dt / scanDuration */
  var btn = $('#scanBtn');
  if (btn) {
    var ring = $('#ring'), out = $('#scanOut'), DUR = 1.35, prog = 0, holding = false, last = 0, raf = 0;
    var msg0 = out.textContent;
    var frame = function (t) {
      if (!holding) return;
      var dt = Math.min(0.1, (t - last) / 1000); last = t;
      prog += dt / DUR;
      var c = Math.min(1, prog);
      ring.style.setProperty('--deg', (c * 360).toFixed(1) + 'deg');
      out.textContent = '진행 ' + Math.round(c * 100) + '%';
      if (prog >= 1) { holding = false; ring.classList.add('done'); out.innerHTML = '<b>스캔 완료</b> (1.35초). 손을 떼면 다시 시작할 수 있습니다.'; return; }
      raf = requestAnimationFrame(frame);
    };
    var start = function () {
      if (holding) return;
      ring.classList.remove('done'); prog = 0; holding = true; last = performance.now(); raf = requestAnimationFrame(frame);
    };
    var stop = function () {
      var finished = prog >= 1;
      holding = false; cancelAnimationFrame(raf);
      if (finished) { out.innerHTML = '<b>스캔 완료</b> (1.35초). 다시 눌러 반복할 수 있습니다.'; ring.classList.add('done'); }
      else if (prog > 0) { out.textContent = '중간에 손을 떼어 진행도가 0으로 돌아갔습니다. 다시 눌러 보세요.'; prog = 0; ring.style.setProperty('--deg', '0deg'); }
    };
    btn.addEventListener('pointerdown', function (e) { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (x) {} start(); });
    ['pointerup', 'pointercancel'].forEach(function (n) { btn.addEventListener(n, stop); });
    btn.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } });
    btn.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') stop(); });
    btn.addEventListener('blur', function () { if (holding) stop(); });
  }

  /* 장면 4: 자료 종류 필터 */
  var st = $('#srcTabs');
  if (st) {
    var figs = $$('#galBiome figure, #galCre figure');
    $$('button', st).forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-f');
        $$('button', st).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        figs.forEach(function (g) { g.classList.toggle('off', f !== 'all' && g.getAttribute('data-k') !== f); });
      });
    });
  }
})();
