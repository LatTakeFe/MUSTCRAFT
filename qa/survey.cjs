'use strict';
// Use the same player, surfaces and obstacle numbers as the single-file build.
const {Walker}=require('../src/player.js'),Grounds=require('../engine/walkmesh.js');
const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path'),assert=require('node:assert/strict');
let bytes=zlib.inflateSync(fs.readFileSync(path.join(__dirname,'../assets/campus.bin')));
const meta=JSON.parse(bytes.toString('utf8',4,4+bytes.readUInt32LE(0))),world=meta.map;bytes=null;
const data=require('../assets/game-data.json'),contacts=require('../assets/contacts.json');
const g=new Grounds(world,contacts).useGraph(data.nav),p=new Walker(g);
const lookup=id=>data.places.find(a=>a[0]===id).slice(3,5);
for(const id of ['NK','NKD','NKS','MXB','IW','GCN']){
 const at=lookup(id);
 assert.ok(g.stand(...at),id+' raw point must be usable without snapping');
 assert.ok(g.route(lookup('N'),at)?.length,id+' on foot');
}
const {pond,fish,tops}=world.details,[x,y]=pond.center,u=Math.cos(pond.axis),v=Math.sin(pond.axis);
const local=(a,b)=>[x+u*a-v*b,y+v*a+u*b];
const garden=world.surfaces.filter(([name])=>name.includes('观鱼木台')||name.includes('池畔踏步'));
assert.equal(garden.length,3);
const z=g.floor(...lookup('NK')),levels=garden.map(a=>a[1][0][2]).sort((a,b)=>a-b);
assert.ok(pond.level>z+.1&&levels[2]>pond.level+.05);
assert.equal(g.floor(...lookup('NKD')),levels[2]);assert.ok(!g.stand(x,y));
assert.equal(Object.keys(fish).length,23);
for(const [name,d]of Object.entries(fish)){
 assert.ok(meta.meshes.some(a=>a[0]===name));
 assert.ok(d.Z+d.length*.147+.01<pond.level,name+' dorsal fin');
 for(let a=0;a<2*Math.PI;a+=.08){
  const i=d.rx*Math.cos(a),j=d.ry*Math.sin(a);
  assert.ok(Grounds.inside(...local(i,j),pond.boundary),name+' orbit outside coping');
  assert.ok(!g.stand(...local(i,j)),name+' route over water');
 }
}
const stepped=local(-2.31,-5.66);
for(const hz of [15,30,60,90,120,144]){
 const frame=(d=0,run=false)=>p.step(1/hz,0,d,run);
 const heights=new Set();
 p.warp(...stepped,Math.atan2(-v,u));
 for(let j=0;j<Math.ceil(hz*2.28);j++){frame(1);heights.add(p.h)}
 assert.ok(levels.every(q=>[...heights].some(h=>Math.abs(h-q)<1e-12))&&p.grounded&&p.z===levels[2],'walk up at '+hz);
 for(let j=0;j<Math.ceil(hz*2.6);j++)frame(-1);
 assert.ok(p.grounded&&Math.abs(p.h-z)<.005,'walk off at '+hz);
 p.warp(...lookup('NKD'),Math.atan2(x-lookup('NKD')[0],y-lookup('NKD')[1]));
 for(let j=0;j<hz*2;j++){if(j===1)p.leap();frame(1,true)}
 assert.ok(p.grounded&&p.h===levels[2]&&g.stand(p.x,p.y),'pool collision '+hz);
 for(const [id,kind,h] of tops){
   const [X,Y,w,depth,a]=world.obstacles[id],c=Math.cos(a),s=Math.sin(a);
   assert.equal(contacts.boxes[id][0],kind);assert.ok(Math.abs(contacts.boxes[id][1]-h)<.001);
   const dist=()=>-(p.x-X)*s+(p.y-Y)*c;
   const gap=depth*.5+.58,start=[X+s*gap,Y-c*gap];
   assert.ok(g.stand(...start)&&!g.stand(X,Y),kind+' at '+id);
   p.warp(...start,-a);p.leap();let stop=false;
   for(let j=0;j<2*hz;j++){if(dist()>=-.15)stop=true;frame(stop?0:1)}
   assert.ok(p.grounded&&p.support?.cap===contacts.boxes[id]&&Math.abs(p.z-h)<.002,'cap '+id+' at '+hz);
 }
}
console.log('6 new destinations, water exclusion, 23 swimming paths, 3 rises and '+tops.length+' new landing surfaces OK at 15–144 Hz');
