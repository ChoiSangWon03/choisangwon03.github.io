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

  var isStatic = /[?&]static(=|&|$)/i.test(location.search || '');
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 컷·프레임 연동 (타임라인 · 대표 프레임 · 감정 트랙 · 파동 반경) */
  var vid = $('#vid'), btns = $$('#tlbar button'), jumpTouch = $('#jumpTouch');
  var tlCut = $('#tlCut'), tlFrame = $('#tlFrame'), tlDesc = $('#tlDesc'), tlRad = $('#tlRad');
  var cutCards = $$('#cutGal figure[data-cut]');
  var emoPlayhead = $('#emoPlayhead'), emoLive = $('#emoLive');
  var wf = $('#wf'), wV = $('#wfV'), wo = $('#wo'), wbar = $('#wbar');
  var wfUserActive = false;

  function findCutForFrame(f) {
    var active = btns[0] || null;
    btns.forEach(function (b) { if (+b.getAttribute('data-f') <= f) active = b; });
    return active;
  }

  function updateWave(f) {
    if (!wf) return;
    var R = Math.max(0, (f - CONTACT_F) * WAVE_SPEED), extra;
    wV.textContent = 'f' + f + ' · ' + (f / FPS).toFixed(2) + ' s';
    wbar.style.width = Math.min(100, R / 14.64 * 100).toFixed(1) + '%';
    if (f < CONTACT_F) extra = '아직 접촉 전이라 파동이 없습니다. 접촉 기준은 f214입니다.';
    else if (R < 4.2) extra = '파동이 퍼지는 중입니다. 나무 밑동(4.20 m)까지 ' + (4.2 - R).toFixed(2) + ' m 남았습니다.';
    else extra = '파동이 나무 밑동(f249, 4.20 m)을 지났습니다.';
    wo.innerHTML = '반경 R = <b>' + R.toFixed(2) + ' m</b><br>' + extra;
  }

  function syncFrame(f, fromSlider) {
    var clamped = Math.max(1, Math.min(336, Math.round(f)));
    var active = findCutForFrame(clamped);
    var cutKey = active ? active.getAttribute('data-cut') : 'S1';
    var cutLabel = active ? (active.querySelector('b') ? active.querySelector('b').textContent : cutKey) : 'S1';
    var cutDesc = active ? (active.getAttribute('data-desc') || '') : '';
    var R = Math.max(0, (clamped - CONTACT_F) * WAVE_SPEED);

    btns.forEach(function (b) {
      var on = b === active;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (jumpTouch) jumpTouch.classList.toggle('on', Math.abs(clamped - CONTACT_F) <= 2);

    var cardKey = cutKey === 'S5b' ? 'S5' : cutKey;
    cutCards.forEach(function (c) {
      c.classList.toggle('active-cut', c.getAttribute('data-cut') === cardKey);
    });

    if (tlCut) tlCut.textContent = cutLabel;
    if (tlFrame) tlFrame.textContent = 'f' + String(clamped).padStart(3, '0') + ' · ' + ((clamped - 1) / FPS).toFixed(2) + ' s';
    if (tlDesc) tlDesc.textContent = cutDesc;
    if (tlRad) tlRad.textContent = '파동 반경 R = ' + R.toFixed(2) + ' m';

    if (emoPlayhead) {
      var x = 40 + ((clamped - 1) / 335) * 580;
      emoPlayhead.setAttribute('transform', 'translate(' + x.toFixed(1) + ',0)');
    }
    if (emoLive) emoLive.textContent = '현재 기준: f' + clamped + ' (' + cutLabel + ')';

    if (wf && !fromSlider && !wfUserActive) {
      wf.value = String(clamped);
      updateWave(clamped);
    }
  }

  function seekToFrame(f, autoPlay) {
    syncFrame(f, false);
    if (!vid) return;
    var go = function () {
      vid.currentTime = Math.min((f - 1) / FPS, Math.max(0, (vid.duration || 14) - 0.05));
      if (autoPlay && !isStatic && !reducedMotion && vid.play) {
        var p = vid.play(); if (p && p.catch) p.catch(function () {});
      }
    };
    if (vid.readyState >= 1) go(); else { vid.addEventListener('loadedmetadata', go, { once: true }); vid.load(); }
  }

  btns.forEach(function (b, idx) {
    b.addEventListener('click', function () {
      wfUserActive = false;
      seekToFrame(+b.getAttribute('data-f'), true);
    });
    b.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' && btns[idx + 1]) { e.preventDefault(); btns[idx + 1].focus(); btns[idx + 1].click(); }
      else if (e.key === 'ArrowLeft' && btns[idx - 1]) { e.preventDefault(); btns[idx - 1].focus(); btns[idx - 1].click(); }
    });
  });

  if (jumpTouch) {
    jumpTouch.addEventListener('click', function () {
      wfUserActive = false;
      seekToFrame(CONTACT_F, false);
    });
  }

  if (vid) {
    var onTime = function () {
      var f = Math.floor(vid.currentTime * FPS) + 1;
      syncFrame(f, false);
    };
    vid.addEventListener('timeupdate', onTime);
    vid.addEventListener('seeked', onTime);
  }

  if (wf) {
    wf.addEventListener('pointerdown', function () { wfUserActive = true; });
    wf.addEventListener('input', function () {
      var f = +wf.value;
      updateWave(f);
      syncFrame(f, true);
    });
    wf.addEventListener('change', function () { wfUserActive = false; });
    $$('.wf-preset').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var f = +btn.getAttribute('data-f');
        wfUserActive = false;
        wf.value = String(f);
        updateWave(f);
        syncFrame(f, true);
      });
    });
    updateWave(+wf.value);
  }

  syncFrame(isStatic ? CONTACT_F : 1, true);
})();
