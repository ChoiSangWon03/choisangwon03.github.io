/* KiCad Netlist Inspector 페이지: ERC 대 Inspector 비교(M03) + 합성 10개 판정 매트릭스(M01). 값은 data.js(저장소 evidence)에서만 읽습니다. */
(function(){
'use strict';
var KD=window.KD,VC=window.VC,esc=VC.esc;
if(!KD||!VC)return;
var ERC_KO={pin_to_pin:'Output 핀끼리 연결됨',pin_not_driven:'입력 핀을 구동하는 출력이 없음'};
var CODE_KO={PIN_NET_MISMATCH:'핀이 배선 규칙과 다른 net에 있음',PINS_NOT_CONNECTED:'연결해야 할 두 핀이 같은 net에 없음',ISOLATION_VIOLATION:'분리해야 할 두 대상이 연결됨',MISSING_COMPONENT:'필수 부품이 없음',PIN_MULTIPLE_NETS:'같은 핀이 여러 net에 배정됨',AMBIGUOUS_PIN:'핀 식별이 모호함',MALFORMED_XML:'XML 형식 오류',INVALID_CONTRACT:'배선 규칙 JSON 오류',UNSUPPORTED_FORMAT:'지원하지 않는 형식(UNKNOWN)',PIN_NOT_OBSERVED:'핀을 관측하지 못함(UNKNOWN)'};
function codes(list,st){return '<div class="codes">'+list.map(function(c){return '<span class="cc" data-s="'+st+'" title="'+esc(CODE_KO[c]||'')+'">'+esc(c)+'</span>'}).join('')+'</div>'}
function uniq(a){return a.filter(function(x,i){return a.indexOf(x)===i})}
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
  var leg='<p class="small" style="font-size:12.5px;color:var(--ink2);margin:6px 0 0"><span style="color:var(--ok)">━ 배선 규칙대로 연결됨</span> · <span style="color:var(--unk)">━ 실제로 연결된 곳(배선 규칙과 다름)</span> · <span style="color:var(--bad)">┅ 배선 규칙이 요구했지만 연결되지 않은 쌍</span> <span class="explain">설명용 도식</span> net 이름과 핀 목록은 저장소의 inspector.json에서 가져왔습니다.</p>';
  return '<div class="plate" style="padding:6px 8px">'+s+'</div>'+leg;
}
function m03Card(c){
  var ercTxt=c.ercTotal===0?'0건':c.ercTotal+'건';
  var ercList=c.ercViolations.length?'<ul style="margin:6px 0 0;padding-left:1.1em;font-size:13.5px">'+c.ercViolations.map(function(v){return '<li><code>'+esc(v.type)+'</code> — '+esc(ERC_KO[v.type]||'')+'</li>'}).join('')+'</ul>':'<p style="margin:6px 0 0;font-size:13.5px;color:var(--ink2)">보고된 위반 없음</p>';
  var alert='';
  if(c.ercTotal===0&&c.verdict==='FAIL')alert='<div class="alert"><b>ERC가 놓친 위반.</b> 채널을 통째로 바꿔 꽂은 배선은 TX가 RX로 정상 연결되는 합법적인 연결이라 전기 규칙(ERC)에는 걸리지 않습니다. Inspector는 배선 규칙에 적힌 핀↔net 의도와 달라 FAIL로 판정했습니다.</div>';
  else if(c.verdict==='FAIL')alert='<div class="alert unk"><b>서로 다른 관점의 검출.</b> ERC는 핀 전기 타입의 충돌을, Inspector는 배선 규칙상 연결 의도 위반을 각각 보고했습니다. 두 숫자는 같은 대상을 센 값이 아닙니다.</div>';
  else alert='<div class="alert ok"><b>두 도구 모두 문제 없음.</b> 지정한 배선 규칙을 충족합니다(오탐 대조군).</div>';
  return '<div class="hd"><div class="t"><h3>'+esc(c.title)+' <span class="explain">M03 · 합성 회로</span></h3><p>KiCad '+esc(KD.runtime.replace('KiCad ',''))+'로 export한 2-sheet 계층 회로. 배선 규칙 검사 항목 '+c.checks+'개.</p></div>'+VC.badge(c.verdict,true)+'</div>'+
  '<div class="bd"><div class="cmp'+(c.ercTotal===0&&c.verdict==='FAIL'?' miss':'')+'"><div><h4>KiCad ERC</h4><div class="big2">'+ercTxt+'</div><span style="font-size:13px;color:var(--ink2)">violations</span>'+ercList+'</div>'+
  '<div><h4>Netlist Inspector</h4><div class="big2">'+(c.counts.FAIL||c.counts.UNKNOWN||0)+'건</div><div class="cnt"><span class="p">PASS '+c.counts.PASS+'</span><span class="f">FAIL '+c.counts.FAIL+'</span><span class="u">UNKNOWN '+c.counts.UNKNOWN+'</span></div>'+(c.findings.length?'<div style="margin-top:8px">'+codes(uniq(c.findings.map(function(f){return f.code})),'FAIL')+'</div>':'')+'</div></div>'+
  alert+netSvg(c)+
  '<div><h4 style="margin-bottom:8px">Inspector의 근거 출력 (비PASS 항목)</h4>'+VC.findingsTable(c.findings,{n:70})+'</div></div>';
}
function m01Card(c){
  var ok=c.expect===c.verdict;
  var uk=c.verdict==='UNKNOWN';
  var note=uk?'<div class="alert unk"><b>UNKNOWN은 FAIL이 아닙니다.</b> 근거가 부족해 위반이라고도 정상이라고도 말하지 않은 판정입니다.</div>':(c.verdict==='PASS'?'<div class="alert ok"><b>오탐 없음.</b> 정상 회로를 PASS로 판정했습니다. 오탐 근거는 이 합성 good 1개, 18개 검사에 한정됩니다.</div>':'');
  return '<div class="hd"><div class="t"><h3>'+esc(c.title)+' <span class="explain">M01 · 합성 fixture</span></h3><p><code>'+esc(c.id)+'</code> · 사전에 적어 둔 정답과 실제 판정이 '+(ok?'일치':'다름')+'</p></div>'+VC.badge(c.verdict,true)+'</div>'+
  '<div class="bd">'+(c.codes.length?codes(c.codes,c.verdict):'<p style="margin:0;color:var(--ink2)">판정 코드 없음 — 모든 검사 PASS</p>')+
  '<div class="cnt"><span class="p">PASS '+c.counts.PASS+'</span><span class="f">FAIL '+c.counts.FAIL+'</span><span class="u">UNKNOWN '+c.counts.UNKNOWN+'</span></div>'+note+
  '<div><h4 style="margin-bottom:8px">근거 출력 (비PASS 항목)</h4>'+VC.findingsTable(c.findings,{n:70})+'</div>'+
  '<p style="margin:0;font-size:12.5px;color:var(--ink2)">저장소 evidence/run-01 보고서의 값입니다. 판정과 코드는 합성 fixture 기준이며 현장 불량 검출률이 아닙니다.</p></div>';
}
var m03=KD.m03.map(function(c){return Object.assign({group:'M03'},c)});
var m01=KD.m01.map(function(c){return Object.assign({group:'M01'},c)});
VC.explorer({root:'x03',key:'m03-',label:'M03 비교 케이스',cases:m03,start:'port_swap',tile:function(c){return {head:c.id,sub:c.title+' · ERC '+c.ercTotal+' / Inspector '+(c.counts.FAIL+c.counts.UNKNOWN)}},card:m03Card});
VC.explorer({root:'x01',key:'m01-',label:'M01 합성 케이스',cases:m01,start:'uart_swapped',tile:function(c){return {head:c.id,sub:c.title}},card:m01Card});
})();
