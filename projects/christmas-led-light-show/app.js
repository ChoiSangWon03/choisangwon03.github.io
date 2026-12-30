/* Christmas LED Light Show — showcase scripts (no dependencies) */
(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var root=document.documentElement,FX=root.classList.contains('fx');
var reduced=matchMedia('(prefers-reduced-motion: reduce)').matches||/[?&](reduced|static)\b/.test(location.search);
var hex=function(n,w){return '0x'+('0000000'+(n>>>0).toString(16).toUpperCase()).slice(-w)};
function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e}

/* ---------- 공통: 메뉴, 인쇄, 라이트박스, 영상, 등장 ---------- */
(function(){
 var m=$('.menu');if(m)$$('a',m).forEach(function(a){a.addEventListener('click',function(){m.open=false})});
 document.addEventListener('click',function(e){if(m&&m.open&&!m.contains(e.target))m.open=false});
 var tb=$('#themeBtn');if(tb)tb.addEventListener('click',function(){var d=root.dataset.theme||'dark';var n=d==='dark'?'light':'dark';root.dataset.theme=n;try{localStorage.setItem('pfTheme',n)}catch(e){}});
 var pb=$('#printBtn');if(pb)pb.addEventListener('click',function(){window.print()});
 var lb=$('#lb'),li=$('#lbImg'),lc=$('#lbCap');
 function close(){lb.classList.remove('on')}
 $$('img.zoomable').forEach(function(i){i.addEventListener('click',function(){li.src=i.src;li.alt=i.alt;lc.textContent=i.getAttribute('data-cap')||i.alt;lb.classList.add('on')})});
 $('#lbX').addEventListener('click',close);lb.addEventListener('click',function(e){if(e.target===lb)close()});
 document.addEventListener('keydown',function(e){if(e.key==='Escape')close()});
 var hv=$('#vHero');
 if(hv){ if(reduced){hv.removeAttribute('autoplay');hv.pause()}
  else if('IntersectionObserver' in window){new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){var p=hv.play();if(p&&p.catch)p.catch(function(){})}else hv.pause()})},{threshold:.2}).observe(hv)} }
 /* 다른 영상이 재생되면 나머지는 멈춤 */
 var vs=$$('video:not(#vHero)');vs.forEach(function(v){v.addEventListener('play',function(){vs.forEach(function(o){if(o!==v)o.pause()})})});
 if(FX&&'IntersectionObserver' in window){
  var io=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target)}})},{threshold:.12});
  $$('.scene .lead,.eng li,.vids figure,.box,.flow li,.shots figure,.roles,.probs').forEach(function(n){n.classList.add('rv');io.observe(n)});
 }
 window.addEventListener('beforeprint',function(){$$('.rv').forEach(function(n){n.classList.add('in')});$$('details.prob').forEach(function(d){d.open=true})});
})();

