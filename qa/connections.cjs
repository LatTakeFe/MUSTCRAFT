'use strict';
// Exercise real controller movement across shared door coordinates, not just
// endpoints in the route graph. Run against the binary embedded by build.py.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),Grounds=require('../engine/walkmesh.js'),{Walker}=require('../src/player.js'),Network=require('../src/levels.js');
const binary=fs.readFileSync(path.join(root,'assets/campus.bin'));
const raw=zlib.inflateSync(binary),off=4+raw.readUInt32LE(0),meta=JSON.parse(raw.toString('utf8',4,off)),world=meta.map;
const g=new Grounds(world,require('../assets/contacts.json')).useGraph(require('../assets/game-data.json').nav);
const net=new Network(g,Grounds),doors=net.ports.filter(p=>p.walk),rates=[15,30,60,90,120,144];
assert.deepEqual(doors.map(p=>p.id).sort(),['JGT','JWG','P2G','RCT','RNO','RSO']);
assert.deepEqual(net.ports.filter(p=>!p.walk).map(p=>p.id),['NXO']);
assert.equal(net.surfaces.get('NRT').level.kind,'terrace');
// A door can be stepped through deliberately, but a leg on one side of it
// must never use its transfer rectangle as a shortcut. Check both sides.
for(const surface of [g,...net.surfaces.values()])for(const door of surface.passages||[]){
 const {X,Y,c,s,id}=door;
 assert.ok(surface.routeLine(X-.28*c,Y-.28*s,X,Y),id+' inaccessible sill');
 assert.ok(!surface.routeLine(X-.28*c,Y-.28*s,X+.28*c,Y+.28*s),id+' through-door shortcut');
 const {sx,sy,nx,step,links}=surface.net;
 const ix=Math.round((X-sx)/step),iy=Math.round((Y-sy)/step);
 const offsets=[1,-1,nx,-nx,nx+1,nx-1,-nx+1,-nx-1];
 const point=i=>[sx+i%nx*step,sy+Math.floor(i/nx)*step];
 for(let j=iy-8;j<=iy+8;j++)for(let i=ix-8;i<=ix+8;i++){
  const k=j*nx+i;
  for(let d=0;d<8;d++)if(links[k]&(1<<d)){
   const [x,y]=point(k),[u,v]=point(k+offsets[d]);
   for(let n=0;n<=24;n++)
    assert.ok(!surface.passage(x+(u-x)*n/24,y+(v-y)*n/24,surface.radius),id+' graph edge crosses door')
  }
 }
}
// Previously the direct leg from this pavement to JA entered R's north
// lobby. Walk the entire returned polyline in both directions.
const ja=require('../assets/game-data.json').places.find(q=>q[0]==='JA').slice(3,5);
for(const pair of [[[116,63.5611],ja],[ja,[116,63.5611]]]){
 const path=g.route(...pair),p=new Walker(g);p.warp(...pair[0]);
 assert.ok(path&&path.length>1);
 for(const [x,y]of path.slice(1)){
  const a=p.x,b=p.y,n=Math.ceil(Math.hypot(x-a,y-b)/.024);
  for(let k=1;k<=n;k++){
   const u=a+(x-a)*k/n,v=b+(y-b)*k/n;
   g.move(p,u-p.x,v-p.y);p.z=p.h;
   assert.ok(p.surface===g&&!p.lastPassage&&Math.hypot(p.x-u,p.y-v)<.00001,'JA outdoor leg at '+[u,v])
  }
 }
}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
let maxStep=0,maxSeam=0,crossings=0,checks=0,rises=0,maxDisplacement=0;
function traverse(p,points,label){
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],n=Math.ceil(dist(a,b)/.026);
  assert.ok(dist([p.x,p.y],a)<.0001,label);
  for(let k=1;k<=n;k++){
   const x=a[0]+(b[0]-a[0])*k/n,y=a[1]+(b[1]-a[1])*k/n,old=p.surface,low=p.h;
   p.surface.move(p,x-p.x,y-p.y);
   assert.ok(Math.hypot(x-p.x,y-p.y)<.00001,label+' blocked '+[i,k,x,y,p.h,p.surface.level?.id]);
   const dh=Math.abs(low-p.h);maxStep=Math.max(maxStep,dh);
   assert.ok(dh<.19,label+' riser '+dh);
   if(dh>.142)rises++;
   if(old!==p.surface){maxSeam=Math.max(maxSeam,dh);crossings++;assert.ok(dh<.054,label+' sill '+dh)}
   p.z=p.h;checks++
  }
 }
}
const rooms={};
for(const port of doors){
 const floor=net.surfaces.get(port.level),{x,y}=port.street,{axis:[c,s],via,half}=port.walk;
 const at=(t,u=0)=>[x+c*t-s*u,y+s*t+c*u];
 assert.ok(dist([port.landing.x,port.landing.y],at(0))<.00001);
 assert.ok(g.stand(...at(-.8))&&floor.stand(...at(.48)),port.id);
 for(const hz of rates)for(const run of [false,true])for(const u of [0,-.193,.193]){
  const p=new Walker(g);p.warp(...at(-.76,u),Math.atan2(c,s));
  const startYaw=p.yaw;
  let transitions=0;
  for(const dir of [1,-1]){
   p.yaw=Math.atan2(c*dir,s*dir);
   const measure=()=>c*(p.x-x)+s*(p.y-y);
   for(let i=0;i<2*hz&&dir*measure()<(dir===1?2.05:.51);i++){
    const old=p.surface,lx=p.x,ly=p.y,prev=p.h,yaw=p.yaw;
    p.step(1/hz,0,1,run);
    const ds=Math.hypot(p.x-lx,p.y-ly);
    assert.ok(ds<7.5/hz&&p.grounded,port.id+' movement '+ds+' at '+hz);
    maxDisplacement=Math.max(maxDisplacement,ds*hz);
    assert.ok(Math.abs(p.yaw-yaw)<1e-9);
    if(p.surface!==old){
     transitions++;crossings++;
     assert.ok(Math.abs(p.h-prev)<.063&&p.speed>1.62&&!p.support,port.id+' speed or sill');
     maxSeam=Math.max(maxSeam,Math.abs(p.h-prev))
    }
   }
   assert.equal(p.surface===g,dir===-1,port.id+' wrong floor');
   assert.ok(dir*measure()>(dir===1?1.85:.47),port.id+' no progress')
  }
  assert.equal(transitions,2);assert.ok(Number.isFinite(startYaw))
 }
 // A capsule outside the opening must not slip through the solid side panel.
 for(const u of [-half-.33,half+.33]){
  const p=new Walker(g);p.warp(...at(-.41,u),Math.atan2(c,s));
  for(let i=0;i<105;i++){p.step(1/60,0,1,true);assert.equal(p.surface,g,port.id+' side entry')}
 }
 const p=new Walker(g);p.warp(...at(-.722));
 const line=[at(-.722),at(.12),...via],before=rises;
 traverse(p,line,port.id);assert.equal(p.surface.level?.id,port.level);
 const steps=rises-before;
 if(port.id==='P2G'){assert.equal(steps,24);assert.ok(Math.abs(p.h-2.862)<.001)}
 if(port.id==='JGT')assert.equal(steps,2);
 rooms[port.id]={surface:port.level,steps,links:via.length,controllerRoundTrips:rates.length*6};
 traverse(p,line.slice().reverse(),port.id+' return');assert.equal(p.surface===g,true)
}
const {frame:[X,Y,C,S],alignment,limits:[start,end]}=world.serviceRoad;
function centre(x){
 const i=alignment.findIndex(([q])=>q>x),[a,l]=alignment[i-1],[b,r]=alignment[i];
 return l+(r-l)*(x-a)/(b-a)
}
const road=(x,h)=>[X+x*C-(centre(x)+h)*S,Y+x*S+(centre(x)+h)*C];
let roadChecks=0,maxDelta=0,low=1,high=-1;
const offsets=[-2.56,-2.16,-1.53,-.72,0,.72,1.53,2.16,2.56];
for(const lane of offsets){
 let prev;
 for(let x=start-.57;x<end+1;x+=.056){
  const pt=road(x,lane),h=g.floor(...pt),dh=h-g.grade(...pt);
  assert.ok(g.stand(...pt,.39),'blocked lane '+[x,lane]);
  assert.ok(dh>.061&&dh<.154,'hidden kerb '+[x,lane,dh]);
  if(prev!=null)maxDelta=Math.max(maxDelta,Math.abs(prev-h));
  low=Math.min(low,dh);high=Math.max(high,dh);prev=h;roadChecks++
 }
}
assert.ok(maxDelta<.029,'unexpected step');
for(const u of [-1.54,1.54]){
 const pts=[start-.57,...alignment.filter(([x])=>x>start&&x<end).map(a=>a[0]),end+.73].map(x=>road(x,u));
 const p=new Walker(g);p.warp(...pts[0]);traverse(p,pts,'lane');traverse(p,pts.reverse(),'reverse')
}
assert.equal(meta.correction.retiredInstances.length,2);
for(const [name,[x,y]]of meta.correction.retiredInstances){
 const [,base,v,t,n]=meta.meshes.find(a=>a[0]===name);
 assert.ok(n>0);
 for(let i=0;i<n;i++){
  const ptr=off+base+(v+t)*12+i*28;
  assert.ok(Math.hypot(raw.readFloatLE(ptr)-x,raw.readFloatLE(ptr+4)-y)>.2,'car left on lane')
 }
}
const result={mesh:crypto.createHash('sha256').update(binary).digest('hex'),rooms,controllerHz:rates,crossings,checks,maxStep,maxSeam,maxDisplacementMetresPerSecond:maxDisplacement,road:{offsets,roadChecks,maxDelta,low,high,extentMetres:end-start}};
console.log('Door crossings',crossings,'walk samples',checks,'max sill change',maxSeam.toFixed(4),'m. Road probes',roadChecks,'max step',maxDelta.toFixed(4),'m');
if(process.argv.includes('--write'))fs.writeFileSync(path.join(__dirname,'venues','connections.json'),JSON.stringify(result,null,2)+'\n')
