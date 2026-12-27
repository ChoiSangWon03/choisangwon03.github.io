/* 공통 상세 화면 엔진. 장면을 세로로 이어 놓고 마우스 스크롤로 내려가며 본다.
   화면에 들어온 장면은 단계를 차례로 한 번 보여 준다. ←/→는 장면 이동 보조키.
   프로젝트 스크립트: Deck.scene(id, render(step)) / Deck.onLayout(fn) 등록 후 Deck.start().
   모드: page(넓은 화면) · flow(좁은 화면, 문서 흐름) */
(() => {
'use strict';
const html = document.documentElement;
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const R = {}, layoutFns = [];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&](reduced|static)\b/.test(location.search);
let scenes = [], cur = 0, mode = 'flow', started = false, ui = {};
const flow = () => mode === 'flow';
const move = d => { if (scenes[cur + d]) go(cur + d); };

const el = (tag, attrs, inner) => {
  const e = document.createElement(tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (inner != null) e.innerHTML = inner;
  return e;
};
function layout() {
  const vw = html.clientWidth, s = Math.min(vw / 1920, innerHeight / 1080);
  html.style.setProperty('--s', s);
  html.style.setProperty('--x', (vw - 1920 * s) / 2 + 'px');
}
function apply(sc, step) {
  sc.step = Math.max(0, Math.min(sc.steps, step));
  $$('[data-step]', sc.el).forEach(e => e.classList.toggle('on', flow() || sc.step >= +e.dataset.step));
  if (R[sc.id]) R[sc.id](flow() ? sc.steps : sc.step);
}
function hud() {
  const sc = scenes[cur];
  if (ui.chap) ui.chap.textContent = sc.title;
  ui.pos.textContent = (cur + 1) + ' / ' + scenes.length;
  ui.items.forEach((b, i) => i === cur ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
}
function show(i) {
  if (i === cur) return;
  $$('video', scenes[cur].el).forEach(v => v.pause());
  scenes[cur].el.classList.remove('cur'); cur = i; scenes[i].el.classList.add('cur');
}
/* 처음 화면에 들어온 장면: 내용이 떠오르고 단계가 차례로 켜진다 */
function reveal(sc) {
  if (sc.seen) return;
  sc.seen = true; sc.el.classList.add('seen');
  if (flow() || reduced) return apply(sc, sc.steps);
  const tick = () => { if (sc.step < sc.steps) { apply(sc, sc.step + 1); setTimeout(tick, 350); } };
  setTimeout(tick, 250);
}
function track() {
  const vh = innerHeight;
  let best = cur;
  scenes.forEach((s, i) => {
    const r = s.el.getBoundingClientRect();
    if (r.top < vh * .75 && r.bottom > vh * .1) reveal(s);
    if (r.top <= vh / 2 && r.bottom > vh / 2) best = i;
  });
  if (best !== cur) { show(best); history.replaceState(null, '', '#' + scenes[best].id); }
  const span = html.scrollHeight - vh;
  ui.bar.style.width = (span > 0 ? Math.min(100, scrollY / span * 100) : 0) + '%';
  hud();
}
function scrollToScene(i, instant) {
  const top = i ? scenes[i].el.getBoundingClientRect().top + scrollY - (flow() ? 56 : 0) : 0;
  scrollTo({ top, behavior: instant || reduced ? 'instant' : 'smooth' });
}
function go(i, step) {
  i = Math.max(0, Math.min(scenes.length - 1, i));
  const sc = scenes[i];
  if (step != null) { sc.seen = true; sc.el.classList.add('seen'); apply(sc, step); }
  show(i); scrollToScene(i); history.replaceState(null, '', '#' + sc.id); hud();
}
const next = () => move(1), prev = () => move(-1);

function setMode(m) {
  const first = !started;
  mode = m; started = true;
  html.classList.remove('page', 'flow'); html.classList.add(m);
  layout();
  scenes.forEach(s => apply(s, m === 'flow' || reduced || s.seen ? s.steps : 0));
  if (cur) scrollToScene(cur, true);
  layoutFns.forEach(f => f());
  if (first) hud();
  requestAnimationFrame(track);
}
const narrow = () => innerWidth < 900 || innerHeight > innerWidth || innerHeight < 480;
function autoMode() {
  const m = narrow() ? 'flow' : 'page';
  if (!started || m !== mode) setMode(m); else { layout(); layoutFns.forEach(f => f()); track(); }
}
function full() { if (document.fullscreenElement) document.exitFullscreen(); else if (html.requestFullscreen) html.requestFullscreen().catch(() => {}); }
function menu(on) { ui.menu.hidden = !on; if (on) ui.items[cur].focus(); else ui.bMenu.focus(); }

function build() {
  const hudEl = document.querySelector('.hud'), doc = hudEl.querySelector('[data-doc]');
  ui.chap = hudEl.querySelector('b');
  ui.pos = el('span', { class: 'pos' });
  ui.bMenu = el('button', { type: 'button' }, '목차');
  [ui.pos, ui.bMenu].forEach(b => hudEl.insertBefore(b, doc));
  ui.bar = el('i', { class: 'bar', 'aria-hidden': 'true' }); hudEl.append(ui.bar);
  ui.menu = el('div', { class: 'menu', role: 'dialog', 'aria-modal': 'true', 'aria-label': '목차' },
    '<div><h2>목차</h2><ol></ol><p>스크롤해서 내려가며 봅니다. ← → 앞뒤 장면, F 전체 화면, Esc 닫기</p></div>');
  ui.menu.hidden = true;
  document.body.append(ui.menu);
  const list = ui.menu.querySelector('ol');
  ui.items = scenes.map((s, i) => {
    const li = el('li'), b = el('button', { type: 'button' }); b.textContent = s.title;
    b.onclick = () => { menu(false); go(i); }; li.appendChild(b); list.appendChild(li);
    return b;
  });
  ui.bMenu.onclick = () => menu(ui.menu.hidden);
  ui.menu.onclick = e => { if (e.target === ui.menu) menu(false); };
}

function bind() {
  addEventListener('resize', autoMode);
  addEventListener('scroll', track, { passive: true });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!ui.menu.hidden) menu(false); else if (document.activeElement) document.activeElement.blur(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || !ui.menu.hidden) return;
    const t = e.target;
    if (t.closest && t.closest('input,select,textarea,video,pre,[data-keys]')) return;
    const act = { ArrowRight: next, ArrowLeft: prev, f: full, F: full, m: () => menu(true), M: () => menu(true) }[e.key];
    if (act) { e.preventDefault(); act(); }
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-goto]');
    if (a) { e.preventDefault(); const i = scenes.findIndex(s => s.id === a.dataset.goto); go(i < 0 ? 0 : i); return; }
    const b = e.target.closest('[data-tab]');
    if (b) {
      const sc = b.closest('.scene');
      $$('[data-tab]', sc).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      $$('[data-pane]', sc).forEach(p => p.toggleAttribute('data-off', p.dataset.pane !== b.dataset.tab));
    }
  });
}

