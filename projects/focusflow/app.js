/* FocusFlow showcase. 정적 HTML이 기본이고, 이 스크립트는 시연·탭만 켭니다. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var TOTAL = 1500; // 25분

  function clock(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function delta(sec) {
    var a = Math.abs(Math.round(sec)), m = Math.floor(a / 60), s = a % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  /* ---------- 갤러리 탭 ---------- */
  var tabs = $$('.tabs button'), shots = $$('#gallery .g');
  tabs.forEach(function (b) {
    b.addEventListener('click', function () {
      var i = b.getAttribute('data-shot');
      tabs.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      shots.forEach(function (g) { g.classList.toggle('on', g.getAttribute('data-i') === i); });
    });
  });

  /* ---------- 장면 2: 드리프트 비교 ---------- */
  // 코드 재현: timer.ts 의 remainingFromTarget 과 같은 식
  function remainingFromTarget(targetEndMs, nowMs) { return Math.max(0, Math.ceil((targetEndMs - nowMs) / 1000)); }

  var E = $('#tdE');
  if (E) {
    var P = $('#tdP'), S = $('#tdS'), raf = 0;
    function drift() {
      var e = +E.value, p = +P.value, s = +S.value;
      // 시뮬레이션 모델: 절전 s초 동안 호출 없음, 이후 p초마다 한 번 호출
      var awake = e - s, fires = awake >= p ? Math.floor(awake / p) : 0;
      var lastFire = fires > 0 ? s + fires * p : 0;
      var truth = Math.max(0, TOTAL - e);
      var naive = Math.max(0, TOTAL - fires);                       // 호출 1회 = 1초 감소
      var start = 0, target = start + TOTAL * 1000;                 // targetEnd (가상 시계)
      var shown = remainingFromTarget(target, lastFire * 1000);     // 마지막 호출 시점에 계산된 값
      $('#tdEo').textContent = clock(e);
      $('#tdSo').textContent = delta(s);
      $('#tdTruth').textContent = clock(truth);
      $('#tdNaive').textContent = clock(naive);
      $('#tdTarget').textContent = clock(shown);
      var nd = naive - truth, td = shown - truth;
      $('#tdNaiveD').textContent = (nd === 0 ? '±' : nd > 0 ? '+' : '−') + delta(nd) + (nd === 0 ? '' : ' 어긋남(되돌릴 수 없음)');
      $('#tdTargetD').textContent = (td === 0 ? '±' : '+') + delta(td) + (td === 0 ? '' : ' 지연(다음 갱신에서 해소)');
      $('#tdWhy').textContent = nd === 0 && td === 0
        ? '호출이 정상이면 두 방식 모두 정확합니다. 차이는 호출이 늦어질 때 드러납니다.'
        : '단순 감소는 놓친 호출만큼 영구히 틀어집니다. 종료 시각 방식은 화면이 멈춰도 오차를 누적하지 않고, 복귀 후 첫 갱신에서 바로 정확해집니다.';
    }
    [E, P, S].forEach(function (el) { el.addEventListener('input', drift); });
    var play = $('#tdPlay'), reset = $('#tdReset');
    var isStatic = new URLSearchParams(window.location.search).has('static');
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; play.textContent = '▶ 25분을 빠르게 재생'; } }
    if (isStatic && play) { play.disabled = true; play.title = '정적 모드에서는 자동 재생을 비활성화했습니다.'; }
    play.addEventListener('click', function () {
      if (isStatic) return;
      if (raf) { stop(); return; }
      if (reducedMotion) { E.value = +E.value >= TOTAL ? 600 : TOTAL; drift(); return; }
      if (+E.value >= TOTAL) E.value = 0;
      play.textContent = '⏸ 멈춤';
      var last = performance.now(), pos = +E.value; // 슬라이더 step 때문에 소수 위치는 따로 보관
      (function step(t) {
        pos = Math.min(TOTAL, pos + (t - last) / 1000 * 100); // 실시간의 100배
        E.value = pos;
        last = t; drift();
        if (+E.value >= TOTAL) { stop(); return; }
        raf = requestAnimationFrame(step);
      })(last);
    });
    reset.addEventListener('click', function () { stop(); E.value = 600; P.value = '60'; S.value = 0; drift(); });
    drift();
  }

  /* ---------- 장면 3: 인증 흐름 ---------- */
  var steps = $$('#authSteps button');
  function setAuth(btn) {
    var ids = btn ? btn.getAttribute('data-a').split(',') : [];
    steps.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
    $$('#authSvg .st').forEach(function (g) { g.classList.toggle('on', ids.indexOf(g.id) > -1); });
  }
  steps.forEach(function (b) { b.addEventListener('click', function () { setAuth(b); }); });
  if (steps[0]) setAuth(steps[0]);

  /* ---------- 장면 4: 리소스 격리 ---------- */
  var tasks = { 1: 'A', 2: 'A', 3: 'B' };
  var chain = $('#isoChain');
  if (chain) {
    var ctl = ['isoM', 'isoId', 'isoS', 'isoC'].map(function (i) { return document.getElementById(i); });
    var run = function () {
      var user = ($('input[name=isoU]:checked') || {}).value || 'A';
      var method = $('#isoM').value, id = +$('#isoId').value;
      var hasSession = $('#isoS').checked, hasCsrf = $('#isoC').checked;
      var rows = [], status = 0, note = '', stop = false;
      function add(label, ok, skip) { rows.push({ label: label, ok: ok, skip: skip }); }
      // 1) current_session
      if (!hasSession) { add('세션 쿠키 확인 — 쿠키 없음', false); status = 401; note = 'Authentication required'; stop = true; }
      else add('세션 쿠키 확인 — 사용자 ' + user + ' 로 조회됨', true);
      // 2) require_csrf (상태 변경 메서드만)
      var needsCsrf = method !== 'GET';
      if (stop) add('CSRF 검사', null, true);
      else if (!needsCsrf) add('CSRF 검사 — GET은 대상 아님', true);
      else if (!hasCsrf) { add('CSRF 검사 — 헤더·쿠키 불일치', false); status = 403; note = 'CSRF token required'; stop = true; }
      else add('CSRF 검사 — 헤더·쿠키가 세션 값과 일치', true);
      // 3) WHERE id = ? AND user_id = ?
      if (stop) add('소유 확인 — id = ' + id + ' AND user_id = ' + user, null, true);
      else {
        var found = tasks[id] === user;
        add('소유 확인 — id = ' + id + ' AND user_id = ' + user + (found ? ' → 1행' : ' → 0행'), found);
        if (found) { status = method === 'DELETE' ? 204 : 200; note = method === 'DELETE' ? '삭제됨' : (method === 'PATCH' ? '수정됨' : '조회됨'); }
        else { status = 404; note = 'Task not found'; }
      }
      chain.innerHTML = rows.map(function (r) {
        var cls = r.skip ? 'skip' : r.ok ? 'pass' : 'fail';
        var mark = r.skip ? '–' : r.ok ? '✓' : '✕';
        return '<li class="' + cls + '"><i aria-hidden="true">' + mark + '</i><span>' + r.label + '</span></li>';
      }).join('');
      var v = $('#isoV');
      v.className = 'verdict ' + (status < 300 ? 'ok' : 'err');
      v.innerHTML = method + ' /api/v1/tasks/' + id + ' → ' + status + '<small>' + note +
        (status === 404 && tasks[id] && tasks[id] !== user ? ' · 남의 Task지만 “없음”과 같은 응답이라 존재 여부도 드러나지 않습니다.' : '') + '</small>';
    };
    ctl.forEach(function (el) { el.addEventListener('change', run); });
    $$('input[name=isoU]').forEach(function (el) { el.addEventListener('change', run); });
    run();
  }

  /* ---------- 인쇄 ---------- */
  var pb = $('#printBtn');
  if (pb) pb.addEventListener('click', function () { $$('details').forEach(function (d) { d.open = true; }); window.print(); });
  window.addEventListener('beforeprint', function () { $$('.dd').forEach(function (d) { d.open = true; }); });
})();
