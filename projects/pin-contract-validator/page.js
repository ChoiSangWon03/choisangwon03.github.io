/* Pin Contract Validator 페이지: KiCad→핀→HAL 연결 도식 + 합성 fixture 판정 매트릭스. 값은 data.js(저장소 evidence)에서만 읽습니다. */
(function(){
'use strict';
var PD=window.PD,VC=window.VC,esc=VC.esc;if(!PD||!VC)return;
var KO={E_AF_MAPPING:'이 핀에 그 기능이 매핑되어 있지 않음(공식 표와 충돌)',E_AF_SELECTION:'기능은 맞지만 선언한 AF 번호가 틀림',E_PIN_CONFLICT:'같은 GPIO를 서로 다른 기능이 동시에 점유',E_CONNECTION_INTENT:'UART 상대 핀의 송수신 역할이 실제 연결과 반대',E_GPIO_MODE:'의도한 입력/출력과 선언한 모드가 충돌',E_DEBUG_RESERVED:'SWD 보존 핀을 일반 기능으로 점유',E_REQUIRED_PEER:'필수 상대 핀이 연결되지 않음',E_PACKAGE_PIN:'물리 핀 번호와 GPIO가 패키지 표와 다름',E_PERIPHERAL_DISABLED:'필요한 USART 송/수신이 꺼져 있음',E_FIRMWARE_SIGNAL_MISSING:'배선 규칙의 신호에 해당하는 펌웨어 선언이 없음',U_BLOCKED:'앞선 판정 때문에 후속 검사를 보류(UNKNOWN 유지)',U_PIN_UNOBSERVED:'핀을 관측하지 못함',U_UNSUPPORTED_TARGET:'지원 범위 밖의 MCU',U_FIRMWARE_INCOMPLETE:'펌웨어 선언이 불완전',U_AF_UNOBSERVED:'AF 선택값을 관측하지 못함',U_C_UNSUPPORTED:'지원하지 않는 C 패턴',U_C_FIELD:'C 초기화에서 필요한 필드를 읽지 못함',U_C_MAPPING:'검토하지 않은 핀 매핑',U_ENABLE_UNOBSERVED:'USART enable 여부를 관측하지 못함'};
/* 검사 ID의 접미사로 어느 단계(hop)의 문제인지 분류 (설명용) */
var HOP={connection:'conn',peer_direction:'conn',identity:'pin',function:'fn',af:'fn',direction:'fn',mode:'fw',intent_mode:'fw',enable:'fw',config:'fw',owner:'fw',coverage:'fw',debug:'dbg',scope:'pin',blocked:'blk'};
function hopOf(id){var p=id.split('.');var k=p[p.length-1];if(id.indexOf('pin.')===0)k='owner';return HOP[k]||'fw'}
function hops(c){var m={};c.findings.forEach(function(f){var h=hopOf(f.id);if(m[h]!=='FAIL')m[h]=f.status});return m}
function diagram(c){
  var m=hops(c);
  function cls(k){return 'hop'+(m[k]==='FAIL'?' on':m[k]==='UNKNOWN'?' unk':'')}
  var X=[20,190,360,530],W=150;
  var t=[['conn','① 배선 · 보드 의도','J1.2 ─ net 101 ─ U1.16','출처: 보드 배선 규칙, 넷리스트'],['pin','② 물리 핀 ↔ GPIO','LQFP64 핀 16 = PA2','출처: DS10086 Table 8'],['fn','③ GPIO ↔ 기능 · AF','USART2_TX = AF7','출처: DS10086 Table 9, RM0368'],['fw','④ 펌웨어 선언','mode=alternate, USART2 TX on','출처: 선언 JSON / 지원 HAL C']];
  var s='<svg class="dg" viewBox="0 0 700 150" role="img" aria-label="KiCad 연결, 물리 핀, 기능 선택, 펌웨어 선언으로 이어지는 검사 단계">';
  t.forEach(function(h,i){
    s+='<g class="'+cls(h[0])+'"><rect x="'+X[i]+'" y="22" width="'+W+'" height="96" rx="8"/><text x="'+(X[i]+10)+'" y="42" style="font-weight:700">'+h[1]+'</text><text x="'+(X[i]+10)+'" y="64" class="mu">'+h[2]+'</text><text x="'+(X[i]+10)+'" y="100" class="mu" style="font-size:10.5px">'+h[3]+'</text></g>';
    if(i<3)s+='<path class="ln" d="M'+(X[i]+W)+' 70 H'+X[i+1]+'"/>';
  });
  var note=m.blk?'차단: 앞선 FAIL/UNKNOWN 때문에 같은 신호의 후속 검사는 UNKNOWN으로 남았습니다.':'';
  if(m.dbg)s+='<text x="20" y="140" class="mu">SWD 보존 정책(RM0368 Table 25) 검사에서 문제가 확인됨</text>';
  s+='</svg>';
  return '<div class="plate" style="padding:6px 8px">'+s+'</div><p style="font-size:12.5px;color:var(--ink2);margin:6px 0 0"><span class="explain">설명용 그림</span> 합성 정상 케이스(P00)의 console_tx 값으로 그렸고, 붉게 표시된 칸은 이 케이스의 비PASS 검사 ID에서 분류한 단계입니다(ID 접미사 기준 분류). '+note+'</p>';
}
function card(c){
  var ok=c.expect===c.verdict;
  var al=c.verdict==='UNKNOWN'?'<div class="alert unk"><b>UNKNOWN 유지.</b> 근거가 부족하거나 지원 범위 밖이라 PASS도 FAIL도 말하지 않았습니다. 불확실성이 다른 판정을 오염시키지 않게 차단 사유를 남깁니다.</div>':c.verdict==='PASS'?'<div class="alert ok"><b>모든 검사 PASS.</b> 선언한 범위 안에서 조건을 충족한 것이며 컴파일된 펌웨어·실물 안전성의 증명은 아닙니다.</div>':'';
  var codes=c.codes.concat([]);var seen={};c.findings.forEach(function(f){seen[f.code]=f.status});
  var cc=Object.keys(seen).map(function(k){return '<span class="cc" data-s="'+seen[k]+'" title="'+esc(KO[k]||'')+'">'+esc(k)+'</span>'}).join('');
  var why=Object.keys(seen).map(function(k){return '<li><code>'+esc(k)+'</code> — '+esc(KO[k]||'')+'</li>'}).join('');
  var extra=c.group==='M02'&&c.hal&&c.hal!=='—'?'<div><h4 style="margin-bottom:6px">HAL C에서 달라진 부분</h4><pre>'+esc(c.hal)+'</pre></div>':'';
  var src=c.sources?'<p style="margin:0;font-size:12.5px;color:var(--ink2)">근거 출처: '+c.sources.map(esc).join(' · ')+'</p>':'';
  return '<div class="hd"><div class="t"><h3>'+esc(c.title)+' <span class="explain">'+c.group+' · 합성 입력</span></h3><p><code>'+esc(c.id)+'</code> · 사전 기대 판정 '+esc(c.expect)+' → 실제 '+esc(c.verdict)+(ok?' (일치)':' (불일치)')+'</p></div>'+VC.badge(c.verdict,true)+'</div>'+
  '<div class="bd">'+(cc?'<div class="codes">'+cc+'</div><ul style="margin:0;padding-left:1.1em;font-size:14px;color:var(--ink2)">'+why+'</ul>':'<p style="margin:0;color:var(--ink2)">비PASS 항목 없음</p>')+
  '<div class="cnt"><span class="p">PASS '+c.counts.PASS+'</span><span class="f">FAIL '+c.counts.FAIL+'</span><span class="u">UNKNOWN '+c.counts.UNKNOWN+'</span></div>'+al+extra+diagram(c)+
  '<div><h4 style="margin-bottom:8px">근거 출력 (비PASS 항목)</h4>'+VC.findingsTable(c.findings,{n:60})+'</div>'+src+'</div>';
}
VC.explorer({root:'xp',label:'fixture 판정 매트릭스',cases:PD.cases,groups:{M01:'M01 · 합성 fixture 14개 (KiCad XML + 보드 배선 규칙 + 펌웨어 선언)',M02:'M02 · 합성 HAL C 12개'},start:'F02',tile:function(c){return {head:c.id,sub:c.title}},card:card});
})();
