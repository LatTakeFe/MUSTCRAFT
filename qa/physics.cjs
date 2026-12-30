'use strict';
const {Walker}=require('../src/player.js'),Grounds=require('../engine/walkmesh.js');
const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path'),assert=require('node:assert/strict');
let buf=zlib.inflateSync(fs.readFileSync(path.join(__dirname,'../assets/campus.bin')));
let world=JSON.parse(buf.toString('utf8',4,4+buf.readUInt32LE(0))).map;buf=null;
let data=JSON.parse(fs.readFileSync(path.join(__dirname,'../assets/game-data.json')));
const contacts=require('../assets/contacts.json');
const g=new Grounds(world,contacts).useGraph(data.nav),p=new Walker(g),n=new Walker(g);
const site=id=>data.places.find(q=>q[0]===id).slice(3,5);
const [sx,sy]=site('N4'),[tx,ty]=site('N5'),landing=g.floor(tx,ty),base=g.floor(sx,sy);
assert.ok(landing-base>.7 && landing-base<.85);
for(const hz of [15,30,60,90,120,144]){
 p.warp(...site('N'));p.leap();let max=0,land=0;
 for(let i=1;i<=hz*1.5;i++){
  p.step(1/hz,0,0,false);max=Math.max(p.z-p.h,max);
  if(i===Math.ceil(hz*.3))p.leap();
  if(p.grounded&&!land)land=i/hz;
 }
 // v = 7.6 m/s, g = 20 m/s². Compare the sampled apex and first grounded frame
 // with the ballistic solution, allowing one frame for the landing event.
 assert.ok(Math.abs(max-1.444)<.012);assert.equal(p.jumpCount,1);assert.ok(land>=.76-1e-8&&land<.76+1/hz+1e-8);assert.equal(p.z,p.h);
 // Traverse the five outdoor treads from the lower plaza to the podium and back.
 p.warp(sx,sy,Math.atan2(tx-sx,ty-sy));
 for(let i=0;i<Math.round(hz*1.55);i++)p.step(1/hz,0,1,false);
 assert.ok(Math.hypot(p.x-tx,p.y-ty)<.33);assert.ok(Math.abs(p.h-landing)<.008);
 for(let i=0;i<Math.round(hz*1.6);i++)p.step(1/hz,0,-1,false);
 assert.ok(Math.hypot(p.x-sx,p.y-sy)<.11);assert.ok(Math.abs(p.h-base)<.008);
 // A sprint and jump into the facade must leave the player outside the footprint.
 const [ex,ey]=world.sites.library;
 p.warp(ex+3.27,ey+.978,Math.atan2(-3.27,-.978));
 for(let i=0;i<hz*2;i++){
  if(i===Math.round(hz*.58))p.leap();
  p.step(1/hz,0,1,true);
  assert.ok(!Grounds.inside(p.x,p.y,world.buildings.N));assert.ok(g.stand(p.x,p.y));
 }
 assert.ok(p.speed<.01&&p.grounded&&Math.hypot(p.x-ex,p.y-ey)<.5);
}
let first=g.nearest(-60.713,-46.782,65,.36),count=0;
for(const it of data.places){
 const [id,name,area,x,y]=it,q=g.nearest(x,y,65,.36);
 assert.ok(q,id);assert.ok(g.stand(...q));let path=g.route(first,q);assert.ok(path,id);
 n.warp(...q);n.leap();for(let i=0;i<60;i++)n.step(1/60,0,0,false);assert.ok(n.grounded);assert.equal(n.z,g.floor(...q));count++
}
const loc=world.sites.library;assert.ok(g.stand(...loc));assert.ok(g.route(first,loc));
console.log('Jump, landing, outdoor stairs, facade collisions at 6 frame rates. '+count+' accessible outdoor destinations. Library approach OK.');

