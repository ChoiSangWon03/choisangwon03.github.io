/* ModelForge 실행 기록 차트. 데이터: 로컬 작업 폴더(data/jobs)의 job.json·job.log 집계(입력 이미지·결과물은 사용하지 않음) */
(function(){
const $=s=>document.querySelector(s);
const MS=[10478,10541,10659,11201,11363,11466,11523,11603,15363,15851,16052,16884,17157,17344,17481,17624,17817,17886,18081,18393,18668,20334,21002,29661,29808,30231,91742,111754];
const CITE=11363;
const svg=$('#dotSvg');if(svg){
 const W=760,H=150,L=24,R=736,max=120;const X=v=>L+(R-L)*Math.sqrt(v/max)/1;
 /* 제곱근 축: 10~30초 구간을 펼치고 100초대 이상치도 한 화면에 */
 const X2=v=>L+(R-L)*Math.sqrt(v/max);
 let h=`<line class="ax" x1="${L}" x2="${R}" y1="100" y2="100"/>`;
 [0,10,20,30,60,120].forEach(t=>{const x=X2(t);h+=`<line class="ax" x1="${x}" x2="${x}" y1="96" y2="104"/><text class="tk" x="${x}" y="122" text-anchor="middle">${t} s</text>`});
 const med=(MS[13]+MS[14])/2/1000;const mx=X2(med);
 h+=`<line class="med" x1="${mx}" x2="${mx}" y1="24" y2="100"/><text class="ml" x="${mx+5}" y="34">중앙값 ${med.toFixed(1)} s</text>`;
 const lanes={};
 MS.forEach((v,i)=>{const s=v/1000,x=X2(s);const k=Math.round(x/14);lanes[k]=(lanes[k]||0)+1;const y=88-(lanes[k]-1)*17;
  h+=`<circle class="${v===CITE?'cite':''}" tabindex="0" cx="${x}" cy="${y}" r="6" data-s="${s.toFixed(1)}" data-n="${i+1}" role="img" aria-label="${i+1}번째로 짧은 실행 ${s.toFixed(1)}초${v===CITE?', 문서의 85,656 정점 메시와 같은 작업':''}"/>`});
 svg.innerHTML=h;
 const out=$('#dotOut');
 const show=e=>{const c=e.target.closest('circle');if(!c)return;out.textContent=`짧은 순 ${c.dataset.n}/28번째 · 메시 생성 ${c.dataset.s} s`+(c.classList.contains('cite')?'  ← 문서의 85,656 정점 기록과 같은 작업':'')};
 svg.addEventListener('mouseover',show);svg.addEventListener('focusin',show);svg.addEventListener('click',show);
}
})();
