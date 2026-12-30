(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};

/* ---- 인쇄 ---- */
var pb=$('printBtn');if(pb)pb.addEventListener('click',function(){window.print()});
window.addEventListener('beforeprint',function(){$$('details').forEach(function(d){d.dataset.was=d.open?'1':'0';d.open=true})});
window.addEventListener('afterprint',function(){$$('details').forEach(function(d){d.open=d.dataset.was==='1'})});

/* ---- 이미지 확대 ---- */
var lb=$('lb'),lbImg=$('lbImg'),lbCap=$('lbCap'),lastFocus=null;
function openLb(a){lastFocus=document.activeElement;lbImg.src=a.getAttribute('href');lbImg.alt=a.querySelector('img').alt;lbCap.textContent=a.dataset.cap||'';lb.classList.add('on');$('lbX').focus()}
function closeLb(){lb.classList.remove('on');if(lastFocus)lastFocus.focus()}
$$('a.zoom').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();openLb(a)})});
$('lbX').addEventListener('click',closeLb);
lb.addEventListener('click',function(e){if(e.target===lb)closeLb()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&lb.classList.contains('on'))closeLb()});

/* ---- 예약·소비 장부 (ProductionLedger 규칙을 단순화한 코드 재현) ---- */
var CAP=2,L;
function newL(){return {A:0,B:0,sort:0,res:null,built:0,jobs:0,log:[]}}
function logLine(cls,t){L.log.push([cls,t]);if(L.log.length>40)L.log.shift()}
function stored(){var r=L.res?1:0;return (L.A-r)+(L.B-r)}
function renderL(){
  $('cSort').textContent=L.sort;$('cA').textContent=L.A+' / '+CAP;$('cB').textContent=L.B+' / '+CAP;
  $('cStored').textContent=stored();$('cBuilt').textContent=L.built;
  if(L.A>=CAP)$('cAbox').setAttribute('data-warn','');else $('cAbox').removeAttribute('data-warn');
  if(L.B>=CAP)$('cBbox').setAttribute('data-warn','');else $('cBbox').removeAttribute('data-warn');
  var j=$('cJob');
  if(L.res){j.textContent='예약 중 '+L.res;j.className='state al'}else{j.textContent='예약 없음';j.className='state'}
  var el=$('cLog');el.innerHTML='';
  if(!L.log.length){var p0=document.createElement('p');p0.className='a';p0.textContent='대기 중입니다. 거래가 기록되면 여기에 표시됩니다.';el.appendChild(p0)}
  L.log.forEach(function(r){var p=document.createElement('p');p.className=r[0];p.textContent=r[1];el.appendChild(p)});
  el.scrollTop=el.scrollHeight;
}
function store(k){
  if(L[k]>=CAP){logLine('x','거부: 버퍼 '+k+'가 가득 찼습니다(예약 중인 부품도 소비 전까지 포함).');return}
  L[k]++;L.sort++;logLine('p','저장: 부품 '+k+' (누계 '+L.sort+', 버퍼 '+k+' '+L[k]+')');
}
function reserve(){
  if(L.res){logLine('x','거부: 이미 예약이 있습니다.');return}
  if(L.A<1||L.B<1){logLine('x','거부: 저장된 A·B 쌍이 없습니다.');return}
  L.jobs++;L.res='RUN-0001-ASM-000'+L.jobs;logLine('w','예약: '+L.res+' (A·B 한 쌍, 아직 소비 전)');
}
function commit(){
  if(!L.res){logLine('x','거부: 일치하는 예약이 없습니다.');return}
  L.A--;L.B--;L.built++;logLine('p','확정: '+L.res+' 입력 소비, 제품 1개 생성');L.res=null;
}
if($('ledgerDemo')){
  L=newL();renderL();
  $$('#ledgerDemo [data-act]').forEach(function(b){b.addEventListener('click',function(){
    var a=b.dataset.act;
    if(a==='storeA')store('A');else if(a==='storeB')store('B');else if(a==='reserve')reserve();else if(a==='commit')commit();else{L=newL()}
    renderL();
  })});
}

