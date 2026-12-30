'use strict';
// MUSTCRAFT owns the full lifetime of a single player and a single WebGL world.
let previousTime=0, initPromise=null, frames=0, lastHud=0;
function replaceAvatar(){
  character?.dispose();
  character=new Student(look);
  E.scene.add(character.root);
  mark();
}
function pictureQuality(){
  let setting=prefs.quality;
  E.scale=setting==='high'?1.55:setting==='low'?.44:touch?.76:.92;
  E.contact=!!E.post && (setting==='high'||(setting==='auto'&&!touch));
  E.reflection.enabled=setting!=='low';
  E.resize();fixtureReset();
}
function resizeGame(){
  if(!E)return;
  E.resize();
  if(S.panel==='chronos')campusClock.refresh();
  if(S.panel==='atlas')atlas.draw();
  if(S.panel==='dresser')uiDraft.draw();
  mark();
}
function pointPlayer(it){
  const dx=it.tx-it.x,dy=it.ty-it.y;
  const yaw=Number.isFinite(dx)?Math.atan2(dx,dy):P.yaw;
  const height=P.surface.floor(it.x,it.y);
  const pitch=Number.isFinite(it.tz)?Math.atan2(it.tz-height-1.58,Math.hypot(dx,dy)):0;
  P.warp(it.x,it.y,yaw,clamp(pitch,-.48,.52),height);
  S.place=it; S.stamp=null; S.action=null;
  gameView.reset(); fixtureReset();
}
function go(it){
  if(!it||!Number.isFinite(it.x)||!Number.isFinite(it.y))return;
  const ground=atlas.levels.surface(it);
  if(!ground)return toast('这个区域暂时无法进入。');
  const pos=ground.stand(it.x,it.y)?[it.x,it.y]:ground.nearest(it.x,it.y,7);
  if(!pos)return toast('这个落点无法站立，请选择附近的空地。');
  if(S.panel)closePanel(true);
  if(S.mode==='photo')photo.exit();
  if(S.air)toggleAir(false);
  clearControls();atlas.stop();
  P.surface=ground;
  pointPlayer({...it,x:pos[0],y:pos[1]});
  cover();sfx.sound('warp');arrival(it.name,it.area);
  updateContext();atlas.draw(true);mark();
}
function toggleAir(on){
  if(S.panel)closePanel(true);
  if(on===S.air)return;
  clearControls();freeMouse();S.air=on;
  if(on){
    air.x=P.x;air.y=P.y;air.yaw=P.yaw;air.elevation=1.09;air.radius=258;
  }
  $('skyHelp').hidden=!on;
  for(const k of ['aim','walkMode','keyHelp','touch','heroBtn','photoBtn'])$(k).hidden=on;
  $('action').hidden=true;
  document.body.classList.toggle('aerial',on);fixtureReset();updateContext();
}
function dropAt(x,y){
  if(!S.air)return;
  const ray=new T.Raycaster();
  ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},E.camera);
  const o=ray.ray.origin,d=ray.ray.direction;
  const hit=G.intersect([o.x,-o.z,o.y],[d.x,-d.z,d.y]);
  if(!hit)return toast('请选择校园范围内的地面。');
  const pos=G.nearest(hit[0],hit[1],36,.36);
  if(!pos)return toast('附近没有可以落地的空地。');
  P.yaw=air.yaw;go({id:'',name:'自由落点',area:'澳门科技大学',x:pos[0],y:pos[1]});
}
async function createWorld(){
  progress(3);await waitForPaint();
  const data=await CampusRenderer.decode(progress);
  await waitForPaint();
  const world=data.meta.map;
  // Older bundles put stationary pedestrian cylinders in the collision map.
  if(world.people){world.npcStarts??=world.people;delete world.people}
  G=new Grounds(world,BAG.contacts).useGraph(BAG.nav);
  E=new CampusRenderer($('scene'),data.meta);
  gameCanvas=E.canvas;
  gameCanvas.addEventListener('webglcontextlost',ev=>{
    ev.preventDefault();clearControls();S.ready=false;warnGame(new Error('WebGL 图形上下文丢失'));
  });
  const lighting=E.lightTextures();
  await Promise.all([E.populate(data,progress),lighting]);
  data.buffer=null;progress(82);await waitForPaint();
  await $('emblem').decode();
  atlas=new Atlas(G);
  P=new Walker(G,event=>sfx.sound(event));
  replaceAvatar();
  gameView=new GameView(); photo=new PhotoMode();
  initInterface();bindControls();pictureQuality();campusClock.init();
  E.life=new CampusLife();
  const spawn=atlas.lookup.N;
  pointPlayer(spawn);
  progress(91);await waitForPaint();
  drawWorld(0);progress(100);await waitForPaint();
  firstLaunch.ready=true;S.ready=true;
  if(firstLaunch.clicked)enterGame();
  requestAnimationFrame(tick);
}
function enterGame(){
  if(!S.ready||!firstLaunch.clicked)return;
  const beginning=!S.processed;
  S.processed=true;mode('play');$('title').hidden=true;$('hud').hidden=false;
  $('load').hidden=true;$('start').hidden=false;$('start').blur();
  previousTime=performance.now(); S.showHelp=previousTime+10500;
  if(beginning)arrival('图书馆广场','澳 门 科 技 大 学');
  syncDirection();updateContext();atlas.draw(true);cover();mark();
}
window.enterGame=enterGame;
window.requestWorld=()=>{
  if(!initPromise)initPromise=createWorld().catch(warnGame);
};
function tick(now){
  const elapsed=Math.max(0,(now-previousTime)/1000);
  const dt=Math.min(.12,elapsed);previousTime=now;
  sfx.campus?.update(now);
  if(S.ready&&allowed()&&S.mode!=='title'){
    S.age+=dt;
    campusClock.update(elapsed,now);
    if(S.mode==='play'){
      const before=P.surface;
      stepInput(dt);
      if(before!==P.surface)atlas.throughDoor();
      if(S.goal)atlas.updateRoute(now);
      if(!S.air&&now-lastHud>95){updateContext();lastHud=now}
      if(!S.air&&S.lastMoving&&P.speed<.01){S.lastMoving=false;mark()}
      if(P.speed>.01)S.lastMoving=true;
    }
    if(!S.air)E.life.step(dt,now);
    if(S.dirty || (!S.air&&E.pond.animate(now)) || (S.mode==='play'&&!S.air&&prefs.third&&now-S.lastRender>88)){
      S.dirty=false;drawWorld(dt);
      S.lastRender=now;frames++;
      if(S.mode==='play'){
        if(now-miniTimer>60||P.speed<.01){atlas.draw(true);miniTimer=now}
        drawCompass();atlas.markerScreen();
      }else photo.updateLabel();
    }
  }
  requestAnimationFrame(tick);
}
addEventListener('resize',resizeGame);
if(firstLaunch.clicked)window.requestWorld();
