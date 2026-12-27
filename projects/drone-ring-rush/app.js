/* Drone Ring Rush V3.1 showcase. 정적 HTML이 기본이며 이 스크립트는 PDF 버튼만 켭니다. */
(function () {
  'use strict';
  var b = document.getElementById('printBtn');
  if (b) b.addEventListener('click', function () { window.print(); });
})();
