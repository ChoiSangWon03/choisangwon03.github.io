(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
$('printBtn').addEventListener('click',function(){window.print()});
window.addEventListener('beforeprint',function(){$$('details').forEach(function(d){d.dataset.was=d.open?'1':'0';d.open=true})});
window.addEventListener('afterprint',function(){$$('details').forEach(function(d){d.open=d.dataset.was==='1'})});

/* ---- 지표 데이터: 개발 기록의 표 ---- */
var V=['V1','V2','V2.1','V2.2','V2.3'];
var M=[[45.8,13.3,13.2,7.6],[93.2,91.2,92.2,60.8],[92.4,88.5,92.1,59.0],[97.7,92.0,96.5,67.2],[96.9,93.8,96.9,66.9]];
var cur='V2.3',metric=2;
var bars=$('bars');
function drawBars(){
  if(!bars)return;bars.textContent='';
  V.forEach(function(v,i){
    var val=M[i][metric],row=document.createElement('div');row.className='bar';row.dataset.cur=(v===cur);
    row.innerHTML='<span>'+v+'</span><span class="t"><b style="width:'+val+'%"></b></span><span class="num">'+val.toFixed(1)+'%</span>';
    bars.appendChild(row);
  });
}
$$('#metricChips button').forEach(function(b){b.addEventListener('click',function(){
  $$('#metricChips button').forEach(function(x){x.setAttribute('aria-pressed','false')});
  b.setAttribute('aria-pressed','true');metric=+b.dataset.m;drawBars();});});
function select(v){cur=v;$$('#vers li').forEach(function(l){l.removeAttribute('aria-current');if(l.dataset.v===v)l.setAttribute('aria-current','true')});drawBars();}
$$('#vers li').forEach(function(li){
  li.addEventListener('click',function(){select(li.dataset.v)});
  li.tabIndex=0;li.setAttribute('role','button');li.setAttribute('aria-label',li.dataset.v+' 선택');
  li.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();select(li.dataset.v)}});
});
select('V2.3');

/* ---- holdout 52칸 ---- */
$$('.fpgrid').forEach(function(g){var n=+g.dataset.fp;for(var i=0;i<52;i++){var c=document.createElement('i');if(i<n)c.className='f';g.appendChild(c)}});

/* ---- 추적 계산기: vision_sentinel.py의 calculate_speed / calculate_tracking_command ---- */
var W=640,DZ=40,MINS=120,MAXS=600;
function trk(x){
  var err=x-Math.floor(W/2);
  if(Math.abs(err)<=DZ)return {err:err,dir:'S',sp:0,st:'CENTER'};
  var r=Math.max(0,Math.min(1,Math.abs(err)/(W/2)));
  var sp=Math.floor(MINS+r*(MAXS-MINS));
  return {err:err,dir:err>0?'L':'R',sp:sp,st:err>0?'RIGHT':'LEFT'};
}
var tx=$('tx');
if(tx){
  $('dz').style.left=((W/2-DZ)/W*100)+'%';$('dz').style.width=(2*DZ/W*100)+'%';$('ct').style.left='50%';
  var upd=function(){var x=+tx.value,t=trk(x);$('tg').style.left=(x/W*100)+'%';
    $('rErr').textContent=(t.err>0?'+':'')+t.err;$('rSt').textContent=t.st;$('rCmd').textContent=t.dir==='S'?'S (정지)':'TRACK,1,'+t.dir;$('rSp').textContent=t.dir==='S'?'0':t.sp;};
  tx.addEventListener('input',upd);upd();
}

/* ---- stale / disconnect ---- */
var age=$('age');
if(age){var ua=function(){var a=+age.value,s;
  if(a>5.0)s='NOT CONNECTED — 연결 끊김으로 표시';else if(a>1.5)s='지연(stale) — 마지막 화면 유지, 추론·모터 중단';else s='정상 — 최신 프레임으로 추적';
  $('aV').textContent=a.toFixed(1)+' s';$('aS').textContent=s;};
  age.addEventListener('input',ua);ua();}

