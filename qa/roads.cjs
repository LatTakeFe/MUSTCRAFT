'use strict';
// Run after import_campus.py. Indices refer to the frozen walkmap drive order.
// Test the same packed pavement, obstacles and sliding collisions as the player.
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const Grounds=require('../engine/walkmesh.js'),{Walker}=require('../src/player.js');
const bin=zlib.inflateSync(fs.readFileSync(require.resolve('../assets/campus.bin')));
const meta=JSON.parse(bin.toString('utf8',4,4+bin.readUInt32LE(0))),w=meta.map;
const g=new Grounds(w,require('../assets/contacts.json')),route=i=>w.drives[i][1];
for(const [a,b] of [[15,174],[175,33],[175,69],[175,65],[14,177],[55,177],[174,16],[16,175],[16,158],[16,159],[156,114],[17,101],[17,112],
 [111,112],[112,113],[101,176],[176,18],[18,177],[177,56],[83,56],[56,82],[82,116],
 [34,40],[108,84],[84,60],[84,66],[60,86],[60,85],[86,100],[100,98],[100,167],
 [39,168],[141,168],[142,168],[101,168],[98,64],[64,154],[63,64],[42,99],[63,99],[64,99],[98,99]]){
 assert(route(a).some(([x,y])=>route(b).some(([u,v])=>Math.hypot(x-u,y-v)<.002)),
        'missing shared junction '+a+' / '+b);
}
// Verify actual 3D deck triangles at former gaps. A centreline or contact-only
// patch must not pass. Mesh coordinates are quantised in mm above world zero.
const deck=meta.meshes.find(m=>m[0]==='Campus | Carriageways and tapered aprons');
assert(deck,'missing carriageway geometry');
const start=4+bin.readUInt32LE(0)+deck[1],faces=start+12*deck[2];
function vertex(i){
 const pos=start+12*bin.readUInt32LE(faces+4*i);
 return [0,4,8].map(k=>bin.readInt32LE(pos+k)*.001);
}
const triangles=Array.from({length:deck[3]},(_,i)=>[vertex(i*3),vertex(i*3+1),vertex(i*3+2)]);
function deckHeight(x,y){
 let top=-Infinity;
 for(const [a,b,c] of triangles){
  const cross=(p,q)=>(p[0]-x)*(q[1]-y)-(p[1]-y)*(q[0]-x);
  const u=cross(b,c),v=cross(c,a),w=cross(a,b),area=u+v+w;
  if(Math.abs(area)<1e-6||Math.min(u/area,v/area,w/area)<-1e-6)continue;
  top=Math.max(top,(a[2]*u+b[2]*v+c[2]*w)/area);
 }
 return top;
}
for(const [x,y] of [[-278.79,-41.38],[-248.87,-103.25],[-158.24,-1.99],[-182.49,51.04],
 [-118.95,48.06],[-44.06,139.56],[-9.74,175.79],[-32.36,185.07],[-142.55,-135.29],
 [-88.92,-114.34],[-110.2,-169.83],[-62.15,-153.65],[73.45,-84.04],[154.51,-57.91],
 [181.66,-73],[193.14,-13.43],[-69.37,-45.18],[30.02,183.48]]){
 const h=deckHeight(x,y);
 assert(Math.abs(g.floor(x,y)-h)<.005,'missing deck or mismatched contact '+[x,y,h,g.floor(x,y)]);
}
// Use the surveyed P front as a fixed frame so moving the map alone cannot
// make the old blocked junction pass. Test paint from the packed triangles.
const cos=-.85447652792,sin=-.51949000302,px=193.502744,py=-22.4731;
const p=(x,y)=>[px+cos*x-sin*y,py+sin*x+cos*y];
const local=(x,y)=>[(x-px)*cos+(y-py)*sin,(y-py)*cos-(x-px)*sin];
const colors=Object.keys(meta.colors);
let paintChecks=0;
for(const name of ['Lane markings & crossings','Road markings | Edges, seams and crossings',
                   'P | Crossing, island and motor parking','P | Cut pavers, support ties and handles']){
 const mesh=meta.meshes.find(m=>m[0]===name);
 assert(mesh&&!mesh[4],name);
 const v=4+bin.readUInt32LE(0)+mesh[1],t=v+12*mesh[2],c=t+12*mesh[3];
 for(let i=0;i<mesh[3];i++){
  const material=colors[bin.readUInt16LE(c+2*i)];
  if(!['line','roadmark','chalk','white','rdIvory','rdYellow'].includes(material))continue;
  const point=j=>{
   const pos=v+12*bin.readUInt32LE(t+12*i+4*j);
   return [0,4,8].map(k=>bin.readInt32LE(pos+k)*.001);
  };
  const a=point(0);
  if(Math.abs(a[0]-px)>115||Math.abs(a[1]-py)>80)continue;
  const b=point(1),d=point(2),[u,vv,z]=a.map((n,k)=>(n+b[k]+d[k])/3);
  const [x,y]=local(u,vv);
  if(x<35||x>60.1||y< -93||y>28.79)continue;
  if(name==='Lane markings & crossings'){
   assert(y>20||x<38||x>58.1,'legacy paint in P/J intersection '+[x,y]);
   continue;
  }
  if(name.startsWith('P | Cut')&&material!=='white')continue; // scooter bays
  if(name.startsWith('P | Crossing')&&material!=='roadmark')continue;
  if(material==='rdYellow'&&x<54)
   assert(y< -88.95||(y> -82.54&&y< -32.15),'edge across J exit '+[x,y]);
  const top=deckHeight(u,vv);
  assert(Number.isFinite(top)&&z>top-.001&&z<top+.033,'paint off pavement '+[name,material,x,y,z,top]);
  paintChecks++;
 }
}
assert(paintChecks>0);
for(const [x,y] of [[47,-8],[52,-11],[54,-20],[50,-28.5],[54,-28.5],[40.32,-51],[53,-87]]){
 const xy=p(x,y),h=deckHeight(...xy);
 assert(Math.abs(h-g.floor(...xy))<.005,'J/P seam '+[x,y,h]);
}
let count=0,length=0,maxStep=0,samples=0;
function walk(label,line){
 assert(line.length>=2);
 count++;
 for(const q of [line,line.slice().reverse()]){
  const p=new Walker(g);p.warp(...q[0]);
  assert(g.stand(p.x,p.y),label+' start');
  for(let i=1;i<q.length;i++){
   const [a,b]=q[i-1],[u,v]=q[i],d=Math.hypot(u-a,v-b),n=Math.ceil(d/.035);
   length+=d;
   for(let k=1;k<=n;k++){
    const x=a+(u-a)*k/n,y=b+(v-b)*k/n,h=p.h;
    g.move(p,x-p.x,y-p.y);
    const dz=Math.abs(h-p.h),level=p.h-g.grade(x,y);
    assert(Math.hypot(x-p.x,y-p.y)<1e-5,label+' blocked '+[x,y]);
    assert(dz<.035,label+' step '+[x,y,dz]);
    assert(level>.06&&level<.17,label+' off road '+[x,y,level]);
    p.z=p.h;maxStep=Math.max(maxStep,dz);samples++;
   }
  }
 }
}
for(const i of [16,174,175,156,114,17,111,112,113,101,18,176,177,56,83,82,116,34,84,66,
                19,86,100,98,167,64,168,39])walk('drive '+i,route(i));
// M has divider posts. Follow each lane rather than walking through the posts.
for(const off of [-1.25,1.25])walk('M '+off,route(60).map(([x,y])=>[x-.34*off,y+.94*off]));
// Stop before the guarded exit and the parked cars in the private aisle.
walk('P frontage',route(63).slice(0,-2));
walk('P service bend',route(154).slice(0,3));
walk('J loop',route(42));
for(const side of [-1.96,1.96]){
 walk('J approach '+side,route(99).slice(0,5).map(([x,y])=>[x+cos*side,y+sin*side]));
}
walk('P crossing', [p(47.19,.32),p(55.28,.32)]);
walk('J zebra', [p(50.34,-30.57),p(50.34,-26.94)]);
console.log(paintChecks,'marking triangles checked');
console.log(count,'round trips,',Math.round(length),'m,',samples,'steps, max rise/drop', (maxStep*1000).toFixed(1),'mm');
