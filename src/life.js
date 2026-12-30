'use strict';
class CampusLife{
 constructor(){
  this.actors=[];this.visible=[];this.rigs=new Map();
  this.group=group(E.scene);this.group.name='校园同学';
  this.clip=new T.Frustum();this.matrix=new T.Matrix4();this.bounds=new T.Sphere(new T.Vector3(),1.16);
  this.time=0;this.lastDraw=0;this.range=touch?38:52;
  E.gentleWind.addEventListener('change',mark);
  // Exactly one walker per old placement. Spread identical looks apart,
  // but never infer a new population from map destinations or daily events.
  this.styles=Student.presets?.length||6;
  for(const [id,[x,y]] of G.map.npcStarts.entries()){
   const random=rng(Math.imul(id+1,2654435761));
   const home={x,y},space=new Array(this.styles).fill(Infinity);
   for(const b of this.actors)space[b.style]=Math.min(space[b.style],distance(home,b));
   const style=space.indexOf(Math.max(...space));
   this.actors.push({id,home,x,y,z:G.floor(x,y),style,random,
    speed:1.02+.53*random(),phase:random()*TAU,gait:0,offset:random()*25,
    wait:random()<.36?1+random()*4:0,hold:0,blocked:0,index:0})
  }
  for(const a of this.actors){
   // A two-leg outing can only meet walkers whose homes are close.
   a.neighbours=this.actors.filter(b=>b!==a&&distance(a,b)<19);
   const b=a.neighbours.find(b=>distance(a,b)<1.2);
   // Neighbours standing shoulder to shoulder first try the same heading.
   const sign=b&&a.id>b.id?-1:1;
   const bearing=b?Math.atan2((a.y-b.y)*sign,(b.x-a.x)*sign):a.random()*TAU;
   const first=this.destination(a,bearing);
   const second=this.destination(a,Math.atan2(a.x-first.x,a.y-first.y)+a.random()-.5);
   a.path=[first,a.home,second,a.home];
   a.yaw=Math.atan2(first.x-a.x,first.y-a.y);
   a.rest=a.yaw
  }
 }
 // Plan once. The old navigation graph has holes at some exact spawn
 // coordinates. Connect the original centre to a verified walkable endpoint
 // directly, without snapping whole clusters or searching the map per frame.
 destination(a,bearing){
  const length=5.5+2*a.random();
  for(const scale of [1,.63,.36,.18,.1]){
   const r=length*scale;
   for(let j=0;j<16;j++){
    const angle=bearing+Math.ceil(j/2)*(j%2?1:-1)*PI/8;
    const dx=r*Math.sin(angle),dy=r*Math.cos(angle);
    const q={x:a.x+dx,y:a.y+dy};
    if(a.neighbours.some(b=>this.gap(a,q,b.home)<.73))continue;
    if(G.reachable(q.x,q.y,.37)&&this.clear(a,q))return q
   }
  }
  console.warn('步道过窄，学生留在原位',a.id);
  return a.home
 }
 gap(p,q,b){
  const dx=q.x-p.x,dy=q.y-p.y;
  const t=clamp(((b.x-p.x)*dx+(b.y-p.y)*dy)/(dx*dx+dy*dy||1),0,1);
  return Math.hypot(b.x-p.x-t*dx,b.y-p.y-t*dy)
 }
 clear(p,q){
  for(const port of atlas.levels.ports){
   if(this.gap(p,q,port.street)<(port.walk?port.walk.half+.85:port.range+.55))return false
  }
  return G.line(p.x,p.y,q.x,q.y,.37)
 }
 // Forecast the closest approach, then take a real step to one side.
 // Keep the point we left so the way back never cuts an untested corner.
 yieldTo(a,dt){
  const dx=a.x-P.x,dy=a.y-P.y,d=Math.hypot(dx,dy);
  if(d>4.6)return false;
  const speed=Math.hypot(P.vx,P.vy);
  const t=clamp((P.vx*dx+P.vy*dy)/(speed*speed||1),0,.77);
  const x=dx-t*P.vx,y=dy-t*P.vy,h=Math.hypot(x,y);
  if(h>1.02)return false;
  const back=a.back||{x:a.x,y:a.y};
  // Test the entire sidestep before committing. A short probe can trap
  // someone against a planter even when there is room on the other side.
  const angle=t&&speed>.2?Math.atan2(P.vy,-P.vx)+(dx*P.vy-dy*P.vx<0?PI:0):Math.atan2(dx,dy);
  for(const turn of [0,PI,.35,-.35,PI-.35,PI+.35,.75,-.75,PI-.75,PI+.75,.96,-.96,PI-.96,PI+.96]){
   const u=Math.sin(angle+turn),v=Math.cos(angle+turn);
   const side=t?Math.abs((u*P.vy-v*P.vx)/speed):1;
   const room=t?(dx*P.vy-dy*P.vx)*Math.sign(u*P.vy-v*P.vx)/speed:d;
   const length=clamp((1.09-room)/side,.06,1.75);
   const q={x:a.x+length*u,y:a.y+length*v};
   if(distance(q,back)>1.86||distance(q,P)<.8||a.neighbours.some(b=>this.gap(a,q,b)<.73))continue;
   if(!this.clear(a,q)||!this.clear(q,back))continue;
   const step=Math.min(length,Math.max(dt*2.55,.8-d));
   const p={x:a.x+step*u,y:a.y+step*v};
   if(distance(p,P)<.77||!this.clear(p,back))continue;
   a.back=back;a.hold=.5;
   this.move(a,p,step);
   return true
  }
  return false
 }
 move(a,q,d){
  a.x=q.x;a.y=q.y;a.z=G.floor(a.x,a.y);
  a.phase+=d*4.44
 }
 footfall(a){
  if(sfx.campus?.effect('step',a))return;
  const c=sfx.ctx,d=distance(a,P);
  if(d>=5||!prefs.sfx||!c||c.state!=='running'||!G.line(P.x,P.y,a.x,a.y,.18))return;
  const at=c.currentTime,source=c.createBufferSource(),low=c.createBiquadFilter(),gain=c.createGain();
  source.buffer=sfx.noise;low.frequency.value=780;
  const pan=c.createStereoPanner();
  pan.pan.value=Math.sin(Math.atan2(a.x-P.x,a.y-P.y)-P.yaw);
  gain.gain.setValueAtTime(.00001,at);
  gain.gain.linearRampToValueAtTime(.032*(1-d/5),at+.006);
  gain.gain.exponentialRampToValueAtTime(.00001,at+.107);
  source.connect(low).connect(gain).connect(pan).connect(c.destination);
  source.start(at,(a.phase%1)*.35);source.stop(at+.11)
 }
 advance(a,dt,quiet){
  if(this.yieldTo(a,dt))return;
  if(a.hold>0){a.hold-=dt;return}
  if(a.wait>0&&!a.back){
   a.wait=Math.max(0,a.wait-dt);
   a.yaw+=diff(a.rest,a.yaw)*Math.min(1,dt*2.3);
   return
  }
  const goal=a.back||a.path[a.index],length=distance(a,goal);
  const turn=diff(Math.atan2(goal.x-a.x,goal.y-a.y),a.yaw);
  a.yaw+=clamp(turn,-dt*3.9,dt*3.9);
  if(Math.abs(turn)>.46)return;
  const d=Math.min(length,dt*a.speed*(quiet?.81:1)),u=length?d/length:1;
  const p={x:a.x+(goal.x-a.x)*u,y:a.y+(goal.y-a.y)*u};
  if(distance(P,p)<1.08||a.neighbours.some(b=>distance(p,b)<.73)){
   // If two routes meet, one student waits, then turns back along the
   // same clear segment. Never force either the player or a peer aside.
   a.blocked+=dt;
   if(!a.back&&a.blocked>.8+a.id%5*.17){
    a.index=(a.index+(a.index%2?3:1))%4;
    a.blocked=0
   }
   return
  }
  a.blocked=0;
  this.move(a,p,d);
  if(d===length){
   if(a.back){a.back=null;return}
   a.index=(a.index+1)%4;
   a.wait=(a.index%2?1.8:1)+a.random()*(quiet?6:3.3);
   a.rest=a.yaw+(a.random()-.5)*2.1
  }
 }
 step(dt,now){
  if(!prefs.students||P.surface!==G||E.gentleWind.matches)return;
  const hour=campusClock.read().minute/60,quiet=hour<7||hour>=21;
  this.time+=dt;
  let moving=false;
  for(const a of this.actors){
   const d=distance(P,a);
   if(d>this.range+10)continue;
   const phase=a.phase,yaw=a.yaw;
   this.advance(a,dt,quiet);
   if(Math.floor(phase/PI)!==Math.floor(a.phase/PI))this.footfall(a);
   a.gait+=((phase===a.phase?0:1)-a.gait)*(1-Math.exp(-dt*18));
   if(a.gait<.001)a.gait=0;
   if(d<this.range&&(a.gait||Math.abs(yaw-a.yaw)>.001)&&this.inView(a))moving=true
  }
  if(now-this.lastDraw>(moving?(touch?63:38):135)&&(moving||this.visible.length))mark()
 }
 inView(a){
  this.bounds.center.set(a.x,a.z+.92,-a.y);
  return this.clip.intersectsSphere(this.bounds)
 }
 clearView(a,eye){
  // Keep both chase and selfie lenses clear along the arm to the player.
  const dx=eye.x-P.x,dy=-eye.z-P.y,u=a.x-P.x,v=a.y-P.y;
  const t=clamp((dx*u+dy*v)/(dx*dx+dy*dy||1),0,1);
  return Math.hypot(u-t*dx,v-t*dy)>.74
 }
 rig(i){
  if(this.rigs.has(i))return this.rigs.get(i);
  const fallback=[
   {hair:2,hue:1,shirt:2,bag:1,eye:1,glasses:2},
   {hair:1,hue:0,shirt:4,bag:0,tone:2,face:2},
   {hair:3,hue:3,shirt:5,bag:4,tone:0,glasses:1},
   {hair:1,hue:2,shirt:3,bag:2,tone:3},
   {hair:0,hue:1,shirt:1,bag:3,face:0},
   {hair:1,hue:3,shirt:0,bag:5,glasses:1}
  ];
  const presets=Student.presets?.length?Student.presets:fallback;
  const actor=new Student({...STYLE0,...presets[i%presets.length]});
  // A soft contact patch anchors the feet without changing the campus
  // shadow map, which intentionally refreshes only after large moves.
  if(!this.shade){
   const geo=new T.CircleGeometry(.42,20),colors=[];
   for(let n=0;n<geo.attributes.position.count;n++)colors.push(.04,.06,.1,n?0:.46);
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));
   this.shade=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false}));
   this.shade.rotation.x=-PI/2;this.shade.position.y=.017;this.shade.scale.y=.66
  }
  actor.root.add(this.shade.clone());this.group.add(actor.root);this.rigs.set(i,actor);
  return actor
 }
 show(camera){
  this.visible.length=0;this.lastDraw=performance.now();
  // Live view and the shutter use the same poses and camera frustum.
  this.group.visible=prefs.students&&!S.air&&P.surface===G&&(S.mode==='play'||S.mode==='photo');
  if(!this.group.visible)return;
  for(const actor of this.rigs.values())actor.root.visible=false;
  this.clip.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const candidates=this.actors.filter(a=>distance(a,P)<this.range&&this.inView(a)&&this.clearView(a,camera.position));
  candidates.sort((a,b)=>distance(a,P)-distance(b,P));
  const still=E.gentleWind.matches;
  for(const a of candidates){
   if(this.visible.length>=(touch?7:10))break;
   // Reuse full Student rigs by appearance. Only simultaneously visible
   // classmates need separate copies, including any deforming clothing.
   let key=a.style;
   while(this.rigs.get(key)?.root.visible)key+=this.styles;
   const actor=this.rig(key),root=actor.root,t=this.time+a.offset;
   root.visible=true;root.position.set(a.x,a.z,-a.y);root.rotation.y=PI-a.yaw;
   actor.pose(a.phase,still?0:a.gait,0,true,0,t);
   if(!still&&actor.head){
    const idle=1-a.gait;
    actor.head.rotation.y+=idle*.36*Math.sin(t*1.19);
    actor.head.rotation.x+=idle*.055*Math.cos(t*1.7)
   }
   this.visible.push(a)
  }
 }
}
