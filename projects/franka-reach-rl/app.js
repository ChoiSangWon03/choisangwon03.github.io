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
/* 체크포인트 슬라이더: checkpoint_summary.json 기록 */
const CK=[[0,'FAIL (시간 초과)',65.5,250],[32768,'SUCCESS',23.3,35],[65536,'SUCCESS',3.6,16],[131072,'SUCCESS',5.6,14],[262144,'SUCCESS',2.3,14],[393216,'SUCCESS',1.5,14],[512000,'SUCCESS',0.6,14]];
const ck=()=>{const c=CK[+$('ck').value];$('ckS').textContent=c[0].toLocaleString('en-US');$('ckR').textContent=c[1];$('ckD').textContent=c[2]+' mm';$('ckN').textContent=c[3]};
$('ck').addEventListener('input',ck);ck();
/* 짝지은 최종 거리 */
const ro=$('prInfo');
const pick=g=>{document.querySelectorAll('.pr.sel').forEach(x=>x.classList.remove('sel'));g.classList.add('sel');const a=+g.dataset.a,b=+g.dataset.b;ro.innerHTML=`<b>목표 seed ${esc(g.dataset.seed)}</b> · PPO 최종 거리 ${a.toFixed(2)} mm, 무작위 ${b.toFixed(1)} mm<br><span class="mute">무작위는 PPO보다 약 ${Math.round(b/a)}배 멀리 있었습니다. 성공 기준은 30 mm 이내를 10 제어 스텝 연속 유지입니다.</span>`};
document.querySelectorAll('.pr').forEach(g=>{g.addEventListener('click',()=>pick(g));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(g)}})});
})();
