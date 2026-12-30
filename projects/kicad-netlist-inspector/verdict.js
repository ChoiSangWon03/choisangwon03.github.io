/* verdict.js - 4개 검증 도구 페이지 공통: 머리글 메뉴, 이미지 확대, 등장 연출, 인쇄 시 펼침, 판정 탐색기(타일 + 카드).
   데이터는 각 페이지의 data.js(저장소 evidence 파일에서 추출한 값)에서만 가져옵니다. */
(function(){
'use strict';
var D=document,rm=matchMedia('(prefers-reduced-motion: reduce)').matches||/[?&](reduced|static)\b/.test(location.search);
D.documentElement.classList.add('js');
if(rm)D.documentElement.classList.add('reduced');
var VC=window.VC={};
VC.reduced=rm;
VC.esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var esc=VC.esc;
VC.LABEL={PASS:'PASS',FAIL:'FAIL',UNKNOWN:'UNKNOWN',INPUT_ERROR:'INPUT_ERROR'};
VC.badge=function(v,big){return '<span class="vb'+(big?' big':'')+'" data-v="'+esc(v)+'">'+esc(v)+'</span>'};
VC.json=function(x){return typeof x==='string'?x:JSON.stringify(x)};
VC.short=function(x,n){var s=VC.json(x);if(s==null)return 'null';n=n||90;return s.length>n?s.slice(0,n-1)+'…':s};
VC.findingsTable=function(rows,opt){
  opt=opt||{};
  if(!rows||!rows.length)return '<p class="mute" style="color:var(--ink2);margin:0">비PASS 항목이 없습니다. 모든 검사 항목이 PASS입니다.</p>';
  var h='<div class="scroll"><table class="stack"><thead><tr><th>검사 ID</th><th>판정</th><th>코드</th><th>기대값</th><th>관측값</th></tr></thead><tbody>';
  rows.forEach(function(f){
    h+='<tr><td data-l="검사 ID"><code>'+esc(f.id)+'</code></td><td data-l="판정">'+VC.badge(f.status)+'</td><td data-l="코드"><code>'+esc(f.code)+'</code></td><td data-l="기대값"><code>'+esc(VC.short(f.expected!==undefined?f.expected:(f.message||''),opt.n))+'</code></td><td data-l="관측값"><code>'+esc(VC.short(f.observed!==undefined?f.observed:(f.blocked_by?'차단 사유: '+f.blocked_by:''),opt.n))+'</code></td></tr>';
  });
  return h+'</tbody></table></div>';
};
/* 판정 탐색기: cfg={root, cases, groups?, tile(c)->{head,sub}, card(c)->html, onSelect(c), start}
   - 필터 단추(판정별) + 타일 격자 + 카드. 방향키로 타일 이동. #case=ID 로 직접 열기. */
VC.explorer=function(cfg){
  var root=typeof cfg.root==='string'?D.getElementById(cfg.root):cfg.root; if(!root)return;
  var cases=cfg.cases,cur=null,filt='ALL';
  var verd=[];cases.forEach(function(c){if(verd.indexOf(c.verdict)<0)verd.push(c.verdict)});
  var order=['PASS','FAIL','UNKNOWN','INPUT_ERROR'];verd.sort(function(a,b){return order.indexOf(a)-order.indexOf(b)});
  root.innerHTML='<div class="bar" role="group" aria-label="판정으로 걸러 보기"></div><div class="tiles" role="group" aria-label="'+esc(cfg.label||'케이스')+'"></div><div class="vcard-slot" aria-live="polite"></div>';
  var bar=root.querySelector('.bar'),tiles=root.querySelector('.tiles'),slot=root.querySelector('.vcard-slot');
  function counts(v){return cases.filter(function(c){return v==='ALL'||c.verdict===v}).length}
  function drawBar(){
    bar.innerHTML='<span class="lab">보기</span>'+['ALL'].concat(verd).map(function(v){return '<button type="button" data-f="'+v+'" aria-pressed="'+(v===filt)+'">'+(v==='ALL'?'전체':v)+' '+counts(v)+'</button>'}).join('');
  }
  function drawTiles(){
    var h='',last=null;
    cases.forEach(function(c){
      if(filt!=='ALL'&&c.verdict!==filt)return;
      if(cfg.groups&&c.group!==last){last=c.group;h+='<p class="lab" style="grid-column:1/-1;margin:8px 0 0;font:600 12px var(--mono);color:var(--ink2)">'+esc(cfg.groups[c.group]||c.group)+'</p>'}
      var t=cfg.tile(c);
      h+='<button type="button" class="tile" data-id="'+esc(c.id)+'" data-v="'+esc(c.verdict)+'" aria-pressed="'+(cur&&cur.id===c.id)+'"><b><span>'+esc(t.head)+'</span><i>'+esc(c.verdict==='INPUT_ERROR'?'INPUT':c.verdict)+'</i></b><span>'+esc(t.sub)+'</span></button>';
    });
    tiles.innerHTML=h;
  }
  function show(c,user){
    if(cfg.onCleanup)cfg.onCleanup(slot);
    cur=c;
    slot.innerHTML='<div class="vcard" data-v="'+esc(c.verdict)+'">'+cfg.card(c)+'</div>';
    tiles.querySelectorAll('.tile').forEach(function(t){t.setAttribute('aria-pressed',t.dataset.id===c.id)});
    if(cfg.onSelect)cfg.onSelect(c,slot,!!user);
    if(user)try{history.replaceState(null,'','#case='+encodeURIComponent((cfg.key||'')+c.id))}catch(e){}
  }
  bar.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;filt=b.dataset.f;drawBar();drawTiles();if(filt!=='ALL'&&cur&&cur.verdict!==filt){var first=cases.find(function(c){return c.verdict===filt});if(first)show(first,true)}var active=bar.querySelector('button[aria-pressed="true"]');if(active)active.focus()});
  tiles.addEventListener('click',function(e){var t=e.target.closest('.tile');if(!t)return;show(cases.filter(function(c){return c.id===t.dataset.id})[0],true)});
  tiles.addEventListener('keydown',function(e){
    var k=e.key;if(['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].indexOf(k)<0)return;
    var ts=[].slice.call(tiles.querySelectorAll('.tile')),i=ts.indexOf(D.activeElement);if(i<0)return;
    var w=ts.length>1?Math.max(1,Math.round(tiles.clientWidth/ts[0].offsetWidth)):1;
    var n=k==='ArrowRight'?i+1:k==='ArrowLeft'?i-1:k==='ArrowDown'?i+w:i-w;
    if(n>=0&&n<ts.length){e.preventDefault();ts[n].focus()}
  });
  drawBar();drawTiles();
  var m=location.hash.match(/#case=([^&]+)/),want=m&&decodeURIComponent(m[1]);
  var start=cases.filter(function(c){return (cfg.key||'')+c.id===want})[0]||cases.filter(function(c){return c.id===cfg.start})[0]||cases[0];
  show(start);
  return {select:function(id){var c=cases.filter(function(x){return x.id===id})[0];if(c)show(c)}};
};
/* 이미지 확대 */
var lb=D.getElementById('lb');
if(lb){
  var li=D.getElementById('lbImg'),lc=D.getElementById('lbCap'),lx=D.getElementById('lbX'),lastF=null;
  D.addEventListener('click',function(e){var i=e.target.closest('img.zoomable');if(i){lastF=i;li.src=i.currentSrc||i.src;li.alt=i.alt;lc.textContent=i.dataset.cap||i.alt;lb.classList.add('on');lx.focus()}});
  var close=function(){lb.classList.remove('on');if(lastF)lastF.focus&&lastF.focus()};
  lx.onclick=close;lb.addEventListener('click',function(e){if(e.target===lb)close()});
  D.addEventListener('keydown',function(e){if(e.key==='Escape'&&lb.classList.contains('on'))close()});
}
/* 머리글 메뉴: 항목을 누르면 닫기, 바깥 클릭·Esc로 닫기 */
D.querySelectorAll('.menu').forEach(function(m){
  m.addEventListener('click',function(e){if(e.target.closest('.list a'))m.removeAttribute('open')});
  D.addEventListener('click',function(e){if(!m.contains(e.target))m.removeAttribute('open')});
  D.addEventListener('keydown',function(e){if(e.key==='Escape')m.removeAttribute('open')});
});
/* 표 모바일 라벨 */
D.querySelectorAll('table.stack').forEach(function(t){t.querySelectorAll('td:not([data-l])').forEach(function(c){var i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;var h=t.rows[0].cells[i];if(h)c.dataset.l=h.textContent})});
/* 등장 연출 */
if(!rm&&'IntersectionObserver' in window){
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px'});
  D.querySelectorAll('.rv').forEach(function(n){io.observe(n)});
}else D.querySelectorAll('.rv').forEach(function(n){n.classList.add('in')});
/* 인쇄: 접힌 상세를 모두 펼쳤다가 되돌림 */
var was=[];
addEventListener('beforeprint',function(){was=[];D.querySelectorAll('details').forEach(function(d){if(!d.open){was.push(d);d.open=true}})});
addEventListener('afterprint',function(){was.forEach(function(d){d.open=false});was=[]});
})();
