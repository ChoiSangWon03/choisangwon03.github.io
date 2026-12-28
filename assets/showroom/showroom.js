/* 허브 쇼룸 진열: hub.js 다음에 실행한다. 모든 내용은 index.html의 생성 구간(표 #rows, #hub-data)에서 읽으며
   그 정본은 _src/projects.json 이다. 여기서 만드는 요소는 noprint라 A4·직무별 PDF에 포함되지 않는다.
   JavaScript가 없으면 기존 정적 목록·표가 그대로 보인다. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DATA = JSON.parse($('#hub-data').textContent), ITEMS = DATA.items, CATS = DATA.cats;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const behavior = reduced ? 'auto' : 'smooth';

const P = $$('#rows tr').map(r => {
  const id = r.dataset.id, it = ITEMS[id] || {}, a = $('.pn a', r), ev = $('.pe .ev', r);
  const desc = $('.pt', r).cloneNode(true), cap = $('.pcap', desc); if (cap) cap.remove();
  return { id, i: +r.dataset.i, c: r.dataset.c, name: $('.pn', r).textContent.trim(), href: a ? a.getAttribute('href') : '', desc: desc.textContent.trim(), ev: ev ? ev.outerHTML : '', img: it.img, present: it.present, hero: it.hero, pitch: it.pitch };
}).sort((a, b) => a.i - b.i);
const BY = Object.fromEntries(P.map(p => [p.id, p]));
const thumb = p => p.img ? 'assets/hub/thumbs/' + p.img + '.jpg' : '';

function node(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

/* 가로 목록 화살표 */
const syncers = [];
function arrows(rail, host) {
  const nav = node('<div class="sr-arrows noprint"><button type="button" aria-label="이전">‹</button><button type="button" aria-label="다음">›</button></div>');
  const [prev, next] = $$('button', nav);
  const sync = () => { prev.disabled = rail.scrollLeft < 4; next.disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 4; };
  prev.onclick = () => rail.scrollBy({ left: -rail.clientWidth * .7, behavior });
  next.onclick = () => rail.scrollBy({ left: rail.clientWidth * .7, behavior });
  rail.addEventListener('scroll', sync, { passive: true });
  host.appendChild(nav); syncers.push(sync); sync();
  return sync;
}
addEventListener('resize', () => syncers.forEach(f => f()));

/* 기본이 다크이므로, 고른 적이 없을 때의 첫 누름은 밝은 화면으로 가야 한다 */
$('#themeBtn').addEventListener('click', () => { const r = document.documentElement; if (!r.dataset.theme) r.dataset.theme = 'dark'; }, true);

/* 헤더 검색 */
const tools = $('.top .tools');
const find = node('<a class="ib sr-find" href="#index" aria-label="프로젝트 검색">검색</a>');
tools.insertBefore(find, tools.firstChild);
find.addEventListener('click', e => { e.preventDefault(); $('#index').scrollIntoView({ behavior }); $('#q').focus({ preventScroll: true }); });

/* 대표 작업: hub.js가 제출 관점마다 다시 그리므로 그때마다 큰 사진·발표형 연결을 덧붙인다 */
function decorate(box, useHero) {
  $$('.pcard', box).forEach(card => {
    const p = BY[card.dataset.id]; if (!p || card.dataset.sr) return;
    card.dataset.sr = '1';
    if (useHero && p.hero) { const img = $('.pc-img img', card); if (img) img.src = p.hero; }
    if (p.present) $('.pc-b', card).appendChild(node('<a class="sr-present noprint" href="' + esc(p.present) + '">발표 보기 ›</a>'));
  });
}
const reps = $('#repGrid'), repSync = arrows(reps, reps.parentNode);
reps.tabIndex = 0; reps.setAttribute('aria-label', '대표 프로젝트');
reps.after(reps.parentNode.lastElementChild);
function onReps() { decorate(reps, true); reps.scrollLeft = 0; repSync(); }
new MutationObserver(onReps).observe(reps, { childList: true }); onReps();
const pgal = $('#pgal');
new MutationObserver(() => decorate(pgal, false)).observe(pgal, { childList: true }); decorate(pgal, false);

/* 게임·크리에이티브: 작품마다 큰 이미지의 가로 컬렉션. 공개 권리를 확인하지 못한 Codex Arena는 작은 목록에 그대로 둔다.
   AURELIA·AXIOM FALL은 원래도 큰 카드였고, 컬렉션 카드 폭을 그 크기에 맞춰 더 키우지 않는다. */
const galGrid = $('#galGrid'), galRest = $('.galrest', galGrid), galTop = $('.galtop', galGrid);
if (galRest && galTop) {
  const gal = node('<div class="sr-rail sr-gal" tabindex="0" aria-label="게임·크리에이티브 작품 목록"></div>');
  galTop.replaceWith(gal);
  gal.append(...galTop.children);
  const small = node('<ul class="galrest"></ul>');
  $$('li', galRest).forEach(li => {
    if ($('b', li).textContent.trim() === 'Codex Arena') small.append(li); else gal.append(li.firstElementChild);
  });
  const nav = node('<div class="sr-galnav"></div>');
  galRest.replaceWith(nav, small);
  arrows(gal, nav);
}

/* 해시로 들어온 경우 진열대가 삽입된 뒤 위치를 다시 맞춘다 */
if (location.hash.length > 1) setTimeout(() => { const t = document.getElementById(location.hash.slice(1).split('?')[0]); if (t) t.scrollIntoView(); syncers.forEach(f => f()); }, 160);
addEventListener('load', () => syncers.forEach(f => f()));
})();
