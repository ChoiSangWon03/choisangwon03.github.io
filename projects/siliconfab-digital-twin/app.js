(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};

/* ---- 인쇄: 접힌 항목을 모두 펼쳐서 출력 ---- */
var pb=$('printBtn');if(pb)pb.addEventListener('click',function(){window.print()});
window.addEventListener('beforeprint',function(){$$('details').forEach(function(d){d.dataset.was=d.open?'1':'0';d.open=true})});
window.addEventListener('afterprint',function(){$$('details').forEach(function(d){d.open=d.dataset.was==='1'})});

/* ---- 이미지 확대 (JS가 없으면 링크가 원본 이미지를 엽니다) ---- */
var lb=$('lb'),lbImg=$('lbImg'),lbCap=$('lbCap'),lastFocus=null;
function openLb(a){lastFocus=document.activeElement;lbImg.src=a.getAttribute('href');lbImg.alt=a.querySelector('img').alt;lbCap.textContent=a.dataset.cap||'';lb.classList.add('on');$('lbX').focus()}
function closeLb(){lb.classList.remove('on');if(lastFocus)lastFocus.focus()}
$$('a.zoom').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();openLb(a)})});
$('lbX').addEventListener('click',closeLb);
lb.addEventListener('click',function(e){if(e.target===lb)closeLb()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&lb.classList.contains('on'))closeLb()});

/* ---- 웨이퍼 공정 시뮬레이터: FabSimulation.cs의 규칙을 옮긴 것 (코드 재현) ----
   마스크 개구 {0,0,1,1,0,1,0,1}, 목표 산화막 = 마스크의 반전.
   노광: exposed[i] = mask[(i + (정렬오류 ? 7 : 0)) % 8]
   소유권: FOUP_IN -> TRANSPORT -> 점유 장비명 -> FOUP_OUT (Pick/Deliver 거리 <= 0.01 m = 10 mm) */
var MASK=[0,0,1,1,0,1,0,1];
var TARGET=MASK.map(function(m){return 1-m});
var NAMES=['투입','세정','산화','PR 도포','노광','현상','식각','PR 제거','검사','반출'];
var EN=['Load','Clean','Oxidize','Coat','Expose','Develop','Etch','Strip','Inspect','Unload'];
var TOOLS=['LOAD PORT','WET BENCH','OXIDATION FURNACE','COATER / DEVELOPER','LITHOGRAPHY','OXIDE ETCH','METROLOGY'];
var ROUTE=[0,1,2,3,4,3,5,1,6,0];
var STATIC_MODE=(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)||/[?&](reduced|static)\b/.test(location.search);
function z(){return [0,0,0,0,0,0,0,0]}
function all(a){return a.every(function(x){return x===1})}
function any(a){return a.some(function(x){return x===1})}
function bits(a){return a.join('')}
var W,farGate=false;
function fresh(err){return {err:err,done:0,owner:'FOUP_IN',cleaned:false,ox:z(),pr:z(),ex:z(),verdict:'Pending',mm:0}}
function precond(w,s){
  switch(s){
    case 1:return w.done===1;
    case 2:return w.cleaned;
    case 3:return all(w.ox)&&!any(w.pr);
    case 4:return all(w.pr);
    case 5:return any(w.ex)&&all(w.pr);
    case 6:return any(w.pr)&&w.pr.some(function(x){return x===0})&&all(w.ox);
    case 7:return any(w.pr);
    case 8:return !any(w.pr);
    case 9:return w.verdict!=='Pending'&&w.verdict!=='Unknown';
    default:return true;
  }
}
function apply(w,s){
  var i;
  switch(s){
    case 1:w.cleaned=true;break;
    case 2:for(i=0;i<8;i++)w.ox[i]=1;break;
    case 3:for(i=0;i<8;i++)w.pr[i]=1;break;
    case 4:for(i=0;i<8;i++)w.ex[i]=MASK[(i+(w.err?7:0))%8];break;
    case 5:for(i=0;i<8;i++)if(w.ex[i])w.pr[i]=0;break;
    case 6:for(i=0;i<8;i++)if(!w.pr[i])w.ox[i]=0;break;
    case 7:for(i=0;i<8;i++)w.pr[i]=0;break;
    case 8:
      w.mm=0;for(i=0;i<8;i++)if(w.ox[i]!==TARGET[i]||w.pr[i])w.mm++;
      w.verdict=w.mm===0?'PASS':'REJECT';break;
  }
}
/* TryBegin + Pick/Deliver(10 mm 게이트) + 처리 완료: 오류 코드는 소스의 문자열 그대로 */
function tryStep(w,s,ignoreGate){
  if(s!==w.done)return 'RECIPE_ORDER';
  if(!precond(w,s))return 'MATERIAL_PRECONDITION';
  if(!ignoreGate&&farGate)return 'PICK_OWNERSHIP_OR_POSITION';
  apply(w,s);w.done++;
  w.owner=w.done===10?'FOUP_OUT':TOOLS[ROUTE[s]];
  return 'COMPLETE';
}

