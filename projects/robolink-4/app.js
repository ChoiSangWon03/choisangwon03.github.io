/* RoboLink-4 사례 페이지 스크립트. 외부 라이브러리 없음. 데이터는 board.js(window.RL). */
(function(){
'use strict';
var RL=window.RL;if(!RL)return;
var $=function(s,r){return(r||document).querySelector(s)},$$=function(s,r){return[].slice.call((r||document).querySelectorAll(s))};
var NS='http://www.w3.org/2000/svg';
function el(t,a,p){var e=document.createElementNS(NS,t);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
var NI={};RL.nets.forEach(function(n,i){NI[n]=i});
var LAYERS=['F.Cu','In1.Cu','In2.Cu','B.Cu'],LCOL=['#e0524d','#59c76b','#d9c24a','#4d8fe0'];
var SX=11.354,SY=11.355,TX=355-20*SX,TY=130-15*SY; /* 상면 렌더 보정: px=355+(x-20)*11.354, py=130+(y-15)*11.355 */
var HL='#ffd23f';

/* ---------- 구역(개념) ---------- */
var ROLE={J1:'USB-C 리셉터클. 전원과 USB 데이터 입력',U6:'D+/D− ESD 보호',R1:'CC1 풀다운 5.1 kΩ',R2:'CC2 풀다운 5.1 kΩ',Q1:'VBUS 유무를 MCU로 알리는 스위치',R64:'VBUS 분압(상단)',R65:'VBUS 분압(하단)',R66:'VBUS_PRESENT_N 풀업',
F1:'입력 퓨즈(제안 BOM)',U8:'아이디얼 다이오드: 역전류 차단',U7:'전류 제한 스위치. FAULT를 MCU로 전달',R62:'U7 전류 설정 저항',R63:'PWR_FAULT_N 풀업',R69:'U8 상태 신호 풀업',C50:'U8 입력 바이패스',C51:'U8 출력 바이패스',
U2:'5 V → 3.3 V 벅 변환기',L1:'벅 인덕터 1 µH',C1:'벅 입력 커패시터 10 µF 25 V',C2:'벅 출력 커패시터 22 µF 10 V',R60:'MODE 설정',R61:'PG 풀업',C60:'소프트스타트 47 nF',TP1:'테스트 포인트 +5V',TP2:'테스트 포인트 +3V3',
U1:'STM32L496RGT6 (LQFP-64)',Y1:'12 MHz 크리스털',FB1:'아날로그 전원(VDDA) 페라이트',JP1:'BOOT0 선택 (OPEN = 플래시 부팅)',SW1:'리셋 스위치',TP4:'테스트 포인트 NRST',
U3:'CAN 트랜시버 (3.3 V)',U4:'CAN 트랜시버 (3.3 V)',D2:'CAN 라인 TVS',D3:'CAN 라인 TVS',R31:'120 Ω 종단 저항',R32:'120 Ω 종단 저항',JP2:'CAN1 종단 점퍼 (기본 OPEN)',JP3:'CAN2 종단 점퍼 (기본 OPEN)',J2:'CAN1 단자 GND-L-H',J3:'CAN2 단자 GND-L-H',R21:'STB 라인 10 kΩ',R22:'STB 라인 10 kΩ',
U5:'RS-485 트랜시버',D4:'RS-485 라인 보호',J4:'RS-485 단자 GND-A-B',JP4:'종단 점퍼 (기본 OPEN)',JP5:'바이어스+ 점퍼 (기본 OPEN)',JP6:'바이어스− 점퍼 (기본 OPEN)',R41:'120 Ω 종단 저항',R42:'330 Ω 바이어스',R43:'330 Ω 바이어스',R40:'DE 라인 10 kΩ',
J5:'SWD 디버그 (3.3 V, VTREF만)',J6:'UART 디버그 GND-TX-RX (3.3 V)',D1:'전원 LED(초록)',D5:'상태 LED(초록)',Q2:'전원 LED 구동',R3:'LED 저항 2.2 kΩ'};
var ZONES=[
{id:'usb',n:'USB-C 입력',core:['J1','U6'],show:['J1','U6','R1','R2','Q1','R64','R65','R66'],nets:['VBUS_RAW','CC1','CC2','USB_DP','USB_DM','VBUS_GATE','VBUS_PRESENT_N'],
 d:'보드의 유일한 전원 입구입니다. VBUS는 퓨즈로, D+/D−는 ESD 보호를 거쳐 MCU의 PA12/PA11로 갑니다. CC1/CC2의 5.1 kΩ 풀다운이 있어 USB 전원 쪽에서 장치로 인식됩니다. VBUS를 분압해 Q1을 구동하면 VBUS_PRESENT_N이 MCU PA9(핀 42)로 전달됩니다.'},
{id:'protect',n:'입력 보호 · 전원 경로',core:['F1','U8','U7'],show:['F1','U8','U7','R62','R63','R69','C50','C51'],nets:['VBUS_RAW','VBUS_FUSED','VBUS_BLOCKED','DIODE_STATUS_N','PWR_FAULT_N'],
 d:'퓨즈(F1) → 아이디얼 다이오드(U8, 역전류 차단) → 전류 제한 스위치(U7)를 차례로 거쳐 +5V가 됩니다. U7의 FAULT는 MCU PC5(핀 25)로 전달됩니다. U7은 고정 과전류 보호이며 USB가 허가한 전류를 강제하는 장치가 아닙니다.'},
{id:'buck',n:'5 V → 3.3 V 벅',core:['U2','L1','C1','C2'],show:['U2','L1','C1','C2','R60','R61','C60','TP1','TP2'],nets:['+5V','BUCK_SW','+3V3','BUCK_MODE','BUCK_PG','BUCK_SS'],
 d:'TPS62902 벅 변환기가 +5V를 +3V3로 내립니다. 입력 루프(C1→U2 VIN, SW→L1)를 짧게 만든 것이 기록 02의 핵심입니다. 이 3.3 V가 MCU, CAN 두 채널, RS-485에 모두 들어갑니다.'},
{id:'mcu',n:'MCU · 클록',core:['U1','Y1'],show:['U1','Y1','FB1','JP1','SW1','TP4'],nets:['HSE_IN','HSE_OUT','NRST','BOOT0','VDDA'],
 d:'STM32L496RGT6가 CAN 2채널, RS-485 제어, 디버그, LED를 관리합니다. 64핀 중 신호 25, 전원 11, 미사용 28입니다(아래 핀 표). 12 MHz 크리스털과 BOOT0 점퍼, 리셋 스위치가 주변에 있습니다.'},
{id:'can1',n:'CAN 1',core:['U3','D2','J2','JP2'],show:['U3','D2','J2','JP2','R31','R21'],nets:['CAN1_TX','CAN1_RX','CAN1_STB','CAN1_H','CAN1_L','CAN1_TERM'],
 d:'MCU PB9/PB8 → 트랜시버 U3 → CAN1_H/L → TVS(D2) → 단자 J2. 종단 저항(120 Ω)은 점퍼 JP2를 닫아야 연결되며 기본은 OPEN입니다. STB 핀은 MCU PC0가 제어합니다.'},
{id:'can2',n:'CAN 2',core:['U4','D3','J3','JP3'],show:['U4','D3','J3','JP3','R32','R22'],nets:['CAN2_TX','CAN2_RX','CAN2_STB','CAN2_H','CAN2_L','CAN2_TERM'],
 d:'CAN 1과 같은 구성의 독립 채널입니다. MCU PB13/PB12 → U4 → CAN2_H/L → TVS(D3) → 단자 J3. STB는 MCU PC1이 제어합니다.'},
{id:'rs485',n:'RS-485',core:['U5','D4','J4','JP4'],show:['U5','D4','J4','JP4','JP5','JP6','R41','R42','R43','R40'],nets:['RS485_TX','RS485_RX','RS485_DIR','RS485_RE_N','RS485_A','RS485_B','RS485_TERM','BIAS_UP','BIAS_DN'],
 d:'MCU PA2/PA3의 UART가 U5(THVD1450)로 연결됩니다. 송신 허가(DE)는 PA1, 수신 허가(~RE)는 PC3이 따로 제어합니다. 종단(120 Ω)과 바이어스(330 Ω ×2)는 각각 점퍼를 닫아야 연결됩니다.'},
{id:'dbg',n:'디버그 · LED',core:['J5','J6','D1','D5'],show:['J5','J6','D1','D5','Q2','R3'],nets:['SWDIO','SWCLK','SWO','UART_TX','UART_RX','LED_STATUS','PWR_LED_EN'],
 d:'SWD 커넥터(J5), UART 커넥터(J6), 전원·상태 LED입니다. 두 커넥터 모두 3.3 V 전용으로, 5 V를 연결하면 안 됩니다.'}
];
var ZID={};ZONES.forEach(function(z){ZID[z.id]=z});

function bboxRefs(refs,pad){var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;refs.forEach(function(r){var p=RL.parts[r];if(!p)return;p.pads.forEach(function(a){x0=Math.min(x0,a[1]-a[3]/2);x1=Math.max(x1,a[1]+a[3]/2);y0=Math.min(y0,a[2]-a[4]/2);y1=Math.max(y1,a[2]+a[4]/2)})});return{x0:x0-pad,y0:y0-pad,x1:x1+pad,y1:y1+pad}}
function netsOf(names){var o={};names.forEach(function(n){if(NI[n]!=null)o[NI[n]]=1});return o}
function bomv(r){var b=RL.bom[r];return b?b.v:''}

/* ---------- 뷰어 ---------- */
function Viewer(root,cfg){
 var st=$('.vstage',root),zoomBox=$('.vzoom',root),img=$('img.vbg',root),svg=$('svg.vsvg',root),note=$('.vnote',root);
 var S={mode:cfg.mode||'top',lay:[1,1,1,1],hl:null,zone:null,ring:null};
 var IMG={top:'media/pcb-top.jpg',bot:'media/pcb-bottom.jpg',iso:'media/pcb-isometric.jpg'};
 var ALT={top:'KiCad 3D 렌더: 기판 윗면',bot:'KiCad 3D 렌더: 기판 아랫면',iso:'KiCad 3D 렌더: 사선 시점'};
 var NOTES={top:'KiCad 3D 렌더(실물 사진 아님) 위에 설계 파일에서 읽은 좌표를 겹쳐 그렸습니다.',bot:'아랫면 렌더입니다. 좌표 겹침은 윗면과 구조도에서만 제공합니다.',iso:'사선 시점 렌더입니다. 좌표 겹침은 윗면과 구조도에서만 제공합니다.',layers:'구조도: KiCad PCB 파일의 배선·비아·패드를 층별로 다시 그렸습니다(구리 면은 생략).'};
 function draw(){
  svg.innerHTML='';var m=S.mode,lay=m==='layers';
  st.classList.toggle('lay',lay);
  if(lay){img.style.visibility='hidden'}else{img.style.visibility='';var s=IMG[m];if(img.getAttribute('src')!==s){img.setAttribute('src',s)}img.alt=ALT[m]}
  note.textContent=NOTES[m]+(S.hl?' (강조: 노란색'+(lay?'':', 내층 배선은 점선')+')':'');
  var hasHL=S.hl&&S.hl.nets;
  if(m==='bot'||m==='iso'){return}
  var g=el('g',{transform:'matrix('+SX+' 0 0 '+SY+' '+TX+' '+TY+')'},svg);
  if(lay){
   var o=RL.outline;el('rect',{x:o[0],y:o[1],width:o[2]-o[0],height:o[3]-o[1],fill:'#0a1713',stroke:'#2f6a5a','stroke-width':.25},g);
   [3,2,1,0].forEach(function(L){if(!S.lay[L])return;drawSegs(g,L,hasHL?.2:.9,false)});
   if(hasHL)[3,2,1,0].forEach(function(L){if(S.lay[L])drawSegs(g,L,1,true)});
   drawVias(g,hasHL?.25:.9,false);if(hasHL)drawVias(g,1,true);
   drawPads(g,hasHL?.28:.85,false);if(hasHL)drawPads(g,1,true);
  }else if(hasHL){
   [1,2,0,3].forEach(function(L){drawSegs(g,L,.85,true)});drawVias(g,.9,true);drawPads(g,.9,true);
  }
  if(S.ring){var b=bboxRefs(S.ring,.4);el('rect',{x:b.x0,y:b.y0,width:b.x1-b.x0,height:b.y1-b.y0,fill:'none',stroke:HL,'stroke-width':.3},g)}
  if(cfg.zones){var hg=el('g',{},g);ZONES.forEach(function(z){var b=bboxRefs(z.core,1.4);
    var a=el('g',{'class':'hot'+(S.zone===z.id?' on':''),tabindex:0,role:'button','aria-label':z.n+' 구역 선택','data-z':z.id},hg);
    el('rect',{x:b.x0,y:b.y0,width:b.x1-b.x0,height:b.y1-b.y0,rx:.6},a);
    var t=el('text',{x:b.x0+.4,y:b.y0-.5},a);t.textContent=z.n;
    a.addEventListener('click',function(){cfg.onZone&&cfg.onZone(z.id)});
    a.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();cfg.onZone&&cfg.onZone(z.id)}});
  })}
 }
 function drawSegs(g,L,op,only){
  var by={};RL.segs.forEach(function(s){if(s[5]!==L)return;var on=S.hl&&S.hl.nets&&S.hl.nets[s[6]];if(only&&!on)return;if(!only&&S.hl&&S.hl.nets&&on)return;
   var k=s[4];(by[k]=by[k]||[]).push('M'+s[0]+' '+s[1]+'L'+s[2]+' '+s[3])});
  Object.keys(by).forEach(function(w){var a={d:by[w].join(''),fill:'none',stroke:only?HL:LCOL[L],'stroke-width':only?Math.max(+w,.28):w,'stroke-linecap':'round',opacity:op};if(only&&L>0&&L<3)a['stroke-dasharray']='.9 .5';el('path',a,g)})}
 function drawVias(g,op,only){RL.vias.forEach(function(v){var on=S.hl&&S.hl.nets&&S.hl.nets[v[3]];if(only?!on:(S.hl&&S.hl.nets&&on))return;el('circle',{cx:v[0],cy:v[1],r:v[2]/2,fill:only?HL:'#c9b25a',opacity:op},g)})}
 function drawPads(g,op,only){Object.keys(RL.parts).forEach(function(r){var p=RL.parts[r];p.pads.forEach(function(a){var on=S.hl&&S.hl.nets&&S.hl.nets[a[7]];if(only?!on:(S.hl&&S.hl.nets&&on))return;
  var col=only?HL:(a[8]?'#d6c27a':(p.side==='B.Cu'?LCOL[3]:LCOL[0]));
  if(a[5]==='circle')el('circle',{cx:a[1],cy:a[2],r:a[3]/2,fill:col,opacity:op},g);else el('rect',{x:a[1]-a[3]/2,y:a[2]-a[4]/2,width:a[3],height:a[4],rx:a[5]==='rect'?0:Math.min(a[3],a[4])*(a[5]==='oval'?.5:.25),fill:col,opacity:op},g)})})}
 var api={
  mode:function(m){S.mode=m;if(m!=='top')this.reset();draw();$$('[data-mode]',root).forEach(function(b){b.setAttribute('aria-pressed',b.dataset.mode===m)});$$('.vlay',root).forEach(function(b){b.hidden=m!=='layers'})},
  highlight:function(names,ring){S.hl=names&&names.length?{nets:netsOf(names)}:null;S.ring=ring||null;draw()},
  zone:function(id){S.zone=id;var z=ZID[id];draw();if(cfg.zoom&&z&&(S.mode==='top'||S.mode==='layers')){var b=bboxRefs(z.core,3);var px0=TX+b.x0*SX,px1=TX+b.x1*SX,py0=TY+b.y0*SY,py1=TY+b.y1*SY;
    var k=Math.min(2.2,1800/(px1-px0),1123/(py1-py0));var cx=(px0+px1)/2,cy=(py0+py1)/2;var tx=Math.min(0,Math.max(1800-1800*k,900-cx*k)),ty=Math.min(0,Math.max(1123-1123*k,561-cy*k));
    zoomBox.style.transform='translate('+(tx/1800*100)+'%,'+(ty/1123*100)+'%) scale('+k+')'}},
  reset:function(){S.zone=null;zoomBox.style.transform='';draw()},
  layer:function(i,on){S.lay[i]=on?1:0;draw()}
 };
 $$('[data-mode]',root).forEach(function(b){b.addEventListener('click',function(){api.mode(b.dataset.mode)})});
 $$('[data-layer]',root).forEach(function(b){b.addEventListener('click',function(){var on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);api.layer(+b.dataset.layer,on)})});
 api.mode(S.mode);return api;
}

