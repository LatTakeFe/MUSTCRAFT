'use strict';
const held=code=>Number(keys.has(code));
let sightDrag=null, sprintId=null, lastTap=null;
function freeMouse(){
  if(document.pointerLockElement===gameCanvas)document.exitPointerLock();
  S.locked=false;
}
function clearControls(){
  keys.clear();P?.halt();joy.x=joy.y=0;joy.id=null;S.dash=false;sprintId=null;sightDrag=null;
  $('nub').style.transform='';$('dash').classList.remove('active');
}
function lookBy(dx,dy,source='drag'){
  if(S.air){
    air.yaw+=dx*.005;air.elevation=clamp(air.elevation+dy*.004,.21,1.51);
  }else{
    const ratio=prefs.sense*(source==='locked'?.00235:source==='touch'?.0049:.0041)/(S.mode==='photo'?photo.zoom:1);
    P.yaw+=dx*ratio;P.pitch=clamp(P.pitch-dy*ratio,-1.47,1.42);
  }
  mark();
}
function stepInput(dt){
  let u=held('KeyD')-held('KeyA')+joy.x,v=held('KeyW')-held('KeyS')+joy.y;
  const yaw=held('ArrowRight')-held('ArrowLeft'),tilt=held('ArrowDown')-held('ArrowUp');
  if(yaw||tilt)lookBy(yaw*dt*397,tilt*dt*299);
  if(S.air){
    if(u||v){
      air.x=clamp(air.x+(u*Math.cos(air.yaw)+v*Math.sin(air.yaw))*dt*air.radius*.39,-342,300);
      air.y=clamp(air.y+(v*Math.cos(air.yaw)-u*Math.sin(air.yaw))*dt*air.radius*.39,-273,279);mark();
    }
    return;
  }
  const ran=S.dash||held('ShiftLeft')||held('ShiftRight');
  if(P.step(dt,u,v,ran,prefs.bob))mark();
  if(P.speed>.12)S.walked+=P.speed*dt;
}
function jump(){
  if(!S.ready||!allowed()||S.mode!=='play'||S.air)return;
  P.leap();mark();
}
function pauseForTurn(blocked){
  S.portrait=blocked;clearControls();
  if(blocked)freeMouse();
  if(E)requestAnimationFrame(resizeGame);
}
window.pauseForTurn=pauseForTurn;
function keyDown(e){
  const k=e.code;
  if(!S.ready||S.portrait||S.mode==='title'||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
  if(S.panel){
    if(S.panel==='chronos'&&['Escape','KeyT','Enter'].includes(k)&&!e.repeat){
      if(k==='Enter'&&e.target.closest?.('button'))return;
      e.preventDefault();if(k==='Escape')campusClock.close(true);closePanel();return
    }
    if(k==='Escape'){e.preventDefault();closePanel();return}
    if(e.target.closest?.('input,select,textarea'))return;
    if(!e.repeat&&({KeyM:'atlas',KeyJ:'journal',KeyC:'dresser'})[k]===S.panel){e.preventDefault();closePanel(true)}
    return;
  }
  if(['Space','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(k))e.preventDefault();
  if(S.mode==='photo'){
    if(e.repeat)return;
    if(k==='Escape'||k==='KeyP')photo.exit();
    else if(k==='Space'||k==='Enter')photo.capture();
    else if(k==='KeyT'){e.preventDefault();e.shiftKey?setLight(S.phase+1,true):campusClock.show()}
    else if(k==='KeyV')photo.flip();
    else if(k==='KeyG')$('grid').click();
    else if(k==='Equal'||k==='Minus')photo.changeZoom(k==='Equal'?1.18:1/1.18);
    return;
  }
  if(k==='Escape'){
    if(S.locked||document.pointerLockElement){freeMouse();return}
    if(S.quiet)toggleHUD();
    else if(S.air)toggleAir(false);
    else openMenu();
    return;
  }
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(k)){keys.add(k);return}
  if(e.repeat)return;
  if(k==='KeyM')openMap();
  if(k==='KeyT'){e.preventDefault();e.shiftKey?setLight(S.phase+1,true):campusClock.show()}
  if(k==='KeyJ')openJournal();
  if(k==='KeyH')toggleHUD();
  if(k==='KeyF')fullscreen();
  if(S.air)return;
  switch(k){
    case 'Space':jump();break;
    case 'KeyP':photo.open();break;
    case 'KeyC':openDresser();break;
    case 'KeyE':performAction();break;
    case 'KeyV':switchView();break;
    case 'KeyR':go(atlas.lookup.N);break;
  }
}
function bindControls(){
  const target=gameCanvas;
  target.tabIndex=-1;
  document.addEventListener('pointerlockchange',()=>{
    S.locked=document.pointerLockElement===target;
    if(S.locked&&(S.panel||S.mode!=='play'||S.air||S.portrait)){freeMouse();return}
    // Pointer-lock notifications arrive asynchronously. Reset only the old
    // drag here, so they cannot cancel a newer movement key or held sprint.
    sightDrag=null;
    document.body.classList.toggle('locked',S.locked);
  });
  document.addEventListener('pointerlockerror',()=>toast('可按住鼠标拖动视角'));
  document.addEventListener('mousemove',e=>{
    if(S.locked&&allowed()&&S.mode==='play')lookBy(e.movementX,e.movementY,'locked');
  });
  target.onpointerdown=e=>{
    if(!allowed()||S.locked||sightDrag||e.button!==0)return;
    target.setPointerCapture(e.pointerId);target.focus({preventScroll:true});
    sightDrag={id:e.pointerId,x:e.clientX,y:e.clientY,total:0,kind:e.pointerType};
  };
  target.onpointermove=e=>{
    if(!sightDrag||sightDrag.id!==e.pointerId||!allowed()||S.locked)return;
    let a=sightDrag,dx=e.clientX-a.x,dy=e.clientY-a.y;
    a.x=e.clientX;a.y=e.clientY;a.total+=Math.hypot(dx,dy);
    lookBy(dx,dy,a.kind);
  };
  target.onpointerup=e=>{
    const a=sightDrag;if(!a||a.id!==e.pointerId)return;
    sightDrag=null;
    if(a.total>5||!allowed())return;
    if(S.air){
      if(lastTap&&e.timeStamp-lastTap.t<365&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<28){
        dropAt(e.clientX,e.clientY);lastTap=null;
      }else lastTap={x:e.clientX,y:e.clientY,t:e.timeStamp};
      return;
    }
    if(S.mode==='play'&&a.kind==='mouse'&&target.requestPointerLock&&!S.locked){
      try{target.requestPointerLock()?.catch(()=>toast('鼠标未锁定，可拖动转向'))}catch{toast('按住鼠标拖动转向')}
    }
  };
  target.onpointercancel=target.onlostpointercapture=e=>{if(sightDrag?.id===e.pointerId)sightDrag=null};
  target.oncontextmenu=e=>e.preventDefault();
  target.addEventListener('wheel',e=>{
    if(!allowed())return;
    if(S.mode==='photo'){photo.changeZoom(Math.exp(-e.deltaY*.0017));e.preventDefault()}
    else if(S.air){air.radius=clamp(air.radius*Math.exp(e.deltaY*.0016),40,925);e.preventDefault();mark()}
  },{passive:false});
  const stick=$('stick');
  function stickPos(e){
    if(joy.id!==e.pointerId)return;
    const b=stick.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2,r=b.width*.36;
    const len=Math.max(r,Math.hypot(x,y));joy.x=x/len;joy.y=-y/len;
    $('nub').style.transform='translate('+(joy.x*r)+'px,'+(-joy.y*r)+'px)';
  }
  stick.onpointerdown=e=>{
    if(joy.id!==null)return;
    joy.id=e.pointerId;stick.setPointerCapture(e.pointerId);stickPos(e);
  };
  stick.onpointermove=stickPos;
  stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
    if(joy.id!==e.pointerId)return;
    joy.id=null;joy.x=joy.y=0;$('nub').style.transform='';
  };
  $('dash').onpointerdown=e=>{
    sprintId=e.pointerId;$('dash').setPointerCapture(e.pointerId);S.dash=true;$('dash').classList.add('active');
  };
  $('dash').onpointerup=$('dash').onpointercancel=$('dash').onlostpointercapture=e=>{
    if(e.pointerId!==sprintId)return;
    S.dash=false;sprintId=null;$('dash').classList.remove('active');
  };
  $('jump').onpointerdown=e=>{e.preventDefault();jump()};
  $('jump').onclick=e=>{if(e.detail===0)jump()};
  addEventListener('keydown',keyDown);
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',clearControls);
  document.addEventListener('visibilitychange',()=>{
    clearControls();if(document.hidden)freeMouse();else{previousTime=performance.now();mark()}
  });
}
