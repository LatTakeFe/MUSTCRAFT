'use strict';
/* Layer and collision regression run without the renderer, on the release
   binary. Do not infer connectivity just from an A* path existing. Subdivide
   every leg into actual walking increments and pass them through travel(). */
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {Walker}=require('../src/player.js'),Grounds=require('../engine/walkmesh.js');
const data=require('../assets/game-data.json'),contacts=require('../assets/contacts.json');
let buf=zlib.inflateSync(fs.readFileSync(path.join(__dirname,'../assets/campus.bin')));
const meta=JSON.parse(buf.toString('utf8',4,4+buf.readUInt32LE(0))),world=meta.map;buf=null;
const g=new Grounds(world,contacts).useGraph(data.nav),levels={};
const site=id=>data.places.find(p=>p[0]===id).slice(3,5);
const local=(f,x,y)=>[f[0]+x*f[2]-y*f[3],f[1]+x*f[3]+y*f[2]];
const point=(id,x,y)=>local(world.levels[id].frame,x,y);
const seats=world.seats,frameI=[...seats.p,Math.cos(seats.axis),Math.sin(seats.axis)];
const ip=(x,y)=>local(frameI,x,y);
const yaw=(p,q)=>Math.atan2(q[0]-p[0],q[1]-p[1]);
let walked=0,samples=0;
function follow(G,line,label){
 assert.ok(line&&line.length>=2,label+' route missing');
 const p=new Walker(G);p.warp(...line[0]);
 for(let j=1;j<line.length;j++){
  const [a,b]=line[j-1],dx=line[j][0]-a,dy=line[j][1]-b,len=Math.hypot(dx,dy),N=Math.max(1,Math.ceil(len/.029));
  for(let i=1;i<=N;i++){
   const x=a+dx*i/N,y=b+dy*i/N;
   assert.ok(G.travel(p,x,y),label+' blocked on leg '+j+' at '+[x,y]);
   assert.ok(Math.abs(p.z-p.h)<.26,label+' discontinuity');
   p.z=p.h;samples++
  }
  walked+=len
 }
}
const start=site('N');
assert.equal(data.places.length,101);
assert.deepEqual(Object.keys(world.levels).sort(),['JH','NRT','P2','RL']);
assert.equal(world.levels.NRT.kind,'terrace');
assert.equal(world.levels.NRT.zones.length,0);
assert.equal(world.levels.NRT.volumes.filter(t=>t.at(-1)==='table').length,13);
assert.equal(world.levels.NRT.volumes.filter(t=>t.at(-1)==='bench').length,26);
assert.equal(world.levels.P2.volumes.filter(t=>t.at(-1)==='pingTop').length,2);
assert.ok(world.levels.JH.shots.wall&&world.levels.RL.shots.seal);
const zones=new Set(),gates=new Set(),ids=new Set(data.places.map(p=>p[0]));
let localStops=0;
for(const [id,d]of Object.entries(world.levels)){
 assert.ok(d.nav.connected>=1600,id);
 const L=levels[id]=Grounds.level(d);
 for(const zone of d.zones){
  assert.ok(meta.meshes.some(desc=>desc[6]===zone),zone);
  assert.ok(!zones.has(zone));zones.add(zone)
 }
 for(const p of d.portals){
  assert(!gates.has(p.id));gates.add(p.id);
  const a=p.street.slice(0,2),b=p.landing.slice(0,2);
  assert.ok(g.reachable(...a)&&L.reachable(...b),p.id+' arrival blocked');
  follow(g,g.route(start,a),'campus to '+p.id);
  for(const t of d.landmarks){
   assert.ok(L.reachable(...t.xy));
   follow(L,L.route(b,t.xy),p.id+' to '+t.id);
   follow(L,L.route(t.xy,b),t.id+' to '+p.id)
  }
 }
 for(const t of d.landmarks){
  assert(!ids.has(t.id));ids.add(t.id);localStops++;
  assert.ok(Number.isFinite(t.target[2])&&t.ref,t.id);
  for(const u of d.landmarks)if(u!==t)follow(L,L.route(t.xy,u.xy),t.id+' to '+u.id)
 }
 for(const [k,shot] of Object.entries(d.shots)){
  const [x,y,h]=shot.eye;
  assert.ok(L.reachable(x,y),k+' reference camera outside the usable floor');
  assert.ok(h-L.floor(x,y)>1.16&&h-L.floor(x,y)<1.85,k+' reference camera height');
 }
 const centre=d.yard.reduce((a,b)=>a.map((v,i)=>v+b[i]/d.yard.length),[0,0]);
 for(let i=0;i<d.yard.length;i++){
  const a=d.yard[i],b=d.yard[(i+1)%d.yard.length];
  for(const t of [.15,.35,.55,.75,.95]){
   const q=a.map((v,k)=>v+(b[k]-v)*t),p=new Walker(L),r=centre.map((v,i)=>q[i]+.004*(v-q[i]));
   p.warp(...r);
   assert.equal(L.free(...r,.308,p.z,true),false,id+' perimeter is open');
   assert.equal(L.free(...r,.308,p.z+1.47,true),false,id+' perimeter is vaultable')
  }
 }
}
assert.equal(localStops,15);assert.equal(gates.size,7);
for(const id of ['IST','IUP','IWT','IFR']){
 const root=site(id);
 assert.ok(g.reachable(...root),id);
 follow(g,g.route(start,root),'campus to '+id)
}
const rates=[15,30,60,90,120,144];
function face(G,a,b){
 assert(G.stand(...a),'blocked start '+a);
 const p=new Walker(G);p.warp(...a,yaw(a,b));return p
}
function drive(p,dt,t,v=1,run=true){
 for(let i=0;i<Math.round(t/dt);i++){p.step(dt,0,v,run);assert.ok(p.grounded,'lost ground at '+p.z+' '+p.h)}
 p.halt()
}
function jump(G,a,b,hz,want,length){
 const dt=1/hz,p=face(G,a,b);
 // A short walk into a prop must not step through the front face.
 drive(p,dt,1.2,1,false);const dist=Math.hypot(p.x-a[0],p.y-a[1]);
 assert.ok(dist<1.1,'unblocked '+want+' '+dist);
 p.warp(...a,yaw(a,b));p.leap();
 for(let n=0;n<Math.ceil(1.26*hz);n++)p.step(dt,0,n<Math.round(length*hz)?1:0,false);
 assert.ok(p.grounded&&p.support?.cap[0]===want,want+' '+[hz,p.support?.cap[0],p.z,p.x,p.y]);
 assert.ok(Math.abs(p.z-Grounds.crown(p.support,p.x,p.y))<.001);
 p.leap();let high=-Infinity;
 for(let n=0;n<Math.ceil(1.26*hz);n++){
  p.step(dt,0,0,false);high=Math.max(p.z,high);
  assert.ok(p.eye<G.overhead(p.x,p.y,p.h)-.08)
 }
 assert.ok(p.grounded&&p.jumpCount===2&&high-p.z>.42&&p.support?.cap[0]===want,want+' re-jump');
}
for(const hz of rates){
 const dt=1/hz;
 const q=face(g,ip(61.033,79.362),ip(61.033,68));
 drive(q,dt,2.11);
 assert.ok(Math.abs(q.h-4.1674)<.003,'south return '+q.h);
 drive(q,dt,2.22,-1);assert.ok(q.h<.24,'south descent');
 const r=face(g,ip(60.975,67.249),ip(-59.65,67.249));
 drive(r,dt,21.33);assert.ok(Math.hypot(r.x-ip(-59.29,67.249)[0],r.y-ip(-59.29,67.249)[1])<.125,'cross aisle '+hz);
 for(const x of [-58.58,...seats.aisles,58.58]){
  const u=face(g,ip(x,67.249),ip(x,74.19));drive(u,dt,1.29);
  assert.ok(u.h>=6.5&&u.h<7.22,'aisle '+x+' at '+hz+' Hz did not reach top '+u.h);
  drive(u,dt,1.41,-1);assert.ok(Math.abs(u.h-4.1674)<.013,'return to front '+x)
 }
 const J=levels.JH;
 for(const a of [-1,1])for(const b of [-1,1]){
  const p=face(J,point('JH',a*9.1,b*8.85),point('JH',a*19.3,b*8.85));
  drive(p,dt,1.812);assert.ok(Math.abs(p.h-J.level.base-3.92)<.002,'J upper landing '+hz);
  drive(p,dt,4.8166,-1,false);assert.ok(Math.abs(p.h-J.level.base)<.002)
 }
 jump(levels.P2,point('P2',-1.761,2.57),point('P2',.22,2.57),hz,'pingTop',.515);
 jump(levels.NRT,point('NRT',-16.921,-6.429),point('NRT',-15.18,-6.429),hz,'table',.494);
 jump(levels.RL,point('RL',4.989,18.767),point('RL',4.989,19.969),hz,'bin',.521);
 for(const [id,x,y] of [['JH',0,12.425],['P2',3.74,7.457]]){
  const L=levels[id],at=point(id,x,y),p=face(L,at,point(id,x,y+1)),limit=L.overhead(...at,p.h);
  p.leap();let max=0;
  for(let n=0;n<hz;n++){p.step(dt,0,0,false);max=Math.max(max,p.z);assert.ok(p.z+1.78<=limit+.002)}
  assert.ok(p.grounded&&max-p.z>.65&&max-p.z<1.143,id+' jumping under beam')
 }
}
console.log('Campus and level routes OK.',gates.size,'gates,',localStops,'local stops,',Math.round(walked),'m,',samples,'foot contacts. I and J stairs, overhead clearance and jumpable props at',rates,'Hz.');
