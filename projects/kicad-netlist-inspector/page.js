/* KiCad Netlist Inspector 페이지: ERC 대 Inspector 비교(M03) + 합성 10개 판정 매트릭스(M01) + 단계별 검사 경로 추적기. 값은 data.js(저장소 evidence)에서만 읽습니다. */
(function(){
'use strict';
var KD=window.KD,VC=window.VC,esc=VC.esc;
if(!KD||!VC)return;
var ERC_KO={pin_to_pin:'Output 핀끼리 연결됨',pin_not_driven:'입력 핀을 구동하는 출력이 없음'};
var CODE_KO={PIN_NET_MISMATCH:'핀이 배선 규칙과 다른 net에 있음',PINS_NOT_CONNECTED:'연결해야 할 두 핀이 같은 net에 없음',ISOLATION_VIOLATION:'분리해야 할 두 대상이 연결됨',MISSING_COMPONENT:'필수 부품이 없음',PIN_MULTIPLE_NETS:'같은 핀이 여러 net에 배정됨',AMBIGUOUS_PIN:'핀 식별이 모호함',MALFORMED_XML:'XML 형식 오류',INVALID_CONTRACT:'배선 규칙 JSON 오류',UNSUPPORTED_FORMAT:'지원하지 않는 형식(UNKNOWN)',PIN_NOT_OBSERVED:'핀을 관측하지 못함(UNKNOWN)'};
var ST_LABEL={PASS:'PASS',FAIL:'FAIL',UNKNOWN:'UNKNOWN',BLOCKED:'차단됨',PENDING:'대기'};
function codes(list,st){return '<div class="codes">'+list.map(function(c){return '<span class="cc" data-s="'+st+'" title="'+esc(CODE_KO[c]||'')+'">'+esc(c)+'</span>'}).join('')+'</div>'}
function uniq(a){return a.filter(function(x,i){return a.indexOf(x)===i})}
function stBadge(st){return '<span class="vb" data-v="'+esc(st)+'">'+esc(ST_LABEL[st]||st)+'</span>'}

/* engine.py 실행 순서(parse_contract → parse_netlist → evaluate → status)에 따라 data.js 케이스의 4단계 상태를 도출 */
function buildStages(c){
  var fs=c.findings||[];
  var inputF=fs.filter(function(f){return f.id==='input'});
  var integF=fs.filter(function(f){return f.id.indexOf('integrity:')===0});
  var ruleF=fs.filter(function(f){return f.id!=='input'&&f.id.indexOf('integrity:')!==0});
  var exitCode=c.verdict==='PASS'?0:(c.verdict==='FAIL'?1:2);
  var contractErr=inputF.filter(function(f){return f.code==='INVALID_CONTRACT'})[0];
  var netlistErr=inputF.filter(function(f){return f.code!=='INVALID_CONTRACT'})[0];

  var s1=contractErr?{
    num:'01',name:'규칙 검증',fn:'parse_contract',status:'FAIL',codes:[contractErr.code],
    sub:'규칙 JSON 오류로 중단',
    detail:'배선 규칙 파일(Contract v1) 파싱 중 '+contractErr.code+' 오류가 발생해 이후 단계를 실행하지 않고 중단했습니다.',
    meta:contractErr.message||'종료 지점: parse_contract()'
  }:{
    num:'01',name:'규칙 검증',fn:'parse_contract',status:'PASS',codes:[],
    sub:'Contract v1 스키마 유효',
    detail:'배선 규칙 파일(Contract v1)의 UTF-8 JSON 형식과 허용 키 구성을 확인했습니다.',
    meta:'다음 단계: parse_netlist()'
  };

  var s2;
  if(contractErr){
    s2={
      num:'02',name:'넷리스트 파싱',fn:'parse_netlist',status:'BLOCKED',codes:[],
      sub:'앞 단계 실패로 차단됨',
      detail:'배선 규칙 검증(parse_contract)에서 FAIL이 발생해 넷리스트 파싱 단계로 진입하지 않았습니다.',
      meta:'차단 사유: '+contractErr.code
    };
  }else if(netlistErr){
    s2={
      num:'02',name:'넷리스트 파싱',fn:'parse_netlist',status:netlistErr.status,codes:[netlistErr.code],
      sub:netlistErr.code==='MALFORMED_XML'?'XML 형식 오류로 중단':'미지원 형식으로 중단',
      detail:(netlistErr.code==='MALFORMED_XML'?'XML 구조가 깨져 있어 그래프를 만들 수 없습니다. ':'지원 범위(KiCad XML D/E) 밖의 형식이라 추측하지 않고 UNKNOWN으로 중단했습니다. ')+(netlistErr.message||''),
      meta:'종료 지점: parse_netlist()'
    };
  }else if(integF.length){
    var icodes=uniq(integF.map(function(f){return f.code}));
    s2={
      num:'02',name:'넷리스트 파싱',fn:'parse_netlist',status:'FAIL',codes:icodes,
      sub:'그래프 무결성 FAIL '+integF.length+'건',
      detail:'같은 핀이 서로 다른 net에 중복 배정되어 무결성 위반('+integF.map(function(f){return f.id}).join(', ')+')을 기록했습니다. 엔진은 이 기록을 유지한 채 규칙 대조 단계로 넘어갑니다.',
      meta:'무결성 FAIL '+integF.length+'건 기록'
    };
  }else{
    s2={
      num:'02',name:'넷리스트 파싱',fn:'parse_netlist',status:'PASS',codes:[],
      sub:'pin↔net 그래프 구성 완료',
      detail:'KiCad intermediate XML을 파싱해 부품·핀·net 연결 그래프를 구성했습니다.',
      meta:'다음 단계: evaluate()'
    };
  }

  var s3;
  if(contractErr||netlistErr){
    var blkCode=(contractErr||netlistErr).code;
    s3={
      num:'03',name:'규칙 대조',fn:'evaluate',status:'BLOCKED',codes:[],
      sub:'그래프 없음 · 차단됨',
      detail:'입력 파싱 단계에서 중단되어 규칙별 대조(evaluate)를 실행하지 않았습니다.',
      meta:'차단 사유: '+blkCode
    };
  }else{
    var rFail=ruleF.filter(function(f){return f.status==='FAIL'}).length;
    var rUnk=ruleF.filter(function(f){return f.status==='UNKNOWN'}).length;
    var rCodes=uniq(ruleF.map(function(f){return f.code}));
    var rSt=rFail>0?'FAIL':(rUnk>0?'UNKNOWN':'PASS');
    var rSub=rSt==='PASS'?(c.counts.PASS+'개 규칙 모두 일치'):(rFail?('FAIL '+rFail+'건'+(rUnk?' · UNKNOWN '+rUnk+'건':'')):('UNKNOWN '+rUnk+'건 · PASS '+c.counts.PASS+'건'));
    var rDet;
    if(rSt==='PASS')rDet='지정한 '+c.checks+'개 검사 항목이 모두 배선 규칙과 일치했습니다.';
    else if(integF.length&&rUnk)rDet='앞 단계의 중복 배정 핀에 의존하는 '+rUnk+'개 항목은 식별이 모호해 UNKNOWN('+rCodes.join(', ')+')으로 남겼고, 나머지 '+c.counts.PASS+'개 항목은 PASS입니다.';
    else rDet='전체 '+c.checks+'개 항목 중 PASS '+c.counts.PASS+'건'+(rFail?', FAIL '+rFail+'건':'')+(rUnk?', UNKNOWN '+rUnk+'건':'')+'이 나왔습니다.';
    s3={
      num:'03',name:'규칙 대조',fn:'evaluate',status:rSt,codes:rCodes,
      sub:rSub,detail:rDet,meta:'검사 항목 '+c.checks+'개 대조'
    };
  }

  var allCodes=uniq(fs.map(function(f){return f.code}));
  var s4Det;
  if(c.verdict==='FAIL'&&c.counts.UNKNOWN>0){
    s4Det='FAIL('+c.counts.FAIL+'건)과 UNKNOWN('+c.counts.UNKNOWN+'건)이 함께 있으나, FAIL > UNKNOWN > PASS 우선순위 규칙에 따라 최종 판정은 FAIL(종료 코드 1)입니다.';
  }else if(c.verdict==='FAIL'){
    s4Det='확정된 위반('+c.counts.FAIL+'건)이 있어 최종 판정은 FAIL(종료 코드 1)로 확정했습니다.';
  }else if(c.verdict==='UNKNOWN'){
    s4Det='확정된 위반은 없으나 근거가 부족한 항목('+c.counts.UNKNOWN+'건)이 있어 추측하지 않고 UNKNOWN(종료 코드 2)으로 판정했습니다.';
  }else{
    s4Det='모든 검사('+c.counts.PASS+'건)가 규칙을 충족해 최종 판정은 PASS(종료 코드 0)입니다.';
  }
  var s4={
    num:'04',name:'최종 판정',fn:'report',status:c.verdict,codes:allCodes.slice(0,2),
    sub:'종료 코드 '+exitCode+' · '+c.verdict,
    detail:s4Det,
    meta:'PASS '+c.counts.PASS+' · FAIL '+c.counts.FAIL+' · UNKNOWN '+c.counts.UNKNOWN+' · exit '+exitCode
  };
  return [s1,s2,s3,s4];
}

function traceHtml(){
  return '<div class="trace" data-trace>'
    +'<div class="trace-top">'
      +'<h4 class="trace-title">검사 경로 추적 (engine.py 4단계)</h4>'
      +'<div class="trace-ctrl" role="group" aria-label="검사 단계 제어">'
        +(VC.reduced?'':'<button type="button" data-act="play" aria-pressed="false">단계별 재생</button>')
        +'<button type="button" data-act="prev">이전</button>'
        +'<button type="button" data-act="next">다음</button>'
        +'<button type="button" data-act="all">전체 보기</button>'
      +'</div>'
    +'</div>'
    +'<div class="trace-steps" role="group" aria-label="검사 단계 선택"></div>'
    +'<div class="trace-detail" aria-live="polite"></div>'
  +'</div>';
}

function mountTrace(c,slot,autoPlay){
  var box=slot.querySelector('[data-trace]');
  if(!box)return;
  var stages=buildStages(c);
  var stepsEl=box.querySelector('.trace-steps');
  var detEl=box.querySelector('.trace-detail');
  var btnPlay=box.querySelector('[data-act=play]');
  var btnPrev=box.querySelector('[data-act=prev]');
  var btnNext=box.querySelector('[data-act=next]');
  var btnAll=box.querySelector('[data-act=all]');
  var step=3,revealed=3,timer=null;

  function stop(){
    if(timer){clearTimeout(timer);timer=null}
    if(btnPlay){btnPlay.setAttribute('aria-pressed','false');btnPlay.textContent='단계별 재생'}
  }
  function render(){
    stepsEl.innerHTML=stages.map(function(s,i){
      var isDone=i<=revealed;
      var visStatus=isDone?s.status:'PENDING';
      var isActive=i===step;
      var cls='tstage'+(isDone?' done st-'+s.status:' pending')+(isActive?' active':'');
      var codeChips=isDone&&s.codes.length?'<div class="ts-codes">'+s.codes.map(function(cd){return '<span class="ts-code">'+esc(cd)+'</span>'}).join('')+'</div>':'';
      return '<button type="button" class="'+cls+'" data-i="'+i+'" aria-pressed="'+isActive+'">'
        +'<div class="ts-hd"><span class="ts-num">'+s.num+' · '+esc(s.fn)+'</span>'+stBadge(visStatus)+'</div>'
        +'<span class="ts-name">'+esc(s.name)+'</span>'
        +'<span class="ts-sub">'+esc(isDone?s.sub:'이전 단계 진행 대기 중')+'</span>'
        +codeChips
      +'</button>';
    }).join('');
    var cur=stages[step];
    detEl.setAttribute('data-s',cur.status);
    var curCodes=cur.codes.length?'<div class="codes">'+cur.codes.map(function(cd){return '<span class="cc" data-s="'+(cur.status==='BLOCKED'?'':cur.status)+'" title="'+esc(CODE_KO[cd]||'')+'">'+esc(cd)+(CODE_KO[cd]?' — '+esc(CODE_KO[cd]):'')+'</span>'}).join('')+'</div>':'';
    detEl.innerHTML='<div class="td-hd"><strong>'+cur.num+'단계 · '+esc(cur.name)+' (<code>'+esc(cur.fn)+'</code>)</strong>'+stBadge(cur.status)+'</div>'
      +'<p>'+esc(cur.detail)+'</p>'
      +curCodes
      +'<span class="td-meta">'+esc(cur.meta)+'</span>';
    btnPrev.disabled=step<=0;
    btnNext.disabled=step>=stages.length-1;
  }
  function go(idx){
    stop();
    step=Math.max(0,Math.min(stages.length-1,idx));
    if(step>revealed)revealed=step;
    render();
  }
  function play(){
    if(VC.reduced)return;
    stop();
    step=0;revealed=0;
    if(btnPlay){btnPlay.setAttribute('aria-pressed','true');btnPlay.textContent='일시정지'}
    render();
    function tick(){
      if(step<stages.length-1){
        step++;revealed=Math.max(revealed,step);
        render();
        timer=setTimeout(tick,680);
      }else{
        stop();
      }
    }
    timer=setTimeout(tick,680);
  }
  if(btnPlay)btnPlay.addEventListener('click',function(){if(timer)stop();else play()});
  btnPrev.addEventListener('click',function(){go(step-1)});
  btnNext.addEventListener('click',function(){go(step+1)});
  btnAll.addEventListener('click',function(){stop();revealed=stages.length-1;step=stages.length-1;render()});
  stepsEl.addEventListener('click',function(e){var b=e.target.closest('.tstage');if(!b)return;go(Number(b.dataset.i))});
  stepsEl.addEventListener('keydown',function(e){
    var k=e.key;
    if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End'].indexOf(k)<0)return;
    var next=k==='Home'?0:k==='End'?stages.length-1:(k==='ArrowRight'||k==='ArrowDown'?step+1:step-1);
    if(next<0||next>=stages.length)return;
    e.preventDefault();
    go(next);
    var focusBtn=stepsEl.querySelector('.tstage[data-i="'+next+'"]');
    if(focusBtn)focusBtn.focus();
  });
  function onPrint(){stop();revealed=stages.length-1;step=stages.length-1;render()}
  window.addEventListener('beforeprint',onPrint);
  slot._traceCleanup=function(){stop();window.removeEventListener('beforeprint',onPrint)};

  if(autoPlay&&!VC.reduced)play();
  else render();
}
/* 배선 도식: U1의 UART 핀 4개가 배선 규칙상 어디에 연결돼야 하고(기대), 실제로 어느 net으로 이어졌는지(관측)를 그림 */
function netSvg(c){
  var pairs=c.connected;if(!pairs.length)return '';
  var L=uniq(pairs.map(function(p){return p[0]})),Rr=uniq(pairs.map(function(p){return p[1]}));
  var rowH=46,top=34,H=top+Math.max(L.length,Rr.length)*rowH+10,xl=120,xr=560,W=680;
  function ly(i){return top+i*rowH}
  var netOf={};c.nets.forEach(function(n){n.pins.forEach(function(p){netOf[p]=n.name})});
  var s='<svg class="dg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="U1의 UART 핀이 배선 규칙상 기대한 상대 핀과 실제 관측된 net으로 연결된 모습"><title>기대 연결과 관측 연결</title>';
  s+='<text x="'+(xl-10)+'" y="16" text-anchor="end" class="mu">호스트 U1</text><text x="'+(xr+10)+'" y="16" class="mu">주변 장치 U2·U3</text>';
  var bad=0,realLines='',expLines='';
  L.forEach(function(lp,i){
    var net=netOf[lp],members=net?c.nets.filter(function(n){return n.name===net})[0].pins:[];
    var exp=pairs.filter(function(p){return p[0]===lp}).map(function(p){return p[1]});
    var actual=members.filter(function(m){return m!==lp&&Rr.indexOf(m)>=0});
    exp.forEach(function(e){
      var j=Rr.indexOf(e),ok=actual.indexOf(e)>=0;
      if(ok)realLines+='<path class="ok" d="M'+xl+' '+ly(i)+' C 300 '+ly(i)+' 380 '+ly(j)+' '+xr+' '+ly(j)+'"/>';
      else{bad++;expLines+='<path class="ng" d="M'+xl+' '+ly(i)+' C 300 '+ly(i)+' 380 '+ly(j)+' '+xr+' '+ly(j)+'"/>'}
    });
    actual.forEach(function(a){
      if(exp.indexOf(a)<0){var j=Rr.indexOf(a);realLines+='<path class="real" d="M'+xl+' '+ly(i)+' C 300 '+ly(i)+' 380 '+ly(j)+' '+xr+' '+ly(j)+'"/>'}
    });
  });
  s+=expLines+realLines;
  L.forEach(function(lp,i){s+='<circle class="pin" cx="'+xl+'" cy="'+ly(i)+'" r="5"/><text x="'+(xl-12)+'" y="'+(ly(i)+4)+'" text-anchor="end">'+esc(lp)+'</text><text x="'+(xl+12)+'" y="'+(ly(i)-8)+'" class="mu">'+esc(netOf[lp]||'')+'</text>'});
  Rr.forEach(function(rp,j){s+='<circle class="pin" cx="'+xr+'" cy="'+ly(j)+'" r="5"/><text x="'+(xr+12)+'" y="'+(ly(j)+4)+'">'+esc(rp)+'</text><text x="'+(xr-12)+'" y="'+(ly(j)-8)+'" text-anchor="end" class="mu">'+esc(netOf[rp]||'')+'</text>'});
  s+='</svg>';
  var leg='<div class="ev-cap"><i class="ev">설명용 그림</i><p class="small" style="font-size:12.5px;color:var(--ink2);margin:0"><span style="color:var(--ok)">━ 배선 규칙대로 연결됨</span> · <span style="color:var(--unk)">━ 실제로 연결된 곳(배선 규칙과 다름)</span> · <span style="color:var(--bad)">┅ 배선 규칙이 요구했지만 연결되지 않은 쌍</span> · net 이름과 핀 목록은 저장소의 inspector.json에서 가져왔습니다.</p></div>';
  return '<div class="plate" style="padding:6px 8px">'+s+'</div>'+leg;
}
function m03Card(c){
  var ercTxt=c.ercTotal===0?'0건':c.ercTotal+'건';
  var ercList=c.ercViolations.length?'<ul style="margin:6px 0 0;padding-left:1.1em;font-size:13.5px">'+c.ercViolations.map(function(v){return '<li><code>'+esc(v.type)+'</code> — '+esc(ERC_KO[v.type]||'')+'</li>'}).join('')+'</ul>':'<p style="margin:6px 0 0;font-size:13.5px;color:var(--ink2)">보고된 위반 없음</p>';
  var alert='';
  if(c.ercTotal===0&&c.verdict==='FAIL')alert='<div class="alert"><b>ERC가 놓친 위반입니다.</b> 채널을 통째로 바꿔 꽂은 배선은 TX가 RX로 정상 연결되는 합법적인 연결이라 전기 규칙(ERC)에는 걸리지 않습니다. Inspector는 배선 규칙에 적힌 핀↔net 의도와 달라 FAIL로 판정했습니다.</div>';
  else if(c.verdict==='FAIL')alert='<div class="alert unk"><b>서로 다른 관점의 검출입니다.</b> ERC는 핀 전기 타입의 충돌을, Inspector는 배선 규칙상 연결 의도 위반을 각각 보고했습니다. 두 숫자는 같은 대상을 센 값이 아닙니다.</div>';
  else alert='<div class="alert ok"><b>두 도구 모두 이상이 없습니다.</b> 지정한 배선 규칙을 충족합니다(오탐 대조군).</div>';
  return '<div class="hd"><div class="t"><h3>'+esc(c.title)+' <span class="explain">M03 · 합성 회로</span></h3><p>KiCad '+esc(KD.runtime.replace('KiCad ',''))+'로 export한 2-sheet 계층 회로입니다. 배선 규칙 검사 항목은 '+c.checks+'개입니다.</p></div>'+VC.badge(c.verdict,true)+'</div>'+
  '<div class="bd"><div class="cmp'+(c.ercTotal===0&&c.verdict==='FAIL'?' miss':'')+'"><div><h4>KiCad ERC</h4><div class="big2">'+ercTxt+'</div><span style="font-size:13px;color:var(--ink2)">violations</span>'+ercList+'</div>'+
  '<div><h4>Netlist Inspector</h4><div class="big2">'+(c.counts.FAIL||c.counts.UNKNOWN||0)+'건</div><div class="cnt"><span class="p">PASS '+c.counts.PASS+'</span><span class="f">FAIL '+c.counts.FAIL+'</span><span class="u">UNKNOWN '+c.counts.UNKNOWN+'</span></div>'+(c.findings.length?'<div style="margin-top:8px">'+codes(uniq(c.findings.map(function(f){return f.code})),'FAIL')+'</div>':'')+'</div></div>'+
  alert+traceHtml()+netSvg(c)+
  '<div><h4 style="margin-bottom:8px">Inspector의 근거 출력 (비PASS 항목)</h4>'+VC.findingsTable(c.findings,{n:70})+'</div></div>';
}
function m01Card(c){
  var ok=c.expect===c.verdict;
  var uk=c.verdict==='UNKNOWN';
  var note=uk?'<div class="alert unk"><b>UNKNOWN은 FAIL이 아닙니다.</b> 근거가 부족해 위반이라고도 정상이라고도 단정하지 않은 판정입니다.</div>':(c.verdict==='PASS'?'<div class="alert ok"><b>오탐이 없습니다.</b> 정상 회로를 PASS로 판정했습니다. 오탐 근거는 이 합성 good 1개, 18개 검사에 한정됩니다.</div>':'');
  return '<div class="hd"><div class="t"><h3>'+esc(c.title)+' <span class="explain">M01 · 합성 fixture</span></h3><p><code>'+esc(c.id)+'</code> · 사전에 적어 둔 정답과 실제 판정이 '+(ok?'일치했습니다.':'달랐습니다.')+'</p></div>'+VC.badge(c.verdict,true)+'</div>'+
  '<div class="bd">'+traceHtml()+(c.codes.length?codes(c.codes,c.verdict):'<p style="margin:0;color:var(--ink2)">판정 코드가 없습니다 — 모든 검사가 PASS입니다.</p>')+
  '<div class="cnt"><span class="p">PASS '+c.counts.PASS+'</span><span class="f">FAIL '+c.counts.FAIL+'</span><span class="u">UNKNOWN '+c.counts.UNKNOWN+'</span></div>'+note+
  '<div><h4 style="margin-bottom:8px">근거 출력 (비PASS 항목)</h4>'+VC.findingsTable(c.findings,{n:70})+'</div>'+
  '<p style="margin:0;font-size:12.5px;color:var(--ink2)">저장소 evidence/run-01 보고서의 값입니다. 판정과 코드는 합성 fixture 기준이며 현장 불량 검출률이 아닙니다.</p></div>';
}
function cleanupSlot(slot){if(slot&&slot._traceCleanup){slot._traceCleanup();slot._traceCleanup=null}}
var m03=KD.m03.map(function(c){return Object.assign({group:'M03'},c)});
var m01=KD.m01.map(function(c){return Object.assign({group:'M01'},c)});
VC.explorer({root:'x03',key:'m03-',label:'M03 비교 케이스',cases:m03,start:'port_swap',tile:function(c){return {head:c.id,sub:c.title+' · ERC '+c.ercTotal+' / Inspector '+(c.counts.FAIL+c.counts.UNKNOWN)}},card:m03Card,onCleanup:cleanupSlot,onSelect:function(c,slot,user){mountTrace(c,slot,user)}});
VC.explorer({root:'x01',key:'m01-',label:'M01 합성 케이스',cases:m01,start:'uart_swapped',tile:function(c){return {head:c.id,sub:c.title}},card:m01Card,onCleanup:cleanupSlot,onSelect:function(c,slot,user){mountTrace(c,slot,user)}});
})();
