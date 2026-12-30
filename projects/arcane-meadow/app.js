/* ARCANE MEADOW showcase. 정적 HTML이 기본이고, 이 스크립트는 챕터 필터·확대·시연만 켭니다. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  /* ---------- 인쇄 버튼 ---------- */
  var pb = $('#printBtn'); if (pb) pb.addEventListener('click', function () { window.print(); });

  /* ---------- 라이트박스 ---------- */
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

  /* ---------- 챕터 필터 ---------- */
  var chips = $$('.tabs button'), figs = $$('#gal figure');
  chips.forEach(function (b) {
    b.addEventListener('click', function () {
      var c = b.getAttribute('data-ch');
      chips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      figs.forEach(function (f) { f.classList.toggle('off', c !== 'all' && f.getAttribute('data-ch') !== c); });
    });
  });

  /* ---------- 장면 2: 저장 횟수 (ExpeditionSpellCaster.CastCharges 를 그대로 옮김) ---------- */
  var PRESS_GAP = 0.12; // ExpeditionSpellCaster.PressGap
  function CastCharges(max, interval) { this.max = max; this.interval = interval; this.reset(); }
  CastCharges.prototype.reset = function () { this.count = this.max; this.refillAt = 0; this.nextPressAt = -Infinity; };
  CastCharges.prototype.refill = function (now) {
    while (this.count < this.max && now >= this.refillAt) { this.count++; this.refillAt += this.interval; }
  };
  CastCharges.prototype.trySpend = function (now) {
    if (this.count === 0) return 'empty';
    if (now < this.nextPressAt) return 'gap';
    if (this.count === this.max) this.refillAt = now + this.interval;
    this.count--; this.nextPressAt = now + PRESS_GAP; return 'ok';
  };
  CastCharges.prototype.progress = function (now) {
    return this.count === this.max ? 1 : clamp(1 - (this.refillAt - now) / this.interval, 0, 1);
  };
  var SPELLS = { bolt: [2, 5], frost: [3, 2.5], fire: [3, 1.6], ward: [1, 12] };
  var sel = $('#spellSel');
  if (sel) {
    var cc, t0 = performance.now();
    var now = function () { return (performance.now() - t0) / 1000; };
    var pips = $('#pips'), cnt = $('#cnt'), eta = $('#eta'), msg = $('#msg'), bar = $('#bar');
    var build = function () {
      var s = SPELLS[sel.value]; cc = new CastCharges(s[0], s[1]);
      pips.innerHTML = ''; for (var i = 0; i < s[0]; i++) { var p = document.createElement('i'); pips.appendChild(p); }
      msg.textContent = '버튼을 눌러 보세요.'; draw();
    };
    var draw = function () {
      var n = now(); cc.refill(n);
      $$('i', pips).forEach(function (p, i) {
        p.className = i < cc.count ? 'on' : (i === cc.count && cc.count < cc.max ? 'refilling' : '');
      });
      cnt.textContent = cc.count + ' / ' + cc.max;
      eta.textContent = cc.count === cc.max ? '가득 참' : Math.max(0, cc.refillAt - n).toFixed(1) + ' s';
      bar.style.width = (cc.progress(n) * 100).toFixed(1) + '%';
    };
    var fire = function () {
      var r = cc.trySpend(now());
      msg.textContent = r === 'ok' ? '발사: 마법진 1개가 열려 충전 후 발사됩니다.' : r === 'empty' ? '저장 횟수가 없어 발사되지 않습니다.' : '입력 간격 0.12초 미만이라 무시됩니다.';
      draw(); return r;
    };
    sel.addEventListener('change', build);
    $('#cast').addEventListener('click', fire);
    $('#reset').addEventListener('click', build);
    $('#spam').addEventListener('click', function () {
      // 연타: 0.06초 간격으로 5번 입력 — 입력 간격 제한(0.12초)에 걸리는 입력이 생김
      var res = [], k = 0, tick = setInterval(function () { res.push(fire()); if (++k === 5) { clearInterval(tick);
        var ok = res.filter(function (x) { return x === 'ok'; }).length;
        msg.textContent = '연타 5회 입력 → 발사 ' + ok + '회, 무시 ' + (5 - ok) + '회(저장 소진 또는 간격 제한).'; draw(); } }, 60);
    });
    build();
    var visible = true, redrawTimer = null;
    function syncRedraw() {
      if (visible && !document.hidden) {
        draw();
        if (redrawTimer === null) redrawTimer = setInterval(draw, 100);
      } else if (redrawTimer !== null) {
        clearInterval(redrawTimer); redrawTimer = null;
      }
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; syncRedraw(); }).observe($('#chargeSim'));
    }
    document.addEventListener('visibilitychange', syncRedraw);
    syncRedraw();
  }

  /* ---------- 장면 4: Q 마법진 누적 (SpellCaster 상수) ---------- */
  var qn = $('#qn');
  if (qn) {
    var FREE = 6, GAP = 0.14, CAP = 24, LIFE = 20;
    var qo = $('#qo'), qv = $('#qnV');
    var upd = function () {
      var n = +qn.value, extra = Math.max(0, n - FREE), t = extra * GAP;
      qv.textContent = n + '개';
      qo.innerHTML = '무간격 <b>' + Math.min(n, FREE) + '개</b>' + (extra ? ' + 추가 <b>' + extra + '개</b> × ' + GAP + ' s = <b>' + t.toFixed(2) + ' s</b> 이상' : ' (추가 간격 없음)') +
        '<br>쏘지 않으면 <b>' + LIFE + ' s</b> 뒤 흩어짐' + (n >= CAP ? ' · <b>안전 상한(' + CAP + '개)에 도달</b>' : ' · 안전 상한까지 ' + (CAP - n) + '개 남음');
    };
    qn.addEventListener('input', upd); upd();
  }
})();
