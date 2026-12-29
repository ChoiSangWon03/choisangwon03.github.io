/* 첫 화면: 소개 → 할 수 있는 일 → 대표작 → 전체 작업 → 연락처. 표 형태 목록은 archive.html.
   내용은 index.html의 #hub-data와 표(#rows)에서 읽는다(정본 _src/projects.json).
   noprint라 A4·직무별 PDF에는 들어가지 않고, JavaScript가 없으면 기존 정적 화면이 그대로 보인다.
   움직임은 assets/showroom/motion.js. 그 파일이 없어도 내용은 모두 보인다. */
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
  P[id] = { id, name: $('.pn', r).textContent.trim(), href: a ? a.getAttribute('href') : '', cat: r.dataset.c, hw: !!$('.ev.hw,.ev.field', r), ...it };
});

/* 분야: 탭과 색 점에 같이 쓴다 */
const GROUPS = [['all', '전체'], ['mfg', '제조·자동화', ['mfg']], ['emb', '임베디드·로보틱스', ['emb']], ['fpga', 'FPGA·전자', ['fpga']],
  ['ai', 'AI·소프트웨어', ['ai']], ['sim', '시뮬레이션·CAD', ['sim', 'cad']], ['play', '게임·크리에이티브', ['game', 'creative']]];
const groupOf = cat => (GROUPS.find(g => g[2] && g[2].includes(cat)) || ['all'])[0];
const picOf = p => p.hero || (p.img ? 'assets/hub/thumbs/' + p.img + '.jpg' : '');
const mainOf = p => p.href;

/* 카드 전체가 상세 문서로 간다. 상세 문서가 없는 작품은 눌리지 않는다. */
function pic(p, cls) {
  const src = picOf(p);
  return src ? '<div class="' + cls + '"><img src="' + esc(src) + '" alt="" loading="lazy" decoding="async"></div>' : '';
}
const title = p => mainOf(p) ? '<a href="' + esc(mainOf(p)) + '">' + esc(p.name) + '</a>' : esc(p.name);

/* 대표작 카드의 담당 줄은 projects.json의 who (각 상세 페이지 담당 표기를 줄인 것) */

function work(p, small) {
  const who = p.who || p.note || '';
  const tags = small ? '' : '<ul class="hm-tags">' + (p.tags || []).slice(0, 3).map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>';
  const hw = p.hw || groupOf(p.cat) === 'mfg';
  return '<article class="hm-work' + (small ? ' sm' : '') + (hw ? ' hw' : '') + '" data-g="' + groupOf(p.cat) + '" data-id="' + esc(p.id) + '">' + pic(p, 'hm-pic') +
    '<div class="hm-body"><h3>' + title(p) + '</h3>' + (who ? '<p class="hm-note">' + esc(who) + '</p>' : '') +
    '<p class="hm-d">' + esc(p.line || '') + '</p>' + tags + '</div></article>';
}

function card(p) {
  return '<li data-g="' + groupOf(p.cat) + '"' + (mainOf(p) ? '' : ' class="off"') + '>' + pic(p, 'hm-th') +
    '<h3>' + title(p) + '</h3><p class="hm-d">' + esc(p.line || '') + '</p></li>';
}