/* ---------- 1. 보드 탐색기 ---------- */
(function(){
 var root=$('#v-main');if(!root)return;var info=$('#zinfo');
 var v=Viewer(root,{zones:true,zoom:true,mode:'top',onZone:function(id){pick(id)}});
 function pick(id){var z=ZID[id];if(!z)return;v.zone(id);v.highlight(z.nets);
  $$('.vitems button',root).forEach(function(b){b.setAttribute('aria-pressed',b.dataset.z===id)});
  var rows=z.show.map(function(r){var b=RL.bom[r]||{};return '<tr data-r="'+r+'"><td class="mono">'+r+'</td><td>'+esc(b.v||'')+'</td><td>'+esc(ROLE[r]||'')+'</td></tr>'}).join('');
  var nets=z.nets.filter(function(n){return RL.nl[n]}).map(function(n){return '<li><code>'+esc(n)+'</code> '+esc(RL.nl[n].map(function(p){return p.replace(/:.*/,'')}).join(' · '))+'</li>'}).join('');
  info.innerHTML='<div><h3>'+esc(z.n)+' <i class="ev cn">설명용 그림</i></h3><p>'+esc(z.d)+'</p><p class="small">구역 경계는 부품의 연결 관계로 묶은 설명용 구분입니다. 연결(net)은 <i class="ev cj">시뮬레이션</i>입니다.</p></div><div><div class="scroll"><table><thead><tr><th>부품</th><th>값</th><th>역할</th></tr></thead><tbody>'+rows+'</tbody></table></div><h4 style="margin-top:12px">강조한 net과 연결된 핀</h4><ul class="nets">'+nets+'</ul></div>';
  $$('tbody tr',info).forEach(function(tr){tr.style.cursor='pointer';tr.addEventListener('click',function(){v.highlight(z.nets,[tr.dataset.r])})});
 }
 var items=$('.vitems',root);items.innerHTML=ZONES.map(function(z,i){return '<button type="button" data-z="'+z.id+'" aria-pressed="false"><b>'+(i+1)+'</b>'+z.n+'</button>'}).join('');
 $$('button',items).forEach(function(b){b.addEventListener('click',function(){pick(b.dataset.z)})});
 $('[data-act=reset]',root).addEventListener('click',function(){v.reset();v.highlight(null);info.innerHTML='<p class="mute">위 구역 버튼이나 보드 위의 점선 영역을 선택하세요.</p>';$$('.vitems button',root).forEach(function(b){b.setAttribute('aria-pressed','false')})});
 info.innerHTML='<p class="mute">위 구역 버튼이나 보드 위의 점선 영역을 선택하세요.</p>';
})();

