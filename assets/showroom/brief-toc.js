/* 섹션이 많은 간단형 상세 페이지에 접히는 목차를 답니다. h2가 8개 이상일 때만 만듭니다. */
(function(){
  var d=document,main=d.querySelector('main');if(!main)return;
  var hs=[].slice.call(main.querySelectorAll('section > h2'));if(hs.length<8)return;
  var css='.btoc{margin:22px 0 4px;border:1px solid #4a4f57;border-radius:12px;padding:10px 14px}'
   +'.btoc summary{cursor:pointer;font-size:14px;font-weight:600;color:var(--ink,#eaeef4);list-style:none}.btoc summary::-webkit-details-marker{display:none}'
   +'.btoc summary::before{content:"+";display:inline-block;width:1.1em;color:var(--tone,#9ab)}.btoc[open] summary::before{content:"−"}'
   +'.btoc ul{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px;padding:0;list-style:none}'
   +'.btoc a{display:inline-block;padding:5px 11px;border:1px solid var(--rule);border-radius:99px;font-size:13px;text-decoration:none;color:inherit}'
   +'.btoc a:hover{border-color:var(--tone,#9ab)}@media print{.btoc{display:none}}';
  var s=d.createElement('style');s.textContent=css;d.head.appendChild(s);
  var box=d.createElement('details');box.className='btoc';
  var sum=d.createElement('summary');sum.textContent='목차 · '+hs.length+'개 항목';box.appendChild(sum);
  var ul=d.createElement('ul');
  hs.forEach(function(h,i){if(!h.id)h.id='s'+(i+1);var li=d.createElement('li'),a=d.createElement('a');a.href='#'+h.id;a.textContent=h.textContent;li.appendChild(a);ul.appendChild(li);});
  box.appendChild(ul);
  var anchor=main.querySelector('.who')||main.querySelector('.lead')||main.querySelector('h1');
  anchor.insertAdjacentElement('afterend',box);
})();