/* 할 수 있는 일: 현장 경험 → 임베디드·FPGA → AI 순서. 문장은 각 작품 문서에 적힌 내용 안에서만 쓴다. */
const CAN = [
  ['mfg', '현장 제작·자동화', '검사 지그 · 납땜 · 전기 시퀀스', '납땜과 전기 시퀀스 제어부터 검사 지그·라벨 도구까지, 현장에서 바로 쓰는 것을 만듭니다.', ['mfg-shutter', 'mfg-udi']],
  ['emb', '임베디드 제어', 'STM32 · ATmega128A · Arduino', '보드에서 모터·서보·센서를 직접 제어하고, 통신이 끊기면 멈추도록 안전 동작을 넣습니다.', ['visionrover', 'visionarm']],
  ['fpga', 'FPGA·디지털 설계', 'Verilog · Vivado', 'FPGA 보드 안에서 신경망 학습까지 돌리고, 시뮬레이션 값으로 회로를 확인하는 도구를 만듭니다.', ['basys3', 'rtl']],
  ['ai', 'AI 자동화·실용 앱', '개발 자동화 · 앱 제작', '만들 것은 제가 정하고, 코드는 AI 코딩 도구와 같이 짭니다. 필요한 도구와 앱은 직접 만들어 씁니다.', ['conflux', 'datasheet']]
];
function can(c) {
  const ids = c[4].filter(id => P[id]);
  const ev = ids.map(id => '<a href="' + esc(mainOf(P[id])) + '">' + esc(P[id].name) + '</a>').join('');
  return '<li class="rv" data-g="' + c[0] + '" data-ids="' + ids.join(' ') + '"><h3>' + esc(c[1]) + '</h3><p class="hm-k">' + esc(c[2]) + '</p><p class="hm-p">' + esc(c[3]) + '</p><div class="hm-rel"><span>관련 :</span>' + ev + '</div></li>';
}

const MAIL = 'choisangwon03@gmail.com', GH = 'https://github.com/ChoiSangWon03';
/* 전체 탭은 실물 사진이 있는 임베디드·FPGA부터 보여 준다 */
const all = ['emb', 'fpga', 'mfg', 'ai', 'sim', 'play'].flatMap(k => Object.values(P).filter(p => groupOf(p.cat) === k));

const home = document.createElement('div');
home.className = 'hm noprint'; home.id = 'home';
home.innerHTML =
  '<div class="hm-bar"><nav aria-label="이 페이지"><a href="#about">소개</a><a href="#can">할 수 있는 일</a><a href="#work">대표작</a><a href="#all">전체 작업</a></nav><div class="hm-tools"></div></div>' +
  '<section id="about" class="hm-hero" aria-label="소개"><canvas class="hm-wave" aria-hidden="true"></canvas>' +
  '<div class="hm-txt"><h1>최상원</h1>' +
  '<p class="hm-one">생산 현장 경험에 AI 활용을 더한 임베디드 엔지니어</p>' +
  '<p class="hm-intro">생산 현장에서 일하며 손으로 하던 검사와 라벨 작업을 지그와 프로그램으로 바꿨습니다. 지금은 그 경험을 바탕으로 STM32·FPGA 임베디드 시스템을 만들고, AI를 활용해 하드웨어부터 소프트웨어까지 여러 분야의 프로젝트를 진행하고 있습니다.</p>' +
  '<p class="hm-cta"><a class="pri" href="#work">대표작 보기</a><button type="button" class="hm-pdf">PDF 저장</button><a href="' + GH + '" target="_blank" rel="noopener">GitHub</a></p></div></section>' +
  '<section id="can" aria-labelledby="hm-can"><h2 id="hm-can" class="rv">할 수 있는 일</h2><ul class="hm-can">' + CAN.map(can).join('') + '</ul></section>' +
  '<section id="work" aria-labelledby="hm-h"><h2 id="hm-h" class="rv"></h2><div class="hm-list"></div></section>' +
  '<section id="all" aria-labelledby="hm-all-h"><h2 id="hm-all-h" class="rv">전체 작업</h2>' +
  '<div class="hm-filter"><div class="hm-tabs" role="group" aria-label="분야">' + GROUPS.map((g, i) => '<button type="button" data-g="' + g[0] + '" aria-pressed="' + !i + '">' + esc(g[1]) + '</button>').join('') + '<i aria-hidden="true"></i></div><a class="hm-list-link" href="archive.html">목록으로 보고 검색하기</a></div>' +
  '<ul class="hm-grid">' + all.map(card).join('') + '</ul>' +
  '</section>' +
  '<footer class="hm-end"><p class="hm-name">최상원</p><p><a href="mailto:' + MAIL + '">' + MAIL + '</a><a href="' + GH + '" target="_blank" rel="noopener">github.com/ChoiSangWon03</a></p></footer>';

