/* 휴대폰 폭에서 옆으로 넘치거나 글자가 잘게 끊기는 표만 한 항목씩 세로로 보여 준다.
   PC 화면, 인쇄, 자바스크립트를 끈 화면은 원래 표 그대로다. */
(function () {
  var mq = window.matchMedia('screen and (max-width: 600px)');
  var css = '@media screen and (max-width:600px){' +
    'table.stk,table.stk tbody,table.stk tr,table.stk th,table.stk td,table.stk caption{display:block!important;width:auto!important;min-width:0!important;max-width:none!important;text-align:left!important}' +
    'table.stk thead,table.stk colgroup,table.stk tr.stk-head{display:none!important}' +
    'table.stk tr{padding:10px 0;border-bottom:1px solid rgba(128,128,128,.35)}' +
    'table.stk th,table.stk td{position:static!important;border:0!important;padding:2px 0!important;white-space:normal!important;word-break:keep-all;overflow-wrap:anywhere;height:auto!important}' +
    'table.stk td[data-label]{display:grid!important;grid-template-columns:minmax(0,6.5em) minmax(0,1fr);gap:8px}' +
    'table.stk td[data-label]::before{content:attr(data-label);position:static;white-space:normal!important;width:auto!important;opacity:.6;font-size:12px;font-weight:400;overflow-wrap:anywhere}' +
    'table.stk td[data-label]>*{grid-column:2;min-width:0;justify-self:start}' +
    'table.stk td:empty{display:none!important}' +
    '}';
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  function squeezed(t) {
    var n = 0;
    Array.prototype.forEach.call(t.rows, function (r) {
      Array.prototype.forEach.call(r.cells, function (c) {
        var s = c.innerText.replace(/\s/g, '');
        if (!s) return;
        var lh = parseFloat(getComputedStyle(c).lineHeight) || 18;
        var lines = Math.round((c.clientHeight - 10) / lh);
        if (lines >= 3 && s.length / lines < 5) n++;
      });
    });
    return n;
  }

  function label(t) {
    var head = t.tHead && t.tHead.rows.length ? t.tHead.rows[t.tHead.rows.length - 1] : t.rows[0];
    if (!head) return false;
    if (!t.tHead && !Array.prototype.every.call(head.cells, function (c) { return c.tagName === 'TH'; })) return false;
    var names = Array.prototype.map.call(head.cells, function (c) { return c.textContent.replace(/\s+/g, ' ').trim(); });
    if (!t.tHead) head.classList.add('stk-head');
    Array.prototype.forEach.call(t.tBodies, function (b) {
      Array.prototype.forEach.call(b.rows, function (r) {
        if (r === head) return;
        Array.prototype.forEach.call(r.cells, function (c, i) {
          if (i && c.colSpan === 1 && names[i] && (c.textContent.trim() || c.firstElementChild)) {
            c.setAttribute('data-label', names[i]);
            if (c.children.length && c.childNodes.length > 1) wrap(c);
          }
        });
      });
    });
    return true;
  }

  /* 글과 태그가 섞인 칸은 한 덩어리로 묶어야 이름표 옆에 나란히 놓인다 */
  function wrap(c) {
    if (c.querySelector(':scope > .stk-v')) return;
    var v = document.createElement('div');
    v.className = 'stk-v';
    while (c.firstChild) v.appendChild(c.firstChild);
    c.appendChild(v);
  }

  function run() {
    if (!mq.matches) return;
    Array.prototype.forEach.call(document.querySelectorAll('table'), function (t) {
      if (!t.offsetWidth || !t.rows.length) return;
      if (t.classList.contains('stk')) { label(t); return; }
      var cols = Math.max.apply(null, Array.prototype.map.call(t.rows, function (r) { return r.cells.length; }));
      if (cols < 2 || cols > 8 || getComputedStyle(t.rows[t.rows.length - 1]).display !== 'table-row') return;
      var over = t.offsetWidth > t.parentElement.clientWidth + 3;
      if (!over && !(cols >= 3 && squeezed(t) >= 3)) return;
      if (label(t)) t.classList.add('stk');
    });
  }

  var timer;
  function later() { clearTimeout(timer); timer = setTimeout(run, 80); }
  run();
  window.addEventListener('load', later);
  window.addEventListener('resize', later);
  document.addEventListener('click', later);
  document.addEventListener('toggle', later, true);
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
})();
