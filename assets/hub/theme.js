/* 허브에서 고른 화면 테마(pfTheme)를 상세 페이지에 이어 적용하고, 작은 전환 버튼을 붙입니다.
   ds.css 기반 상세 페이지 전용(라이트·다크 모두 지원). 어두운 쇼케이스 페이지는 사용하지 않습니다. */
(function () {
  var root = document.documentElement;
  try { var t = localStorage.getItem('pfTheme'); if (t) root.dataset.theme = t; } catch (e) {}
  function isDark() {
    return root.dataset.theme !== 'light';   // 기본은 다크
  }
  document.addEventListener('DOMContentLoaded', function () {
    var nav = document.querySelector('header.top .nav');
    if (!nav) return;
    var st = document.createElement('style');
    st.textContent = '.pf-theme{font:inherit;font-size:12px;color:var(--ink2);background:transparent;border:1px solid var(--rule);border-radius:6px;padding:4px 10px;cursor:pointer;margin-left:6px}.pf-theme:hover{color:var(--ink);border-color:var(--ink2)}.pf-theme:focus-visible{outline:2px solid var(--cobalt);outline-offset:2px}@media print{.pf-theme{display:none}}';
    document.head.appendChild(st);
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pf-theme'; b.setAttribute('aria-label', '화면 테마 전환'); b.textContent = '테마';
    b.addEventListener('click', function () {
      var n = isDark() ? 'light' : 'dark';
      root.dataset.theme = n;
      try { localStorage.setItem('pfTheme', n); } catch (e) {}
    });
    nav.appendChild(b);
  });
})();
