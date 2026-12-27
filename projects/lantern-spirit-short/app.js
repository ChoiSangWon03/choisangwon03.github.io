/* LANTERN SPIRIT SHORT showcase. 정적 HTML이 기본이고, 이 스크립트는 컷 이동·확대·시연만 켭니다. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var FPS = 24, CONTACT_F = 214, WAVE_SPEED = 0.12; /* a_core.py 의 값 */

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

  /* 컷 타임라인: 프레임 번호 -> 영상 시각 (프레임/24) */
  var vid = $('#vid'), btns = $$('#tlbar button');
  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      if (!vid) return;
      var f = +b.getAttribute('data-f');
      var go = function () {
        vid.currentTime = Math.min((f - 1) / FPS, Math.max(0, (vid.duration || 14) - 0.05));
        if (vid.play) { var p = vid.play(); if (p && p.catch) p.catch(function () {}); }
      };
      if (vid.readyState >= 1) go(); else { vid.addEventListener('loadedmetadata', go, { once: true }); vid.load(); }
    });
  });
  if (vid) vid.addEventListener('timeupdate', function () {
    var f = Math.floor(vid.currentTime * FPS) + 1, on = null;
    btns.forEach(function (b) { if (+b.getAttribute('data-f') <= f) on = b; });
    btns.forEach(function (b) { b.classList.toggle('on', b === on); });
  });

  /* 빛의 파동 반경: R = (프레임 - 214) * 0.12 m */
  var wf = $('#wf');
  if (wf) {
    var wV = $('#wfV'), wo = $('#wo'), wbar = $('#wbar');
    var draw = function () {
      var f = +wf.value, R = Math.max(0, (f - CONTACT_F) * WAVE_SPEED), extra;
      wV.textContent = 'f' + f + ' · ' + (f / FPS).toFixed(2) + ' s';
      wbar.style.width = Math.min(100, R / 14.64 * 100).toFixed(1) + '%';
      if (f < CONTACT_F) extra = '아직 접촉 전이라 파동이 없습니다. 접촉은 f214입니다.';
      else if (R < 4.2) extra = '파동이 퍼지는 중입니다. 나무 밑동(4.20 m)까지 ' + (4.2 - R).toFixed(2) + ' m 남았습니다.';
      else extra = '파동이 나무 밑동(f249, 4.20 m)을 지났습니다.';
      wo.innerHTML = '반경 R = <b>' + R.toFixed(2) + ' m</b><br>' + extra;
    };
    wf.addEventListener('input', draw); draw();
  }
})();