/* ---------- PWM Lab ---------- */
(function(){
 var lab=$('#lab');if(!lab)return;
 var svg=$('#wave'),sl=$('#sliders'),lamps=$('#lamps'),scrub=$('#scrub'),playBtn=$('#playBtn');
 var B=[100,70,30,5],G=100,slot=0,playing=false,manual=false,raf=0,last=0,acc=0;
 var COL=['#3ddc84','#ffc24a','#ff6b79','#7cc7ff'];
 var X0=76,PX=(790-76)/200,ROW=58,TOP=14;
 var duty=function(i){return Math.floor(B[i]*G/100)};
 // 슬라이더 생성
 var outs=[];
 B.forEach(function(v,i){var l=el('label','','LD'+i+' duty <b class="num"></b>');var r=el('input');r.type='range';r.min=0;r.max=100;r.value=v;r.setAttribute('aria-label','LD'+i+' bright 값');
  r.addEventListener('input',function(){B[i]=+r.value;manual=true;draw()});l.appendChild(r);sl.appendChild(l);outs.push($('b',l))});
 (function(){var l=el('label','','BRIGHT <b class="num"></b>');var r=el('input');r.type='range';r.min=0;r.max=100;r.value=G;r.setAttribute('aria-label','전체 BRIGHT');
  r.addEventListener('input',function(){G=+r.value;manual=true;draw()});l.appendChild(r);sl.appendChild(l);outs.push($('b',l))})();
 for(var i=0;i<4;i++){var lp=el('div','lamp','<i></i>LD'+i);lamps.appendChild(lp)}
 function xs(s){return X0+s*PX}
 function draw(){
  var h='',H=300,yHi=function(i){return TOP+i*ROW+6},yLo=function(i){return TOP+i*ROW+40};
  var axY=TOP+4*ROW+6;
  [0,100,200].forEach(function(s){h+='<line class="per" x1="'+xs(s)+'" x2="'+xs(s)+'" y1="6" y2="'+axY+'"/>'});
  for(var i=0;i<4;i++){
   var d=duty(i),hi=yHi(i),lo=yLo(i);
   h+='<line class="grid" x1="'+X0+'" x2="790" y1="'+hi+'" y2="'+hi+'"/><line class="grid" x1="'+X0+'" x2="790" y2="'+lo+'" y1="'+lo+'"/>';
   var p='',lvl=null;
   for(var s=0;s<200;s++){var on=(s%100)<d;
    if(lvl===null){p+='M'+xs(s)+' '+(on?hi:lo);lvl=on}
    else if(on!==lvl){p+='V'+(on?hi:lo);lvl=on}
    var nxt=(s+1<200)?(((s+1)%100)<d):lvl;
    if(nxt!==lvl||s===199)p+='H'+xs(s+1)}
   for(var q=0;q<2;q++){if(d>0)h+='<rect class="hi" fill="'+COL[i]+'" x="'+xs(q*100)+'" y="'+hi+'" width="'+(d*PX)+'" height="'+(lo-hi)+'"/>'}
   h+='<path class="sig" stroke="'+COL[i]+'" d="'+p+'"/>';
   h+='<text class="tl" x="4" y="'+(hi+8)+'">LD'+i+' '+d+'%</text><text x="4" y="'+(hi+22)+'">H'+(d/10).toFixed(1)+' L'+((100-d)/10).toFixed(1)+'</text>';
   h+='<text x="'+(X0-6)+'" y="'+(hi+3)+'" text-anchor="end" style="display:none"></text>';
   outs[i].textContent=B[i]+(G<100?' → '+d:'');
  }
  outs[4].textContent=G+' %';
  [0,50,100,150,200].forEach(function(s){h+='<text x="'+xs(s)+'" y="'+(axY+18)+'" text-anchor="middle">'+(s/10)+'</text><line class="grid" x1="'+xs(s)+'" x2="'+xs(s)+'" y1="'+axY+'" y2="'+(axY+4)+'"/>'});
  h+='<text x="'+((X0+790)/2)+'" y="'+(axY+36)+'" text-anchor="middle">Time (ms) · 한 주기 10 ms = 100 slot</text>';
  h+='<text x="'+(X0)+'" y="10" style="font-size:10px">HIGH</text><line id="cur" class="cur" y1="4" y2="'+axY+'"/>';
  svg.setAttribute('viewBox','0 0 800 '+(axY+44));svg.innerHTML=h;
  cursor();
 }
 function cursor(){
  var c=$('#cur',svg);if(c){var x=xs(slot+.5);c.setAttribute('x1',x);c.setAttribute('x2',x)}
  var m=0,s=slot%100;for(var i=0;i<4;i++){if(s<duty(i))m|=1<<i}
  $('#mask').textContent=hex(m,4);
  $('#bits').textContent='0000 0000 0000 '+('0000'+m.toString(2)).slice(-4);
  $('#slotTxt').textContent='slot '+slot+' · '+(slot/10).toFixed(1)+' ms · '+(slot<100?'1':'2')+'번째 주기';
  $$('.lamp',lamps).forEach(function(l,i){var d=duty(i);l.classList.toggle('on',s<d);var i0=$('i',l);i0.style.background='color-mix(in srgb,#ffd36b '+d+'%,#1a241e)';i0.style.boxShadow=d>3?'0 0 '+(6+d/4)+'px rgba(255,200,90,'+(d/160)+'),inset 0 0 0 2px #26352c':'inset 0 0 0 2px #26352c'});
  scrub.value=slot;
 }
 function setSlot(s){slot=Math.max(0,Math.min(199,s|0));cursor()}
 scrub.addEventListener('input',function(){manual=true;stop();setSlot(+scrub.value)});
 function tick(t){if(!playing)return;acc+=(t-last)*0.03;last=t;while(acc>=1){acc-=1;slot=(slot+1)%200}cursor();raf=requestAnimationFrame(tick)}
 function play(){playing=true;playBtn.textContent='❚❚ 정지';last=performance.now();raf=requestAnimationFrame(tick)}
 function stop(){playing=false;playBtn.textContent='▶ 재생';cancelAnimationFrame(raf)}
 playBtn.addEventListener('click',function(){manual=true;playing?stop():play()});
 draw();
 // 스크롤 연동 (넓은 화면)
 var tr=$('#pwmTrack');
 if(FX&&tr){var tk=0;var upd=function(){tk=0;var r=tr.getBoundingClientRect(),span=r.height-innerHeight;if(span<=0)return;var p=Math.max(0,Math.min(1,-r.top/span));if(p<=0.01||p>=0.99)manual=false;if(!manual&&!playing)setSlot(p*199)};
  addEventListener('scroll',function(){if(!tk)tk=requestAnimationFrame(upd)},{passive:true});upd()}
 else{ setSlot(30) }
})();

