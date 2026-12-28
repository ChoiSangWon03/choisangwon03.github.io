/* 첫 화면: 왼쪽에 이름과 메뉴, 오른쪽에 대표작. 전체 목록은 archive.html.
   내용은 index.html의 #hub-data와 표(#rows)에서 읽는다(정본 _src/projects.json).
   noprint라 A4·직무별 PDF에는 들어가지 않고, JavaScript가 없으면 기존 정적 화면이 그대로 보인다. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* 전체 목록을 가리키던 옛 주소는 전체 작업 페이지로 */
function oldHash() {
  const h = location.hash.slice(1), name = h.split('?')[0];
  if (!['index', 'gallery', 'caps', 'field', 'map'].includes(name) && !name.startsWith('cap-')) return false;
  const cat = (h.match(/cat=([a-z]+)/) || [])[1] || (name === 'gallery' ? 'game' : name === 'field' ? 'mfg' : '');
  location.replace('archive.html' + (cat ? '#cat=' + cat : ''));
  return true;
}
if (oldHash()) return;
addEventListener('hashchange', oldHash);

const DATA = JSON.parse($('#hub-data').textContent), ITEMS = DATA.items, ROLES = DATA.roles;
const P = {};
$$('#rows tr').forEach(r => {
  const id = r.dataset.id, it = ITEMS[id] || {}, a = $('.pn a', r);
  P[id] = { id, name: $('.pn', r).textContent.trim(), href: a ? a.getAttribute('href') : '', ...it };
});
const total = $$('#rows tr').length;

function work(p) {
  const main = p.present || p.href;
  const src = p.hero || (p.img ? 'assets/hub/thumbs/' + p.img + '.jpg' : '');
  const m = p.metric ? '<p class="hm-m"><strong>' + esc(p.metric[0]) + '</strong> <span>' + esc(p.metric[1]) + '</span></p>' : '';
  const tags = (p.tags || []).slice(0, 4).map(t => '<li>' + esc(t) + '</li>').join('');
  const links = '<a href="' + esc(main) + '" aria-label="' + esc(p.name) + ' 발표 보기">발표 보기 →</a>' +
    (p.href && p.href !== main ? '<a href="' + esc(p.href) + '" aria-label="' + esc(p.name) + ' 상세 문서">상세 문서</a>' : '');
  return '<article class="hm-work" data-id="' + esc(p.id) + '">' +
    (src ? '<a class="hm-pic" href="' + esc(main) + '" tabindex="-1" aria-hidden="true"><img src="' + esc(src) + '" alt="" loading="lazy" decoding="async"></a>' : '') +
    '<h3><a href="' + esc(main) + '">' + esc(p.name) + '</a></h3><p class="hm-d">' + esc(p.line || '') + '</p>' + m +
    (p.note ? '<p class="hm-note">' + esc(p.note) + '</p>' : '') +
    '<ul class="hm-tags">' + tags + '</ul><p class="hm-links">' + links + '</p></article>';
}

const home = document.createElement('div');
home.className = 'hm noprint'; home.id = 'home';
home.innerHTML =
  '<aside class="hm-side"><div><h1>최상원</h1><p class="hm-one">공장에서 불편했던 일을 회로와 코드로 고칩니다.</p>' +
  '<nav aria-label="이 페이지"><a href="#about">소개</a><a href="#work">대표작</a><a href="archive.html">전체 작업</a></nav></div>' +
  '<div class="hm-foot"><dl class="hm-contact"><dt>이메일</dt><dd><a href="mailto:choisangwon03@gmail.com">choisangwon03@gmail.com</a></dd><dt>GitHub</dt><dd><a href="https://github.com/ChoiSangWon03" target="_blank" rel="noopener">github.com/ChoiSangWon03</a></dd></dl><div class="hm-tools"></div></div></aside>' +
  '<div class="hm-main">' +
  '<section id="about" aria-label="소개"><p>생산 현장에서 반복 작업과 검사가 막힐 때 프로그램과 지그를 직접 만들어 해결했습니다. 지금은 STM32와 FPGA 시스템, 그 시스템과 함께 쓰는 PC 도구를 만듭니다.</p>' +
  '<p><a href="projects/manufacturing-automation/index.html">공장에서 만든 도구 보기 →</a></p></section>' +
  '<section id="work" aria-labelledby="hm-h"><h2 id="hm-h"></h2><div class="hm-list"></div>' +
  '<p class="hm-all"><a href="archive.html">전체 작업 ' + total + '개 보기 →</a></p></section></div>';
/* 정적 대표 작업 구간의 #work 는 화면에서 이 구간이 대신한다 */
const old = $('main #work'); if (old) old.id = 'work-print';
$('main').prepend(home);
document.documentElement.classList.add('hm-on');

/* 분야 선택·PDF·테마 버튼은 왼쪽으로 옮긴다(동작은 그대로) */
const tools = $('.hm-tools', home), sel = $('#roleSel');
[sel.closest('label'), $('#printBtn'), $('#themeBtn')].forEach(e => e && tools.appendChild(e));

function draw() {
  const role = document.documentElement.dataset.role;
  const R = role && role !== 'all' ? ROLES[role] : null;
  const ids = (R ? R.reps.map(r => r.id).slice(0, 5) : DATA.home).filter(id => P[id]);
  $('#hm-h', home).textContent = R ? '대표작, ' + R.label : '대표작';
  $('.hm-list', home).innerHTML = ids.map(id => work(P[id])).join('');
}
new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-role'] });
draw();

const target = location.hash === '#work' || location.hash === '#about' ? $(location.hash, home) : null;
if (target) setTimeout(() => target.scrollIntoView(), 200);
})();
