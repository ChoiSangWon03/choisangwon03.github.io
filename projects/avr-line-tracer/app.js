/* AVR Line Tracer 사례 연구: 점진적 향상. 이 파일이 없어도 모든 내용은 HTML만으로 읽힙니다. */
(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 소스의 8x8 이미지 배열 (0 비트 = 켜진 점) */
var IMG={
 '직진':[0xFF,0xFF,0xE7,0xC3,0x99,0x3C,0xFF,0xFF],
 '우회전':[0xDF,0xEF,0xF7,0xFB,0xFB,0xF7,0xEF,0xDF],
 '좌회전':[0xFB,0xF7,0xEF,0xDF,0xDF,0xEF,0xF7,0xFB],
 '결승':[0x7E,0xBD,0xDB,0xE7,0xE7,0xDB,0xBD,0x7E]};
function buildMx(el){var h='';for(var i=0;i<64;i++)h+='<i></i>';el.innerHTML=h;return $$('i',el)}
function drawMx(dots,name){for(var r=0;r<8;r++)for(var c=0;c<8;c++){dots[r*8+c].className=((IMG[name][r]>>(7-c))&1)?'':'on'}}

/* 히어로 */
(function(){var el=$('#heroMx');if(!el)return;var d=buildMx(el),names=Object.keys(IMG),k=0,nm=$('#mxName');
 function show(){drawMx(d,names[k]);nm.textContent=names[k]}show();
 if(!reduce)setInterval(function(){k=(k+1)%names.length;show()},1600)})();

/* 01 코드 비교 */
(function(){var chips=$$('.chips[aria-label="비교 항목 선택"] button');
 chips.forEach(function(b){b.addEventListener('click',function(){
  chips.forEach(function(x){x.setAttribute('aria-pressed',x===b)});
  $$('#cmps .cmp').forEach(function(a){a.classList.toggle('cur',a.dataset.t===b.dataset.t)})})})})();

/* 02 FSM: improved_fsm.c update_robot() 를 그대로 옮김 */
(function(){var root=$('#fsmSim');if(!root)return;
 var S,sens=[0,0,0,0],n=0,mx=buildMx($('#fsmMx'));
 function reset(){S={st:'WAIT_START_LINE',dir:'STRAIGHT',l:0,r:0,sc:0,cc:0,fc:0};n=0;$('#fsmLog').innerHTML='';render()}
 function val(){return (sens[0]<<4)|(sens[1]<<5)|(sens[2]<<6)|(sens[3]<<7)} /* PE4..PE7 */
 function set(l,r){S.l=l;S.r=r}
 function step(){
  var v=val(),ALL=0xF0,note='';n++;
  if(S.st==='WAIT_START_LINE'){set(0,0);
   if(v===ALL){S.sc++;note='출발선 감지 '+S.sc+'/3';if(S.sc>=3){S.sc=0;S.st='WAIT_START_CLEAR';note+=' → WAIT_START_CLEAR'}}
   else{S.sc=0;note='대기'}}
  else if(S.st==='WAIT_START_CLEAR'){set(9,9);
   if(v!==ALL){S.cc++;note='출발선 벗어남 '+S.cc+'/3';if(S.cc>=3){S.cc=0;S.st='RUNNING';note+=' → RUNNING'}}
   else{S.cc=0;note='아직 출발선 위'}}
  else if(S.st==='FINISHED'){set(0,0);note='motor_stop() 반복'}
  else{
   var fin=false;
   if(v===ALL){S.fc++;if(S.fc>=3){set(0,0);S.st='FINISHED';fin=true;note='결승선 확정 → FINISHED'}else note='4센서 감지 '+S.fc+'/3 (아직 결승 아님)'}
   else S.fc=0;
   if(!fin){
    var LI=0x20,RI=0x40,LO=0x10,RO=0x80,pre=note?note+' · ':'';
    if((v&LI)&&(v&RI)){S.dir='STRAIGHT';set(9,9);note=pre+'직진'}
    else if(v&(LO|LI)){S.dir='LEFT';set(4,9);note=pre+'왼쪽 보정'}
    else if(v&(RI|RO)){S.dir='RIGHT';set(9,4);note=pre+'오른쪽 보정'}
    else{ if(S.dir==='LEFT'){set(3,8);note='라인 놓침 · 직전 왼쪽 탐색'}else if(S.dir==='RIGHT'){set(8,3);note='라인 놓침 · 직전 오른쪽 탐색'}else{set(5,5);note='라인 놓침 · 방향 모름 5/5'}}
   }}
  var row=document.createElement('div');row.textContent='#'+n+'  '+sens.join('')+'  '+S.st+'  '+S.l+'/'+S.r+'  '+note;
  var lg=$('#fsmLog');lg.insertBefore(row,lg.firstChild);while(lg.children.length>12)lg.removeChild(lg.lastChild);
  render()}
 function render(){
  $('#rSt').textContent=S.st;$('#rDir').textContent=S.dir;$('#rDuty').textContent=S.l+' / '+S.r;
  $('#rCnt').textContent='start '+S.sc+' · clear '+S.cc+' · finish '+S.fc;
  $$('#fsmNodes li').forEach(function(li){li.classList.toggle('act',li.dataset.s===S.st)});
  var nm=S.st==='FINISHED'?'결승':S.dir==='RIGHT'?'우회전':S.dir==='LEFT'?'좌회전':'직진';
  drawMx(mx,nm);$('#fsmMxName').textContent=nm}
 $$('#sensBtns button').forEach(function(b){b.addEventListener('click',function(){var i=+b.dataset.b;sens[i]^=1;b.setAttribute('aria-pressed',!!sens[i]);syncPreset()})});
 function setSens(p){for(var i=0;i<4;i++){sens[i]=+p[i];$$('#sensBtns button')[i].setAttribute('aria-pressed',!!sens[i])}syncPreset()}
 function syncPreset(){var s=sens.join('');$$('[data-p]',root).forEach(function(b){b.setAttribute('aria-pressed',b.dataset.p===s)})}
 $$('[data-p]',root).forEach(function(b){b.addEventListener('click',function(){setSens(b.dataset.p)})});
 $('#stepBtn').addEventListener('click',step);
 $('#step3Btn').addEventListener('click',function(){step();step();step()});
 $('#resetBtn').addEventListener('click',function(){reset()});
 reset();setSens('1111')})();

/* 03 Timer0 */
(function(){var root=$('#tmDemo');if(!root)return;
 var pre=$('#tmPre'),ocr=$('#tmOcr'),chips=$$('[data-pre]',root);
 function f(x,d){return (+x.toFixed(d)).toString()}
 function calc(sel){
  var p=+pre.value,o=Math.max(0,Math.min(255,Math.round(+ocr.value||0))),F=16e6;
  var clk=F/p,cnt=1/clk,tick=(o+1)*cnt,ms=tick*1e3;
  $('#tmCalc').innerHTML='타이머 클럭 = 16 MHz ÷ '+p+' = <b>'+f(clk/1e3,3)+' kHz</b><br>1 count = <b>'+f(cnt*1e6,3)+' µs</b><br>tick = ('+o+' + 1) × '+f(cnt*1e6,3)+' µs = <b>'+f(ms,4)+' ms</b>';
  var cells=Math.max(1,Math.min(120,Math.floor(20/ms))),w=Math.min(100,ms/20*100),h='';
  for(var i=0;i<cells;i++)h+='<i style="width:'+w+'%"></i>';
  $('#tmTicks').innerHTML=h;
  $('#tmImpl').innerHTML='이 설정이 맞다면, 코드가 <b>100 tick을 0.1초</b>로 센 값은 실제로 <b>'+f(ms*100/1000,4)+' 초</b>입니다 ('+f(ms,3)+'배). PWM을 10 tick 주기로 돌리면 주파수는 <b>'+f(1000/(ms*10),3)+' Hz</b>.';
  chips.forEach(function(b){b.setAttribute('aria-pressed',b===sel)})}
 pre.addEventListener('change',function(){calc()});ocr.addEventListener('input',function(){calc()});
 chips.forEach(function(b){b.addEventListener('click',function(){pre.value=b.dataset.pre;ocr.value=b.dataset.ocr;calc(b)})});
 calc(chips[0])})();

/* 04 회전 */
(function(){var root=$('#turnDemo');if(!root)return;
 var mode='ori',dir='L',cv=$('#cv'),ctx=cv.getContext('2d'),raf=0,t0=0;
 var D={ori:{S:[10,10],L:[0,10],R:[10,0]},pwm:{S:[9,9],L:[4,9],R:[9,4],LL:[3,8]}};
 var probe=document.createElement('i');probe.style.display='none';document.body.appendChild(probe);
 function col(v){probe.style.color='var('+v+')';return getComputedStyle(probe).color}
 function duties(){return D[mode][dir]}
 function summarize(){
  var d=duties();if(!d)return;
  var vl=d[0]/10,vr=d[1]/10,v=(vl+vr)/2,w=vr-vl;
  $('#tV').textContent=v.toFixed(2);$('#tW').textContent=w.toFixed(2);
  $('#tR').textContent=w===0?'직선':(v/Math.abs(w)).toFixed(2)+' × 바퀴 간격';
  $('#tTxt').textContent=mode==='ori'?(dir==='S'?'두 신호를 모두 켜 직진':'한쪽 바퀴가 멈춰 그 바퀴를 축으로 도는 급회전'):(dir==='S'?'두 바퀴 같은 duty':'안쪽 바퀴를 줄여 더 큰 반지름으로 회전');
  var h='';[['왼쪽 바퀴',d[0]],['오른쪽 바퀴',d[1]]].forEach(function(x){
   var s='';for(var i=0;i<10;i++)s+='<i class="'+(i<x[1]?'h':'')+'"></i>';
   h+='<div class="bar"><span>'+x[0]+'</span><span class="tr">'+s+'</span><span>'+(mode==='ori'?(x[1]?'ON':'OFF'):x[1]+'/10')+'</span></div>'});
  $('#bars').innerHTML=h;root.classList.toggle('ori',mode==='ori')}
 function path(d){
  var vl=d[0]/10,vr=d[1]/10,k=110,W=60,v=(vl+vr)/2*k,w=(vr-vl)*k/W,x=0,y=0,th=0,pts=[],T=4,dt=1/60;
  for(var t=0;t<=T;t+=dt){pts.push([x,y,th]);x+=-Math.sin(th)*v*dt;y+=-Math.cos(th)*v*dt;th+=w*dt}
  return pts}
 function draw(p){
  var d=duties();ctx.clearRect(0,0,cv.width,cv.height);if(!d)return;
  var pts=path(d),cx=cv.width*0.5,cy=cv.height*0.82,i=Math.max(0,Math.min(pts.length-1,Math.floor(p*(pts.length-1))));
  var cl=col(mode==='ori'?'--og':'--bl'),ink=col('--ink2');
  ctx.save();ctx.translate(cx,cy);
  ctx.strokeStyle=ink;ctx.globalAlpha=.4;ctx.setLineDash([6,6]);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-320);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
  ctx.strokeStyle=cl;ctx.lineWidth=3;ctx.beginPath();pts.slice(0,i+1).forEach(function(q,j){j?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])});ctx.stroke();
  var q=pts[i];ctx.translate(q[0],q[1]);ctx.rotate(-q[2]);
  ctx.fillStyle=col('--panel');ctx.strokeStyle=cl;ctx.lineWidth=2;ctx.fillRect(-30,-22,60,44);ctx.strokeRect(-30,-22,60,44);
  ctx.fillStyle=cl;ctx.globalAlpha=.35+.65*d[0]/10;ctx.fillRect(-36,-16,8,32);ctx.globalAlpha=.35+.65*d[1]/10;ctx.fillRect(28,-16,8,32);
  ctx.globalAlpha=1;ctx.beginPath();ctx.moveTo(0,-22);ctx.lineTo(-6,-12);ctx.lineTo(6,-12);ctx.closePath();ctx.fill();
  ctx.restore()}
 function loop(ts){if(!t0)t0=ts;var p=((ts-t0)/4500)%1;draw(p);raf=requestAnimationFrame(loop)}
 function refresh(){cancelAnimationFrame(raf);t0=0;summarize();
  if(reduce)draw(1);else raf=requestAnimationFrame(loop)}
 function avail(){var ll=$('[data-d="LL"]',root);ll.disabled=mode==='ori';ll.style.opacity=mode==='ori'?.45:1;if(mode==='ori'&&dir==='LL')dir='L'}
 function syncDir(){$$('[data-d]',root).forEach(function(x){x.setAttribute('aria-pressed',x.dataset.d===dir)})}
 $$('[data-m]',root).forEach(function(b){b.addEventListener('click',function(){mode=b.dataset.m;$$('[data-m]',root).forEach(function(x){x.setAttribute('aria-pressed',x===b)});avail();syncDir();refresh()})});
 $$('[data-d]',root).forEach(function(b){b.addEventListener('click',function(){if(b.disabled)return;dir=b.dataset.d;syncDir();refresh()})});
 avail();syncDir();refresh();
 document.addEventListener('visibilitychange',function(){if(document.hidden)cancelAnimationFrame(raf);else refresh()})})();

/* 메뉴·인쇄 */
$$('.menu .list a').forEach(function(a){a.addEventListener('click',function(){var m=$('.menu');if(m)m.open=false})});
var pb=$('#printBtn');if(pb)pb.addEventListener('click',function(){window.print()});
window.addEventListener('beforeprint',function(){$$('details.prob').forEach(function(d){d.open=true})});
})();
