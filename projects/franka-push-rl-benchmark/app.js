(()=>{'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isStatic=new URLSearchParams(location.search).has('static')||matchMedia('(prefers-reduced-motion: reduce)').matches;
if(isStatic)document.documentElement.classList.add('is-static');

for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}
const secs=[...document.querySelectorAll('#art section')];let last='';
$('chips').innerHTML=secs.map(s=>{let h='';if(s.dataset.lv!==last){last=s.dataset.lv;h=`<a class="lv" tabindex="-1" aria-hidden="true">${esc(last)}</a>`}return h+`<a href="#${s.id}" data-id="${s.id}">${esc(s.dataset.t)}</a>`}).join('');
const links=[...document.querySelectorAll('#chips a[data-id]')];
{const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting)links.forEach(a=>a.classList.toggle('on',a.dataset.id===e.target.id))})},{rootMargin:'-30% 0px -60% 0px'});secs.forEach(s=>io.observe(s))}

const lb=$('lb');
document.addEventListener('click',e=>{const i=e.target.closest('img.zoomable');if(i){$('lbImg').src=i.src;$('lbImg').alt=i.alt;$('lbCap').textContent=i.dataset.cap||'';lb.classList.add('on');$('lbX').focus()}});
const closeLb=()=>lb.classList.remove('on');$('lbX').onclick=closeLb;lb.addEventListener('click',e=>{if(e.target===lb)closeLb()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeLb()});

if(isStatic){
 document.querySelectorAll('video[autoplay]').forEach(v=>{v.pause();v.removeAttribute('autoplay');v.setAttribute('controls','')});
}

/* 첫 화면 영상: 앞뒤의 글자 안내 카드를 건너뛰고 로봇 장면(3.6~15.3초)만 반복 + 재생/정지 제어 */
const hv=$('heroVid')||document.querySelector('.hero video');
const heroPlay=$('heroPlay'),heroRestart=$('heroRestart');
const syncHeroBtn=()=>{
 if(!heroPlay||!hv)return;
 const playing=!hv.paused;
 heroPlay.setAttribute('aria-pressed',String(playing));
 heroPlay.textContent=playing?'영상 일시정지':'영상 재생';
};
if(hv){
 const skip=()=>{if(hv.currentTime<3.6||hv.currentTime>15.3)hv.currentTime=3.6};
 hv.addEventListener('loadedmetadata',skip);
 hv.addEventListener('timeupdate',skip);
 if(hv.readyState)skip();
 if(heroPlay){
  if(isStatic){heroPlay.setAttribute('aria-pressed','false');heroPlay.textContent='영상 재생'}
  heroPlay.addEventListener('click',()=>{
   if(hv.paused){if(hv.currentTime<3.6||hv.currentTime>15.3)hv.currentTime=3.6;hv.play().catch(()=>{})}else{hv.pause()}
   syncHeroBtn();
  });
  hv.addEventListener('play',syncHeroBtn);
  hv.addEventListener('pause',syncHeroBtn);
 }
 if(heroRestart)heroRestart.addEventListener('click',()=>{
  hv.currentTime=3.6;if(!isStatic)hv.play().catch(()=>{});syncHeroBtn();
 });
}

