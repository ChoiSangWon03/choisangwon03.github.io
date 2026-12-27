/* Portfolio Hub Hero Generative Art — adapted from GitHub-Profile/final-brand/motion-studio.html.
   Lightweight, adaptive-DPR, pauses offscreen via IntersectionObserver, respects prefers-reduced-motion. */
(function () {
  'use strict';
  var canvas = document.getElementById('heroCanvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var hero = canvas.closest('.hero') || canvas.parentElement;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var TWO_PI = Math.PI * 2;

  function mix(a, b, t) { return a + (b - a) * t; }
  function spectrum(u, alpha) {
    var r, g, b, t;
    if (u < 0.45) {
      t = u / 0.45;
      r = mix(78, 122, t); g = mix(110, 160, t); b = mix(170, 215, t);
    } else if (u < 0.80) {
      t = (u - 0.45) / 0.35;
      r = mix(122, 214, t); g = mix(160, 218, t); b = mix(215, 232, t);
    } else {
      t = (u - 0.80) / 0.20;
      r = mix(214, 236, t); g = mix(218, 232, t); b = mix(232, 238, t);
    }
    return 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + alpha.toFixed(4) + ')';
  }

  var seed = 9187;
  function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var N_LINES = 88;
  var lineJitter = [];
  for (var li = 0; li < N_LINES; li++) lineJitter.push(rand());
  var nodes = [];
  for (var ni = 0; ni < 36; ni++) {
    nodes.push({ li: Math.floor(rand() * N_LINES), u0: rand(), speed: rand() > 0.5 ? 1 : -1, size: 0.9 + rand() * 1.4, glow: 0.4 + rand() * 0.5 });
  }

  var W = 0, H = 0;
  function resize() {
    var rect = hero.getBoundingClientRect();
    W = Math.max(320, Math.round(rect.width));
    H = Math.max(240, Math.round(rect.height));
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function ptAt(nx, fi, phase) {
    var s = fi * 2 - 1;
    var cs = nx - 0.5;
    var spineY = H * 0.48 - H * 0.16 * Math.sin(cs * Math.PI * 1.15) + H * 0.03 * Math.sin(cs * Math.PI * 2.4 + phase);
    var pinchL = Math.exp(-Math.pow((nx - 0.22) / 0.17, 2));
    var pinchR = Math.exp(-Math.pow((nx - 0.78) / 0.17, 2));
    var open = 1.0 + 0.52 * Math.exp(-Math.pow((nx - 0.50) / 0.24, 2));
    var spread = H * 0.34 * open * (1.0 - 0.42 * pinchL - 0.40 * pinchR);
    var twist = 0.68 * Math.sin(nx * Math.PI * 2.0 + s * 2.0 + phase) + 0.22 * Math.sin(nx * Math.PI * 4.0 - s * 2.9 + phase * 2);
    var fold = Math.sin(fi * Math.PI + 0.5 * Math.sin(nx * Math.PI * 1.7 - phase));
    return { x: nx * W, y: spineY + s * spread * (0.68 + 0.32 * fold) + H * 0.048 * twist * (0.35 + 0.65 * Math.abs(s)) };
  }

  function draw(tNorm) {
    var phase = tNorm * TWO_PI;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);

    // Subtle atmospheric radial pools
    var pools = [
      [0.20, 0.72, 0.40, 'rgba(90, 130, 200, 0.07)'],
      [0.80, 0.28, 0.40, 'rgba(140, 170, 220, 0.05)'],
      [0.50, 0.50, 0.32, 'rgba(255, 255, 255, 0.02)']
    ];
    for (var p = 0; p < pools.length; p++) {
      var pl = pools[p];
      var rg = ctx.createRadialGradient(W * pl[0], H * pl[1], 8, W * pl[0], H * pl[1], W * pl[2]);
      rg.addColorStop(0, pl[3]); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    }

    ctx.globalCompositeOperation = 'screen';
    ctx.lineCap = 'round';
    var STEPS = 84;
    for (var i = 0; i < N_LINES; i++) {
      var fi = i / (N_LINES - 1);
      var crest = (i % 12 === 0);
      var u = Math.abs((fi * 0.85 + 0.15 * Math.sin(fi * Math.PI * 2) + lineJitter[i] * 0.12) % 1);
      var alpha = crest ? 0.30 : 0.055 + 0.085 * Math.sin(fi * Math.PI);
      ctx.beginPath();
      for (var s = 0; s <= STEPS; s++) {
        var pt = ptAt(-0.04 + (s / STEPS) * 1.08, fi, phase);
        if (s === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
      }
      ctx.strokeStyle = spectrum(u, alpha);
      ctx.lineWidth = crest ? 1.15 : 0.55;
      ctx.stroke();
    }

    for (var k = 0; k < nodes.length; k++) {
      var nd = nodes[k];
      var nx = ((nd.u0 + nd.speed * tNorm) % 1 + 1) % 1;
      var q = ptAt(nx, nd.li / (N_LINES - 1), phase);
      var a = Math.sin(nx * Math.PI) * nd.glow * 0.72;
      if (a < 0.04) continue;
      var rad = nd.size * 3.0;
      var ng = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, rad);
      ng.addColorStop(0, 'rgba(240,244,250,' + (a*0.8).toFixed(3) + ')');
      ng.addColorStop(0.35, 'rgba(150,180,225,' + (a * 0.3).toFixed(3) + ')');
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(q.x, q.y, rad, 0, TWO_PI); ctx.fill();
    }
  }

  var visible = true, raf = 0, start = performance.now(), PERIOD = 14000;
  function frame(now) {
    raf = 0;
    if (!visible || (reduced && reduced.matches)) return;
    draw(((now - start) % PERIOD) / PERIOD);
    raf = requestAnimationFrame(frame);
  }
  function kick() {
    if (reduced && reduced.matches) { draw(0.14); return; }
    if (visible && !raf) raf = requestAnimationFrame(frame);
  }

  resize();
  draw(0.14);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible) kick();
    }, { threshold: 0.05 }).observe(hero);
  }
  window.addEventListener('resize', function () { resize(); draw(0.14); });
  if (reduced && reduced.addEventListener) reduced.addEventListener('change', kick);
  kick();
})();