window.Deck = {
  scene(id, fn) { R[id] = fn; },
  onLayout(fn) { layoutFns.push(fn); },
  isFlow: flow,
  reduced,
  /* 좁은 화면에서는 SVG viewBox 폭을 실제 픽셀 폭에 맞춰 글자가 작아지거나 겹치지 않게 한다. */
  width(svg, design) { return flow() ? Math.max(260, Math.round(svg.parentElement.clientWidth) || 340) : design; },
  /* 장면이 화면에 보이는지 (반복 시뮬레이션 정지 판단용) */
  visible(id) {
    const i = scenes.findIndex(s => s.id === id);
    if (i < 0 || document.hidden) return false;
    const r = scenes[i].el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0;
  },
  redraw(id) { const s = scenes.find(x => x.id === id); if (s) apply(s, flow() ? s.steps : s.step); },
  start() {
    scenes = $$('.scene').map(e => ({ el: e, id: e.id, title: e.dataset.title, steps: +e.dataset.steps || 0, step: 0, aux: e.hasAttribute('data-appendix') }));
    build(); bind();
    const hid = location.hash.slice(1).split('/')[0];
    cur = Math.max(0, scenes.findIndex(s => s.id === hid));
    scenes[cur].el.classList.add('cur');
    autoMode();
  },
  /* 자동 점검용 */
  go, next, prev,
  appendix: () => scenes.filter(s => s.aux).map(s => s.id),
  get cur() { return cur; }, get step() { return scenes[cur].step; }, get mode() { return mode; },
  list: () => scenes.map(s => [s.id, s.steps])
};
})();
