/* VisionArm showcase · 페이지 보조 스크립트 (없어도 모든 내용이 보입니다) */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var nomotion = !!window.__NOMOTION;
  var pb = $('#printBtn'); if (pb) pb.addEventListener('click', function () { window.print(); });
  // 헤더 메뉴: 항목을 누르면 닫기
  var menu = $('.menu'); if (menu) menu.addEventListener('click', function (e) { if (e.target.closest('a')) menu.removeAttribute('open'); });
  // 앵커 이동(부드럽게, 움직임 줄이기면 즉시)
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]'); if (!a || a.closest('.scenenav')) return;
    var el = document.querySelector(a.getAttribute('href')); if (!el) return;
    e.preventDefault(); el.scrollIntoView({ behavior: nomotion ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', a.getAttribute('href'));
  });
  // 첫 화면 영상: 보일 때만 재생
  var hv = $('#heroVid');
  if (hv && !nomotion && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) hv.play().catch(function () {}); else hv.pause(); }); }, { threshold: 0.25 }).observe(hv);
  }
  // 펄스 폭 계산기 (Servo_SetPulse 규칙을 그대로 옮긴 계산)
  var seg = $('#pwSeg'), rng = $('#pwR'); if (!seg || !rng) return;
  var ps = 2;
  for (var k = 1; k <= 6; k++) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = 'S' + k; b.dataset.k = k; b.setAttribute('aria-pressed', k === 2); seg.appendChild(b);
  }
  function pw() {
    var req = +rng.value, st = '적용', eff = req;
    if (req < 500 || req > 2500) { st = '무시 (500–2500 µs 밖)'; eff = null; }
    else if (ps === 2 && req > 2200) { st = '2200 µs로 제한'; eff = 2200; }
    $('#pwReq').textContent = req + ' µs';
    var W = 700, x = function (u) { return 40 + (u / 20000) * (W - 60); }, h = eff ? x(eff) : 0;
    $('#pwSvg').innerHTML = '<line class="ax" x1="40" y1="90" x2="' + (W - 20) + '" y2="90"/><path class="pf" d="M40 90V30H' + (h || 40) + 'V90Z" style="' + (eff ? '' : 'display:none') + '"/><path class="pl" d="M40 90V30H' + (h || 40) + 'V90H' + (W - 20) + '"/><text x="40" y="110">0</text><text x="' + (x(10000) - 8) + '" y="110">10 ms</text><text x="' + (W - 60) + '" y="110">20 ms</text><text x="' + ((h || 40) + 8) + '" y="52">' + (eff ? eff + ' µs' : '출력 변화 없음') + '</text>';
    $('#pwOut').innerHTML = '<div><b>' + (eff == null ? '-' : eff) + '</b><span>적용 CCR (µs)</span></div><div><b>' + (eff ? (eff / 200).toFixed(1) + ' %' : '-') + '</b><span>듀티 (20 ms 기준)</span></div><div><b>50 Hz</b><span>주기 20 ms</span></div><div><b>' + st + '</b><span>펌웨어 동작</span></div>';
    $('#pwNote').textContent = ps === 2 ? 'S2: Servo_SetPulse()는 2200 µs를 넘으면 2200으로 낮춥니다. UART 명령으로 2200 µs를 넘게 보내면 그 전에 ERR: RANGE로 거부됩니다.' : 'S' + ps + ': 허용 500–2500 µs.';
  }
  seg.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; ps = +b.dataset.k; [].forEach.call(seg.children, function (x) { x.setAttribute('aria-pressed', x === b); }); pw(); });
  rng.addEventListener('input', pw); pw();
})();