/* ---- 게이트 계산기 (소스의 상수: 평면 15 mm, 수직 12 mm, dwell 0.8 s, 도착 25 mm) ---- */
var PL=15,VE=12,DW=0.8,AR=25;
function setState(el,txt,cls){el.textContent=txt;el.className='state'+(cls?' '+cls:'')}
function li(ul,t){var l=document.createElement('li');l.textContent=t;ul.appendChild(l)}
function calc(){
  var pl=+$('gPl').value,ve=+$('gVe').value,dw=+$('gDw').value,cl=$('gCl').checked,pr=$('gPr').checked;
  var qp=+$('gQp').value,qv=+$('gQv').value,un=$('gUn').checked,ar=+$('gAr').value,rt=$('gRt').value;
  $('vPl').textContent=pl+' mm';$('vVe').textContent=ve+' mm';$('vDw').textContent=dw.toFixed(1)+' s';
  $('vQp').textContent=qp+' mm';$('vQv').textContent=qv+' mm';$('vAr').textContent=ar+' mm';
  var u1=$('rCommitWhy');u1.innerHTML='';var ok=true;
  if(pl>PL){ok=false;li(u1,'평면 오차 '+pl+' mm가 한도 '+PL+' mm를 넘습니다.')}
  if(ve>VE){ok=false;li(u1,'수직 오차 '+ve+' mm가 한도 '+VE+' mm를 넘습니다.')}
  if(!cl){ok=false;li(u1,'클램프가 닫히지 않았습니다.')}
  if(!pr){ok=false;li(u1,'프레스가 내려오지 않았습니다.')}
  if(dw<DW-1e-9){ok=false;li(u1,'유지 시간 '+dw.toFixed(1)+' s가 최소 '+DW+' s보다 짧습니다.')}
  if(ok){li(u1,'모든 조건을 만족합니다. 입력 부품이 소비되고 제품이 만들어집니다.');setState($('rCommit'),'조립 확정','ok')}
  else setState($('rCommit'),'확정 거부','er');
  var u2=$('rQcWhy');u2.innerHTML='';var verdict;
  if(un){verdict='HOLD';setState($('rQc'),'FAULT HOLD','er');li(u2,'측정값을 판단할 수 없어 PASS로 보내지 않고 라인을 멈춥니다.')}
  else if(qp<=PL&&qv<=VE){verdict='PASS';setState($('rQc'),'QC PASS','ok');li(u2,'평면 '+qp+' mm ≤ '+PL+', 수직 '+qv+' mm ≤ '+VE+' 이므로 PASS입니다.')}
  else{verdict='REJECT';setState($('rQc'),'QC REJECT','al');li(u2,'평면 또는 수직 오차가 한도를 넘어 REJECT입니다.')}
  if(verdict==='HOLD'){setState($('rArr'),'도착 판정 없음','')}
  else if(ar>AR){setState($('rArr'),'도착 미확인','er');li(u2,'컨베이어까지 '+ar+' mm로 '+AR+' mm보다 멀어 도착으로 세지 않습니다.')}
  else if(rt!==verdict){setState($('rArr'),'경로 불일치','er');li(u2,'판정은 '+verdict+'인데 '+rt+' 경로로 보내 집계하지 않습니다.')}
  else{setState($('rArr'),'도착 집계','ok');li(u2,'25 mm 안이고 판정과 경로가 일치해 집계됩니다.')}
}
function preset(qp,rt){
  $('gPl').value=3;$('gVe').value=3;$('gDw').value=0.9;$('gCl').checked=true;$('gPr').checked=true;
  $('gQp').value=qp;$('gQv').value=3;$('gUn').checked=false;$('gAr').value=10;$('gRt').value=rt;calc();
}
if($('gateDemo')){
  ['gPl','gVe','gDw','gCl','gPr','gQp','gQv','gUn','gAr','gRt'].forEach(function(id){$(id).addEventListener('input',calc);$(id).addEventListener('change',calc)});
  $('gOk').addEventListener('click',function(){preset(3,'PASS')});
  $('gRej').addEventListener('click',function(){preset(40,'REJECT')});
  calc();
}
})();
