'use strict';
let gameView;
class GameView{
  constructor(){this.reset()}
  reset(){this.boom=4.1;this.roll=0;this.prev=null}
  // Cast the chase camera through the same obstacle volumes as the player.
  space(yaw,pitch,height,desired,dt){
    const cp=Math.cos(pitch),dx=-Math.sin(yaw)*cp,dy=-Math.cos(yaw)*cp,dz=-Math.sin(pitch);
    let limit=desired,surface=P.surface;
    for(let i=.13;i<desired;i+=.095){
      const x=P.x+dx*i,y=P.y+dy*i,h=height+dz*i;
      const link=surface.passage(x,y,.12);
      if(link&&h<link.top-.14)surface=link.next;
      if(surface.level?.ceiling!=null&&h>surface.level.ceiling-.17||h<surface.floor(x,y)+.13||!surface.free(x,y,.12,h-.16)){
        limit=Math.max(.08,i-.13);break;
      }
    }
    this.boom=dt>0?Math.min(limit,this.boom+dt*7):limit;
    return this.boom;
  }
  update(dt){
    const c=E.camera,photoMode=S.mode==='photo',self=photoMode&&photo.self;
    const third=!photoMode&&prefs.third;
    let fov=clamp(64+(1.72-innerWidth/innerHeight)*10,57,76);
    let near=.075;
    const actor=character.root;
    actor.position.set(P.x,P.z,-P.y);
    character.perspective(!third&&!photoMode&&!S.air);actor.visible=false;
    if(S.air){
      const h=air.radius*Math.cos(air.elevation);fov=48;near=.67;
      c.position.set(air.x-h*Math.sin(air.yaw),air.radius*Math.sin(air.elevation)+2,-air.y+h*Math.cos(air.yaw));
      c.lookAt(air.x,2,-air.y);
    }else{
      let yaw=P.yaw,pitch=P.pitch,x=P.x,y=P.y,eye=P.eye,roll=0;

      if(self||third){
        const face=self?yaw-PI:P.facing;
        actor.rotation.y=PI-face;actor.visible=true;
        let height=P.pivot+(P.z-P.h)+(self?1.391:1.27);
        if(self){pitch=clamp(pitch,-.36,.36);fov=47}
        else {pitch=clamp(pitch-.14,-1.19,.82);fov=56+P.runMix*4}
        const d=this.space(yaw,pitch,height,self?1.48:4.13,dt);
        if(d<(self?.52:.69)){actor.visible=false;pitch=P.pitch}
        else{x-=Math.sin(yaw)*d*Math.cos(pitch);y-=Math.cos(yaw)*d*Math.cos(pitch);eye=height-Math.sin(pitch)*d}
      }else if(!photoMode){
        // A genuine eye camera. The legs remain visible when looking down.
        actor.visible=P.pitch<-.53||P.runMix>.33||!P.grounded;
        actor.rotation.y=PI-P.yaw;
        // Lean the eye forward, leaving both shoes at the simulated landing
        // point. Moving the model backwards makes feet miss a narrow rail.
        const lean=T.MathUtils.smoothstep(-P.pitch,.42,1.42);
        let reach=.335*lean;
        const dx=Math.sin(yaw),dy=Math.cos(yaw);
        if(reach>.2&&!P.surface.free(x+dx*reach,y+dy*reach,.09,eye-.13))reach=.2;
        x+=dx*reach;y+=dy*reach;
        if(prefs.bob){
          const sway=Math.sin(P.phase)*P.gait*(.012+.014*P.runMix);
          x+=sway*Math.cos(yaw);y-=sway*Math.sin(yaw);roll=-sway*.29;
          fov+=P.runMix*3.1;
        }
      }
      if(photoMode)fov=2*Math.atan(Math.tan(fov*RAD/2)/photo.zoom)/RAD;
      if(actor.visible){
        character.pose(P.phase,P.gait,P.runMix,P.grounded,P.vz,S.age,P.grounded&&P.support?.cap[0]==='rail');
        if(!third&&!photoMode){
          for(const {s,arm,fore} of character.parts){
            const dash=P.runMix*P.gait;
            arm.rotation.x=-.16+P.gait*s*Math.sin(P.phase)*(.43+.38*dash)-.26*dash;
            fore.rotation.x=-.28-1.04*dash;
            if(!P.grounded){arm.rotation.x=-.68+s*.19;fore.rotation.x=-.67}
          }
        }
      }
      c.position.set(x,eye,-y);c.rotation.set(pitch,-yaw,roll,'YXZ');
    }
    if(Math.abs(c.fov-fov)>.001||c.near!==near){
      c.fov=fov;c.near=near;c.updateProjectionMatrix();
    }
    c.updateMatrixWorld(true);
  }
}
function drawWorld(dt){
  gameView.update(dt);
  if(atlas.trail)atlas.trail.visible=S.mode!=='photo';
  E.level=P.surface.level;
  E.frame(S.air?air.x:P.x,S.air?air.y:P.y,S.air,air.radius);
}
function switchView(){
  if(S.air)return;
  prefs.third=!prefs.third;
  P.facing=P.yaw;
  gameView.reset();syncView();mark();
}
function syncView(){
  const label=prefs.third?'第三人称':'第一人称';
  $('perspective').querySelector('span').textContent=label;
  $('perspective').setAttribute('aria-label',label+'，切换视角');
}
const FILTERS=[
  ['原片','none'],['晴空','saturate(1.24) contrast(1.04) brightness(1.03)'],
  ['暖阳','sepia(.24) saturate(1.28) brightness(1.035)'],
  ['胶片','contrast(.9) saturate(.8) sepia(.12) brightness(1.055)'],
  ['黑白','grayscale(1) contrast(1.13)']
];
function albumDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('mustcraft.photos',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('album',{keyPath:'id'});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(new Error('照片库正由另一个窗口使用'));
  });
}
function albumQuery(db,method,data){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('album',method==='getAll'?'readonly':'readwrite');
    const s=tx.objectStore('album'), op=method==='getAll'?s.getAll():s[method](data);
    tx.oncomplete=()=>resolve(op.result);
    tx.onabort=tx.onerror=()=>reject(tx.error||op.error);
  });
}
class PhotoMode{
  constructor(){
    this.self=false;this.zoom=1;this.filter=0;this.pictures=[];this.db=null;
    this.loaded=this.restore();
    $('photoBack').onclick=()=>this.exit();
    $('grid').onclick=()=>{const g=$('thirds');g.hidden=!g.hidden;$('grid').classList.toggle('active',!g.hidden)};
    $('shutter').onclick=()=>this.capture();
    $('selfie').onclick=()=>this.flip();
    $('zoomMore').onclick=()=>this.changeZoom(1.18);
    $('zoomLess').onclick=()=>this.changeZoom(1/1.18);
    $('reviewPhoto').onclick=()=>this.pictures.length?this.review(this.pictures[0]):openJournal('album');
    $('closePrint').onclick=()=>closePanel();
    $('savePic').onclick=()=>this.export();
    $('deletePic').onclick=()=>this.remove();
    FILTERS.forEach(([title],i)=>$('filters').append(button(title,()=>this.apply(i),'filter')));
  }
  async restore(){
    try{
      this.db=await albumDB();
      this.pictures=(await albumQuery(this.db,'getAll')).sort((a,b)=>b.id-a.id);
      for(const p of this.pictures)p.url=URL.createObjectURL(p.file);
      this.thumbnail();
    }catch(error){this.db=null;console.warn('照片仅在本次游戏中保留',error.message)}
  }
  thumbnail(){
    const b=$('reviewPhoto');b.style.backgroundImage=this.pictures.length?'url('+this.pictures[0].url+')':'none';
    b.classList.toggle('filled',!!this.pictures.length);
  }
  open(){
    if(S.air)toggleAir(false);
    if(S.panel)closePanel(true);
    if(S.mode==='photo')return;
    clearControls();freeMouse();this.self=false;this.zoom=1;
    mode('photo');$('hud').hidden=true;$('photo').hidden=false;
    this.apply(0);this.changeZoom(1);$('selfie').classList.remove('active');
    gameView.reset();mark();
  }
  exit(){
    if(S.panel)closePanel(true);
    if(this.self)this.flip();
    clearControls();mode('play');$('photo').hidden=true;$('hud').hidden=false;
    gameCanvas.style.filter='none';gameView.reset();updateContext();mark();
  }
  flip(){

    if(!this.self){this.startPitch=P.pitch;this.startYaw=P.yaw;P.yaw+=PI;P.pitch=-.068}
    else{P.yaw=this.startYaw;P.pitch=this.startPitch}
    this.self=!this.self;this.zoom=1;this.changeZoom(1);
    $('selfie').classList.toggle('active',this.self);gameView.reset();mark();
  }
  changeZoom(mult){
    this.zoom=clamp(this.zoom*mult,.78,this.self?1.75:4);
    $('focusText').textContent=Number(this.zoom.toFixed(1))+'×';mark();
  }
  apply(n){
    this.filter=n;gameCanvas.style.filter=FILTERS[n][1];
    [...$('filters').children].forEach((b,i)=>b.classList.toggle('active',n===i));
    mark();
  }
  target(){
    if(this.self)return null;
    // A shot counts only if the landmark is in front of the lens and in frame.
    for(const task of STAMPS){
      const q=atlas.lookup[task.id];
      if(!q||!atlas.levels.local(q))continue;
      if(distance(P,q)>(task.id==='N'?21:16))continue;
      const v=new T.Vector3(q.tx,q.tz,-q.ty).project(E.camera);
      if(Math.abs(v.x)<.88&&Math.abs(v.y)<.86&&v.z>0&&v.z<1)return task;
    }
    return null;
  }
  updateLabel(){
    const t=this.target(),el=$('subject');
    $('lensInfo').textContent=(this.self?'自拍':'取景')+'  /  '+campusClock.describe();
    el.hidden=!t;
    if(t)el.textContent=(S.progress.has(t.id)?'已打卡 · ':'可打卡 · ')+t.title;
  }
  async capture(){
    if(this.busy||S.panel||S.mode!=='photo')return;
    this.busy=true;
    try{
      drawWorld(0);
      const stamp=this.target(),spot=stamp?.title||$('place').textContent.trim();
      const time=Date.now(),light=campusClock.describe(),canvas=document.createElement('canvas');
      canvas.width=gameCanvas.width;canvas.height=gameCanvas.height;
      const ctx=canvas.getContext('2d',{alpha:false});
      ctx.filter=FILTERS[this.filter][1];ctx.drawImage(gameCanvas,0,0);
      const file=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.955));
      if(!file)throw new Error('照片编码失败');
      this.recent={file,id:time,spot,filter:FILTERS[this.filter][0],light};
      const newStamp=!!stamp&&!S.progress.has(stamp.id);
      if(newStamp){S.progress.add(stamp.id);storeGame.write('stamps',[...S.progress]);$('journalBtn').classList.add('notify')}
      sfx.sound(newStamp?'badge':'camera');
      $('flash').classList.add('shot');setTimeout(()=>$('flash').classList.remove('shot'),85);
      await this.loaded;
      const pic=this.recent;this.pictures.unshift({...pic,url:URL.createObjectURL(file)});
      this.thumbnail();
      let saved=false;
      if(this.db){
        try{await albumQuery(this.db,'put',pic);saved=true}
        catch(error){console.warn('写入照片库失败',error.message)}
      }
      toast((newStamp?'打卡成功　'+spot+'　'+S.progress.size+' / '+STAMPS.length:saved?'已保存到相册':'已拍摄')+(saved?'':' · 仅本次可用，请下载原图'),2350);
      this.updateLabel();mark();
    }catch(error){console.error(error);toast('拍照失败，请重试')}
    finally{this.busy=false}
  }
  review(pic){
    if(!pic)return;
    this.selected=pic;this.confirmDelete=false;
    $('deletePic').innerHTML=icon('delete');$('deletePic').title='删除照片';
    openPanel('viewer',S.panel==='journal'?'journal':'');
    $('printPic').src=pic.url;
    $('printFoot').querySelector('strong').textContent=pic.spot;
    $('printFoot').querySelector('span').textContent=pic.light+' · '+pic.filter+'　'+new Date(pic.id).toLocaleString('zh-CN',{hour12:false});
  }
  export(){
    const a=document.createElement('a');
    a.download='MUSTCRAFT-'+this.selected.spot+'-'+this.selected.id+'.jpg';a.href=this.selected.url;
    document.body.append(a);a.click();a.remove();
  }
  async remove(){
    if(!this.confirmDelete){
      this.confirmDelete=true;$('deletePic').textContent='确认删除';return;
    }
    const pic=this.selected;
    if(this.db){try{await albumQuery(this.db,'delete',pic.id)}catch(error){console.warn(error);return toast('无法删除这张照片')}}
    this.pictures=this.pictures.filter(p=>p.id!==pic.id);URL.revokeObjectURL(pic.url);
    this.thumbnail();closePanel();toast('照片已删除');
  }
}
