/* SCPI Evidence Lab: 합성 transcript 24개 판정 탐색기 + 음성 대조군. 값은 data.js(저장소 evidence)에서만 읽습니다. */
(function(){
'use strict';
var SD=window.SD,VC=window.VC;if(!SD||!VC)return;var esc=VC.esc;
var KO={IDENTIFICATION_RECORDED:'장비 식별 응답을 기록함(*IDN?는 값 판정이 아니라 기록)',WITHIN_LIMIT:'측정값이 Limit 안에 있음',LIMIT_HIGH:'측정값이 Limit 상한을 넘음',LIMIT_LOW:'측정값이 Limit 하한 미만',COMMAND_REJECTED:'허용 목록(allowlist)에 없는 명령을 거부함',RESPONSE_ERROR:'장비가 오류 응답을 돌려줌',NUMBER_INVALID:'숫자로 읽을 수 없는 응답',REQUIRED_MISSING:'필수 측정 항목이 transcript에 없음',RESPONSE_MISSING:'응답 문자열이 없음',NUMBER_NONFINITE:'NaN 또는 무한대 숫자',NUMBER_RANGE:'허용 범위를 넘는 큰 숫자',RESPONSE_TIMEOUT:'응답 timeout',UNIT_CONFLICT:'선언한 단위와 응답 단위가 충돌',UNIT_UNSUPPORTED:'지원하지 않는 단위',INVALID_SCHEMA:'입력 schema에 맞지 않음',DUPLICATE_ID:'step ID가 중복됨',DUPLICATE_JSON_KEY:'JSON key가 중복됨',MALFORMED_JSON:'JSON을 읽을 수 없음'};
var EXIT={PASS:0,FAIL:1,UNKNOWN:2,INPUT_ERROR:3};
var WHY={PASS:'Limit 안이거나 식별 기록이라 문제 없음',FAIL:'확인된 위반(값이 Limit 밖이거나 허용되지 않은 명령)',UNKNOWN:'판정할 근거가 부족해 추측하지 않음',INPUT_ERROR:'입력 자체가 규칙에 맞지 않아 판정 전에 거부'};
var cases=SD.cases.map(function(c){var o={};for(var k in c)o[k]=c[k];o.group=c.verdict;return o});
function limitTxt(l){if(!l)return '—';return (l.lower_inclusive?'[':'(')+l.lower+' , '+l.upper+(l.upper_inclusive?']':')')+' '+l.unit}
function field(name,val,exp){return '<details class="fld"><summary><code>'+esc(name)+'</code><span>'+esc(val===null||val===undefined||val===''?'null':String(val))+'</span></summary><div>'+esc(exp)+'</div></details>'}
function flow(c){
  var st=[['입력','Transcript JSON'],['입력 검사','schema · 크기 · 중복 key'],['allowlist','*IDN? · MEAS:VOLT:DC?'],['Decimal·Limit','단위 변환 후 비교'],['근거 출력','JSON + Markdown']];
  var isIE=c.verdict==='INPUT_ERROR';
  var stop=isIE?1:c.code==='COMMAND_REJECTED'?2:-1;
  var s='<svg class="dg" viewBox="0 0 700 132" role="img" aria-label="입력부터 근거 출력까지의 흐름과 INPUT_ERROR 분기">';
  st.forEach(function(x,i){var X=8+i*138;var on=(i===stop);var cl='hop'+(on?(isIE?' ie':' on'):'');
    s+='<g class="'+cl+'"><rect x="'+X+'" y="8" width="124" height="54" rx="8"/><text x="'+(X+8)+'" y="28" style="font-weight:700">'+x[0]+'</text><text x="'+(X+8)+'" y="47" class="mu" style="font-size:10.5px">'+esc(x[1])+'</text></g>';
    if(i<4)s+='<path class="ln" d="M'+(X+124)+' 35 H'+(X+138)+'"/>'});
  /* 입력 검사(1번 칸)에서 INPUT_ERROR로 내려가는 분기 */
  s+='<path class="ie-ln" d="M208 62 V84"/>';
  s+='<g class="hop'+(isIE?' ie':'')+'"><rect x="116" y="84" width="220" height="40" rx="8"/><text x="126" y="102" style="font-weight:700">INPUT_ERROR 분기 (판정 null)</text><text x="126" y="117" class="mu" style="font-size:10.5px">종료 코드 3 · 판정 전에 입력 거부</text></g>';
  return '<div class="plate" style="padding:6px 8px">'+s+'</svg></div><p class="cap-line"><span class="explain">설명용 그림</span><span>'+(isIE?'입력 검사 단계에서 규칙 위반이 확인되어 판정하지 않고 INPUT_ERROR(판정 null)로 분기했습니다.':stop<0?'이 케이스는 입력 검사와 allowlist를 모두 통과해 값 비교에서 결과가 정해졌습니다.':'붉은 칸은 이 케이스에서 allowlist 거부로 결과가 갈린 단계입니다.')+'</span></p>';
}
function card(c){
  var items=c.items||[];
  var tbl=items.length?'<div class="scroll"><table class="stack"><thead><tr><th>step</th><th>query</th><th>응답(원문)</th><th>해석값</th><th>사유 코드</th><th>판정</th></tr></thead><tbody>'+items.map(function(i){return '<tr><td><code>'+esc(i.id)+'</code></td><td><code>'+esc(i.query)+'</code></td><td><code>'+esc(i.raw_response===null?'(없음)':i.raw_response)+'</code></td><td>'+esc(i.parsed_value===null?'—':i.parsed_value+' '+(i.unit||''))+'</td><td><code>'+esc(i.reason_code)+'</code></td><td>'+VC.badge(i.verdict,false)+'</td></tr>'}).join('')+'</tbody></table></div>':'';
  var rawBox=c.raw?'<div><h4 style="margin-bottom:6px">거부된 입력 원문</h4><pre>'+esc(c.raw)+'</pre></div>':'';
  var ie=(c.inputErrors||[]).length?'<ul style="margin:0;padding-left:1.1em;font-size:14px;color:var(--ink2)">'+c.inputErrors.map(function(e){return '<li><code>'+esc(e.code)+'</code> — '+esc(e.detail)+' (대상: '+esc(e.input)+')</li>'}).join('')+'</ul>':'';
  var main=items.filter(function(i){return i.limit})[0]||items[items.length-1]||{};
  var flds='';
  if(items.length){
    flds=field('query',main.query,'장비에 보낸 질의. 허용 목록은 *IDN?와 MEAS:VOLT:DC? 두 개뿐입니다.')+
    field('raw_response',main.raw_response,'장비가 돌려준 원문 그대로입니다. 해석은 이 원문에서 별도로 합니다.')+
    field('declared_unit',main.declared_unit,'transcript가 선언한 단위입니다. 응답의 단위와 다르면 UNIT_CONFLICT로 UNKNOWN.')+
    field('parsed_value',main.parsed_value,'Decimal로 해석한 값입니다(mV는 V로 환산). 부동소수점 반올림을 피하려고 Decimal을 썼습니다.')+
    field('limit',limitTxt(main.limit),'비교한 범위입니다. 대괄호는 경계 포함, 소괄호는 경계 제외입니다.')+
    field('reason_code',main.reason_code,KO[main.reason_code]||'')+
    field('verdict',main.verdict,WHY[main.verdict]||'');
  }
  var shaRow='<p style="margin:0;font-size:12.5px;color:var(--ink2);overflow-wrap:anywhere">입력 SHA-256: <code>'+esc(c.sha.transcript.slice(0,16))+'…</code> · Limit SHA-256: <code>'+esc(c.sha.limits.slice(0,16))+'…</code> · 검증기 소스 SHA <code>'+esc(c.codeSha.slice(0,12))+'…</code> · 버전 '+esc(c.version)+'</p>';
  var al=c.verdict==='UNKNOWN'?'<div class="alert unk"><b>UNKNOWN은 FAIL이 아닙니다.</b> 값이 틀렸다고 확인한 것이 아니라 판정할 근거가 부족한 상태입니다.</div>':c.verdict==='INPUT_ERROR'?'<div class="alert" style="border-color:var(--ie);background:var(--ie2)"><b style="color:var(--ie)">INPUT_ERROR는 판정이 아닙니다.</b> 입력이 규칙에 맞지 않아 PASS/FAIL/UNKNOWN을 내기 전에 거부했습니다(판정 값은 null).</div>':c.verdict==='FAIL'?'<div class="alert"><b>FAIL.</b> '+esc(KO[c.code]||'')+'</div>':'<div class="alert ok"><b>PASS.</b> 선언한 Limit 범위 안에서 조건을 충족했습니다. 실제 장비 측정의 정확도를 뜻하지 않습니다.</div>';
  return '<div class="hd"><div class="t"><h3>'+esc(c.title)+'</h3><p><span class="explain" style="margin:0 6px 0 0">합성 입력</span><code>'+esc(c.id)+'</code> · 종료 코드 '+EXIT[c.verdict]+' · '+(c.code?'<code>'+esc(c.code)+'</code>':'사유 코드 없음')+'</p></div>'+VC.badge(c.verdict,true)+'</div>'+
  '<div class="bd">'+al+(c.verdict!=='INPUT_ERROR'?'<div class="cnt"><span class="p">PASS '+c.counts.PASS+'</span><span class="f">FAIL '+c.counts.FAIL+'</span><span class="u">UNKNOWN '+c.counts.UNKNOWN+'</span></div>':'')+
  tbl+ie+rawBox+flow(c)+
  (flds?'<div><h4 style="margin-bottom:8px">Evidence JSON의 필드별 의미</h4>'+flds+'</div>':'')+shaRow+'</div>';
}
VC.explorer({root:'xs',label:'합성 transcript 케이스',cases:cases,groups:{PASS:'PASS 5 · 허용 범위 안',FAIL:'FAIL 6 · 확인된 위반',UNKNOWN:'UNKNOWN 9 · 근거 부족',INPUT_ERROR:'INPUT_ERROR 4 · 입력 거부'},start:'above',key:'s-',tile:function(c){return {head:c.id,sub:c.title}},card:card});
/* 음성 대조군: 저장소 NEGATIVE-CONTROLS.json의 3건만 */
var nr=document.getElementById('neg');
if(nr&&SD.neg){
  nr.innerHTML=SD.neg.map(function(n){var c=cases.filter(function(x){return x.id===n.case})[0];
    return '<div class="cmp miss" style="margin-bottom:12px"><div><h4>오류 주입 구현</h4><p style="margin:0;font-size:14px">'+esc(n.mutation)+'</p><div style="margin-top:8px"><span class="vb" data-v="'+esc(n.mutant_verdict)+'">'+esc(n.mutant_verdict)+'</span></div></div><div><h4>독립 oracle</h4><p style="margin:0;font-size:14px">케이스 <code>'+esc(n.case)+'</code>의 정답은 <b>'+(c?esc(c.verdict):'?')+'</b></p><div style="margin-top:8px"><span class="vb" data-v="'+(c?esc(c.verdict):'UNKNOWN')+'">'+(c?esc(c.verdict):'?')+'</span> <b>'+(n.independent_oracle_rejects?'오류 검출(불일치 거부)':'오류 미검출')+'</b></div></div></div>'}).join('');
}
})();
