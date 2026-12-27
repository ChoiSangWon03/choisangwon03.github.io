/* AXIOM FALL showcase. 정적 HTML이 기본이고, 이 스크립트는 구역 필터·확대·시연만 켭니다. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 인쇄 버튼 ---------- */
  var pb = $('#printBtn'); if (pb) pb.addEventListener('click', function () { window.print(); });

  /* ---------- 영상: 모션 감소 설정이면 자동 재생하지 않음 ---------- */
  var hv = $('#vHero');
  if (hv) {
    if (reduced) { hv.removeAttribute('autoplay'); hv.pause(); }
    else { var pr = hv.play(); if (pr && pr.catch) pr.catch(function () {}); }
  }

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

  /* ---------- 구역 필터 ---------- */
  var chips = $$('.tabs button'), figs = $$('#gal figure');
  chips.forEach(function (b) {
    b.addEventListener('click', function () {
      var z = b.getAttribute('data-z');
      chips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      figs.forEach(function (f) { f.classList.toggle('off', z !== 'all' && f.getAttribute('data-z') !== z); });
    });
  });

  /* ---------- 장면 3: 지지 관계 (main.js 의 tower()/block()/collapse() 규칙을 옮김) ---------- */
  // zones[stage][5]: [x, z, n(칸 수), k(다리 수)] — main.js 의 zones 배열과 같은 값
  var ZONES = [
    [[0, -3, 4, 2]],
    [[-5, -5, 5, 2], [5, -5, 5, 2]],
    [[-8, 2, 4, 2], [8, 2, 4, 2], [0, -10, 6, 3]]
  ];
  var svg = $('#supSvg');
  if (svg) {
    var NS = 'http://www.w3.org/2000/svg';
    var SC = 20, X0 = 280, Y0 = 280;
    var blocks = [], zoneIdx = 0;

    var addBlock = function (x, y, w, h, type, parents) {
      var b = { x: x, y: y, w: w, h: h, type: type, parents: parents || [], loose: false, i: blocks.length };
      blocks.push(b); return b;
    };
    var tower = function (t) {
      var x = t[0], n = t[2], k = t[3], legs = [];
      for (var i = 0; i < k; i++) {
        var a = x + (i - (k - 1) / 2) * 3.6, prev = null;
        for (var j = 0; j < n; j++) {
          prev = addBlock(a, j * 1.5 + .75, 1.36, 1.5, j % 3 === 0 ? 'joint' : 'strut', prev ? [prev] : []);
        }
        legs.push(prev);
      }
      var beam = addBlock(x, n * 1.5 + .5, k * 3.6, 1, 'beam', legs);
      addBlock(x, n * 1.5 + 2.3, 2.6, 2.6, 'core', [beam]);
      return beam;
    };
    var build = function () {
      blocks = [];
      var beams = ZONES[zoneIdx].map(tower);
      if (zoneIdx === 1) {
        var bridge = addBlock(0, 8, 2.8, 1, 'bridge', beams);
        for (var j = -1; j <= 1; j++) addBlock(j * .9, 8.95, .9, .9, 'strut', [bridge]);
      }
    };
    var collapse = function () { // 등록 순서대로 한 번 순회
      blocks.forEach(function (b) {
        if (!b.loose && b.parents.length && b.parents.every(function (p) { return p.loose; })) b.loose = true;
      });
    };
    var el = function (n, a) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); return e; };
    var msg = $('#supMsg');
    var cores = function () { return blocks.filter(function (b) { return b.type === 'core'; }); };
    var report = function (text) {
      var c = cores(), freed = c.filter(function (b) { return b.loose; }).length;
      msg.innerHTML = text + '<br>풀린 부재 <b>' + blocks.filter(function (b) { return b.loose; }).length + ' / ' + blocks.length + '</b> · 코어 <b>' + freed + ' / ' + c.length + '</b>가 낙하 가능' + (freed === c.length ? ' — <b>모든 코어가 지지를 잃었습니다.</b>' : '');
    };
    var shoot = function (b) {
      if (b.type === 'core' && !b.loose) { report('차폐 코어 / 아래 주황색 지지대를 절단하세요'); return; }
      if (!b.loose && b.type !== 'joint') { report('장갑판 / 주황색 연결부를 겨냥하세요'); return; }
      if (b.loose) { report('이미 풀려난 부재입니다.'); return; }
      b.loose = true; collapse(); draw();
      report('연결부를 끊었습니다.');
    };
    var draw = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.appendChild(el('line', { class: 'fl', x1: 10, y1: Y0, x2: 550, y2: Y0 }));
      blocks.forEach(function (b) {
        var cx = X0 + b.x * SC, cy = Y0 - b.y * SC, w = b.w * SC, h = b.h * SC;
        var interactive = !b.loose && (b.type === 'joint');
        var g = el('g', { class: 'blk ' + b.type + (b.loose ? ' loose' : '') });
        if (b.type === 'joint' && b.loose) g.setAttribute('class', 'blk strut loose');
        g.appendChild(el('rect', { x: (cx - w / 2).toFixed(1), y: (cy - h / 2).toFixed(1), width: w.toFixed(1), height: h.toFixed(1), rx: 2 }));
        if (interactive) {
          g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0');
          g.setAttribute('aria-label', '연결부 끊기. 높이 ' + b.y.toFixed(2) + ' m, 가로 위치 ' + b.x.toFixed(1) + ' m');
          g.addEventListener('click', function () { shoot(b); });
          g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shoot(b); } });
        } else if (!b.loose) {
          g.addEventListener('click', function () { shoot(b); });
        }
        if (b.type === 'core') {
          var t = el('text', { class: 'tag', x: cx.toFixed(1), y: (cy + 3).toFixed(1) }); t.textContent = b.loose ? '낙하' : 'CORE'; g.appendChild(t);
        }
        svg.appendChild(g);
      });
      var lbl = el('text', { class: 'lbl', x: 14, y: 20 });
      lbl.textContent = '정면도 · 단위 m · 바닥 y=0'; svg.appendChild(lbl);
    };
    var reset = function () {
      zoneIdx = +$('#zoneSel').value; build(); draw();
      msg.innerHTML = '주황색 연결부를 눌러 보세요. 보는 받치는 다리가 모두 풀려야 떨어집니다.';
    };
    $('#zoneSel').addEventListener('change', reset);
    $('#supReset').addEventListener('click', reset);
    reset();
  }

  /* ---------- 장면 4: 사격 충격 ---------- */
  var sd = $('#shotD');
  if (sd) {
    var kind = $('#shotKind'), part = $('#shotPart'), so = $('#shotOut'), sv = $('#shotDV');
    var upS = function () {
      var d = +sd.value, f = +kind.value, m = +part.value;
      var self = d === 0;
      var k = self ? 1 : 1 - d / 5, dv = f * k;
      sv.textContent = d.toFixed(1) + ' m' + (self ? ' (표적 자신)' : '');
      so.innerHTML = '계수 <b>' + k.toFixed(2) + '</b> → 진행 방향 속도 변화 <b>' + dv.toFixed(1) + ' m/s</b><br>질량 약 ' + m.toFixed(2) + ' → 충격량 <b>' + Math.abs(dv * m).toFixed(1) + '</b> (속도 변화 × 질량)';
    };
    [sd, kind, part].forEach(function (x) { x.addEventListener('input', upS); });
    upS();
  }

  /* ---------- 장면 4: 고정 스텝 / 낙하 시간 ---------- */
  var fm = $('#frameMs');
  if (fm) {
    var fv = $('#frameMsV'), cn = $('#coreN'), fo = $('#stepOut');
    var G = 17, LIMIT = 2.45;
    var upF = function () {
      var ms = +fm.value, real = ms / 1000, dt = Math.min(0.1, real);
      var steps = dt * 60, ratio = dt / real;
      var n = +cn.value, h = n * 1.5 + 2.3, drop = h - LIMIT, t = Math.sqrt(2 * drop / G);
      fv.textContent = ms + ' ms (' + (1000 / ms).toFixed(0) + ' FPS)';
      fo.innerHTML = '프레임당 소비하는 물리 스텝 평균 <b>' + steps.toFixed(2) + '개</b> (스텝 1/60초)<br>게임 시계 / 실제 시간 = <b>' + (ratio * 100).toFixed(0) + '%</b>' + (real > 0.1 ? ' — 간격이 0.1초를 넘어 시계가 느려집니다' : '') +
        '<br>코어 중심 높이 ' + h.toFixed(1) + ' m → 2.45 m 아래까지 ' + drop.toFixed(2) + ' m, 충돌 없는 낙하 <b>' + t.toFixed(2) + ' s</b> (게임 시간)';
    };
    fm.addEventListener('input', upF); cn.addEventListener('input', upF);
    upF();
  }
})();