/* ---------- 2. 전원 경로 ---------- */
(function(){
 var root=$('#v-pow');if(!root)return;var v=Viewer(root,{mode:'layers'});
 var T=[
 {t:'USB-C VBUS 입력',nets:['VBUS_RAW'],ring:['J1','U6','F1'],d:'J1의 VBUS 핀 4개(A4·A9·B4·B9)가 한 net으로 모여 퓨즈 F1, ESD 보호 U6, 바이패스 C3, 분압 R64로 갑니다.',lim:'USB가 실제로 허가하는 전류와 이 보드의 부하 예산은 별개입니다. 설계 기준은 500 mA이지만 규격 적합성 확인이 다음 과제입니다(compliance_verified = false).'},
 {t:'F1 퓨즈',nets:['VBUS_FUSED'],ring:['F1','C50'],d:'F1(0.75 A hold, 제안 BOM)을 지나면 VBUS_FUSED입니다. 이 net은 아이디얼 다이오드 U8의 입력과 C50에만 연결됩니다.',lim:'퓨즈 정격은 제안 단계의 값이며 확정된 BOM이 아닙니다.'},
 {t:'U8 아이디얼 다이오드',nets:['VBUS_BLOCKED','DIODE_STATUS_N'],ring:['U8','C51'],d:'LM66100은 출력이 입력보다 높아질 때(역전류) 경로를 막습니다. 출력(VBUS_BLOCKED)은 U8의 CE 핀에도 연결되어 있고, 상태 핀 ST는 R69로 풀업만 되어 있어 관찰용입니다.',lim:'ST 신호(DIODE_STATUS_N)는 MCU에 연결되지 않은 수동 관찰 핀입니다.'},
 {t:'U7 전류 제한 스위치',nets:['+5V','PWR_FAULT_N'],ring:['U7','TP1'],d:'TPS2553이 VBUS_BLOCKED를 받아 +5V를 만듭니다. 전류 설정은 R62(61.9 kΩ), 이상이 생기면 FAULT가 MCU PC5(핀 25)로 전달됩니다. +5V는 U2의 입력(VIN)과 EN에 연결됩니다.',lim:'고정 과전류 보호이며 USB가 허가한 100/500 mA를 강제하는 장치가 아닙니다.'},
 {t:'U2 벅 변환기 + L1',nets:['BUCK_SW','+3V3','BUCK_MODE','BUCK_PG','BUCK_SS'],ring:['U2','L1','C1','C2'],d:'TPS62902가 +5V를 +3V3로 내립니다. SW 노드(BUCK_SW)에서 L1(1 µH)을 거쳐 C2로 출력됩니다. MODE는 R60(26.1 kΩ), PG는 R61(100 kΩ) 풀업, 소프트스타트는 C60(47 nF)입니다.',lim:'후보 부품이며 검증된 것이 아닙니다. C1·C2의 DC 바이어스 후 실제 용량은 알 수 없음(UNKNOWN)입니다.'},
 {t:'+3V3 분배',nets:['+3V3','VDDA'],ring:['U1','U3','U4','U5'],d:'+3V3가 MCU(VDD 5핀, VDDUSB, VBAT), CAN 트랜시버 2개, RS-485 트랜시버로 갑니다. 이 보드에서 +3V3는 내층 In2.Cu의 구리 면으로도 깔려 있고, 아날로그 전원 VDDA는 페라이트 FB1을 거칩니다.',lim:'리플, 부하 과도 응답, 전압 강하는 계산도 측정도 하지 않았습니다.'}];
 var tab=$('.steps',root),out=$('#powinfo'),cur=0;
 tab.innerHTML=T.map(function(s,i){return '<button type="button" aria-pressed="false" data-i="'+i+'"><b>'+(i+1)+'</b>'+s.t+'</button>'}).join('');
 function go(i){cur=Math.max(0,Math.min(T.length-1,i));var s=T[cur];$$('button',tab).forEach(function(b){b.setAttribute('aria-pressed',+b.dataset.i===cur)});
  v.highlight(s.nets,s.ring);
  var pins=s.nets.filter(function(n){return RL.nl[n]}).map(function(n){return '<li><code>'+esc(n)+'</code> '+esc(RL.nl[n].join(' · '))+'</li>'}).join('');
  out.innerHTML='<div><h3>'+(cur+1)+'. '+esc(s.t)+' <i class="ev cj">시뮬레이션</i></h3><p>'+esc(s.d)+'</p><p class="small"><b>다음 과제</b> '+esc(s.lim)+'</p></div><div><h4>net과 연결된 핀 (netlist)</h4><ul class="nets">'+pins+'</ul></div>';
  $('#powcnt').textContent=(cur+1)+' / '+T.length}
 $$('button',tab).forEach(function(b){b.addEventListener('click',function(){go(+b.dataset.i)})});
 $('[data-act=prev]',root).addEventListener('click',function(){go(cur-1)});$('[data-act=next]',root).addEventListener('click',function(){go(cur+1)});
 go(0);
})();

