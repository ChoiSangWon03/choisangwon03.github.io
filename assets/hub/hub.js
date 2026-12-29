/* Portfolio 허브: 점진 향상. JS 없이도 정적 HTML(전체 프로젝트 표, 대표 작업 목록)만으로 핵심 내용이 보입니다.
   프로젝트 등록의 정본은 _src/projects.json 입니다. 추가·수정 후 `python _src/build.py` 로 index.html 의 표·#hub-data·역량 목록을 다시 만들고,
   `python _src/check.py` 로 누락을 점검합니다. 이 파일(hub.js)은 데이터를 읽어 화면만 그립니다. */
(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var DATA=JSON.parse($('#hub-data').textContent),ROLES=DATA.roles,ITEMS=DATA.items,CATS=DATA.cats,GTOP=DATA.galleryTop||[];
var root=document.documentElement;
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}

/* 테마 · 메뉴 · 인쇄 */
$('#themeBtn').addEventListener('click',function(){var dark=root.dataset.theme?root.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;var n=dark?'light':'dark';root.dataset.theme=n;try{localStorage.setItem('pfTheme',n)}catch(e){}});
var nav=$('#nav'),mb=$('#menuBtn');
function closeMenu(){nav.classList.remove('open');mb.setAttribute('aria-expanded','false');mb.textContent='☰'}
mb.addEventListener('click',function(){var o=nav.classList.toggle('open');mb.setAttribute('aria-expanded',o);mb.textContent=o?'✕':'☰'});
nav.addEventListener('click',function(e){if(e.target.closest('a'))closeMenu()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&nav.classList.contains('open')){closeMenu();mb.focus()}});
$('#printBtn').addEventListener('click',function(){window.print()});

/* 동영상: 화면에 들어올 때만 재생 */
var reduced=matchMedia('(prefers-reduced-motion: reduce)');
function loadVid(v){if(!v.getAttribute('src')&&v.dataset.src)v.src=v.dataset.src}
var vio='IntersectionObserver' in window?new IntersectionObserver(function(es){es.forEach(function(e){var v=e.target;
 if(reduced.matches){v.controls=true;loadVid(v);return}
 if(e.isIntersecting){loadVid(v);var p=v.play();if(p&&p.catch)p.catch(function(){})}else v.pause()})},{threshold:.2}):null;
$$('video[data-src]').forEach(function(v){if(vio)vio.observe(v);else{v.controls=true;loadVid(v)}});

/* ===== 표(정본) → 프로젝트 목록 ===== */
var rows=$$('#rows tr'),P={},ORDER=[];
rows.forEach(function(r){var a=r.querySelector('.pn a'),ev=r.querySelector('.pe .ev'),pt=r.querySelector('.pt'),cap=pt.querySelector('.pcap'),id=r.dataset.id,it=ITEMS[id]||{};
 var d=pt.cloneNode(true);var c=d.querySelector('.pcap');if(c)c.remove();
 P[id]={id:id,row:r,t:it.t||r.querySelector('.pn').textContent.trim(),href:a?a.getAttribute('href'):'',c:r.dataset.c,d:it.d||d.textContent.trim(),cap:cap?cap.textContent:'',
  evc:ev?ev.className.replace('ev ','').trim():'',evl:ev?ev.textContent.trim():'',evt:ev?ev.title:'',img:it.img,tags:it.tags||[],g:it.g};ORDER.push(id)});
Object.keys(ITEMS).forEach(function(id){var it=ITEMS[id];if(!P[id]&&it.alias)P[id]={id:id,row:null,t:it.t,href:it.href,c:it.c,d:it.d,cap:'',evc:it.ev,evl:it.evl,evt:it.evl,img:it.img,tags:it.tags||[],alias:it.alias,g:it.g}});
var repSet={};Object.keys(ROLES).forEach(function(k){ROLES[k].reps.forEach(function(r){repSet[r.id]=1})});
/* 모든 목록 카드는 같은 틀 */
function media(p,cls){var src=p.img?'assets/hub/thumbs/'+p.img+'.jpg':'';
 if(src)return '<img class="'+cls+'" src="'+src+'" alt="" width="720" height="405" loading="lazy">';
 var ini=p.t.replace(/[^A-Za-z0-9가-힣]/g,'').slice(0,2).toUpperCase();return '<span class="'+cls+' ph" aria-hidden="true"><i>'+esc(ini)+'</i></span>'}
