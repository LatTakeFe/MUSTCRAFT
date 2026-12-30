'use strict';
// Derive the jump surfaces from the shipped Blender meshes. The walk map
// contains clearance volumes, often including foliage or safety margins.
// Keep their original indices so navigation can retain its ground-only map.
const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path'),crypto=require('node:crypto');
const Grounds=require('./engine/walkmesh.js');
const assets=path.resolve(process.argv.find((s,i)=>i>1&&s!=='--check')||path.join(__dirname,'assets'));
const raw=fs.readFileSync(path.join(assets,'campus.bin')),buf=zlib.inflateSync(raw);
const off=4+buf.readUInt32LE(0),meta=JSON.parse(buf.toString('utf8',4,off));
const colors=Object.keys(meta.colors),world=meta.map,g=new Grounds(world);
const mm=n=>Math.round(n*1000)/1000;
const result={mesh:crypto.createHash('sha256').update(raw).digest('hex'),boxes:{},discs:{}};
const items=[],rails=new Map();
const key=(x,y)=>Math.floor(x)*4096+Math.floor(y);
for(const disc of [false,true]){
 const list=disc?world.discs:world.obstacles;
 for(const [i,p]of list.entries()){
  const [x,y,w,d,a]=p,h=p.at(-1),base=g.floor(x,y),estimate=g.grade(x,y)+h;
  if(estimate-base<.025||estimate-base>1.85)continue;
  const long=disc?0:Math.max(w,d),short=disc?2*w:Math.min(w,d);
  const angle=disc?0:a+(d>w?Math.PI/2:0);
  const q={i,x,y,disc,base,estimate,long,short,c:Math.cos(angle),s:Math.sin(angle),out:disc?result.discs:result.boxes};
  items.push(q);
  // Only thin, continuous bars are candidates. A matching top edge in the
  // visible mesh is also required. Exclude nets and slopes too steep to stand on.
  if(!disc&&short<.14&&long>1&&short!==.111){
   q.levels=Array(2*Math.ceil(long/1.2)+1).fill(-Infinity);
   for(let i=0;i<=Math.ceil(long*2);i++){
    const along=(i/Math.ceil(long*2)-.5)*long,k=key(x+q.c*along,y+q.s*along);
    if(!rails.has(k))rails.set(k,new Set());
    rails.get(k).add(q)
   }
  }
 }
}
function put(q,kind,z,kx=0,ky=0){
 if(z-q.base<.045||z-q.base>1.78)return;
 const old=q.out[q.i];if(old&&old[1]>=mm(z))return;
 q.out[q.i]=[kind,mm(z)];
 if(Math.hypot(kx,ky)>.001)q.out[q.i].push(+kx.toFixed(5),+ky.toFixed(5));
}
const rigid=new Map([
 ['Three stream recycling station','bin'],['Teak promenade seat','bench'],
 ['Short garden light','bollard'],['N | ivory garden tub','pot'],['N | low glazed bowl','pot']
]);
// The pots and the plants sharing their centres are separate meshes.
function copies(name,m,v,n,count){
 const kind=name.startsWith('Tapered ')?'pot':rigid.get(name);
 if(!kind)return;
 let top=-Infinity;
 for(let j=0;j<v;j++)top=Math.max(top,buf.readInt32LE(m+j*12+8)*.001);
 for(let i=0;i<count;i++){
  const offset=m+12*(v+n)+28*i;
  const x=buf.readFloatLE(offset),y=buf.readFloatLE(offset+4),z=buf.readFloatLE(offset+8)+top*buf.readFloatLE(offset+24);
  const q=items.find(q=>q.disc===(kind==='pot'||kind==='bollard')&&Math.abs(q.x-x)<.003&&Math.abs(q.y-y)<.003);
  if(q)put(q,kind,z);
 }
}
// Fit a plane to the actual rim / soil triangle passing through the centre.
// It follows the baked campus grade, even for long boxes on sloping paths.
function face(a,b,c,kind){
 const u=b[0]-a[0],v=b[1]-a[1],s=c[0]-a[0],t=c[1]-a[1],det=u*t-v*s;
 if(Math.abs(det)<.001)return;
 const dz=b[2]-a[2],dh=c[2]-a[2],kx=(dz*t-dh*v)/det,ky=(u*dh-s*dz)/det;
 if(Math.hypot(kx,ky)>.25)return;
 const minX=Math.min(a[0],b[0],c[0])-.003,maxX=Math.max(a[0],b[0],c[0])+.003;
 const minY=Math.min(a[1],b[1],c[1])-.003,maxY=Math.max(a[1],b[1],c[1])+.003;
 for(const q of items){
  if(q.x<minX||q.x>maxX||q.y<minY||q.y>maxY||q.short<.35)continue;
  const x=q.x-a[0],y=q.y-a[1],p=(x*t-y*s)/det,r=(y*u-x*v)/det;
  if(p<-.004||r<-.004||p+r>1.004)continue;
  const z=a[2]+kx*x+ky*y;
  if(z<q.estimate-.86||z>q.estimate+.075)continue;
  if(kind==='bin'&&(q.disc||q.long>.7||q.short<.5||Math.abs(z-q.estimate)>.13))continue;
  put(q,kind,z,kx,ky);
 }
}
// Terrain tessellation splits even a straight rail into many short edges.
// Sample its continuous top bar, not the tips of the individual posts.
function bar(a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len2=dx*dx+dy*dy;
 if(dz*dz>len2*.36)return;
 const k=key(.5*(a[0]+b[0]),.5*(a[1]+b[1]));
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const near=rails.get(k+i*4096+j);if(!near)continue;
  for(const q of near){
   if(Math.abs(dy*q.c-dx*q.s)>.007)continue;
   const x=a[0]-q.x,y=a[1]-q.y;
   if(Math.abs(y*q.c-x*q.s)>q.short/2+.022)continue;
   const u=x*q.c+y*q.s,w=dx*q.c+dy*q.s;
   if(Math.abs(u)>.5*q.long+.13||Math.abs(u+w)>.5*q.long+.13)continue;
   if(Math.max(a[2],b[2])>q.estimate+.39||Math.max(a[2],b[2])<q.estimate-1.5)continue;
   const m=q.levels.length-1;
   for(let v=0;v<=m;v++){
    const f=((v/m-.5)*(q.long-.18)-u)/w;
    if(f>=-.002&&f<=1.002)q.levels[v]=Math.max(q.levels[v],a[2]+dz*f)
   }
  }
 }
}
for(const [name,o,nv,nt,ni]of meta.meshes){
 const m=off+o;
 if(ni){copies(name,m,nv,nt,ni);continue}
 const points=new Int32Array(buf.buffer,buf.byteOffset+m,nv*3);
 const tri=new Uint32Array(buf.buffer,buf.byteOffset+m+nv*12,nt*3);
 const Tag=meta.version>=3?Uint16Array:Uint8Array;
 const mat=new Tag(buf.buffer,buf.byteOffset+m+12*(nv+nt),nt);
 const point=i=>[points[i*3]*.001,points[i*3+1]*.001,points[i*3+2]*.001];
 for(let i=0;i<nt;i++){
  const ids=3*i;
  // The single grey street bin is modelled into the LM forecourt, unlike
  // the repeated recycling stations. Its uppermost steel face is the lid.
  const soil=colors[mat[i]]==='soil',lid=colors[mat[i]]==='steel'&&name==='LM | Photovoltaic ramps and waiting aprons';
  if(soil||lid)face(point(tri[ids]),point(tri[ids+1]),point(tri[ids+2]),soil?'planter':'bin');
  for(let j=0;j<3;j++){
   const a=tri[ids+j],b=tri[ids+(j+1)%3];
   const dx=points[3*a]-points[3*b],dy=points[3*a+1]-points[3*b+1];
   if(dx*dx+dy*dy>=2500)bar(point(a),point(b))
  }
 }
}
for(const q of items){
 if(!q.levels)continue;
 const levels=q.levels,n=levels.length-1;
 // Ignore isolated triangle seams if backed by a continuous measured run.
 const missing=levels.filter(z=>!Number.isFinite(z)).length;
 if(missing>1||Math.abs(Math.max(...levels)-q.estimate)>.4)continue;
 if(missing){
  const j=levels.indexOf(-Infinity);
  levels[j]=j===0?2*levels[1]-levels[2]:j===n?2*levels[n-1]-levels[n-2]:(levels[j-1]+levels[j+1])/2;
 }
 const slope=(levels[n]-levels[0])/(q.long-.18);
 if(levels.some((z,i)=>Math.abs(z-levels[0]-(levels[n]-levels[0])*i/n)>.17))continue;
 put(q,'rail',levels[n/2],slope*q.c,slope*q.s)
}
// New solid tops are emitted with the same world-space dimensions as each mesh.
for(const [i,kind,z]of world.details?.tops||[]){
 const box=world.obstacles[i],base=g.floor(box[0],box[1]);
 if(!Number.isFinite(z)||z<=base||Math.abs(g.grade(box[0],box[1])+box[5]-z)>.003)throw Error('Inconsistent contact '+i);
 result.boxes[i]=[kind,mm(z)];
}
const totals={};
for(const [kind]of [...Object.values(result.boxes),...Object.values(result.discs)])totals[kind]=(totals[kind]||0)+1;
if(!totals.bin||!totals.planter||!totals.rail)throw Error('Missing campus furniture geometry');
const target=path.join(assets,'contacts.json'),data=JSON.stringify(result)+'\n';
if(process.argv.includes('--check')){
 if(fs.readFileSync(target,'utf8')!==data)throw Error('Run node bake-contacts.cjs to refresh contacts.json');
}else fs.writeFileSync(target,data);
console.log('Measured landing surfaces',totals);