/* ---------- Double Buffering stepper ---------- */
(function(){
 var box=$('#dbuf');if(!box)return;
 var S=[
  {t:'① ISR이 활성 버퍼를 읽습니다',d:'ISR은 100 µs마다 활성 버퍼 A의 pwm_table[slot]을 GPIO로 출력합니다. Main은 아직 새 테이블이 필요하지 않습니다.',a:0,r:0,wA:'read',wB:'idle',fillB:0,slot:'slot 30 / 99',isr:6},
  {t:'② Main이 비활성 버퍼에 새 테이블을 씁니다',d:'효과가 한 걸음 진행되면 pwm_update_flag가 켜지고, buffer_ready가 0일 때 Main이 비활성 버퍼 B에 100개 slot을 계산해 씁니다. ISR이 읽는 A는 건드리지 않습니다.',a:0,r:0,wA:'read',wB:'write',fillB:60,slot:'slot 55 / 99',isr:11},
  {t:'③ 작성이 끝나면 준비 표시만 올립니다',d:'Main은 buffer_ready=1로 올리고 기다립니다. ISR은 아직 A를 읽는 중이므로 한 주기 안에서 두 패턴이 섞이지 않습니다.',a:0,r:1,wA:'read',wB:'ready',fillB:100,slot:'slot 90 / 99',isr:18},
  {t:'④ slot 99 직후에만 교체합니다',d:'ISR이 slot 99를 출력하고 pwm_counter가 0으로 돌아오는 순간 buffer_ready를 보고 active_buffer를 B로 바꿉니다. 다음 주기부터 새 패턴입니다.',a:1,r:0,wA:'idle',wB:'read',fillB:100,slot:'slot 0 / 99 (다음 주기)',isr:0}
 ];
 var i=0,timer=0,names=['A','B'];
 var rl={read:'ISR 읽는 중',write:'Main 작성 중',ready:'작성 완료·대기',idle:'대기'};
 var bar=$('#isrbar');for(var k=0;k<20;k++)bar.appendChild(document.createElement('span'));
 var all=$('#bAll');S.forEach(function(s){all.appendChild(el('li','',s.t+' — '+s.d))});
 function bufHtml(n,state,fill){return '<h4>pwm_table['+n+'] <span class="role">'+rl[state]+'</span></h4><p>'+(state==='read'?'active_buffer = '+n:(n===0?'버퍼 A':'버퍼 B'))+'</p><p>'+(state==='write'||state==='ready'?'100 slot 계산':'')+'</p><div class="fill"><i style="width:'+fill+'%"></i></div>'}
 function render(){
  var s=S[i];$('#bt').textContent=s.t;$('#bd').textContent=s.d;$('#bn').textContent='단계 '+(i+1)+' / '+S.length;
  var A=$('#bufA'),Bf=$('#bufB');
  A.className='buf '+(s.wA==='ready'?'write':s.wA);Bf.className='buf '+(s.wB==='ready'?'write':s.wB);
  var aState=s.wA,bState=s.wB;
  A.innerHTML=bufHtml(0,aState,aState==='read'?100:(i===3?0:0));Bf.innerHTML=bufHtml(1,bState,s.fillB);
  $('#flags').innerHTML='active_buffer = <b>'+s.a+'</b> · buffer_ready = <b>'+s.r+'</b> · '+s.slot;
  $$('span',bar).forEach(function(b,n){b.classList.toggle('on',n<s.isr)});
 }
 function go(n){i=(n+S.length)%S.length;render()}
 $('#bNext').addEventListener('click',function(){stop();go(i+1)});$('#bPrev').addEventListener('click',function(){stop();go(i-1)});
 var pb=$('#bPlay');function stop(){clearInterval(timer);timer=0;pb.textContent='▶ 자동 재생'}
 pb.addEventListener('click',function(){if(timer){stop();return}pb.textContent='❚❚ 정지';timer=setInterval(function(){go(i+1)},2800)});
 render();
})();

