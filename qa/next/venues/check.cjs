'use strict';
// Run with a development tree (including freshly imported assets) as argument.
// No browser, writes, recorded QA results or golden mesh hash required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../..'));
const load = name => require(path.join(root,name));
const Grounds = load('engine/walkmesh.js'), Network = load('src/levels.js');
const {Walker} = load('src/player.js');
const raw = require('node:zlib').inflateSync(fs.readFileSync(path.join(root,'assets/campus.bin')));
const end = 4 + raw.readUInt32LE(0);
const {map,meshes} = JSON.parse(raw.toString('utf8',4,end));
const street = new Grounds(map,load('assets/contacts.json')).useGraph(load('assets/game-data.json').nav);
const network = new Network(street, Grounds);
assert.deepEqual(network.ports.filter(p=>!p.walk).map(p=>p.id), ['NXO']);
assert.equal(map.levels.NRT.kind,'terrace');
assert.equal(map.levels.P2.volumes.filter(v=>v.at(-1)==='pingTop').length,2);

// Intersect the actual baked ENU triangles as well as the clearance volumes.
// Only static shells, doors and room meshes have untransformed coordinates.
function faces(id) {
  const result=[];
  for(const [name,start,nv,nt,ni] of meshes){
    if(ni || !(name.startsWith(id+' |') || name.startsWith(id[0]+' |'))) continue;
    const vertex = new Int32Array(raw.buffer,raw.byteOffset+end+start,3*nv);
    const index = new Uint32Array(raw.buffer,raw.byteOffset+end+start+12*nv,3*nt);
    for(let i=0;i<index.length;i+=3){
      const a=index[i]*3, b=index[i+1]*3, c=index[i+2]*3;
      const x=vertex[a],y=vertex[a+1],z=vertex[a+2];
      const u=vertex[b]-x,v=vertex[b+1]-y,w=vertex[c]-x,t=vertex[c+1]-y;
      const det=u*t-v*w;
      if(!det) continue;
      result.push({x,y,z,u,v,w,t,det,dz:vertex[b+2]-z,ez:vertex[c+2]-z,name,
        left:x+Math.min(0,u,w),right:x+Math.max(0,u,w),lo:y+Math.min(0,v,t),hi:y+Math.max(0,v,t)});
    }
  }
  assert(result.length>0);
  return result;
}
function vertical(faces,x,y,sole){
  x*=1000;y*=1000;
  let head=Infinity, object;
  for(const q of faces){
    if(x<q.left||x>q.right||y<q.lo||y>q.hi)continue;
    const u=((x-q.x)*q.t-(y-q.y)*q.w)/q.det,v=((y-q.y)*q.u-(x-q.x)*q.v)/q.det;
    if(u<0||v<0||u+v>1)continue;
    const h=(q.z+u*q.dz+v*q.ez)/1000-sole;
    if(h>.06 && h<head){head=h;object=q.name}
  }
  assert(head>=2.1, 'Headroom '+head+' in '+object+' at '+[x/1000,y/1000,sole]);
  return head;
}
for(const room of ['JH','P2']){
  const floor=network.surfaces.get(room),geometry=faces(room);
  for(const port of network.ports.filter(p=>p.level===room)){
    const {axis:[c,s],via}=port.walk,{x,y}=port.street;
    const expected={JGT:2,JWG:0,P2G:24}[port.id];
    let count=0, rays=0, seam=0, step=0, head=Infinity, model=Infinity;
    for(const offset of [-.20,0,.20]){
      const line=[[x-.63*c,y-.63*s],[x,y],...via].map(([a,b])=>[a-s*offset,b+c*offset]);
      const walker=new Walker(street);
      walker.warp(...line[0]);
      for(const dir of [1,-1]){
        let stairs=0,crossings=0;
        for(let j=1;j<line.length;j++){
          const [a,b]=line[j-1],dx=line[j][0]-a,dy=line[j][1]-b,n=Math.ceil(Math.hypot(dx,dy)/.025);
          for(let i=1;i<=n;i++){
            const u=a+i*dx/n,v=b+i*dy/n,old=walker.surface,h=walker.h;
            assert(old.travel(walker,u,v),port.id+' blocked at '+[u,v]);
            walker.z=walker.h;
            const delta=Math.abs(h-walker.h);
            assert(delta<.18,port.id+' high step '+delta);
            step=Math.max(step,delta);
            if(delta>.14)stairs++;
            if(old!==walker.surface){crossings++;seam=Math.max(seam,delta)}
            if(walker.surface===floor){
              head=Math.min(head,floor.overhead(u,v,walker.h)-walker.h);
              if(dir===1 && i%4===0){model=Math.min(model,vertical(geometry,u,v,walker.h));rays++}
            }
            count++;
          }
        }
        assert.equal(stairs,expected);assert.equal(crossings,1);
        assert.equal(walker.surface,dir===1?floor:street);
        line.reverse();
      }
    }
    assert(head>=2.1 && seam<.02 && Number.isFinite(model) && rays>100);
    console.log(port.id,{count,rays,stairs:expected,seam,step,head,model});
  }
}

// The exterior flights use the original world sites, separate from the
// interior portals. Traverse both directions without warping at a landing.
for(const [key,expected] of [['J_return_path',24],['J_stair_lane',30]]){
  const points=map.sites[key],line=[];
  for(let i=0;i<points.length;i+=2)line.push(points.slice(i,i+2));
  const p=new Walker(street);
  p.warp(...line[0]);
  let count=0,step=0;
  for(let pass=0;pass<2;pass++){
    let stairs=0;
    for(let i=1;i<line.length;i++){
      const [x,y]=line[i-1],dx=line[i][0]-x,dy=line[i][1]-y,n=Math.ceil(Math.hypot(dx,dy)/.025);
      for(let k=1;k<=n;k++){
        const h=p.h;
        assert(street.travel(p,x+dx*k/n,y+dy*k/n),key+' blocked at '+[p.x,p.y]);
        assert.equal(p.surface,street);
        const delta=Math.abs(h-p.h);
        if(delta>.10)stairs++;
        assert(delta<.19,key+' high step '+delta);
        step=Math.max(step,delta);
        p.z=p.h;count++;
      }
    }
    assert.equal(stairs,expected,key);
    line.reverse();
  }
  console.log(key,{count,stairs:expected,step});
}