/* ---------- 3. 신호 경로 ---------- */
(function(){
 var root=$('#v-sig');if(!root)return;var v=Viewer(root,{mode:'layers'});
 var S=[
 {t:'USB 데이터',nets:['USB_DP','USB_DM','CC1','CC2'],path:'J1 (D+: A6/B6, D−: A7/B7) → U6 ESD 보호 → MCU PA12(핀 45) / PA11(핀 44)',note:'D+/D−의 일부 배선이 내층 In2.Cu를 지납니다. 이 경로의 신호 무결성과 EMI는 다음에 확인할 것입니다.'},
 {t:'CAN 1',nets:['CAN1_TX','CAN1_RX','CAN1_STB','CAN1_H','CAN1_L','CAN1_TERM'],path:'MCU PB9(62) TX / PB8(61) RX → U3 → CAN1_H/L → D2 TVS → J2.  STB: PC0(8).  종단: R31 120 Ω + JP2',note:'종단 점퍼는 기본 OPEN입니다. 버스의 끝 노드일 때만 닫습니다.'},
 {t:'CAN 2',nets:['CAN2_TX','CAN2_RX','CAN2_STB','CAN2_H','CAN2_L','CAN2_TERM'],path:'MCU PB13(34) TX / PB12(33) RX → U4 → CAN2_H/L → D3 TVS → J3.  STB: PC1(9).  종단: R32 120 Ω + JP3',note:'CAN 1과 독립된 채널입니다.'},
 {t:'RS-485',nets:['RS485_TX','RS485_RX','RS485_DIR','RS485_RE_N','RS485_A','RS485_B','RS485_TERM','BIAS_UP','BIAS_DN'],path:'MCU PA2(16) TX → U5 DI, U5 RO → PA3(17) RX.  DE ← PA1(15),  ~RE ← PC3(11) → A/B → D4 → J4',note:'종단(R41 120 Ω + JP4)과 바이어스(R42/R43 330 Ω + JP5/JP6)는 모두 기본 OPEN입니다.'},
 {t:'디버그 · 부트',nets:['SWDIO','SWCLK','SWO','NRST','BOOT0','UART_TX','UART_RX'],path:'J5: SWDIO PA13(46), SWCLK PA14(49), SWO PB3(55).  J6: UART TX PB10(29), RX PB11(30).  BOOT0 PH3(60) ← JP1',note:'J5/J6는 3.3 V 전용입니다.'},
 {t:'12 MHz 클록',nets:['HSE_IN','HSE_OUT'],path:'Y1 12 MHz → MCU PH0(5) HSE_IN / PH1(6) HSE_OUT',note:'부하 커패시터 C24 등은 시트 02에 있습니다.'}];
 var tab=$('.steps',root),out=$('#siginfo');
 tab.innerHTML=S.map(function(s,i){return '<button type="button" aria-pressed="false" data-i="'+i+'">'+s.t+'</button>'}).join('');
 function go(i){var s=S[i];$$('button',tab).forEach(function(b){b.setAttribute('aria-pressed',+b.dataset.i===i)});v.highlight(s.nets);
  var pins=s.nets.filter(function(n){return RL.nl[n]}).map(function(n){return '<li><code>'+esc(n)+'</code> '+esc(RL.nl[n].join(' · '))+'</li>'}).join('');
  out.innerHTML='<div><h3>'+esc(s.t)+' <i class="ev cj">시뮬레이션</i></h3><p class="mono" style="font-size:13.5px;line-height:1.7">'+esc(s.path)+'</p><p class="small">'+esc(s.note)+'</p></div><div><h4>net과 연결된 핀 (netlist)</h4><ul class="nets">'+pins+'</ul></div>'}
 $$('button',tab).forEach(function(b){b.addEventListener('click',function(){go(+b.dataset.i)})});go(1);
})();