/* ---------- LED 쇼 시뮬레이터 ---------- */
var SIM=(function(){
 var sim=$('#sim');if(!sim)return;
 var NAMES=['BLINK','SHIFT_LEFT','SHIFT_RIGHT','BOUNCE','EXPAND','CONTRACT','ALTERNATE','ACCUMULATE','WAVE','BREATHING','METEOR','STAR','RAIN','HEARTBEAT','FIREWORK','CURTAIN'];
 var DUR=[5,5,5,8,6,6,5,8,10,10,10,10,8,8,10,6];
 var WAVE=[0,5,30,60,100,60,30,5,0,5,30,60,100,60,30,5],METEOR=[0,25,50,75,100,100,0,0,0,0,25,50,75,100,100,0],HB=[100,40,0,80,20,0,0,0,0,0,0,0];
 var C={speed:100,bright:100,running:true,uart:false,sel:'AUTO',playing:false,rate:1,autoT:0,curEff:0,effT:0,irq:0,sw:0};
 var st={state:0,b:[],dir:0,pos:0,step:0,fw:0};
 function full(){for(var i=0;i<16;i++)st.b[i]=100}
 function enter(e){
  st.dir=0;st.pos=0;st.step=0;full();C.curEff=e;C.effT=0;
  switch(e){
   case 0:st.state=0xFFFF;break;case 1:st.state=1;break;case 2:st.state=0x8000;break;case 3:st.state=1;break;
   case 4:st.state=0x0180;break;case 5:st.state=0x8001;break;case 6:st.state=0x5555;break;case 7:st.state=0;st.dc=0;break;
   case 8:st.state=0xFFFF;st.b=WAVE.slice();break;case 9:st.state=0xFFFF;st.b=st.b.map(function(){return 0});break;
   case 10:st.state=0xFFFF;st.b=METEOR.slice();break;case 11:st.state=0xFFFF;st.b=st.b.map(function(){return 0});break;
   case 12:st.state=0xFFFF;st.b=st.b.map(function(){return 0});break;case 13:st.state=0xFFFF;st.b=st.b.map(function(){return HB[0]});break;
   case 14:st.state=0xFFFF;st.b=st.b.map(function(_,i){return (i===7||i===8)?100:0});break;
   case 15:st.state=0;break;
  }
 }
 function stepEff(e){
  var s=st.state,b=st.b,i;
  switch(e){
   case 0:s^=0xFFFF;break;
   case 1:s=(s<<1)&0xFFFF;if(!s)s=1;break;
   case 2:s>>=1;if(!s)s=0x8000;break;
   case 3:if(st.dir===0){s=(s<<1)&0xFFFF;if(s===0x8000)st.dir=1}else{s>>=1;if(s===1)st.dir=0}break;
   case 4:s=(((s&0xFF00)<<1)|((s&0x00FF)>>1))&0xFFFF;if(!s)s=0x0180;break;
   case 5:if(s===0x0180)s=0x8001;else s=((s&0xFF00)>>1)|((s&0x00FF)<<1);break;
   case 6:s=(s===0x5555)?0xAAAA:0x5555;break;
   case 7:if(st.dc){s=0;st.dc=0}if(st.dir===0){s=((s<<1)|1)&0xFFFF;if(s===0xFFFF){st.dir=1;st.dc=1}}else{s=(s>>1)|0x8000;if(s===0xFFFF){st.dir=0;st.dc=1}}break;
   case 8:case 10:var o=b.slice();for(i=0;i<16;i++)b[i]=o[(i+15)%16];break;
   case 9:for(i=0;i<16;i++)b[i]=st.dir===0?Math.min(100,b[i]+10):Math.max(0,b[i]-10);if(b[0]>=100)st.dir=1;else if(b[0]<=0)st.dir=0;break;
   case 11:for(i=0;i<16;i++)b[i]=b[i]>20?b[i]-20:0;b[Math.floor(Math.random()*16)]=50+Math.floor(Math.random()*51);break;
   case 12:for(i=15;i>0;i--)b[i]=b[i-1];b[0]=Math.random()<.25?100:0;break;
   case 13:st.step=(st.step+1)%12;for(i=0;i<16;i++)b[i]=HB[st.step];break;
   case 14:for(i=0;i<7;i++)b[i]=b[i+1];for(i=15;i>8;i--)b[i]=b[i-1];if(b[7]>20&&b[8]>20){b[7]-=20;b[8]-=20}else{b[7]=0;b[8]=0}
    if(!b[7]&&!b[8]&&!b[2]&&!b[13]){b[7]=100;b[8]=100}break;
   case 15:if(st.dir===0){s|=(1<<(7-st.pos))|(1<<(8+st.pos));st.pos++;if(st.pos===8)st.dir=1}else{st.pos--;s&=~((1<<(7-st.pos))|(1<<(8+st.pos)));if(st.pos===0)st.dir=0}break;
  }
  st.state=s&0xFFFF;
 }
 function segAt(t){var a=0;for(var i=0;i<16;i++){if(t<a+DUR[i])return i;a+=DUR[i]}return 15}
 function segStart(i){var a=0;for(var k=0;k<i;k++)a+=DUR[k];return a}
 /* UI */
 var strip=$('#strip'),cS=$('#cState'),cB=$('#cBright'),leds=[],i;
 for(i=0;i<16;i++){var d=el('div','led');strip.appendChild(d);leds.push(d);cS.appendChild(el('i'));cB.appendChild(el('i','','<b style="height:0"></b>'))}
 var atl=$('#atl'),segs=[];
 DUR.forEach(function(d,k){var sp=el('span');sp.style.flex=d+' 0 0';sp.title=(k+1)+' '+NAMES[k]+' · '+d+' s';sp.addEventListener('click',function(){seek(segStart(k))});atl.appendChild(sp);segs.push(sp)});
 var chips=$('#chips');NAMES.forEach(function(n,k){var b=el('button','',(k+1)+' '+n);b.type='button';b.setAttribute('aria-pressed','false');b.addEventListener('click',function(){cmd('MODE '+(k+1))});chips.appendChild(b)});
 var auto=el('button','','AUTO');auto.type='button';auto.setAttribute('aria-pressed','true');auto.addEventListener('click',function(){cmd('AUTO')});chips.insertBefore(auto,chips.firstChild);
 function eff(){return C.sel==='AUTO'?segAt(C.autoT):C.sel}
 function draw(){
  var g=C.bright/100;
  for(var k=0;k<16;k++){var on=C.running&&((st.state>>k)&1),duty=on?Math.floor(st.b[k]*C.bright/100):0;
   var e=leds[15-k];e.style.background=duty?'color-mix(in srgb,#ffd36b '+duty+'%,#16201a)':'';e.style.boxShadow=duty>5?'0 0 '+(4+duty/6)+'px rgba(255,200,90,'+(duty/140)+')':'';
   cS.children[15-k].className=(C.running&&((st.state>>k)&1))?'on':'';cB.children[15-k].firstChild.style.height=(on?st.b[k]:0)+'%'}
  var m=0;for(k=0;k<16;k++)if(C.running&&((st.state>>k)&1)&&st.b[k]*C.bright/100>=1)m|=1<<k;
  $('#hState').textContent=hex(st.state,4);$('#hBright').textContent=C.bright+'%';
  var e2=C.sel==='AUTO'?segAt(C.autoT):C.sel;
  $('#nowName').textContent=C.running?NAMES[e2]:'NONE (STOP)';
  $('#nowSub').textContent=(C.sel==='AUTO'?'AUTO '+(e2+1)+'/16 · '+C.autoT.toFixed(1)+' s / 120 s':'MODE '+(e2+1)+' · UART 선택')+(C.running?'':' · LED 소등');
  segs.forEach(function(s,k){s.classList.toggle('cur',C.sel==='AUTO'&&k===e2)});
  $$('button',chips).forEach(function(b,n){var p=n===0?C.sel==='AUTO':(C.sel===n-1);b.setAttribute('aria-pressed',p?'true':'false')});
  $('#aSeek').value=Math.round(C.autoT*10);$('#aTxt').textContent=C.autoT.toFixed(1)+' s';
 }
 function advance(ms){ // ms: 시뮬레이션 시간
  C.irq+=ms*10;
  if(!C.running)return;
  if(C.sel==='AUTO'){C.autoT+=ms/1000;if(C.autoT>=120)C.autoT-=120;var e=segAt(C.autoT);if(e!==C.curEff){enter(e);out('\n[AUTO '+(e+1)+'/16] '+segStart(e)+'s - '+NAMES[e]+' ('+DUR[e]+'s)')}}
  C.effT+=ms;var guard=0;while(C.effT>=C.speed&&guard++<400){C.effT-=C.speed;stepEff(C.curEff)}
 }
 function seek(t){C.sel='AUTO';C.running=true;C.autoT=t;enter(segAt(t));draw();}
 $('#aSeek').addEventListener('input',function(){seek(+this.value/10)});
 /* 재생 */
 var raf=0,lt=0,pb=$('#sPlay');
 function loop(t){if(!C.playing)return;var dt=Math.min(100,t-lt)*C.rate;lt=t;advance(dt);draw();raf=requestAnimationFrame(loop)}
 function play(){C.playing=true;pb.textContent='❚❚ 정지';lt=performance.now();raf=requestAnimationFrame(loop)}
 function stop(){C.playing=false;pb.textContent='▶ 재생';cancelAnimationFrame(raf)}
 pb.addEventListener('click',function(){C.playing?stop():play()});
 $('#sStep').addEventListener('click',function(){stop();if(C.running){stepEff(C.curEff);C.irq+=C.speed*10}draw()});
 $$('.seg button',sim).forEach(function(b){b.addEventListener('click',function(){C.rate=+b.getAttribute('data-r');$$('.seg button',sim).forEach(function(o){o.setAttribute('aria-pressed',o===b?'true':'false')})})});
 $('#spd').addEventListener('input',function(){C.speed=+this.value;$('#spdT').textContent=C.speed+' ms'});
 $('#brt').addEventListener('input',function(){C.bright=+this.value;$('#brtT').textContent=C.bright+' %';draw()});
 /* 터미널 */
 var log=$('#tlog'),T0=performance.now();
 function out(s){log.textContent+=s+'\n';var L=log.textContent.split('\n');if(L.length>140)log.textContent=L.slice(-120).join('\n');log.scrollTop=log.scrollHeight}
 var HELP=['','========== COMMANDS ==========','START : Start lighting','STOP : Stop and turn off','MODE 1-16 : Select effect','SPEED 10-5000 : Interval (ms)','BRIGHT 0-100 : Brightness (%)','AUTO : Automatic show','MANUAL : Switch control','SW : Switch state','STATUS : System status','HELP : Commands','========== LED MODES ========='].concat(NAMES.map(function(n,k){return (k+1)+' : '+n}));
 function num(a,lo,hi){if(!/^[0-9]+$/.test(a))return null;var n=parseInt(a,10);return (n<lo||n>hi)?null:n}
 function cmd(raw,quiet){
  if(!quiet)out('> '+raw);
  var c=raw.toUpperCase().replace(/^\s+|\s+$/g,''),n;
  if(c.length>49||/[\x00-\x08\x0e-\x1f]/.test(c)){out('ERROR: Invalid or too long command');return}
  if(c==='START'){if(!C.running){C.running=true;if(C.sel==='AUTO')C.autoT=0;enter(eff())}out('OK : START')}
  else if(c==='STOP'){C.running=false;st.state=0;out('OK : STOP')}
  else if(c.indexOf('MODE ')===0){n=num(c.slice(5),1,16);if(n===null)out('ERROR : MODE range 1-16');else{C.uart=true;C.sel=n-1;enter(n-1);out('OK : '+NAMES[n-1]+(C.running?' MODE':' SELECTED (STOPPED)'))}}
  else if(c.indexOf('SPEED ')===0){n=num(c.slice(6),10,5000);if(n===null)out('ERROR : SPEED range 10-5000');else{C.speed=n;$('#spd').value=n;$('#spdT').textContent=n+' ms';out('OK : SPEED '+n+' ms')}}
  else if(c.indexOf('BRIGHT ')===0){n=num(c.slice(7),0,100);if(n===null)out('ERROR : BRIGHT range 0-100');else{C.bright=n;$('#brt').value=n;$('#brtT').textContent=n+' %';out('OK : BRIGHTNESS '+n+'%')}}
  else if(c==='AUTO'){C.uart=true;C.sel='AUTO';C.autoT=0;enter(0);out(C.running?'OK : CHRISTMAS SHOW STARTED':'OK : AUTO SELECTED (STOPPED)')}
  else if(c==='MANUAL'){C.uart=false;C.sel='AUTO';C.autoT=0;enter(0);out('OK : SWITCH CONTROL')}
  else if(c==='SW')out('SW : '+hex(C.sw,4));
  else if(c==='STATUS'){var e=eff(),L=['','========== STATUS ==========','CONTROL    : '+(C.uart?'UART':'SWITCH'),'SELECTED   : '+(C.sel==='AUTO'?'AUTO':NAMES[C.sel]),'MODE       : '+(C.running?NAMES[e]:'NONE'),'SPEED      : '+C.speed+' ms','BRIGHTNESS : '+C.bright+' %','STATUS     : '+(C.running?'RUNNING':'STOPPED'),'SW         : '+hex(C.sw,4),'LED MASK   : '+hex(C.running?st.state:0,4),'IRQ        : '+hex(Math.floor((performance.now()-T0)*10),8)];
   if(C.sel==='AUTO'&&C.running)L.push('AUTO STEP  : '+(e+1)+'/16');L.push('============================');out(L.join('\n'))}
  else if(c==='HELP')out(HELP.join('\n'));
  else if(c==='')return;
  else out('ERROR : Unknown command. Type HELP');
  draw();
 }
 $('#tform').addEventListener('submit',function(ev){ev.preventDefault();var i=$('#tin');cmd(i.value);i.value=''});
 out('[재현] 응답 문구는 main.c와 같게 옮겼습니다. HELP를 입력해 보세요.');
 enter(0);draw();
 if(FX&&'IntersectionObserver' in window&&!reduced){new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){if(!C.playing&&!SIM.touched)play()}else if(C.playing){stop()}})},{threshold:.35}).observe(sim)}
 sim.addEventListener('pointerdown',function(){SIM.touched=true});
 return {touched:false,cmd:cmd,C:C,play:play,stop:stop};
})();

