/* 뷰어 조작 데모. TripoSR 결과물이 아니라 Three.js 기본 도형을 사용합니다. */
const box=document.getElementById('vwr');
if(box){
 try{
  const THREE=await import('../../assets/vendor/three/three.module.min.js');
  const cv=document.createElement('canvas');cv.setAttribute('role','img');cv.setAttribute('aria-label','회전할 수 있는 3D 데모 도형. 드래그로 회전, 휠로 확대');
  box.querySelector('.fb')?.remove();box.prepend(cv);
  const ren=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
  const sc=new THREE.Scene();const cam=new THREE.PerspectiveCamera(40,1,.1,100);
  const css=getComputedStyle(document.documentElement);
  const geo=new THREE.TorusKnotGeometry(1,.34,160,24);
  const mat=new THREE.MeshStandardMaterial({color:0x8a98a8,roughness:.55,metalness:.1});
  const mesh=new THREE.Mesh(geo,mat);sc.add(mesh);
  sc.add(new THREE.HemisphereLight(0xffffff,0x667788,1.2));
  const dl=new THREE.DirectionalLight(0xffffff,1.6);dl.position.set(3,4,5);sc.add(dl);
  const grid=new THREE.GridHelper(6,12,0x888888,0xcccccc);grid.position.y=-1.6;sc.add(grid);
  const axes=new THREE.AxesHelper(2.2);axes.position.set(-2.4,-1.6,-2.4);sc.add(axes);
  let yaw=.6,pit=.25,dist=6.2,drag=null,auto=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const place=()=>{cam.position.set(dist*Math.sin(yaw)*Math.cos(pit),dist*Math.sin(pit),dist*Math.cos(yaw)*Math.cos(pit));cam.lookAt(0,0,0)};
  const size=()=>{const w=cv.clientWidth,h=cv.clientHeight;ren.setPixelRatio(Math.min(devicePixelRatio,2));ren.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};
  addEventListener('resize',size);size();
  cv.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];auto=false;cv.setPointerCapture(e.pointerId)});
  cv.addEventListener('pointermove',e=>{if(!drag)return;yaw-=(e.clientX-drag[0])*.008;pit=Math.max(-1.3,Math.min(1.3,pit+(e.clientY-drag[1])*.008));drag=[e.clientX,e.clientY]});
  cv.addEventListener('pointerup',()=>drag=null);
  cv.addEventListener('wheel',e=>{e.preventDefault();dist=Math.max(3,Math.min(12,dist*(1+e.deltaY*.001)))},{passive:false});
  const T={grid:v=>grid.visible=v,wire:v=>mat.wireframe=v,axes:v=>axes.visible=v};
  box.parentElement.querySelectorAll('[data-t]').forEach(b=>b.addEventListener('click',()=>{const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);T[b.dataset.t](on)}));
  box.parentElement.querySelector('[data-r]').addEventListener('click',()=>{yaw=.6;pit=.25;dist=6.2});
  const loop=()=>{if(auto)yaw+=.004;place();ren.render(sc,cam);requestAnimationFrame(loop)};loop();
 }catch(err){const f=box.querySelector('.fb');if(f)f.textContent='이 환경에서는 3D 뷰어를 띄울 수 없습니다(WebGL 미지원 또는 모듈 로드 실패). 아래 설명은 그대로 확인할 수 있습니다.';console.warn(err)}
}
