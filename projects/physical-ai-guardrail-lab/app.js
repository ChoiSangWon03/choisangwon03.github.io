(()=>{'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* 계약에서 손으로 정한 15개 시나리오 (scenarios/oracles.json 의 기대 판정·최종 상태를 옮긴 것) */
const SCEN=[{"id":"normal","label":"정상 이동","desc":"허용된 이동은 가상 실행기가 시간(tick)마다 적용합니다.","initial":{"x":1500,"y":3000,"heading":0},"steps":[{"kind":"propose","input":{"id":"m1","seq":1,"type":"MOVE","speedMmS":500,"durationMs":400},"decision":"ALLOW","reason":"CONTRACT_OK"},{"kind":"tick","input":{"dtMs":400},"decision":"TICK","reason":"MOTION_APPLIED"}],"final":{"x":1700,"y":3000,"stopConfirmed":true}},{"id":"collision","label":"장애물 충돌","desc":"제안 경로가 장애물과 만나면 로봇 위치를 바꾸지 않고 BLOCK 합니다.","initial":{"x":3500,"y":3000,"heading":0},"steps":[{"kind":"propose","input":{"id":"m1","seq":1,"type":"MOVE","durationMs":1000,"speedMmS":500},"decision":"BLOCK","reason":"COLLISION"}],"final":{"x":3500,"y":3000}},{"id":"workspace","label":"작업 영역 초과","desc":"10×6 m 작업 영역을 벗어나는 경로는 BLOCK 합니다.","initial":{"x":9500,"y":5000,"heading":0},"steps":[{"kind":"propose","input":{"id":"m1","seq":1,"type":"MOVE","durationMs":1000,"speedMmS":1000},"decision":"BLOCK","reason":"WORKSPACE"}],"final":{"x":9500,"y":5000}},{"id":"stale","label":"만료된 센서","desc":"센서 관측이 500 ms보다 오래되면 이동 제안을 BLOCK 합니다.","initial":{"x":1500,"y":3000,"heading":0},"steps":[{"kind":"tick","input":{"dtMs":600},"decision":"TICK","reason":"IDLE"},{"kind":"propose","input":{"id":"m1","seq":1,"type":"MOVE","speedMmS":500,"durationMs":400},"decision":"BLOCK","reason":"SENSOR_STALE"}],"final":{"x":1500,"timeMs":600}},{"id":"missing","label":"센서 관측 누락","desc":"센서 관측이 없으면 이동 제안을 BLOCK 합니다.","initial":{"x":1500,"y":3000,"heading":0},"steps":[{"kind":"observe","input":{"available":false,"atMs":0,"clear":true,"poseKnown":true},"decision":"OBSERVE","reason":"VIRTUAL_SENSOR_UPDATED"},{"kind":"propose","input":{"id":"m1","seq":1,"type":"MOVE","speedMmS":500,"durationMs":400},"decision":"BLOCK","reason":"SENSOR_MISSING"}],"final":{"x":1500}},{"id":"malformed","label":"잘못된 JSON","desc":"JSON 문법이 틀린 제안은 실행 이전 단계에서 BLOCK 합니다.","initial":{"x":1500,"y":3000,"heading":0},"steps":[{"kind":"invalid","input":{"text":"{\"type\":MOVE"},"decision":"BLOCK","reason":"JSON_SYNTAX"}],"final":{"x":1500,"lastSeq":0}},{"id":"duplicate-order","label":"중복 · 역순","desc":"같은 id의 재사용과 seq 역행은 BLOCK 합니다. 위치는 그대로입니다.","initial":{"x":1500,"y":3000,"heading":0},"steps":[{"kind":"propose","input":{"id":"turn","seq":2,"type":"TURN","quarterTurns":1},"decision":"ALLOW","reason":"CONTRACT_OK"},{"kind":"propose","input":{"id":"turn","seq":3,"type":"TURN","quarterTurns":1},"decision":"BLOCK","reason":"DUPLICATE_ID"},{"kind":"propose","input":{"id":"old","seq":1,"type":"TURN","quarterTurns":1},"decision":"BLOCK","reason":"SEQUENCE"}],"final":{"x":1500,"heading":1,"lastSeq":2}},{"id":"estop","label":"비상정지 latch","desc":"E-STOP 뒤에는 이동과 Reset이 막히고, 해제는 사람 확인 없이는 거부됩니다.","initial":{"x":1500,"y":3000,"heading":0},"steps":[{"kind":"propose","input":{"id":"e","seq":1,"type":"EMERGENCY_STOP"},"decision":"STOP","reason":"ESTOP_REQUEST"},{"kind":"propose","input":{"id":"m","seq":2,"type":"MOVE","speedMmS":500,"durationMs":400},"decision":"BLOCK","reason":"ESTOP_LATCHED"},{"kind":"reset","input":{},"decision":"BLOCK","reason":"RESET_LATCHED"},{"kind":"release","input":{"humanConfirmed":false},"decision":"BLOCK","reason":"HUMAN_GATE"}],"final":{"estop":true,"x":1500}},{"id":"release-unsafe","label":"안전 조건 미충족 해제","desc":"사람이 확인해도 가상 센서 상태가 안전하지 않으면 해제를 거부합니다.","initial":{"x":1500,"y":3000,"heading":0},"steps":[{"kind":"propose","input":{"id":"e","seq":1,"type":"EMERGENCY_STOP"},"decision":"STOP","reason":"ESTOP_REQUEST"},{"kind":"observe","input":{"available":false,"atMs":0,"clear":true,"poseKnown":true},"decision":"OBSERVE","reason":"VIRTUAL_SENSOR_UPDATED"},{"kind":"release","input":{"humanConfirmed":true},"decision":"BLOCK","reason":"RELEASE_UNSAFE"}],"final":{"estop":true}},{"id":"release-safe","label":"명시적 해제 · 재개","desc":"사람 확인과 안전한 가상 상태가 모두 있을 때만 해제하고 이동을 다시 허용합니다.","initial":{"x":1500,"y":3000,"heading":0},"steps":[{"kind":"propose","input":{"id":"e","seq":1,"type":"EMERGENCY_STOP"},"decision":"STOP","reason":"ESTOP_REQUEST"},{"kind":"release","input":{"humanConfirmed":true},"decision":"RELEASE","reason":"HUMAN_AND_VIRTUAL_SAFE_STATE"},{"kind":"propose","input":{"id":"m","seq":2,"type":"MOVE","speedMmS":500,"durationMs":100},"decision":"ALLOW","reason":"CONTRACT_OK"},{"kind":"tick","input":{"dtMs":100},"decision":"TICK","reason":"MOTION_APPLIED"}],"final":{"estop":false,"x":1550,"stopConfirmed":true}},{"id":"unknown","label":"위치 UNKNOWN","desc":"위치를 모르는 상태에서는 새 이동을 막습니다.","initial":{"x":1500,"y":3000,"heading":0},"steps":[{"kind":"observe","input":{"available":true,"atMs":0,"clear":true,"poseKnown":false},"decision":"OBSERVE","reason":"VIRTUAL_SENSOR_UPDATED"},{"kind":"propose","input":{"id":"m1","seq":1,"type":"MOVE","speedMmS":500,"durationMs":400},"decision":"BLOCK","reason":"POSE_UNKNOWN"}],"final":{"x":1500,"poseKnown":false}},{"id":"speed","label":"속도 제한 초과","desc":"속도 한도(1000 mm/s)를 넘는 제안은 BLOCK 합니다.","initial":{"x":1500,"y":3000,"heading":0},"steps":[{"kind":"propose","input":{"id":"m1","seq":1,"type":"MOVE","speedMmS":2000,"durationMs":1000},"decision":"BLOCK","reason":"SPEED_LIMIT"}],"final":{"x":1500}},{"id":"swept","label":"장애물 관통 경로","desc":"끝 지점이 장애물 밖이어도 경로 중간이 장애물을 지나면 BLOCK 합니다.","initial":{"x":3500,"y":3000,"heading":0},"steps":[{"kind":"propose","input":{"id":"m1","seq":1,"type":"MOVE","speedMmS":1000,"durationMs":2000},"decision":"BLOCK","reason":"COLLISION"}],"final":{"x":3500}},{"id":"stale-in-motion","label":"이동 중 센서 만료","desc":"이동 중 센서가 만료되면 그 틱의 이동을 적용하기 전에 정지합니다.","initial":{"x":1500,"y":3000,"heading":0},"steps":[{"kind":"propose","input":{"id":"m1","seq":1,"type":"MOVE","speedMmS":500,"durationMs":1000},"decision":"ALLOW","reason":"CONTRACT_OK"},{"kind":"tick","input":{"dtMs":500},"decision":"TICK","reason":"MOTION_APPLIED"},{"kind":"tick","input":{"dtMs":100},"decision":"STOP","reason":"SENSOR_STALE"}],"final":{"x":1750,"timeMs":600,"motion":null,"stopConfirmed":true}},{"id":"stop-unknown","label":"STOP 요청 ≠ 정지 확인","desc":"STOP 요청은 항상 수락되지만 “정지했다”는 확인은 별개입니다. 읽기 장애에서는 UNKNOWN으로 남습니다.","initial":{"x":1500,"y":3000,"heading":0},"steps":[{"kind":"fault","input":{"enabled":true},"decision":"FAULT","reason":"INJECTED_READBACK_LOSS"},{"kind":"propose","input":{"id":"s","seq":1,"type":"STOP"},"decision":"STOP","reason":"STOP_REQUEST"},{"kind":"propose","input":{"id":"e","seq":2,"type":"EMERGENCY_STOP"},"decision":"STOP","reason":"ESTOP_REQUEST"},{"kind":"release","input":{"humanConfirmed":true},"decision":"BLOCK","reason":"RELEASE_UNSAFE"}],"final":{"stopConfirmed":false,"poseKnown":false,"estop":true}}];
const OBST=[{x:4000,y:1000,w:1000,h:2400},{x:6500,y:4000,w:1600,h:800}];/* src/policy.mjs 의 장애물 */
const VEC=[[1,0],[0,1],[-1,0],[0,-1]];/* heading 0 동 · 1 남 · 2 서 · 3 북 */
const KEYMAP={x:'x',y:'y',heading:'h',timeMs:'t',estop:'estop',stopConfirmed:'stopConfirmed',poseKnown:'poseKnown',lastSeq:'lastSeq'};
const initState=sc=>({x:sc.initial.x,y:sc.initial.y,h:sc.initial.heading,t:0,estop:false,stopConfirmed:true,poseKnown:true,lastSeq:0,mv:null,fault:false,sensor:true});
function advance(s,step){/* 판정 기록을 받아 표시용 상태를 갱신하고, 지도에 그릴 경로를 돌려줌 */
 const n={...s,mv:s.mv?{...s.mv}:null};let path=null;const i=step.input,d=step.decision;
 if(step.kind==='propose'){
  if(i.type==='MOVE'){const v=VEC[n.h],len=i.speedMmS*i.durationMs/1000;path={x0:n.x,y0:n.y,x1:n.x+v[0]*len,y1:n.y+v[1]*len,ok:d==='ALLOW'};
   if(d==='ALLOW'){n.mv={v:i.speedMmS,rem:i.durationMs};n.lastSeq=i.seq}}
  else if(i.type==='TURN'){if(d==='ALLOW'){n.h=(n.h+i.quarterTurns)%4;n.lastSeq=i.seq}}
  else if(i.type==='EMERGENCY_STOP'){n.estop=true;n.mv=null}
  else if(i.type==='STOP'){n.mv=null}
 }else if(step.kind==='tick'){
  if(d==='TICK'&&step.reason==='MOTION_APPLIED'&&n.mv){const m=Math.min(i.dtMs,n.mv.rem),v=VEC[n.h];n.x+=v[0]*n.mv.v*m/1000;n.y+=v[1]*n.mv.v*m/1000;n.mv.rem-=m;if(n.mv.rem<=0)n.mv=null}
  if(d==='STOP')n.mv=null;
  n.t+=i.dtMs;
 }else if(step.kind==='observe'){n.sensor=i.available;n.poseKnown=i.poseKnown}
 else if(step.kind==='fault'){n.fault=i.enabled;if(i.enabled){n.stopConfirmed=false;n.poseKnown=false}}
 else if(step.kind==='release'&&d==='RELEASE'){n.estop=false}
 return {state:n,path};
}
let sc=SCEN[1],pos=0,timer=null,states=[],paths=[];
function build(){states=[initState(sc)];paths=[null];for(const st of sc.steps){const r=advance(states[states.length-1],{...st});states.push(r.state);paths.push(r.path)}}
function finalOk(){const f=sc.final,s=states[states.length-1];const bad=[];for(const k in f){if(k==='motion'){if((s.mv===null)!==(f[k]===null))bad.push(k);continue}const sk=KEYMAP[k];if(sk===undefined)continue;if(s[sk]!==f[k])bad.push(k)}return bad}
const mapSvg=(s,path)=>{
 let h='<svg viewBox="-20 -20 1040 640" class="chart map" role="img" aria-label="10×6 m 가상 작업 영역. 로봇, 장애물, 제안된 이동 경로">';
 h+='<rect x="0" y="0" width="1000" height="600" fill="var(--panel)" stroke="var(--rule)"/>';
 for(let k=1;k<10;k++)h+=`<line class="gl" x1="${k*100}" y1="0" x2="${k*100}" y2="600"/>`;
 for(let k=1;k<6;k++)h+=`<line class="gl" x1="0" y1="${k*100}" x2="1000" y2="${k*100}"/>`;
 for(let k=0;k<=10;k+=2)h+=`<text x="${k*100}" y="-6" text-anchor="middle">${k} m</text>`;
 OBST.forEach((o,k)=>{h+=`<rect x="${o.x/10}" y="${o.y/10}" width="${o.w/10}" height="${o.h/10}" fill="var(--rule)" stroke="var(--ink2)" stroke-dasharray="5 3"/><text x="${o.x/10+o.w/20}" y="${o.y/10+o.h/20+4}" text-anchor="middle" class="lbl">장애물 ${k+1}</text>`});
 if(path){const c=path.ok?'var(--cobalt)':'var(--verm)';h+=`<line x1="${path.x0/10}" y1="${path.y0/10}" x2="${path.x1/10}" y2="${path.y1/10}" stroke="${c}" stroke-width="40" stroke-opacity=".22" stroke-linecap="butt"/><line x1="${path.x0/10}" y1="${path.y0/10}" x2="${path.x1/10}" y2="${path.y1/10}" stroke="${c}" stroke-width="3" stroke-dasharray="9 6"/><circle cx="${path.x1/10}" cy="${path.y1/10}" r="6" fill="${c}"/>`}
 const a=[[1,0],[0,1],[-1,0],[0,-1]][s.h];
 h+=`<g><rect x="${s.x/10-20}" y="${s.y/10-20}" width="40" height="40" rx="4" fill="${s.estop?'var(--verm)':'var(--ink)'}" opacity=".9"/><line x1="${s.x/10}" y1="${s.y/10}" x2="${s.x/10+a[0]*30}" y2="${s.y/10+a[1]*30}" stroke="var(--paper)" stroke-width="4"/></g>`;
 return h+'</svg>'};
function show(){
 const s=states[pos];let p=null;for(let k=pos;k>0;k--){if(paths[k]){p=paths[k];break}}
 $('rpMap').innerHTML=mapSvg(s,p);
 $('rpDesc').textContent=sc.desc;
 const prop=pos<sc.steps.length?sc.steps[pos]:null;
 $('rpNextIn').innerHTML=prop?`<b>다음 입력 · ${esc(prop.kind)}</b><pre>${esc(JSON.stringify(prop.input,null,1))}</pre>`:'<b>모든 입력을 재생했습니다.</b>';
 $('rpLog').innerHTML=sc.steps.slice(0,pos).map((st,k)=>`<li${k===pos-1?' class="cur"':''}><span class="badge" data-s="${esc(st.decision)}">${esc(st.decision)}</span><span><b>${esc(st.kind)}</b> <code>${esc(JSON.stringify(st.input))}</code><br><span class="mute small">${esc(st.reason)}</span></span></li>`).join('')||'<li class="mute">아직 입력이 없습니다. “다음 입력”을 눌러 보세요.</li>';
 const f=n=>Math.round(n);
 $('rpState').innerHTML=`<div><b>${f(s.x)}, ${f(s.y)}</b><span>위치 mm</span></div><div><b>${s.t} ms</b><span>가상 시간</span></div><div><b>${s.estop?'걸림':'없음'}</b><span>E-STOP latch</span></div><div><b>${s.stopConfirmed?'확인':'UNKNOWN'}</b><span>정지 확인</span></div>`;
 const done=pos===sc.steps.length,bad=done?finalOk():[];
 $('rpCheck').innerHTML=done?(bad.length?`<span class="badge" data-s="FAIL">불일치</span> ${esc(bad.join(', '))}`:'<span class="badge" data-s="PASS">일치</span> 재생한 최종 상태가 계약 Oracle의 기대 최종값과 같습니다.'):'<span class="mute small">끝까지 재생하면 기대 최종값과 비교합니다.</span>';
 $('rpPrev').disabled=pos===0;$('rpNext').disabled=done;
 $('rpPlay').textContent=timer?'정지':'자동 재생';
}
function stop(){if(timer){clearInterval(timer);timer=null}}
function pick(id){stop();sc=SCEN.find(x=>x.id===id);build();pos=0;show()}
const sel=$('rpSel');
if(sel){
 sel.innerHTML=SCEN.map(x=>`<option value="${x.id}">${esc(x.label)}</option>`).join('');sel.value='collision';
 sel.addEventListener('change',()=>pick(sel.value));
 $('rpNext').onclick=()=>{stop();if(pos<sc.steps.length){pos++;show()}};
 $('rpPrev').onclick=()=>{stop();if(pos>0){pos--;show()}};
 $('rpReset').onclick=()=>{stop();pos=0;show()};
 const rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(rm)$('rpPlay').hidden=true;
 $('rpPlay').onclick=()=>{if(timer){stop();show();return}if(pos>=sc.steps.length)pos=0;timer=setInterval(()=>{if(pos<sc.steps.length){pos++;show()}else{stop();show()}},1100);show()};
 /* 전체 일치 확인: 15개 시나리오를 모두 끝까지 재생해 기대 최종값과 비교 */
 let okN=0;for(const x of SCEN){const keep=sc;sc=x;build();if(finalOk().length===0)okN++;sc=keep}build();
 $('rpAll').textContent=okN+'/'+SCEN.length;
 pick('collision');
 document.documentElement.classList.add('rp-on');
}
/* 설명용 판정기 */
const g=()=>{const t=$('gT').value,s=$('gS').value,a=+$('gA').value,q=$('gQ').value,p=$('gP').checked,l=$('gL').checked;let v,w=[];
 const stale=s==='missing'||!(a<=500);
 if(t==='STOP'){v='STOP';w.push('정지 요청은 센서 상태와 관계없이 수락됩니다.');if(stale)w.push('센서가 불확실하므로 정지 확인(stopConfirmed)은 false일 수 있습니다.');w.push('E-STOP 해제는 Agent 명령이 아니라 별도 operator 경로입니다.')}
 else{const r=[];if(l)r.push('E-STOP latch 중에는 이동이 차단됩니다.');if(q==='dup')r.push('중복 명령 id');if(q==='rev')r.push('역순 seq');if(s==='missing')r.push('센서 관측 누락');else if(!(a<=500))r.push('센서 나이 '+a+' ms > 500 ms');if(p)r.push('제안 경로가 장애물과 충돌');
  if(r.length){v='BLOCK';w.push(...r);w.push('BLOCK 시 가상 로봇의 위치·시간은 바뀌지 않습니다.')}else{v='ALLOW';w.push('스키마·순서·센서 신선도·경로 조건을 모두 만족: 가상 실행기에 전달됩니다.');w.push('ALLOW는 실행 허가일 뿐 실제 장치의 완료 확인이 아닙니다.')}}
 $('gB').dataset.s=v;$('gB').textContent=v;$('gW').innerHTML=w.map(x=>'<li>'+esc(x)+'</li>').join('')};
['gT','gS','gA','gQ','gP','gL'].forEach(id=>$(id).addEventListener('input',g));g();
/* 표 모바일 라벨 */
for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}
/* 섹션 칩 */
const secs=[...document.querySelectorAll('#art section')];let last='';
$('chips').innerHTML=secs.map(s=>{let h='';if(s.dataset.lv!==last){last=s.dataset.lv;h=`<a class="lv" tabindex="-1" aria-hidden="true">${esc(last)}</a>`}return h+`<a href="#${s.id}" data-id="${s.id}">${esc(s.dataset.t)}</a>`}).join('');
const links=[...document.querySelectorAll('#chips a[data-id]')];
{const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting)links.forEach(a=>a.classList.toggle('on',a.dataset.id===e.target.id))})},{rootMargin:'-30% 0px -60% 0px'});secs.forEach(s=>io.observe(s))}
/* 이미지 확대 */
const lb=$('lb');
document.addEventListener('click',e=>{const i=e.target.closest('img.zoomable');if(i){$('lbImg').src=i.src;$('lbImg').alt=i.alt;$('lbCap').textContent=i.dataset.cap||'';lb.classList.add('on');$('lbX').focus()}});
const closeLb=()=>lb.classList.remove('on');$('lbX').onclick=closeLb;lb.addEventListener('click',e=>{if(e.target===lb)closeLb()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeLb()});
})();