var ROWS=[
  ['mask','목표 마스크 개구',function(w){return MASK}],
  ['exp','실제 노광 기록',function(w){return w.ex}],
  ['pr','Positive PR',function(w){return w.pr}],
  ['ox','SiO₂ (산화막)',function(w){return w.ox}],
  ['tg','목표 SiO₂',function(w){return TARGET}]
];
var layers=$('wLayers'),stepsEl=$('wSteps');
function drawLayers(){
  if(!layers)return;layers.textContent='';
  ROWS.forEach(function(r,k){
    var a=r[2](W),row=document.createElement('div');
    row.className='wrow '+r[0]+(k===4?' sep':'');
    row.setAttribute('role','group');
    row.setAttribute('aria-label',r[1]+' '+bits(a));
    var b=document.createElement('b');b.textContent=r[1];row.appendChild(b);
    for(var i=0;i<8;i++){
      var c=document.createElement('i');c.textContent=a[i];
      if(a[i])c.className='on';
      if(r[0]==='ox'&&W.done>=9&&(W.ox[i]!==TARGET[i]))c.className+=' bad';
      row.appendChild(c);
    }
    layers.appendChild(row);
  });
}
function drawSteps(){
  if(!stepsEl)return;
  if(!stepsEl.children.length){
    NAMES.forEach(function(n,i){
      var b=document.createElement('button');b.type='button';b.dataset.i=i;
      b.innerHTML=(i+1)+'. '+n+'<small>'+EN[i]+'</small>';
      stepsEl.appendChild(b);
    });
  }
  $$('button',stepsEl).forEach(function(b,i){
    b.dataset.st=i<W.done?'done':(i===W.done?'next':'');
    b.setAttribute('aria-label',(i+1)+'단계 '+NAMES[i]+' ('+TOOLS[ROUTE[i]]+')'+(i<W.done?' 완료':(i===W.done?' 다음 단계':' 아직 순서가 아님')));
  });
}
var msgEl=$('rMsg');
function show(msg){
  $('rDone').textContent=W.done+' / 10';
  if($('rOwner'))$('rOwner').textContent=W.owner;
  if($('rTool'))$('rTool').textContent=W.done<10?TOOLS[ROUTE[W.done]]:'완료 (FOUP_OUT)';
  msgEl.textContent=msg;msgEl.className='';
  $('rMm').textContent=W.done>=9?(W.mm+' / 8'):'-';
  var v=$('rVd');v.textContent=W.done>=9?W.verdict:'대기';
  v.className=W.done>=9?(W.verdict==='PASS'?'state ok':'state er'):'';
  var n=$('wNote');
  if(W.done===0)n.textContent=(W.err?'마스크 정렬 오류 웨이퍼: 노광 때 개구가 오른쪽으로 한 영역 순환 이동해 기록됩니다. ':'정상 웨이퍼: ')+(farGate?'인계 거리 > 10 mm 거부 시험이 켜져 있습니다. 단계를 누르면 게이트 거부 동작을 확인할 수 있습니다.':'위에서 단계 버튼을 순서대로 누르거나 “다음 단계 진행”을 눌러 보세요.');
  else if(W.done>=9)n.textContent=W.verdict==='PASS'?'식각 후 산화막이 목표와 같고 PR 잔존이 없어 PASS입니다.':'식각 후 산화막이 목표와 '+W.mm+'개 영역에서 달라 REJECT입니다. 목표는 바꾸지 않았습니다.';
  else n.textContent=NAMES[W.done-1]+' 완료 (소유권: '+W.owner+'). 다음 단계는 '+NAMES[W.done]+'('+TOOLS[ROUTE[W.done]]+')입니다.';
  drawLayers();drawSteps();
}
function request(i){
  var r=tryStep(W,i,false);
  show(r==='COMPLETE'?(i+1)+'. '+NAMES[i]+' 완료':(i+1)+'. '+NAMES[i]+' 거부: '+r);
  msgEl.className=r==='COMPLETE'?'':'x';
  if(r!=='COMPLETE'){
    var n=$('wNote');
    if(r==='PICK_OWNERSHIP_OR_POSITION')n.textContent='인계 거리가 10 mm(0.01 m)를 넘어 도메인이 인계를 거부했습니다(PICK_OWNERSHIP_OR_POSITION). 소유권('+W.owner+')과 층 상태는 바뀌지 않습니다.';
    else n.textContent=(r==='RECIPE_ORDER'?'레시피 순서 위반입니다. 모델은 “완료한 단계 수”와 같은 번호의 단계만 받습니다. 상태는 바뀌지 않았습니다.':'층 상태가 이 단계의 시작 조건을 만족하지 않아 거부했습니다.');
  }
}
if(stepsEl){
  W=fresh(0);
  if(STATIC_MODE)document.documentElement.dataset.static='1';
  stepsEl.addEventListener('click',function(e){var b=e.target.closest('button');if(b)request(+b.dataset.i)});
  $('wNext').addEventListener('click',function(){if(W.done<10)request(W.done);else $('wNote').textContent='10단계가 모두 끝났습니다. “처음으로”를 눌러 다시 시작하세요.'});
  $('wAll').addEventListener('click',function(){if(farGate){request(W.done);return}while(W.done<10)tryStep(W,W.done,true);show('10단계 완료')});
  $('wReset').addEventListener('click',function(){W=fresh(W.err);show('초기화')});
  $$('#wSel button').forEach(function(b){b.addEventListener('click',function(){
    $$('#wSel button').forEach(function(x){x.setAttribute('aria-pressed','false')});
    b.setAttribute('aria-pressed','true');W=fresh(+b.dataset.err);show('웨이퍼 변경');
  })});
  $$('#wGate button').forEach(function(b){b.addEventListener('click',function(){
    $$('#wGate button').forEach(function(x){x.setAttribute('aria-pressed','false')});
    b.setAttribute('aria-pressed','true');farGate=b.dataset.far==='1';
    show(farGate?'10 mm 초과 거부 시험 활성':'10 mm 이내 정상 인계');
  })});
  show('-');
}
})();
