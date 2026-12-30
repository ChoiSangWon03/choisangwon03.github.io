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

/* 상단 비교 영상 동시 제어 */
const heroVids=[...document.querySelectorAll('.hero-vid')];
const heroPlay=$('heroPlay'),heroRestart=$('heroRestart');
const syncHeroBtn=()=>{
 if(!heroPlay||!heroVids.length)return;
 const playing=heroVids.some(v=>!v.paused);
 heroPlay.setAttribute('aria-pressed',String(playing));
 heroPlay.textContent=playing?'동시 일시정지':'동시 재생';
};
if(heroPlay&&heroVids.length){
 if(isStatic){heroPlay.setAttribute('aria-pressed','false');heroPlay.textContent='동시 재생'}
 heroPlay.addEventListener('click',()=>{
  const shouldPlay=heroVids.every(v=>v.paused);
  heroVids.forEach(v=>{if(shouldPlay){v.play().catch(()=>{})}else{v.pause()}});
  syncHeroBtn();
 });
 if(heroRestart)heroRestart.addEventListener('click',()=>{
  heroVids.forEach(v=>{v.currentTime=0;if(!isStatic)v.play().catch(()=>{})});
  syncHeroBtn();
 });
 heroVids.forEach(v=>{v.addEventListener('play',syncHeroBtn);v.addEventListener('pause',syncHeroBtn);});
}

/* 학습 단계 동시 영상 제어 */
const learnVid=$('learnVid'),learnPlay=$('learnPlay'),learnRestart=$('learnRestart');
const syncLearnBtn=()=>{
 if(!learnPlay||!learnVid)return;
 const playing=!learnVid.paused;
 learnPlay.setAttribute('aria-pressed',String(playing));
 learnPlay.textContent=playing?'영상 일시정지':'영상 재생';
};
if(learnVid&&learnPlay){
 if(isStatic){learnPlay.setAttribute('aria-pressed','false');learnPlay.textContent='영상 재생'}
 learnPlay.addEventListener('click',()=>{
  if(learnVid.paused){learnVid.play().catch(()=>{})}else{learnVid.pause()}
  syncLearnBtn();
 });
 if(learnRestart)learnRestart.addEventListener('click',()=>{
  learnVid.currentTime=0;if(!isStatic)learnVid.play().catch(()=>{});syncLearnBtn();
 });
 learnVid.addEventListener('play',syncLearnBtn);
 learnVid.addEventListener('pause',syncLearnBtn);
}

/* 체크포인트 슬라이더 + 단계 탐색: checkpoint_summary.json 기록 */
const CK=[[0,'FAIL (시간 초과)',65.5,250],[32768,'SUCCESS',23.3,35],[65536,'SUCCESS',3.6,16],[131072,'SUCCESS',5.6,14],[262144,'SUCCESS',2.3,14],[393216,'SUCCESS',1.5,14],[512000,'SUCCESS',0.6,14]];
const ckInput=$('ck'),ckPills=$('ckPills'),ckPrev=$('ckPrev'),ckNext=$('ckNext'),ckPlay=$('ckPlay');
let ckTimer=null;
const stopCk=()=>{if(ckTimer){clearInterval(ckTimer);ckTimer=null}if(ckPlay){ckPlay.setAttribute('aria-pressed','false');ckPlay.textContent='단계 재생'}};
const renderCk=idx=>{
 const i=Math.max(0,Math.min(CK.length-1,idx));
 ckInput.value=String(i);
 const c=CK[i];
 $('ckS').textContent=c[0].toLocaleString('en-US');
 $('ckR').textContent=c[1];
 $('ckD').textContent=c[2]+' mm';
 $('ckN').textContent=c[3];
 const pct=Math.min(100,Math.max(1,(c[2]/70)*100));
 const bar=$('ckBar'),txt=$('ckBarTxt');
 if(bar){bar.style.width=pct.toFixed(1)+'%';bar.classList.toggle('fail',c[2]>30)}
 if(txt){txt.textContent=`${c[2]} mm / 30 mm 기준 (${c[2]<=30?'기준 통과':'기준 초과'})`}
 if(ckPills)ckPills.querySelectorAll('button').forEach((b,bi)=>b.setAttribute('aria-pressed',String(bi===i)));
};
if(ckPills){
 ckPills.innerHTML=CK.map((c,i)=>`<button type="button" data-i="${i}" aria-pressed="false">${c[0]===0?'0':Math.round(c[0]/1000)+'k'}</button>`).join('');
 ckPills.addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(!b)return;stopCk();renderCk(+b.dataset.i)});
}
if(ckInput){
 ckInput.addEventListener('input',()=>{stopCk();renderCk(+ckInput.value)});
 if(ckPrev)ckPrev.addEventListener('click',()=>{stopCk();renderCk(+ckInput.value-1)});
 if(ckNext)ckNext.addEventListener('click',()=>{stopCk();renderCk(+ckInput.value+1)});
 if(ckPlay)ckPlay.addEventListener('click',()=>{
  if(ckTimer){stopCk();return}
  if(+ckInput.value>=CK.length-1)renderCk(0);
  ckPlay.setAttribute('aria-pressed','true');ckPlay.textContent='일시정지';
  ckTimer=setInterval(()=>{
   const next=+ckInput.value+1;
   if(next>=CK.length){stopCk();return}
   renderCk(next);
  },isStatic?1600:1200);
 });
 renderCk(6);
}