// These fixtures are exported geometry, not empty test colliders. They include
// a sloped planter, a narrow rail and two different circular footprints.
const fixtures=[
 ['bin',317,1],['planter',310,-1],['planter',1136,1],['bench',318,1],
 ['rail',585,1],['rail',1462,-1],['pot','D21',-1],['bollard','D308',-1]
];
function obstacle(kind,id,sign,hz){
 const disc=typeof id==='string',index=disc?+id.slice(1):id;
 const [x,y,w,d,a]=disc?world.discs[index]:world.obstacles[index];
 const cap=(disc?contacts.discs:contacts.boxes)[index],tag=kind+' '+id+' @ '+hz+' Hz';
 assert.equal(cap[0],kind,tag);
 const heading=disc?0:a,depth=disc?w:d/2,u=-sign*Math.sin(heading),v=sign*Math.cos(heading);
 const at=t=>[x+u*t,y+v*t],pos=()=>(p.x-x)*u+(p.y-y)*v,yaw=Math.atan2(u,v);
 const tick=(f=0,run=false,side=0)=>p.step(1/hz,side,f,run,false);
 const advance=(sec,f=0,run=false,side=0)=>{for(let i=0;i<Math.round(sec*hz);i++)tick(f,run,side)};
 const launch=at(-depth-.47);
 assert.ok(g.stand(...launch),tag);assert.ok(!g.stand(x,y),tag);
 p.warp(...launch,yaw);advance(.5,1);
 assert.ok(pos()<=-depth-.30&&pos()>-depth-.38&&p.grounded&&!p.support,tag+' walk blocked');
 const takeoff=p.z;
 p.leap();let released=false,landed=false;
 for(let i=0;i<Math.ceil(1.4*hz);i++){
  if(pos()>=-.125)released=true;
  tick(released?0:1);
  if(p.grounded){assert.equal(p.support?.cap,cap,tag+' catch');landed=true}
  assert.ok(Math.abs(p.eye-p.z-1.58)<.005,tag+' continuous camera');
 }
 const top=()=>cap[1]+(cap[2]||0)*(p.x-x)+(cap[3]||0)*(p.y-y);
 assert.ok(landed&&p.grounded&&p.z-takeoff>.18&&Math.abs(p.z-top())<.001,tag+' support');
 const hold=[p.x,p.y,p.z];advance(1.5);assert.deepEqual([p.x,p.y,p.z],hold,tag+' stable');
 p.leap();advance(.25);assert.ok(!p.grounded&&p.z>hold[2]+1,tag+' relaunch');
 p.leap();advance(.92);assert.equal(p.jumpCount,2,tag+' no extra jump');
 assert.ok(p.grounded&&p.z===hold[2]&&p.support?.cap===cap,tag+' same landing');
 if(kind==='rail'){
  const old=pos();advance(.68,0,false,1);
  assert.ok(p.grounded&&p.support?.cap===cap&&Math.abs(pos()-old)<.001,tag+' balance');
  assert.ok(Math.hypot(p.x-hold[0],p.y-hold[1])>1.35,tag+' walk along bar');
  advance(.72,0,false,-1);advance(.5);
 }
 let fell=false;
 for(let i=0;i<Math.ceil(hz*1.1);i++){
  tick(-1);
  if(!p.grounded&&p.vz<0&&p.z>g.floor(p.x,p.y)+.04)fell=true
 }
 advance(.55);
 assert.ok(fell&&p.grounded&&!p.support&&p.z===g.floor(p.x,p.y)&&pos()<-depth-.3,tag+' walk off');
 assert.equal(p.jumpCount,2,tag+' no automatic hop');
 const run=at(-depth-3.48);assert.ok(g.stand(...run),tag);
 p.warp(...run,yaw);advance(.35,1,true);p.leap();
 let crossed=false;
 for(let i=0;i<Math.ceil(hz*.86);i++){
  const prev=pos();tick(1,true);
  if(prev<=0&&pos()>0)crossed=true;
  if(Math.abs(pos())<depth+.1)assert.ok(!p.grounded&&p.z>top(),tag+' clear top');
  if(p.grounded)assert.notEqual(p.support?.cap,cap,tag+' no contact on run');
 }
 advance(.55);
 assert.ok(crossed&&p.grounded&&pos()>depth+.2&&!p.support&&p.jumpCount===1,tag+' land beyond');
 p.warp(...launch,yaw);assert.equal(p.support,null,tag+' warp clears support')
}
for(const hz of [15,30,60,90,120,144])for(const f of fixtures)obstacle(...f,hz);
console.log('Standing, re-jump, walk-off and sprint clearance checked on '+fixtures.length+' real obstacles at 6 frame rates.');