function evb(p){return p.evl?'<span class="ev '+esc(p.evc)+'" title="'+esc(p.evt)+'">'+esc(p.evl)+'</span>':''}
function card(p,opt){opt=opt||{};var href=p.href?esc(p.href):'';var tag=href?'a':'span';
 var h='<article class="pcard'+(opt.big?' big':'')+(repSet[p.id]&&!opt.noRep?' isrep':'')+'" data-id="'+esc(p.id)+'">';
 h+='<'+tag+' class="pc-img"'+(href?' href="'+href+'" tabindex="-1" aria-hidden="true"':'')+'>'+media(p,'pc-m')+'</'+tag+'>';
 h+='<div class="pc-b"><p class="pc-k"><span>'+esc(CATS[p.c]||'')+'</span>'+evb(p)+'</p>';
 h+='<h3>'+(href?'<a href="'+href+'">'+esc(p.t)+'</a>':esc(p.t))+'</h3>';
 if(opt.who)h+='<p class="pc-who">'+esc(opt.who)+'</p>';
 if(opt.why)h+='<p class="pc-why">'+esc(opt.why)+'</p>';
 h+='<p class="pc-d">'+esc(p.d)+'</p>';
 if(p.tags.length&&!opt.noTags)h+='<p class="pc-t">'+p.tags.slice(0,4).map(function(t){return '<span>'+esc(t)+'</span>'}).join('')+'</p>';
 return h+'</div></article>'}

/* ===== 대표 작업 (제출 관점별) ===== */
function drawReps(k){var R=ROLES[k],g=$('#repGrid'),h='';
 R.reps.forEach(function(r,i){var p=P[r.id];if(!p)return;var it=ITEMS[r.id]||{};h+=card(p,{big:i===0,why:it.line||r.why,who:it.who,noRep:true})});
 g.innerHTML=h;g.dataset.n=R.reps.length;
 $('#repEye').textContent='대표작 · '+R.reps.length+(k==='all'?'':' · '+R.label);
 $('#repFb').hidden=true}

/* ===== 작품 갤러리 (게임·크리에이티브) ===== */
function galCard(p){var g=p.g||{},href=p.href?esc(p.href):'',tag=href?'a':'span';
 var h='<article class="pcard big gcard" data-id="'+esc(p.id)+'"><'+tag+' class="pc-img"'+(href?' href="'+href+'" tabindex="-1" aria-hidden="true"':'')+'>'+media(p,'pc-m')+'</'+tag+'><div class="pc-b">';
 h+='<p class="pc-k"><span>'+esc(g.genre||CATS[p.c]||'')+'</span></p><h3>'+(href?'<a href="'+href+'">'+esc(p.t)+'</a>':esc(p.t))+'</h3>';
 h+='<p class="gsum">'+esc(g.interaction||p.d)+'</p>';
 if(g.engine)h+='<p class="geng">'+esc(g.engine)+'</p>';
 if(g.st)h+='<p class="gst">'+esc(g.st)+'</p>';
 if(g.scope)h+='<details class="gmore"><summary>구현 범위와 한계</summary><p>'+esc(g.scope)+'</p></details>';
 return h+'</div></article>'}