/* 짝지은 최종 거리 (seed 1000–1019) */
const ro=$('prInfo');
const pairs=[...document.querySelectorAll('.pr')];
const prPrev=$('prPrev'),prNext=$('prNext'),prPlay=$('prPlay');
let prIdx=0,prTimer=null;
const stopPr=()=>{if(prTimer){clearInterval(prTimer);prTimer=null}if(prPlay){prPlay.setAttribute('aria-pressed','false');prPlay.textContent='순회 재생'}};
const pick=idx=>{
 if(!pairs.length)return;
 prIdx=(idx+pairs.length)%pairs.length;
 const g=pairs[prIdx];
 pairs.forEach(x=>x.classList.remove('sel'));
 g.classList.add('sel');
 const a=+g.dataset.a,b=+g.dataset.b;
 const toLogPct=v=>Math.max(2,Math.min(100,((Math.log10(Math.max(0.5,v))+0.30103)/3.30103)*100));
 const ppoPct=toLogPct(a),rndPct=toLogPct(b),thPct=toLogPct(30);
 ro.innerHTML=`<b>목표 seed ${esc(g.dataset.seed)}</b> (${prIdx+1}/20) · PPO 최종 거리 <b>${a.toFixed(2)} mm</b>, 무작위 <b>${b.toFixed(1)} mm</b><br><span class="mute">무작위는 PPO보다 약 ${Math.round(b/a)}배 멀리 있었습니다. 성공 기준은 30 mm 이내를 10 제어 스텝 연속 유지입니다 (아래 막대는 0.5–1000 mm 로그 눈금, 붉은 선은 30 mm 기준).</span><div class="pr-bars"><div class="pr-bar-row"><span>PPO</span><div class="mbar-track"><div class="mbar-thresh" style="left:${thPct.toFixed(1)}%" title="성공 기준 30 mm"></div><div class="mbar-fill" style="width:${ppoPct.toFixed(1)}%"></div></div><span class="mono">${a.toFixed(2)} mm</span></div><div class="pr-bar-row"><span>무작위</span><div class="mbar-track"><div class="mbar-thresh" style="left:${thPct.toFixed(1)}%" title="성공 기준 30 mm"></div><div class="mbar-fill fail" style="width:${rndPct.toFixed(1)}%"></div></div><span class="mono">${b.toFixed(1)} mm</span></div></div>`;
};
pairs.forEach((g,i)=>{
 g.addEventListener('click',()=>{stopPr();pick(i)});
 g.addEventListener('keydown',e=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();stopPr();pick(i)}
  else if(e.key==='ArrowRight'){e.preventDefault();stopPr();pick(i+1);pairs[prIdx].focus()}
  else if(e.key==='ArrowLeft'){e.preventDefault();stopPr();pick(i-1);pairs[prIdx].focus()}
 });
});
if(prPrev)prPrev.addEventListener('click',()=>{stopPr();pick(prIdx-1)});
if(prNext)prNext.addEventListener('click',()=>{stopPr();pick(prIdx+1)});
if(prPlay)prPlay.addEventListener('click',()=>{
 if(prTimer){stopPr();return}
 prPlay.setAttribute('aria-pressed','true');prPlay.textContent='일시정지';
 prTimer=setInterval(()=>pick(prIdx+1),isStatic?1600:1100);
});
if(pairs.length)pick(0);
})();
