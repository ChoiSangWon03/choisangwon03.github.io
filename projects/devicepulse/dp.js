/* 상태 전이 타임라인 (설명용 시뮬레이션): 임곗값·OFFLINE 20초·모니터 2초 주기·이벤트 규칙은 소스(service.py, config.py, main.py)에서 읽은 값 */
(function(){
const $=id=>document.getElementById(id);if(!$('tlsvg'))return;
const END=80,CUT=15,RESUME=50,INT=5,OFF=20,TICK=2;
const lastBefore=t=>{let l=0;for(let s=0;s<=Math.min(t,CUT);s+=INT)l=s;return l};
function scenario(){
 const kind=$('tk').value;/* 복귀 샘플 */
 const rep=$('trp').checked;
 const val={WARNING:{T:65.7,txt:'온도 65.7°C ≥ 60°C'},NORMAL:{T:36.1,txt:'조건 없음'},ERROR:{T:84.2,txt:'온도 84.2°C ≥ 80°C'}}[kind];
 const samples=[];
 for(let s=0;s<=END;s+=INT){if(s<=CUT)samples.push({t:s,T:36.4,st:'NORMAL'});else if(s>=RESUME)samples.push({t:s,T:val.T,st:kind})}
 /* 오프라인: 마지막 샘플 + 20초 초과 후 처음 오는 2초 주기 점검 (위상은 임의로 짝수 초 가정) */
 const lastS=CUT;let off=lastS+OFF;off=Math.floor(off/TICK)*TICK+TICK; /* last_seen < cutoff 이므로 정확히 20초는 아직 아님 */
 const ev=[{t:0,type:'device_registered',sev:'INFO',m:'첫 수신'},{t:off,type:'device_offline',sev:'ERROR',m:'20초 무수신, 오프라인으로 변경'}];
 const prev='OFFLINE';ev.push({t:RESUME,type:'communication_restored',sev:'INFO',m:'복귀 상태 '+kind});
 let cur='NORMAL';const bands=[{a:0,b:off,s:'NORMAL'},{a:off,b:RESUME,s:'OFFLINE'},{a:RESUME,b:END,s:kind}];
 return {samples,ev,off,bands,kind,val,rep};
}
function draw(){
 const sc=scenario(),t=+$('tt').value;$('tto').textContent=t;
 const W=760,L=70,R=744,X=v=>L+(R-L)*v/END;
 let h='';
 for(let k=0;k<=END;k+=10)h+=`<line class="tk" x1="${X(k)}" x2="${X(k)}" y1="14" y2="150"/><text class="tkt" x="${X(k)}" y="168" text-anchor="middle">${k}s</text>`;
 h+=`<text class="lane" x="4" y="44">샘플 전송</text><text class="lane" x="4" y="104">서버 판정</text><text class="lane" x="4" y="138">이벤트</text>`;
 for(let s=0;s<=END;s+=INT){const sent=s<=CUT||s>=RESUME;h+=`<circle class="smp${sent?'':' x'}" cx="${X(s)}" cy="40" r="5" ${sent?'':'stroke="currentColor" style="stroke:var(--ink2)"'}/>`}
 h+=`<text class="lane" x="${X(30)}" y="26" text-anchor="middle">통신 중단(전송 없음)</text>`;
 const cls={NORMAL:'s-n',WARNING:'s-w',ERROR:'s-e',OFFLINE:'s-o'};
 sc.bands.forEach(b=>h+=`<rect class="${cls[b.s]}" x="${X(b.a)}" y="82" width="${X(b.b)-X(b.a)}" height="34" rx="5" stroke-width="1.5"/><text class="st" x="${X(b.a)+8}" y="103">${b.s}</text>`);
 sc.ev.forEach(e=>h+=`<circle class="${e.sev==='ERROR'?'ev2':'ev1'}" cx="${X(e.t)}" cy="134" r="6"/>`);
 h+=`<line class="cur" x1="${X(t)}" x2="${X(t)}" y1="14" y2="150"/>`;
 $('tlsvg').innerHTML=h;
 /* 현재 시각 상태 */
 let st='NORMAL';for(const b of sc.bands)if(t>=b.a&&t<b.b)st=b.s;if(t>=END)st=sc.kind;
 const ls=t<=CUT?lastBefore(t):(t>=RESUME?Math.floor((t-RESUME)/INT)*INT+RESUME:CUT);
 const bd=$('tbadge');bd.dataset.s=st;bd.textContent=st;
 const age=t-ls;
 const items=[];
 items.push(`마지막 수신 ${ls}s · 경과 ${age}s`);
 if(t>CUT&&t<RESUME)items.push(age<=OFF?`경과가 ${OFF}초 이하라 아직 판정이 바뀌지 않았습니다.`:(t<sc.off?`${OFF}초를 넘었지만 다음 2초 주기 점검(${sc.off}s) 전이라 아직 ${st} 상태입니다.`:`점검에서 ${OFF}초 초과를 확인해 OFFLINE으로 판정했습니다.`));
 if(t>=RESUME)items.push(`복귀 샘플: ${sc.val.txt} → 서버 계산 ${sc.kind}`+(sc.rep&&sc.kind!=='NORMAL'?' (장치가 보고한 status는 NORMAL이지만 판정에는 쓰지 않습니다.)':''));
 if(t<RESUME&&t<=CUT)items.push('온도 36.4°C · 경고 조건 없음');
 $('tlwhy').innerHTML=items.map(x=>`<li>${x}</li>`).join('');
 const shown=sc.ev.filter(e=>e.t<=t);
 $('evl').innerHTML=shown.length?shown.map(e=>`<li><span class="t">${e.t}s</span><span class="e ${e.sev==='ERROR'?'er':'in'}">${e.type}</span><span class="m">${e.sev} · ${e.m}</span></li>`).join(''):'<li><span class="m">이벤트 없음</span></li>';
 const extra=t>=RESUME+INT?'<p class="tlnote">복귀 이후 같은 상태가 이어지는 샘플은 이벤트를 만들지 않습니다(상태가 바뀔 때만 1건).</p>':'';
 $('tlx').innerHTML=extra;
}
['tt','tk','trp'].forEach(i=>$(i).addEventListener('input',draw));draw();
})();