function drawGallery(){if(!$('#galGrid'))return;var list=ORDER.concat(['vimm']).map(function(id){return P[id]}).filter(function(p){return p&&(p.c==='game'||p.c==='creative')});
 var top=GTOP.filter(function(id){return P[id]});
 var rest=list.filter(function(p){return top.indexOf(p.id)<0});
 var h='<div class="galtop">'+top.map(function(id){return galCard(P[id])}).join('')+'</div>';
 h+='<ul class="galrest">'+rest.map(function(p){var g=p.g||{},href=p.href?esc(p.href):'',tg=href?'a':'span';
  var segs=(g.engine||'').split(' · ').map(function(x){return x.replace(/\s*\(.*$/,'')}),eng=segs.filter(function(x){return /Unity|Three\.js|Godot|Blender|React|Canvas/.test(x)})[0]||segs[0]||'';
  return '<li><'+tg+(href?' href="'+href+'"':'')+' class="gt">'+media(p,'gt-m')+'<span class="gt-b"><b>'+esc(p.t)+'</b><small>'+esc(g.genre||p.evl)+'</small><small class="gt-e">'+esc(eng)+(g.st?' · '+esc(g.st):(p.alias?' · VisionArm 포함':''))+'</small></span></'+tg+'></li>'}).join('')+'</ul>';
 $('#galGrid').innerHTML=h}

/* ===== 제출 관점 ===== */
function paramRole(){var m=(location.search+'&'+location.hash.replace(/^#\??/,'')).match(/(?:^|[?&])role=([a-z0-9]+)/);return m&&ROLES[m[1]]?m[1]:'all'}
var capOrder=null;
function applyRole(k,push){var R=ROLES[k];root.dataset.role=k;
 $$('.roles [data-role]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.role===k)});$('#roleSel').value=k;
 $('#roleStmt').textContent=R.statement;$('#rolePrint').textContent=k==='all'?'':'제출 관점: '+R.label;
 drawReps(k);
 
 if(push){var u=new URL(location.href);history.replaceState(null,'',u.pathname+(k==='all'?'':'?role='+k)+u.hash)}}
if($('.roles'))$('.roles').addEventListener('click',function(e){var b=e.target.closest('[data-role]');if(b)applyRole(b.dataset.role,true)});
$('#roleSel').addEventListener('change',function(e){applyRole(e.target.value,true)});

/* ===== 역량 ↔ 프로젝트 ===== */
function showCap(k){if(!$('#cappan'))return;$$('#cappan .cap').forEach(function(c){c.classList.toggle('on',c.dataset.k===k)});$$('#capnav a').forEach(function(a){a.setAttribute('aria-pressed',a.dataset.k===k)})}
if($('#capnav'))$('#capnav').addEventListener('click',function(e){var a=e.target.closest('a');if(!a)return;e.preventDefault();showCap(a.dataset.k);
 if(innerWidth<1000)$('#cap-'+a.dataset.k).scrollIntoView({block:'start',behavior:reduced.matches?'auto':'smooth'})});
document.addEventListener('click',function(e){var a=e.target.closest('a[data-cap]');if(!a)return;e.preventDefault();showCap(a.dataset.cap);
 $('#caps').scrollIntoView({behavior:reduced.matches?'auto':'smooth'})});

/* ===== 전체 프로젝트: 갤러리/목록 · 분야 · 기술 · 범위 · 대표작 · 검색 · 정렬 ===== */
var st={cat:'all',q:'',sort:'i',tech:'',ev:'',rep:false,view:'gal',more:false};
var LIMIT=12,mq=matchMedia('(max-width:700px)'),mb2=$('#moreBtn');
mb2.addEventListener('click',function(){st.more=true;draw()});
if(mq.addEventListener)mq.addEventListener('change',function(){draw()});
var tb=$('#rows'),pg=$('#pgal'),tw=$('#tblwrap');
var techs={};ORDER.forEach(function(id){P[id].tags.forEach(function(t){techs[t]=(techs[t]||0)+1})});
Object.keys(techs).filter(function(t){return techs[t]>=2}).sort(function(a,b){return techs[b]-techs[a]||a.localeCompare(b,'ko')}).forEach(function(t){var o=document.createElement('option');o.value=t;o.textContent=t+' ('+techs[t]+')';$('#techSel').appendChild(o)});
function match(p){var r=p.row,s=r.dataset.s+' '+p.tags.join(' ').toLowerCase()+' '+p.t.toLowerCase();var terms=st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
 return (st.cat==='all'||p.c===st.cat)&&terms.every(function(t){return s.indexOf(t)>=0})&&(!st.tech||p.tags.indexOf(st.tech)>=0)&&(!st.ev||p.evc===st.ev)&&(!st.rep||repSet[p.id])}
function sorted(){var a=ORDER.slice();
 if(st.sort==='n')a.sort(function(x,y){return P[x].t.localeCompare(P[y].t,'ko')});
 else if(st.sort==='lv')a.sort(function(x,y){var rx=P[x].row,ry=P[y].row;return (rx.dataset.lv-ry.dataset.lv)||(rx.dataset.i-ry.dataset.i)});
 else a.sort(function(x,y){return (repSet[y]?1:0)-(repSet[x]?1:0)||P[x].row.dataset.i-P[y].row.dataset.i});
 return a}
function draw(){var ids=sorted(),n=0,h='';
 var lim=mq.matches&&!st.more&&st.cat==='all'&&!st.q.trim()&&!st.tech&&!st.ev&&!st.rep?LIMIT:0,shown=0;
 ids.forEach(function(id){var p=P[id],ok=match(p);p.row.hidden=!ok;tb.appendChild(p.row);if(ok){n++;if(!lim||shown<lim){h+=card(p,{big:false});shown++}}});
 pg.innerHTML=h;mb2.hidden=!(lim&&n>shown);mb2.textContent='전체 '+n+'개 보기 (현재 '+shown+'개)';
 $('#cnt').textContent=n+' / '+rows.length+'개';$('#empty').hidden=n>0;
 $$('#fseg button').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.k===st.cat)})}
function setView(v){st.view=v;var g=v==='gal';pg.hidden=!g;tw.hidden=g;$('#vGal').setAttribute('aria-pressed',g);$('#vList').setAttribute('aria-pressed',!g)}
$('#fseg').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;st.cat=b.dataset.k;draw()});
$('#q').addEventListener('input',function(e){st.q=e.target.value;draw()});
$('#sortSel').addEventListener('change',function(e){st.sort=e.target.value;draw()});
$('#techSel').addEventListener('change',function(e){st.tech=e.target.value;draw()});
$('#evSel').addEventListener('change',function(e){st.ev=e.target.value;draw()});
$('#repOnly').addEventListener('change',function(e){st.rep=e.target.checked;draw()});
$('#vGal').addEventListener('click',function(){setView('gal')});$('#vList').addEventListener('click',function(){setView('list')});
/* 분야 해시(#index?cat=game) */
var cm=(location.search+'&'+location.hash.replace(/^#[^?]*\??/,'')).match(/(?:^|[?&])cat=([a-z0-9]+)/);if(cm&&CATS[cm[1]])st.cat=cm[1];

/* 초기화 */
root.classList.add('gal-on');
drawGallery();showCap('emb');applyRole(paramRole(),false);draw();setView('gal');
if(location.hash&&location.hash.length>1){var t=$(location.hash.split('?')[0]);if(t)setTimeout(function(){t.scrollIntoView()},80)}
})();
