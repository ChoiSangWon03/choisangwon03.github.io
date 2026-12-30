/* Pin Contract Validator 페이지: KiCad→핀→HAL 연결 도식 + 합성 fixture 판정 매트릭스. 값은 data.js(저장소 evidence)에서만 읽습니다. */
(function(){
'use strict';
var PD=window.PD,VC=window.VC,esc=VC.esc;if(!PD||!VC)return;
var KO={E_AF_MAPPING:'이 핀에 그 기능이 매핑되어 있지 않음(공식 표와 충돌)',E_AF_SELECTION:'기능은 맞지만 선언한 AF 번호가 틀림',E_PIN_CONFLICT:'같은 GPIO를 서로 다른 기능이 동시에 점유',E_CONNECTION_INTENT:'UART 상대 핀의 송수신 역할이 실제 연결과 반대',E_GPIO_MODE:'의도한 입력/출력과 선언한 모드가 충돌',E_DEBUG_RESERVED:'SWD 보존 핀을 일반 기능으로 점유',E_REQUIRED_PEER:'필수 상대 핀이 연결되지 않음',E_PACKAGE_PIN:'물리 핀 번호와 GPIO가 패키지 표와 다름',E_PERIPHERAL_DISABLED:'필요한 USART 송/수신이 꺼져 있음',E_FIRMWARE_SIGNAL_MISSING:'완전한 펌웨어 선언에서 배선 규칙의 필수 신호가 빠짐',U_BLOCKED:'앞선 FAIL/UNKNOWN 때문에 같은 신호의 후속 검사를 보류',U_PIN_UNOBSERVED:'핀을 관측하지 못함',U_UNSUPPORTED_TARGET:'지원 범위 밖의 MCU',U_FIRMWARE_INCOMPLETE:'펌웨어 선언이 불완전(complete: false)해 누락을 단정하지 않음',U_AF_UNOBSERVED:'AF 선택값을 관측하지 못함',U_C_UNSUPPORTED:'지원하지 않는 C 패턴',U_C_FIELD:'C 초기화에서 필요한 필드를 읽지 못함',U_C_MAPPING:'검토된 프로필에 없는 핀·기능 매핑',U_UNREVIEWED_GPIO:'검토된 프로필에 없는 GPIO 핀',U_UNREVIEWED_MAPPING:'검토된 프로필에 없는 기능 매핑',U_C_SOURCE_MISSING:'main.c가 없어 GPIO·UART enable 관측 범위가 불완전함',U_ENABLE_UNOBSERVED:'USART enable 여부를 관측하지 못함'};
/* 검사 ID의 접미사로 어느 단계(hop)의 문제인지 분류 (설명용) */
var HOP={connection:'conn',peer_direction:'conn',identity:'pin',function:'fn',af:'fn',direction:'fn',mode:'fw',intent_mode:'fw',enable:'fw',config:'fw',owner:'fw',coverage:'fw',debug:'dbg',scope:'pin',blocked:'blk'};
function hopOf(id){var p=id.split('.');var k=p[p.length-1];if(id.indexOf('pin.')===0)k='owner';return HOP[k]||'fw'}
function hops(c){
  var m={},rc={},blkBy=[];
  c.findings.forEach(function(f){
    var h=hopOf(f.id);
    if(f.code==='U_BLOCKED'){m.blk='BLOCKED';if(f.blocked_by&&blkBy.indexOf(f.blocked_by)<0)blkBy.push(f.blocked_by);return}
    if(m[h]!=='FAIL')m[h]=f.status;
    rc[h]=rc[h]||[];if(rc[h].indexOf(f.code)<0)rc[h].push(f.code);
  });
  return {st:m,rc:rc,blkBy:blkBy};
}
function diagram(c){
  var info=hops(c),m=info.st,rc=info.rc;
  function cls(k){return 'hop'+(m[k]==='FAIL'?' on':m[k]==='UNKNOWN'?' unk':'')}
  var X=[20,190,360,530],W=150;
  var t=[['conn','① 배선 · 보드 의도','J1.2 ─ net 101 ─ U1.16','출처: 보드 배선 규칙, 넷리스트'],['pin','② 물리 핀 ↔ GPIO','LQFP64 핀 16 = PA2','출처: DS10086 Table 8'],['fn','③ GPIO ↔ 기능 · AF','USART2_TX = AF7','출처: DS10086 Table 9, RM0368'],['fw','④ 펌웨어 선언','mode=alternate, USART2 TX on','출처: 선언 JSON / 지원 HAL C']];
  var extraH=m.blk||m.dbg?178:136;
  var s='<svg class="dg" viewBox="0 0 700 '+extraH+'" role="img" aria-label="KiCad 연결, 물리 핀, 기능 선택, 펌웨어 선언으로 이어지는 검사 단계와 상태 구분">';
  t.forEach(function(h,i){
    var codes=(rc[h[0]]||[]).slice(0,2).join(', ');
    s+='<g class="'+cls(h[0])+'"><rect x="'+X[i]+'" y="14" width="'+W+'" height="104" rx="8"/><text x="'+(X[i]+10)+'" y="34" style="font-weight:700">'+h[1]+'</text><text x="'+(X[i]+10)+'" y="54" class="mu">'+h[2]+'</text><text x="'+(X[i]+10)+'" y="78" class="mu" style="font-size:10px">'+h[3]+'</text>'+(codes?'<text x="'+(X[i]+10)+'" y="106" style="font-size:10px;font-weight:700">'+esc(codes)+'</text>':'')+'</g>';
    if(i<3)s+='<path class="ln" d="M'+(X[i]+W)+' 66 H'+X[i+1]+'"/>';
  });
  if(m.blk){
    s+='<g class="hop blk"><rect x="20" y="130" width="660" height="36" rx="8"/><text x="32" y="152" style="font-size:11.5px;font-weight:700">후속 검사 보류 (U_BLOCKED) · 선행 차단: '+esc(info.blkBy.join(', '))+'</text></g>';
  }else if(m.dbg){
    s+='<g class="hop on"><rect x="20" y="130" width="660" height="36" rx="8"/><text x="32" y="152" style="font-size:11.5px;font-weight:700">SWD 보존 정책(RM0368 Table 25) 위반 · '+esc((rc.dbg||[]).join(', '))+'</text></g>';
  }
  s+='</svg>';
  var leg='<div class="dg-legend" aria-label="도식 상태 범례"><span class="l-fail"><i></i>빨강: 확인된 불일치 (FAIL)</span><span class="l-unk"><i></i>노랑: 근거 부족 (UNKNOWN)</span><span class="l-blk"><i></i>회색 점선: 선행 검사 때문에 판정 보류 (U_BLOCKED)</span></div>';
  return '<div class="plate" style="padding:6px 8px">'+s+'</div>'+leg+'<p class="cap-line"><span class="explain">설명용 그림</span><span>합성 정상 케이스(P00)의 console_tx 값을 기준으로 그렸으며, 비PASS 검사 ID의 접미사 기준으로 해당 단계와 사유 코드를 표시했습니다.</span></p>';
}
function card(c){
  var ok=c.expect===c.verdict;
  var al=c.verdict==='UNKNOWN'?'<div class="alert unk"><b>UNKNOWN 유지.</b> 근거가 부족하거나 지원 범위 밖이라 PASS도 FAIL도 말하지 않았습니다. 불확실성이 다른 판정을 오염시키지 않게 차단 사유를 남깁니다.</div>':c.verdict==='PASS'?'<div class="alert ok"><b>모든 검사 PASS.</b> 선언한 범위 안에서 조건을 충족한 것이며 컴파일된 펌웨어·실물 안전성의 증명은 아닙니다.</div>':'';
  var codes=c.codes.concat([]);var seen={};c.findings.forEach(function(f){seen[f.code]=f.status});
  var cc=Object.keys(seen).map(function(k){return '<span class="cc'+(k==='U_BLOCKED'?' blk':'')+'" data-s="'+seen[k]+'" title="'+esc(KO[k]||'')+'">'+esc(k)+'</span>'}).join('');
  var why=Object.keys(seen).map(function(k){return '<li><code>'+esc(k)+'</code> — '+esc(KO[k]||'')+'</li>'}).join('');
  var extra=c.group==='M02'&&c.hal&&c.hal!=='—'?'<div><h4 style="margin-bottom:6px">HAL C에서 달라진 부분</h4><pre>'+esc(c.hal)+'</pre></div>':'';
  var src=c.sources?'<p style="margin:0;font-size:12.5px;color:var(--ink2)">근거 출처: '+c.sources.map(esc).join(' · ')+'</p>':'';
  return '<div class="hd"><div class="t"><h3>'+esc(c.title)+'</h3><p><span class="explain" style="margin:0 6px 0 0">합성 입력</span><code>'+esc(c.group)+'</code> · <code>'+esc(c.id)+'</code> · 사전 기대 판정 '+esc(c.expect)+' → 실제 '+esc(c.verdict)+(ok?' (일치)':' (불일치)')+'</p></div>'+VC.badge(c.verdict,true)+'</div>'+
  '<div class="bd">'+(cc?'<div class="codes">'+cc+'</div><ul style="margin:0;padding-left:1.1em;font-size:14px;color:var(--ink2)">'+why+'</ul>':'<p style="margin:0;color:var(--ink2)">비PASS 항목 없음</p>')+
  '<div class="cnt"><span class="p">PASS '+c.counts.PASS+'</span><span class="f">FAIL '+c.counts.FAIL+'</span><span class="u">UNKNOWN '+c.counts.UNKNOWN+'</span></div>'+al+extra+diagram(c)+
  '<div><h4 style="margin-bottom:8px">근거 출력 (비PASS 항목)</h4>'+VC.findingsTable(c.findings,{n:60})+'</div>'+src+'</div>';
}
VC.explorer({root:'xp',label:'fixture 판정 매트릭스',cases:PD.cases,groups:{M01:'M01 · 합성 fixture 14개 (KiCad XML + 보드 배선 규칙 + 펌웨어 선언)',M02:'M02 · 합성 HAL C 12개'},start:'F02',tile:function(c){return {head:c.id,sub:c.title}},card:card});
})();
