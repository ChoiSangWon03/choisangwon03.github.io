/* 동시 실행 큐 설명용 시뮬레이션: 값은 설계(동시 2, 시도 2회, live.ts ATLAS 덮어쓰기 규칙)만 반영하고 실제 소요 시간은 단위 시간으로 추상화 */
(function(){
const $=id=>document.getElementById(id);if(!$('qsvg'))return;
const R=['MOAT','LEDGER','VALUE','SECTOR','MACRO','NOVA','PULSE','CHART','GUARD'];
function run(){
 const nf=+$('qf').value,type=$('qt').value;
 /* 뒤쪽 역할부터 nf개가 실패한다고 가정(위치는 설명용) */
 const jobs=R.map((n,i)=>{const bad=i>=R.length-nf;return {n,bad,dur:bad&&type==='call'?2:1,tries:bad&&type==='call'?2:1}});
 const free=[0,0];const bars=[];
 jobs.forEach(j=>{const s=free[0]<=free[1]?0:1;const t0=free[s];free[s]=t0+j.dur;bars.push({...j,s,t0,t1:t0+j.dur})});
 const specEnd=Math.max(...free),verified=R.length-nf,go=verified>=5;
 /* live.ts는 전문 분석 뒤 ATLAS를 호출하고, verified < 5이면 결과를 INSUFFICIENT_DATA·확신도 0으로 덮어씁니다. */
 const total=specEnd+1;
 const W=760,L=64,Rr=744,rowH=44,top=18,sc=(Rr-L)/Math.max(total,4);
 let h='';
 for(let t=0;t<=Math.max(total,4);t++){const x=L+t*sc;h+=`<line class="tk" x1="${x}" x2="${x}" y1="${top-6}" y2="${top+rowH*3+4}"/><text class="tkt" x="${x}" y="${top+rowH*3+22}" text-anchor="middle">${t}</text>`}
 ['LLM 슬롯 1','LLM 슬롯 2','ATLAS'].forEach((t,i)=>h+=`<text class="lane" x="4" y="${top+i*rowH+26}">${t}</text>`);
 bars.forEach(b=>{const x=L+b.t0*sc+1,w=(b.t1-b.t0)*sc-2,y=top+b.s*rowH+6;
  if(b.bad&&b.tries===2){const m=(b.t1-b.t0)/2;h+=`<rect class="rt" x="${x}" y="${y}" width="${m*sc-1}" height="30" rx="4"/><rect class="bad" x="${x+m*sc}" y="${y}" width="${m*sc-3}" height="30" rx="4"/><text class="bt" x="${x+4}" y="${y+19}">${b.n}</text><text class="bt" x="${x+m*sc+4}" y="${y+19}">재시도</text>`}
  else{h+=`<rect class="${b.bad?'bad':'ok'}" x="${x}" y="${y}" width="${w}" height="30" rx="4"/><text class="bt" x="${x+4}" y="${y+19}">${b.n}</text>`}});
 const ay=top+2*rowH+6,aw=Math.max(sc-2,84),ax=Math.min(L+specEnd*sc+1,Rr-aw);
 if(go)h+=`<rect class="at" x="${ax}" y="${ay}" width="${sc-2}" height="30" rx="4"/><text class="bt" x="${ax+4}" y="${ay+19}">ATLAS</text>`;
 else h+=`<rect class="hold" x="${ax}" y="${ay}" width="${aw}" height="30" rx="4"/><text class="bt d" x="${ax+6}" y="${ay+19}">ATLAS(보류)</text>`;
 $('qsvg').innerHTML=h;
 $('qfo').textContent=nf;
 const o=$('qsum');o.className='qsum'+(go?'':' no');
 o.innerHTML=`전문 에이전트 9개를 슬롯 2개로 처리하는 데 <b>${specEnd}단위</b>, 검증 통과 <b>${verified}/9</b>. `+(go?`5개 이상이므로 ATLAS가 1단위를 더 써서 종합합니다(총 ${total}단위).`:`5개 미만이므로 ATLAS 호출 뒤에도 <code>live.ts</code>가 표를 <code>INSUFFICIENT_DATA</code>·확신도 0으로 덮어쓰고 데이터 공백에 사유를 기록합니다(총 ${total}단위).`);
}
['qf','qt'].forEach(i=>$(i).addEventListener('input',run));run();
})();