/* ---------- 송신 원형 큐 ---------- */
(function(){
 var box=$('#ring');if(!box)return;
 var N=32,cap=N-1,head=0,tail=0,over=0,cells=$('#rcells'),msg=$('#rmsg');
 for(var i=0;i<N;i++)cells.appendChild(el('i'));
 var used=function(){return (head-tail+N)%N};
 function draw(){$$('i',cells).forEach(function(c,k){var f=((k-tail+N)%N)<used();c.className=(f?'f ':'')+(k===head?'h ':'')+(k===tail?'t':'')});
  $('#rstat').textContent='tx_head='+head+'  tx_tail='+tail+'  사용 '+used()+' / '+cap+(over?'  · 넘침 발생(!)':'')}
 function put(n){var drop=0;for(var k=0;k<n;k++){var nx=(head+1)%N;if(nx===tail){over=1;drop++;continue}head=nx}return drop}
 box.addEventListener('click',function(e){var b=e.target.closest('button[data-a]');if(!b)return;var a=b.getAttribute('data-a'),d;
  if(a==='put24'){d=put(24);msg.textContent=d?'큐가 가득 차 '+d+' byte를 버렸습니다. 실제 펌웨어는 나중에 "!"로 알립니다.':'UartPutChar() 24번: 큐에 넣고 바로 돌아옵니다. Main은 기다리지 않습니다.'}
  else if(a==='fill'){d=put(40);msg.textContent=d?'큐 포화: '+d+' byte 폐기 → 무손실 통신이 아닙니다.':'40 byte를 넣었습니다.'}
  else if(a==='loop'){var s=Math.min(16,used());tail=(tail+s)%N;msg.textContent='ServiceUartTx(): FIFO에 자리가 있을 때 최대 16 byte('+s+' byte)만 보내고 돌아옵니다.';if(!used())over=0}
  else{head=0;tail=0;over=0;msg.textContent='처음 상태입니다.'}
  draw()});
 draw();
})();