/* ---------- 4. 회로도 ---------- */
(function(){
 var root=$('#sch');if(!root)return;
 var SH=[['01-Power-USB','01 전원 · USB'],['02-STM32-Core','02 MCU 코어'],['03-Dual-CAN','03 CAN 2채널'],['04-RS485','04 RS-485'],['05-Debug-UART-LED','05 디버그 · LED']];
 var W=594.0044,H=419.989,cur=0,mark=null;
 var tabs=$('.steps',root),img=$('img',root),ov=$('svg',root),box=$('.sch-in',root),sel=$('select',root),zr=$('input[type=range]',root),stage=$('.sch-stage',root),zv=$('#zv');
 tabs.innerHTML=SH.map(function(s,i){return '<button type="button" aria-pressed="false" data-i="'+i+'">'+s[1]+'</button>'}).join('');
 function setSheet(i){cur=i;mark=null;$$('button',tabs).forEach(function(b){b.setAttribute('aria-pressed',+b.dataset.i===i)});
  img.src='media/schematics/RoboLink-4-'+SH[i][0]+'.svg';img.alt=SH[i][1]+' 회로도 (KiCad 출력)';
  var L=RL.sheets[SH[i][0]];sel.innerHTML='<option value="">부품 위치 표시…</option>'+L.map(function(p){return '<option value="'+p[0]+'">'+p[0]+(RL.bom[p[0]]?' · '+esc(RL.bom[p[0]].v):'')+'</option>'}).join('');draw()}
 function draw(){ov.innerHTML='';if(!mark)return;var p=RL.sheets[SH[cur][0]].filter(function(q){return q[0]===mark})[0];if(!p)return;
  el('circle',{cx:p[1],cy:p[2],r:7,fill:'none',stroke:'#e0245e','stroke-width':1.4},ov);el('circle',{cx:p[1],cy:p[2],r:1.4,fill:'#e0245e'},ov);var t=el('text',{x:p[1]+8,y:p[2]-6,fill:'#e0245e','font-size':8,'font-weight':700,'font-family':'monospace'},ov);t.textContent=p[0];
  var cx=p[1]/W*box.clientWidth,cy=p[2]/H*box.clientHeight;stage.scrollTo({left:Math.max(0,cx-stage.clientWidth/2),top:Math.max(0,cy-stage.clientHeight/2)})}
 sel.addEventListener('change',function(){mark=sel.value||null;draw()});
 zr.addEventListener('input',function(){box.style.width=zr.value+'%';zv.textContent=zr.value+'%';draw()});
 $$('button',tabs).forEach(function(b){b.addEventListener('click',function(){setSheet(+b.dataset.i)})});
 $$('[data-jump]',root).forEach(function(b){b.addEventListener('click',function(){var s=b.dataset.jump.split(':');setSheet(+s[0]);sel.value=s[1];mark=s[1];zr.value=220;box.style.width='220%';zv.textContent='220%';setTimeout(draw,60)})});
 setSheet(0);
})();