/* 점 그래프 + 15 run 탐색 + 200 episode 종료 구성 막대 */
const ch=$('dotChart');
if(ch){
 const ro=$('dotInfo');
 const dots=[...ch.querySelectorAll('.dot')];
 const runPrev=$('runPrev'),runNext=$('runNext'),runPlay=$('runPlay');
 const detailRows=[...document.querySelectorAll('details.dd tbody tr')];
 let curIdx=8,runTimer=null; /* 기본 선택: SAC run3 (최고 단일 run) */
 const stopRun=()=>{if(runTimer){clearInterval(runTimer);runTimer=null}if(runPlay){runPlay.setAttribute('aria-pressed','false');runPlay.textContent='순회 재생'}};
 const pick=idx=>{
  if(!dots.length)return;
  curIdx=(idx+dots.length)%dots.length;
  const g=dots[curIdx];
  dots.forEach(x=>x.classList.remove('sel'));
  g.classList.add('sel');
  const s=+g.dataset.s,to=+(g.dataset.to||0),fl=+(g.dataset.fl||0),ct=g.dataset.ct||'—';
  const sp=(s/2).toFixed(1),top=(to/2).toFixed(1),flp=(fl/2).toFixed(1);
  const label=`${g.dataset.alg} run${g.dataset.run}`;
  ro.innerHTML=`<b>${esc(label)}</b> (${curIdx+1}/15) · <b>${s}/200 성공 (${sp}%)</b> · 평균 큐브 접촉 <b>${esc(ct)} step/ep</b><br><span class="mute">종료 사유(200 episode): ${esc(g.dataset.er)}</span><div class="ob-bar" aria-hidden="true"><span class="ob-s" style="width:${sp}%"></span><span class="ob-to" style="width:${top}%"></span><span class="ob-fl" style="width:${flp}%"></span></div><div class="ob-leg"><span><i class="ob-s"></i>성공 ${s}</span><span><i class="ob-to"></i>시간 초과 ${to}</span><span><i class="ob-fl"></i>테이블 이탈 ${fl}</span></div>`;
  detailRows.forEach(tr=>tr.classList.toggle('run-hl',tr.cells[0]?.textContent.trim()===label));
 };
 dots.forEach((g,i)=>{
  g.addEventListener('click',()=>{stopRun();pick(i)});
  g.addEventListener('keydown',e=>{
   if(e.key==='Enter'||e.key===' '){e.preventDefault();stopRun();pick(i)}
   else if(e.key==='ArrowRight'){e.preventDefault();stopRun();pick(i+1);dots[curIdx].focus()}
   else if(e.key==='ArrowLeft'){e.preventDefault();stopRun();pick(i-1);dots[curIdx].focus()}
  });
 });
 document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{
  ch.setAttribute('class','chart dots view-'+b.dataset.view);
  document.querySelectorAll('[data-view]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
 }));
 if(runPrev)runPrev.addEventListener('click',()=>{stopRun();pick(curIdx-1)});
 if(runNext)runNext.addEventListener('click',()=>{stopRun();pick(curIdx+1)});
 if(runPlay)runPlay.addEventListener('click',()=>{
  if(runTimer){stopRun();return}
  runPlay.setAttribute('aria-pressed','true');runPlay.textContent='일시정지';
  runTimer=setInterval(()=>pick(curIdx+1),isStatic?1600:1200);
 });
 if(dots.length)pick(Math.min(curIdx,dots.length-1));
}

/* 세 비교 영상 동시 제어 */
const cmpVids=[...document.querySelectorAll('.cmp-vid')];
const vidPlay=$('vidPlay'),vidRestart=$('vidRestart');
const syncCmpBtn=()=>{
 if(!vidPlay||!cmpVids.length)return;
 const playing=cmpVids.some(v=>!v.paused);
 vidPlay.setAttribute('aria-pressed',String(playing));
 vidPlay.textContent=playing?'세 영상 일시정지':'세 영상 동시 재생';
};
if(vidPlay&&cmpVids.length){
 vidPlay.addEventListener('click',()=>{
  const shouldPlay=cmpVids.every(v=>v.paused);
  cmpVids.forEach(v=>{if(shouldPlay){v.play().catch(()=>{})}else{v.pause()}});
  syncCmpBtn();
 });
 if(vidRestart)vidRestart.addEventListener('click',()=>{
  cmpVids.forEach(v=>{v.currentTime=0;if(!isStatic)v.play().catch(()=>{})});
  syncCmpBtn();
 });
 cmpVids.forEach(v=>{v.addEventListener('play',syncCmpBtn);v.addEventListener('pause',syncCmpBtn);});
}
})();