/* ---------- 제어 우선순위 ---------- */
(function(){
 var box=$('#prio');if(!box)return;
 var NAMES=['BLINK','SHIFT_LEFT','SHIFT_RIGHT','BOUNCE','EXPAND','CONTRACT','ALTERNATE','ACCUMULATE','WAVE','BREATHING','METEOR','STAR','RAIN','HEARTBEAT','FIREWORK','CURTAIN'];
 var sw=0,stopF=false,uart=false,sel=-1;
 var sws=$('#sws'),run=$('#pRun'),man=$('#pMan'),pm=$('#pMode'),pl=$('#pModeL');
 var o=el('option','','AUTO');o.value=-1;pm.appendChild(o);NAMES.forEach(function(n,k){var x=el('option','',(k+1)+' '+n);x.value=k;pm.appendChild(x)});
 for(var k=15;k>=0;k--)(function(k){var b=el('button','','SW'+k);b.type='button';b.setAttribute('aria-pressed','false');b.setAttribute('aria-label','스위치 '+k);b.addEventListener('click',function(){sw^=1<<k;b.setAttribute('aria-pressed',(sw>>k)&1?'true':'false');draw()});sws.appendChild(b)})(k);
 run.addEventListener('click',function(){stopF=!stopF;run.setAttribute('aria-pressed',stopF);run.textContent=stopF?'STOP (정지)':'정지 아님';draw()});
 man.addEventListener('click',function(){uart=!uart;man.setAttribute('aria-pressed',uart);man.textContent=uart?'UART':'스위치 (기본)';pm.hidden=pl.hidden=!uart;draw()});
 pm.addEventListener('change',function(){sel=+pm.value;draw()});
 function draw(){
  var hit,res;
  if(stopF){hit='stop';res='STOP — LED 전체 소등'}
  else if(uart){hit='uart';res=sel<0?'AUTO SHOW':NAMES[sel]+' (MODE '+(sel+1)+')'}
  else{var h=-1;for(var k=15;k>=0;k--)if((sw>>k)&1){h=k;break}
   if(h<0){hit='auto';res='AUTO SHOW (스위치 모두 OFF)'}else{hit='sw';res=NAMES[h]+' (SW'+h+')'}}
  var order=['stop','uart','sw','auto'],hi=order.indexOf(hit);
  $$('#pflow li').forEach(function(li,n){var k=li.getAttribute('data-k');li.classList.toggle('hit',k===hit);li.classList.toggle('skip2',n>hi)});
  $('#pRes').textContent=res;
 }
 draw();
})();

})();
