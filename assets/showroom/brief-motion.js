/* 상세 페이지(brief) 공통 모션: 스크롤하면 단락이 차례로 올라오고, 흐름도는 상자와 선이 순서대로 그려집니다.
   움직임 줄이기 설정, 인쇄, 스크립트가 꺼진 경우에는 아무것도 하지 않습니다. */
(function(){
  if(!('IntersectionObserver' in window))return;
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var d=document,r=d.documentElement;
  var css='.bm main>section,.bm main>figure,.bm main>.lead,.bm main>.who{opacity:0;transform:translateY(18px);transition:opacity .7s ease,transform .7s cubic-bezier(.2,.7,.2,1)}'
   +'.bm .bm-in{opacity:1!important;transform:none!important}'
   +'.bm svg.dia rect,.bm svg.dia text{opacity:0;transition:opacity .45s ease}'
   +'.bm svg.dia .ln{stroke-dasharray:var(--l);stroke-dashoffset:var(--l);transition:stroke-dashoffset .5s ease}'
   +'.bm svg.dia .tip{opacity:0;transition:opacity .2s ease}'
   +'.bm svg.dia.bm-go rect,.bm svg.dia.bm-go text,.bm svg.dia.bm-go .tip{opacity:1}'
   +'.bm svg.dia.bm-go .ln{stroke-dashoffset:0}'
   +'@media print{.bm *{opacity:1!important;transform:none!important;transition:none!important;stroke-dashoffset:0!important}}';
  var s=d.createElement('style');s.textContent=css;d.head.appendChild(s);
  r.classList.add('bm');
  function prep(svg){
    var order=[].slice.call(svg.querySelectorAll('rect,text,.ln,.tip'));
    order.forEach(function(el,i){
      var t=i*0.06;
      if(el.classList.contains('ln')&&el.getTotalLength){var L=Math.ceil(el.getTotalLength())+1;el.style.setProperty('--l',L);t+=0.1;}
      el.style.transitionDelay=t.toFixed(2)+'s';
    });
  }
  [].forEach.call(d.querySelectorAll('svg.dia'),prep);
  var io=new IntersectionObserver(function(es){es.forEach(function(e){
    if(!e.isIntersecting)return;
    var el=e.target;el.classList.add('bm-in');
    [].forEach.call(el.querySelectorAll('svg.dia'),function(v){v.classList.add('bm-go')});
    if(el.matches('svg.dia'))el.classList.add('bm-go');
    io.unobserve(el);
  })},{rootMargin:'0px 0px -8% 0px',threshold:0.08});
  [].forEach.call(d.querySelectorAll('main>section,main>figure,main>.lead,main>.who'),function(el,i){
    if(el.getBoundingClientRect().top<innerHeight)el.style.transitionDelay=(i*0.08)+'s';
    io.observe(el);
  });
})();