/* ---------- 6. rl_power 상태 재구현 ---------- */
(function(){
 var root=$('#fsm');if(!root)return;
 var ST=['DISCONNECTED','ATTACHED_UNCONFIGURED','CONFIGURED_LOW','CONFIGURED_HIGH','SUSPENDED','RESUMING','FAULT'];
 var P;
 function safe(){P.out={can1_stb:1,can2_stb:1,de:0,re_n:1,pled:0,sled:0}}
 function init(ma){P={state:'DISCONNECTED',attached:0,configured:0,fault:0,ma:(ma>=2&&ma<=500&&ma%2===0)?ma:0};safe()}
 function auth(){return P.state==='CONFIGURED_HIGH'&&P.configured&&P.attached&&!P.fault}
 function step(e,cfg){
  if(e==='POWER_FAULT'){P.state='FAULT';P.configured=0;safe();return 1}
  if(e==='DISCONNECT'||e==='BROWNOUT'||e==='BUS_RESET'||e==='DECONFIGURE'){if(e==='DISCONNECT')P.attached=0;P.configured=0;if(P.state!=='FAULT')P.state=P.attached?'ATTACHED_UNCONFIGURED':'DISCONNECTED';safe();return 1}
  if(P.state==='FAULT'){if(e!=='MANUAL_CLEAR'||P.fault)return 0;P.state=P.attached?'ATTACHED_UNCONFIGURED':'DISCONNECTED';safe();return 1}
  var s=P.state;
  if(e==='ATTACH'&&s==='DISCONNECTED'){P.attached=1;P.state='ATTACHED_UNCONFIGURED';safe();return 1}
  if(e==='CONFIGURE'&&P.attached&&s!=='SUSPENDED'&&s!=='RESUMING'){if(cfg!==1||!P.ma){P.configured=0;P.state='ATTACHED_UNCONFIGURED';safe();return 0}P.configured=1;P.state='CONFIGURED_LOW';safe();return 1}
  if(e==='REQUEST_HIGH'&&s==='CONFIGURED_LOW'&&P.configured&&P.ma>=400){P.state='CONFIGURED_HIGH';return 1}
  if(e==='SUSPEND'&&P.attached&&s!=='RESUMING'&&s!=='SUSPENDED'){P.configured=0;P.state='SUSPENDED';safe();return 1}
  if(e==='RESUME'&&s==='SUSPENDED'){P.state='RESUMING';safe();return 1}
  if(e==='REVALIDATE'&&s==='RESUMING'){P.configured=(cfg===1&&P.ma!==0)?1:0;P.state=P.configured?'CONFIGURED_LOW':'ATTACHED_UNCONFIGURED';safe();return P.configured}
  P.configured=0;P.state=P.attached?'ATTACHED_UNCONFIGURED':'DISCONNECTED';safe();return 0}
 function faultLevel(a){P.fault=a?1:0;if(a)step('POWER_FAULT',0)}
 function can(ch,en){if(ch<1||ch>2||(en&&!auth()))return 0;P.out[ch===1?'can1_stb':'can2_stb']=en?0:1;return 1}
 function rs(rx,tx){if((rx||tx)&&!auth())return 0;P.out.re_n=rx?0:1;P.out.de=tx?1:0;return 1}
 function leds(p,s){if((p||s)&&!auth())return 0;P.out.pled=p?1:0;P.out.sled=s?1:0;return 1}
 var log=$('.fsm-log',root),outs=$('.outs',root),svg=$('svg',root);
 var NODE={DISCONNECTED:[0,128],ATTACHED_UNCONFIGURED:[190,128],CONFIGURED_LOW:[380,128],CONFIGURED_HIGH:[570,128],SUSPENDED:[380,20],RESUMING:[190,20],FAULT:[380,236]};
 var nodes={};
 function build(){ST.forEach(function(s){var p=NODE[s],g=el('g',{'class':'st'+(s==='FAULT'?' flt':'')},svg);el('rect',{x:p[0],y:p[1],width:130,height:44,rx:7},g);
  if(s==='ATTACHED_UNCONFIGURED'){var t=el('text',{x:p[0]+65,y:p[1]+19},g);t.textContent='ATTACHED_';var t2=el('text',{x:p[0]+65,y:p[1]+33},g);t2.textContent='UNCONFIGURED'}
  else{var t3=el('text',{x:p[0]+65,y:p[1]+26},g);t3.textContent=s}nodes[s]=g});
  [['M130 150H190','ATTACH',160,118],['M320 150H380','CONFIGURE',350,118],['M510 150H570','REQUEST_HIGH',540,118],['M445 128V64','SUSPEND',452,100],['M380 42H320','RESUME',350,14],['M300 64L385 130','REVALIDATE',298,98],['M445 172V236','POWER_FAULT',452,208],['M380 262L270 172','MANUAL_CLEAR',250,232],['M190 166H130','DISCONNECT',160,188],['M640 128L510 52','SUSPEND',590,86]].forEach(function(e){el('path',{d:e[0],'class':'ed'},svg);var t=el('text',{x:e[2],y:e[3],'class':'el','text-anchor':'middle'},svg);t.textContent=e[1]})}
 var defs=el('defs',{},svg);var mk=el('marker',{id:'ah',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto-start-reverse'},defs);el('path',{d:'M0 0L10 5L0 10z',fill:'#6a9a9c'},mk);
 build();
 function view(msg){ST.forEach(function(s){nodes[s].classList.toggle('on',P.state===s)});
  var o=P.out,n={'CAN1_STB':o.can1_stb,'CAN2_STB':o.can2_stb,'RS485_DE':o.de,'RS485_RE_N':o.re_n,'전원 LED':o.pled,'상태 LED':o.sled};
  outs.innerHTML=Object.keys(n).map(function(k){var safeLvl=(k==='CAN1_STB'||k==='CAN2_STB'||k==='RS485_RE_N')?1:0;return '<span class="'+(n[k]!==safeLvl?'hi':'')+'">'+k+' = '+(typeof n[k]==='number'&&/LED/.test(k)?(n[k]?'ON':'OFF'):(n[k]?'H':'L'))+'</span>'}).join('')+'<span class="'+(auth()?'hi':'')+'">출력 허가(authorized) = '+(auth()?'참':'거짓')+'</span><span>descriptor = '+(P.ma||'무효')+' mA</span>';
  if(msg)log.textContent=msg}
 var cfgs=1;
 function ev(e){var r=step(e,cfgs);view('rl_step('+e+') → '+(r?'true':'false')+' · 상태 '+P.state)}
 $$('[data-ev]',root).forEach(function(b){b.addEventListener('click',function(){ev(b.dataset.ev)})});
 $$('[data-do]',root).forEach(function(b){b.addEventListener('click',function(){var k=b.dataset.do,r;
  if(k==='can1')r=can(1,1);if(k==='can2')r=can(2,1);if(k==='rs')r=rs(1,1);if(k==='led')r=leds(1,1);if(k==='off'){can(1,0);can(2,0);rs(0,0);leds(0,0);r=1}
  view((k==='off'?'모든 출력 끄기':'출력 켜기 시도('+k+')')+' → '+(r?'허용':'거부(허가되지 않은 상태)'))})});
 var ma=$('#fsm-ma'),fl=$('#fsm-fault');
 function reset(){init(+ma.value);fl.checked=false;view('초기화: rl_init(descriptor = '+(+ma.value)+' mA). 모든 출력은 안전 상태입니다.')}
 ma.addEventListener('change',reset);$('[data-act=reset]',root).addEventListener('click',reset);
 fl.addEventListener('change',function(){faultLevel(fl.checked);view('FAULT 핀 '+(fl.checked?'asserted → POWER_FAULT':'해제')+' · 상태 '+P.state)});
 $('[data-act=demo]',root).addEventListener('click',function(){reset();var a=[];['ATTACH','CONFIGURE','REQUEST_HIGH'].forEach(function(e){a.push(e+':'+(step(e,1)?'ok':'거부'))});var c=can(1,1);view('시나리오 ATTACH → CONFIGURE → REQUEST_HIGH → CAN1 켜기: '+a.join(', ')+', CAN1:'+(c?'허용':'거부')+' · 최종 상태 '+P.state)});
 reset();
})();

/* 인쇄: 접힌 항목 펼치기 */
var _o=[];addEventListener('beforeprint',function(){_o=$$('details').filter(function(d){return!d.open});_o.forEach(function(d){d.open=true})});addEventListener('afterprint',function(){_o.forEach(function(d){d.open=false});_o=[]});
var pb=$('#printBtn');if(pb)pb.addEventListener('click',function(){print()});
})();
