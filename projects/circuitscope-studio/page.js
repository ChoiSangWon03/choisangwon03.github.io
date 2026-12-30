/* CircuitScope 페이지: 설정 → 파형 설명용 계산기(PWM, UART)와 검증 기록 보드. 계산식은 저장소 문서의 공식이며 원본 소스를 복사하지 않았습니다. */
(function(){
'use strict';
var D=document,esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
function $(i){return D.getElementById(i)}
function fmtHz(f){return f>=1e6?(f/1e6).toPrecision(6).replace(/(\.\d*?[1-9])0+(?=e|$)|\.0+(?=e|$)/g,'$1')+' MHz':f>=1e3?(f/1e3).toPrecision(6).replace(/(\.\d*?[1-9])0+(?=e|$)|\.0+(?=e|$)/g,'$1')+' kHz':f.toPrecision(6).replace(/(\.\d*?[1-9])0+(?=e|$)|\.0+(?=e|$)/g,'$1')+' Hz'}
function num(id){var v=$(id).value.trim();return v===''?NaN:Number(v)}
/* ---- PWM ---- */
function pwm(){
  var F=16e6,psc=num('psc'),arr=num('arr'),ccr=num('ccr'),err=[];
  if(!Number.isInteger(psc)||psc<0||psc>65535)err.push('PSC: 0–65535 정수만 허용');
  if(!Number.isInteger(arr)||arr<1||arr>4294967295)err.push('ARR: 1–4294967295 정수만 허용');
  if(!Number.isInteger(ccr)||ccr<0||ccr>4294967295)err.push('CCR1: 0–4294967295 정수만 허용');
  var out=$('pwmOut'),svg=$('pwmSvg');
  if(err.length){out.innerHTML='<div class="alert"><b>PARAMS REJECTED.</b> '+err.map(esc).join(' · ')+'<br>값을 임의로 보정하지 않고 거부하며, 이전 파형을 그대로 둡니다.</div>';return}
  var per=arr+1,div=psc+1,f=F/div/per,act=ccr===0?0:ccr>arr?per:ccr,duty=act/per;
  out.innerHTML='<div class="cnt"><span class="p">주파수 '+fmtHz(f)+'</span><span class="p">주기 '+(per*div/F*1e6).toPrecision(6).replace(/(\.\d*?[1-9])0+(?=e|$)|\.0+(?=e|$)/g,'$1')+' µs</span><span class="p">듀티 '+(duty*100).toFixed(2)+' %</span></div><p style="margin:6px 0 0;font-size:13px;color:var(--ink2)">f = TIMCLK / ((PSC+1)(ARR+1)) = '+F/1e6+' MHz / ('+div+' × '+per+')</p>';
  var W=640,H=120,x0=20,x1=620,y1=30,y0=90,x=x0,s='M'+x0+' '+(ccr===0?y0:y1),pw=(x1-x0)/2;
  if(ccr===0)s='M'+x0+' '+y0+' H'+x1;else if(ccr>arr)s='M'+x0+' '+y1+' H'+x1;
  else{s='M'+x0+' '+y1;for(var k=0;k<2;k++){var a=x0+k*pw,b=a+pw*duty,e=a+pw;s+=' H'+b.toFixed(1)+' V'+y0+' H'+e.toFixed(1)+(k<1?' V'+y1:'')}}
  svg.innerHTML='<path class="ln" style="stroke-width:2.5" d="'+s+'"/><text x="'+x0+'" y="20" class="mu">PA5_TIM2_CH1 (2주기)</text><text x="'+x0+'" y="112" class="mu">CNT &lt; CCR 동안 high (PWM mode 1, active high)</text>';
}
/* ---- UART ---- */
function uart(){
  var P=num('pclk')*1e6,baud=num('baud'),err=[];
  if(!(P>=1e3&&P<=1e8))err.push('PCLK1: 0.001–100 MHz');
  if(!Number.isInteger(baud)||baud<50||baud>3125000)err.push('Baud: 50–3125000 정수');
  var brr=Math.round(P/baud);
  if(!err.length){if(brr<16)err.push('Baud too high for this PCLK1: BRR='+brr+' < 16 (USARTDIV must be ≥ 1)');if(brr>65535)err.push('Baud too low for this PCLK1: BRR='+brr+' > 65535')}
  var out=$('uartOut');
  if(err.length){out.innerHTML='<div class="alert"><b>PARAMS REJECTED.</b> '+err.map(esc).join(' · ')+'</div>';return}
  var act=P/brr,e=(act-baud)/baud*100,bit=brr/P*1e6;
  out.innerHTML='<div class="cnt"><span class="p">BRR '+brr+'</span><span class="'+(Math.abs(e)<2?'p':'u')+'">계산 '+act.toFixed(1)+' baud</span><span class="'+(Math.abs(e)<2?'p':'u')+'">계산 오차 '+(e>=0?'+':'')+e.toFixed(3)+' %</span><span class="p">1비트 '+bit.toFixed(4)+' µs</span><span class="p">4비트 Δt '+(bit*4).toFixed(2)+' µs</span></div><p style="margin:6px 0 0;font-size:13px;color:var(--ink2)">BRR = round(PCLK1 / baud). 정수 분주 때문에 목표 baud와 모델 계산 baud가 달라지는 것을 숫자로 보여 줍니다.</p>';
}
['psc','arr','ccr'].forEach(function(i){$(i).addEventListener('input',pwm)});
['pclk','baud'].forEach(function(i){$(i).addEventListener('input',uart)});
D.querySelectorAll('[data-preset]').forEach(function(b){b.addEventListener('click',function(){var p=b.dataset.preset.split(',');$('psc').value=p[0];$('arr').value=p[1];$('ccr').value=p[2];pwm()})});
pwm();uart();
/* ---- 검증 기록 보드 ---- */
var CD=window.CD,nb=$('tests');
if(CD&&nb){
  nb.innerHTML=CD.tests.map(function(t){return '<details class="fld"><summary><span class="vb" data-v="PASS">PASS</span><code>'+esc(t.id)+'</code><span>'+esc(t.name)+'</span></summary><div>기록된 결과: '+esc(t.detail||'—')+'</div></details>'}).join('');
  $('py').innerHTML=CD.py.map(function(t){return '<li>'+esc(t)+'</li>'}).join('');
}
})();