/* 분야 탭: 고른 분야의 작업을 모두 보여 준다 */
let group = 'all';
function list() {
  $$('.hm-grid>li', home).forEach(li => { li.hidden = !(group === 'all' || li.dataset.g === group); });
}
$('.hm-tabs', home).addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  group = b.dataset.g;
  $$('.hm-tabs button', home).forEach(x => x.setAttribute('aria-pressed', x === b));
  $('.hm-tabs', home).dataset.g = group;
  list(); slide();
  const grid = $('.hm-grid', home); grid.classList.remove('sw'); void grid.offsetWidth; grid.classList.add('sw');
});

/* 고른 분야 밑줄이 미끄러져 따라간다 */
function slide() {
  const b = $('.hm-tabs [aria-pressed=true]', home), i = $('.hm-tabs i', home);
  i.style.width = b.offsetWidth + 'px';
  i.style.translate = b.offsetLeft + 'px ' + (b.offsetTop + b.offsetHeight - 2) + 'px';
}
if ('ResizeObserver' in window) new ResizeObserver(slide).observe($('.hm-tabs', home));

/* 할 수 있는 일에 올리면 근거 대표작이 드러난다 */
function point(li) {
  const ids = li ? li.dataset.ids.split(' ').filter(Boolean) : [];
  const marks = $$('.hm-work', home);
  const any = marks.some(m => ids.includes(m.dataset.id));
  marks.forEach(m => { m.classList.toggle('on', ids.includes(m.dataset.id)); m.classList.toggle('dim', any && !ids.includes(m.dataset.id)); });
}
const cans = $('.hm-can', home);
cans.addEventListener('pointerover', e => point(e.target.closest('.hm-can>li')));
cans.addEventListener('pointerleave', () => point(null));
cans.addEventListener('focusin', e => point(e.target.closest('.hm-can>li')));
cans.addEventListener('focusout', () => point(null));

/* 정적 대표 작업 구간의 #work 는 화면에서 이 구간이 대신한다 */
const old = $('main #work'); if (old) old.id = 'work-print';
$('main').prepend(home);
document.documentElement.classList.add('hm-on');

/* 분야 선택·PDF·테마 버튼은 위쪽 막대로 옮긴다(동작은 그대로) */
const tools = $('.hm-tools', home), sel = $('#roleSel');
[sel.closest('label'), $('#themeBtn')].forEach(e => e && tools.appendChild(e));
/* 휴대폰에서는 선택·테마를 이름 옆에 둔다(메뉴 위 한 줄을 차지하지 않게) */
const phone = matchMedia('(max-width:640px)');
const place = () => (phone.matches ? $('.hm-hero', home) : $('.hm-bar', home)).appendChild(tools);
phone.addEventListener('change', place); place();
$('.hm-pdf', home).addEventListener('click', () => $('#printBtn').click());

function draw() {
  const role = document.documentElement.dataset.role;
  const R = role && role !== 'all' ? ROLES[role] : null;
  const ids = (R ? R.reps.map(r => r.id).slice(0, 5) : DATA.home).filter(id => P[id]);
  $('#hm-h', home).textContent = R ? '대표작, ' + R.label : '대표작';
  const box = $('.hm-list', home);
  box.dataset.n = ids.length;
  const big = ids.length > 5 ? 6 : 4;
  box.innerHTML = ids.map((id, i) => work(P[id], i >= big)).join('');
  home.dispatchEvent(new CustomEvent('hm:draw'));
}
new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-role'] });
draw();

const target = ['#about', '#can', '#work', '#all'].includes(location.hash) ? $(location.hash, home) : null;
if (target) setTimeout(() => target.scrollIntoView(), 200);
})();