/* ---- HOME 우선권: camera_pan_tracker.ino의 trackMotor / stopMotor / serviceMotor ---- */
var hd=$('homeDemo');
if(hd){
  var H;var log=$('hLog');
  var say=function(t,c){var p=document.createElement('p');p.className=c||'';p.textContent=t;log.appendChild(p);log.scrollTop=log.scrollHeight;};
  var show=function(){$('hPos').textContent=H.pos;var pr=$('hPri');pr.textContent=H.pri?'ON':'OFF';pr.className='state'+(H.pri?' al':'');
    var m=$('hMode');m.textContent=H.mode;m.className='state'+(H.mode==='RETURN_HOME'?' al':'');};
  var reset=function(){H={pos:1840,pri:false,mode:'TRACKING'};log.textContent='';say('Arduino: 카메라 1 스테퍼가 표적을 추적 중 (위치 1840 step)','a');show();};
  hd.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var k=b.dataset.h;
    if(k==='reset'){reset();return}
    if(k==='cancel'){say('PC → CANCEL,1','p');
      if(H.pos===0){H.mode='HOME';H.pri=false;say('Arduino: 이미 위치 0 → STATUS,HOME,1,DONE','a')}
      else{H.pri=true;H.mode='RETURN_HOME';say('Arduino: homePriority=ON, HOME 복귀 시작 → STATUS,HOME,1,START','a')}}
    if(k==='track'){say('PC → TRACK,1,L,300','p');
      if(H.pri)say('Arduino: 무시 (HOME 우선권 중)','x');else{H.mode='TRACKING';say('Arduino: 추적 속도 설정','a')}}
    if(k==='stop'){say('PC → STOP,1','p');
      if(H.pri)say('Arduino: STATUS,MOTOR,1,STOP_IGNORED_HOME_PRIORITY — 정지로 덮어쓰면 우선권이 영원히 안 풀리는 교착이 생김','x');else{H.mode='HOLD';say('Arduino: 정지 유지','a')}}
    if(k==='arrive'){if(H.mode!=='RETURN_HOME'){say('도착할 복귀 동작이 없습니다. 먼저 CANCEL을 보내세요.','x')}
      else{H.pos=0;H.mode='HOME';H.pri=false;say('Arduino: 위치 0 도착, homePriority=OFF → STATUS,HOME,1,DONE','a');say('PC: DONE을 받아 복귀 완료 확정 (타이머가 아님)','p')}}
    show();});
  reset();
}

/* ---- 경고/취소/요격 상태 ---- */
var ad=$('almDemo');
if(ad){
  var S={
    MONITORING:{n:'두 카메라를 감시합니다. 취소 직후에는 재경고 쿨다운 2.5초가 있습니다.',b:[['드론이 2.0초 이상 지속 검출됨','ALERT','PC → ALERT,1,ON','LED 점멸·버저, 붉은 테두리와 [요격]·[취소] 표시. 추적은 계속됩니다.']]},
    ALERT:{n:'경고 중입니다. 사용자가 고르거나, 드론이 2.0초 이상 보이지 않으면 자동 취소됩니다.',al:1,b:[
      ['[취소]','CANCEL_HOME','PC → CANCEL,1','Arduino가 HOME 우선 복귀를 시작합니다.'],
      ['2.0초 이상 재탐지 없음 (자동 취소)','CANCEL_HOME','PC → CANCEL,1','수동 취소와 같은 경로로 처리합니다.'],
      ['[요격] (시뮬레이션)','SERVO','PC → INTERCEPT,1','서보1 90° → 약 1초 → 서보2 90° → 약 1초.']]},
    CANCEL_HOME:{n:'카메라가 HOME(상대 위치 0)으로 돌아가는 중입니다. 이 동안 TRACK·STOP은 무시됩니다.',b:[['Arduino가 DONE 응답','MONITORING','Arduino → STATUS,HOME,1,DONE','복귀 완료. 감시로 돌아갑니다.']]},
    SERVO:{n:'서보 시퀀스 진행 중입니다. 서보 2개는 공용이라 한 번에 한 카메라만 수행합니다.',al:1,b:[['서보 시퀀스 완료','MISSILE','Arduino → STATUS,INTERCEPT,SERVO2_DONE','화면에 고정 경로 미사일 애니메이션이 시작됩니다. (시뮬레이션)']]},
    MISSILE:{n:'화면상의 미사일이 중앙으로 이동합니다. 박스(+8px)와 만나면 Hit입니다. 시뮬레이션입니다.',al:1,b:[
      ['미사일 팁이 박스 안 (Hit)','RECOVER','PC → INTERCEPT_SUCCESS,1','폭발 애니메이션 후 성공 신호. HOME 복귀와 서보 원복이 시작됩니다.'],
      ['중앙까지 갔지만 박스 밖 (Miss)','MISSILE','(서보는 90° 유지)','약 3초 뒤 서보는 그대로 두고 미사일만 다시 날립니다.']]},
    RECOVER:{n:'스테퍼 HOME 복귀, 서보2 원복, 약 2초 뒤 서보1 원복이 진행됩니다.',b:[['원복 완료','MONITORING','Arduino → STATUS,INTERCEPT,READY','준비 상태로 돌아갑니다.']]}
  };
  var st='MONITORING',lg=$('aLog');
  var sl=function(t,c){var p=document.createElement('p');p.className=c;p.textContent=t;lg.appendChild(p);lg.scrollTop=lg.scrollHeight;};
  var render=function(){var s=S[st],e=$('aState');e.textContent=st;e.className='state'+(s.al?' al':'');$('aNote').textContent=s.n;
    var bx=$('aBtns');bx.textContent='';
    s.b.forEach(function(x){var b=document.createElement('button');b.type='button';b.className='btn';b.textContent=x[0];
      b.addEventListener('click',function(){sl(x[2],x[2].indexOf('Arduino')===0?'a':'p');sl('  '+x[3],'');st=x[1];render();});bx.appendChild(b);});
    var r=document.createElement('button');r.type='button';r.className='btn';r.textContent='처음으로';r.addEventListener('click',function(){st='MONITORING';lg.textContent='';render()});bx.appendChild(r);};
  render();
}
})();
