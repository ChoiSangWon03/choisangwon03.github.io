(()=>{'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}
const secs=[...document.querySelectorAll('#art section')];let last='';
$('chips').innerHTML=secs.map(s=>{let h='';if(s.dataset.lv!==last){last=s.dataset.lv;h=`<a class="lv" tabindex="-1" aria-hidden="true">${esc(last)}</a>`}return h+`<a href="#${s.id}" data-id="${s.id}">${esc(s.dataset.t)}</a>`}).join('');
const links=[...document.querySelectorAll('#chips a[data-id]')];
{const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting)links.forEach(a=>a.classList.toggle('on',a.dataset.id===e.target.id))})},{rootMargin:'-30% 0px -60% 0px'});secs.forEach(s=>io.observe(s))}
const lb=$('lb');
document.addEventListener('click',e=>{const i=e.target.closest('img.zoomable');if(i){$('lbImg').src=i.src;$('lbImg').alt=i.alt;$('lbCap').textContent=i.dataset.cap||'';lb.classList.add('on');$('lbX').focus()}});
const closeLb=()=>lb.classList.remove('on');$('lbX').onclick=closeLb;lb.addEventListener('click',e=>{if(e.target===lb)closeLb()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeLb()});
if(matchMedia('(prefers-reduced-motion: reduce)').matches)document.querySelectorAll('video[autoplay]').forEach(v=>{v.pause();v.removeAttribute('autoplay');v.setAttribute('controls','')});
/* 첫 화면 영상은 앞뒤의 글자 안내 카드를 건너뛰고 로봇 장면(3.6~15.3초)만 반복합니다 */
const hv=document.querySelector('.hero video');
if(hv){const skip=()=>{if(hv.currentTime<3.6||hv.currentTime>15.3)hv.currentTime=3.6};hv.addEventListener('loadedmetadata',skip);hv.addEventListener('timeupdate',skip);if(hv.readyState)skip()}
/* 점 그래프 */
const ch=$('dotChart');
if(ch){
 const ro=$('dotInfo');
 const pick=g=>{ch.querySelectorAll('.dot.sel').forEach(x=>x.classList.remove('sel'));g.classList.add('sel');const s=+g.dataset.s;ro.innerHTML=`<b>${esc(g.dataset.alg)} run${esc(g.dataset.run)}</b> · ${s}/200 성공 (${(s/2).toFixed(1)}%)<br><span class="mute">종료 사유(200 episode): ${esc(g.dataset.er)}</span>`};
 ch.querySelectorAll('.dot').forEach(g=>{g.addEventListener('click',()=>pick(g));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(g)}})});
 document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{ch.setAttribute('class','chart dots view-'+b.dataset.view);document.querySelectorAll('[data-view]').forEach(x=>x.setAttribute('aria-pressed',x===b))}));
}
})();
