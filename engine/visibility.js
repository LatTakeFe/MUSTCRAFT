/* All scene meshes live in the same ENU root. Clip to the actual projection,
   including reflected and shifted comparison cameras. Never trim a shadow pass
   to the eye (an offscreen tree can cast a shadow into the view).
   Selections refer to immutable rows and preserve source order. */
'use strict';
class CampusVisibility {
 constructor(root){
  this.enabled=true;this.root=root;this.clip=new THREE.Frustum();this.proj=new THREE.Matrix4();
  this.items=[];this.hidden=[];this.walls=[];this.volumes=[];this.eye=new THREE.Vector3();this.inverse=new THREE.Matrix4();
 }
 // Only sealed rectangles in opaque source geometry qualify. The two
 // triangles have to use the same diagonal, with all four corners present.
 collectWalls(obj){
  if(!/\| (Massing|Envelope|Grandstand podium)$/.test(obj.name)||obj.material.transparent||obj.material.alphaTest)return;
  const T=THREE,f=obj.geometry.index.array,p=obj.geometry.attributes.position.array,pairs=new Map();
  for(let k=0;k<f.length;k+=3){
   const i0=f[k]*3,i1=f[k+1]*3,i2=f[k+2]*3;
   const low=Math.min(p[i0+2],p[i1+2],p[i2+2]),high=Math.max(p[i0+2],p[i1+2],p[i2+2]);
   if(high-low<3.2)continue;
   const corners=[i0,i1,i2].sort((a,b)=>p[a]-p[b]||p[a+1]-p[b+1]||p[a+2]-p[b+2]);
   const [a,b,c]=corners,x=p[a],y=p[a+1],X=p[c],Y=p[c+1];
   const width=Math.hypot(X-x,Y-y),area=(high-low)*width;
   if(width<4.8||area<82)continue;
   let bit=0;
   if(x===p[b]&&y===p[b+1]&&p[a+2]===low&&p[b+2]===high){
    if(p[c+2]===low)bit=1;else if(p[c+2]===high)bit=2
   }else if(X===p[b]&&Y===p[b+1]&&p[b+2]===low&&p[c+2]===high){
    if(p[a+2]===low)bit=4;else if(p[a+2]===high)bit=8
   }
   if(!bit)continue;
   const key=[x,y,X,Y,low,high].join(),bits=(pairs.get(key)||0)|bit;
   pairs.set(key,bits);
   if((bits&9)!==9&&(bits&6)!==6)continue;
   if(bits&16)continue;pairs.set(key,bits|16);
   const box=new T.Box3(new T.Vector3(x,Math.min(y,Y),low),new T.Vector3(X,Math.max(y,Y),high));
   this.walls.push({obj,box,x,y,low,high,area,ax:(X-x)/width,ay:(Y-y)/width,width,score:0,table:new Float64Array(20)})
  }
 }
 // A box must lie entirely behind a single solid wall and inside all four
 // planes from the eye through its inset edges. Skip orthographic, distorted
 // or very close views unless the whole occluder clears the clipping plane.
 prepareOcclusion(camera){
  const out=this.volumes;out.length=0;
  if(!camera.isPerspectiveCamera||camera.near>.35)return;
  const E=this.eye.copy(camera.position).applyMatrix4(this.inverse.copy(this.root.matrixWorld).invert());
  const P=camera.projectionMatrix.elements,cut=.3+camera.near*Math.hypot(1,(1+Math.abs(P[8]))/P[0],(1+Math.abs(P[9]))/P[5]);
  const cand=[];
  for(const w of this.walls){
   if(!w.obj.visible||!this.clip.intersectsBox(w.box))continue;
   const dx=w.x-E.x,dy=w.y-E.y,s=dx*w.ax+dy*w.ay,d=Math.abs(dx*w.ay-dy*w.ax);
   if(d<cut||d>240)continue;
   const t=Math.min(0,s+w.width)+Math.max(0,s),dz=Math.min(0,w.high-E.z)+Math.max(0,w.low-E.z);
   const dist2=d*d+t*t+dz*dz;
   w.score=w.area*d/(dist2*Math.sqrt(dist2));
   if(w.score>.025)cand.push(w)
  }
  cand.sort((a,b)=>b.score-a.score);
  for(const w of cand){
   if(out.length>=14)break;
   if(this.blocked(w.box))continue;
   const {ax,ay,table:v}=w,dx=w.x-E.x,dy=w.y-E.y,s=dx*ax+dy*ay,signed=dx*ay-dy*ax;
   const d=Math.abs(signed),side=Math.sign(signed),nx=ay*side,ny=-ax*side;
   const plane=(j,x,y,z,q,h=0)=>{
    const a=x-nx*q,b=y-ny*q;
    v[j]=a;v[j+1]=b;v[j+2]=z;v[j+3]=a*E.x+b*E.y+z*E.z+h
   };
   plane(0,nx,ny,0,0,d+.16);
   plane(4,ax,ay,0,(s+.055)/d);
   plane(8,-ax,-ay,0,-(s+w.width-.055)/d);
   plane(12,0,0,1,(w.low+.055-E.z)/d);
   plane(16,0,0,-1,-(w.high-.055-E.z)/d);
   out.push(v)
  }
 }
 blocked(box){
  const a=box.min,b=box.max;
  volume:for(const v of this.volumes){
   for(let i=0;i<20;i+=4){
    const x=v[i],y=v[i+1],z=v[i+2];
    if(x*(x<0?b.x:a.x)+y*(y<0?b.y:a.y)+z*(z<0?b.z:a.z)<=v[i+3])continue volume
   }
   return true
  }
  return false
 }
 // The open P platform and glazed R lobby have finite windows. Exterior
 // geometry is visible only through those openings. Build a conservative
 // pyramid from the *current* eye to each opening, in the campus ENU frame.
 // Oblique reflections and sun/shadow passes bypass this narrower test.
 windowCones(){
  if(!this.windows)return null;
  const T=THREE,out=[],E=this.eye;
  for(const rect of this.windows){
   const v=rect.map(q=>new T.Vector3().fromArray(q));
   if(this.clip.planes.some(h=>v.every(x=>h.distanceToPoint(x)<-.026)))continue;
   const middle=v.reduce((s,x)=>s.add(x),new T.Vector3()).multiplyScalar(1/v.length);
   const back=new T.Plane().setFromCoplanarPoints(v[0],v[1],v[2]);
   if(Math.abs(back.distanceToPoint(E))<.12)return null;
   if(back.distanceToPoint(E)>0)back.negate();
   back.constant+=.07;
   const planes=[back];
   for(let i=0;i<v.length;i++){
    const p=new T.Plane().setFromCoplanarPoints(E,v[i],v[(i+1)%v.length]);
    if(p.distanceToPoint(middle)<0)p.negate();
    p.constant+=.052;planes.push(p)
   }
   out.push(planes)
  }
  return out
 }
 throughWindow(box){
  const a=box.min,b=box.max;
  next:for(const planes of this.portals){
   for(const p of planes){
    const {x,y,z}=p.normal;
    if(x*(x>0?b.x:a.x)+y*(y>0?b.y:a.y)+z*(z>0?b.z:a.z)+p.constant<0)continue next
   }
   return true
  }
  return false
 }
 visible(box){return this.clip.intersectsBox(box)&&(!this.restrict||this.throughWindow(box))&&!this.blocked(box)}
 // Coalesce neighbouring runs to limit draw calls. Each range is contiguous
 // and includes all three points of every face. Build once, in file order.
 ranges(geo){
  const attr=geo.index,orig=attr.array,p=geo.attributes.position.array,N=orig.length;
  const out=[],coarse=geo.boundingSphere.radius>830,span=coarse?102:43;
  let a=0;
  while(a<N){
   let lx=Infinity,ly=Infinity,lz=Infinity,hx=-Infinity,hy=-Infinity,hz=-Infinity,end=a;
   const top=Math.min(a+3*(coarse?168:384),N);
   do{
    for(const stop=Math.min(top,end+3*36);end<stop;end++){
     const i=3*orig[end],x=p[i],y=p[i+1],z=p[i+2];
     lx=Math.min(lx,x);ly=Math.min(ly,y);lz=Math.min(lz,z);
     hx=Math.max(hx,x);hy=Math.max(hy,y);hz=Math.max(hz,z)
    }
   }while(end<top&&hx-lx<span&&hy-ly<span);
   const box=new THREE.Box3(new THREE.Vector3(lx,ly,lz),new THREE.Vector3(hx,hy,hz)).expandByScalar(.003);
   out.push({box,a,end});a=end
  }
  geo.addGroup(0,N,0);
  return {out,pool:[]}
 }
 trim(rec,full){
  const {obj,bands}=rec,{out,pool}=bands,g=obj.geometry;
  if(full){
   g.clearGroups();g.addGroup(0,g.index.count,0);return
  }
  let used=0,last=null;
  for(const band of out){
   if(!this.visible(band.box))continue;
   if(last&&band.a-(last.start+last.count)<=3*390)last.count=band.end-last.start;
   else{
    if(used===pool.length)pool.push({materialIndex:0,start:0,count:0});
    last=pool[used];last.start=band.a;last.count=band.end-band.a;
    g.groups[used++]=last
   }
  }
  g.groups.length=used;
  return used>0
 }
 register(obj){
  const T=THREE,g=obj.geometry;
  if(!g.boundingBox)g.computeBoundingBox();
  const rec={obj,box:g.boundingBox},copies=obj.isInstancedMesh;
  if(copies){
   obj.computeBoundingBox();rec.box=obj.boundingBox;
   if(obj.count>=2){
    const attr=obj.instanceMatrix,mat=new T.Matrix4(),boxes=[];
    for(let i=0;i<obj.count;i++){
     obj.getMatrixAt(i,mat);
     boxes.push(g.boundingBox.clone().applyMatrix4(mat).expandByScalar(.003))
    }
    attr.setUsage(T.DynamicDrawUsage);
    rec.rows={n:obj.count,attr,orig:attr.array.slice(),boxes,mask:new Uint8Array(obj.count).fill(1)}
   }
  }
  if(!copies)this.collectWalls(obj);
  if(!copies&&g.index.count>3*16000&&g.boundingSphere.radius>38){rec.bands=this.ranges(g);obj.material=[obj.material]}
  this.items.push(rec)
 }
 select(rec,full){
  const {obj,rows}=rec,{n,attr,orig,boxes,mask}=rows;
  if(full){
   if(obj.count!==n){attr.array.set(orig);attr.needsUpdate=true;obj.count=n;mask.fill(1)}
   return
  }
  let count=0,changed=false;
  for(let i=0;i<n;i++){
   const show=+this.visible(boxes[i]);
   if(show!==mask[i]){changed=true;mask[i]=show}
   if(!show)continue;
   if(changed)attr.array.set(orig.subarray(i*16,i*16+16),count*16);
   count++
  }
  if(changed&&count)attr.needsUpdate=true;
  obj.count=count;
  return count>0
 }
 render(r,scene,camera){
  const shadows=r.shadowMap.enabled&&(r.shadowMap.needsUpdate||r.shadowMap.autoUpdate);
  const full=!this.enabled||shadows;
  if(full){
   for(const rec of this.items){
    if(rec.rows)this.select(rec,true);
    if(rec.bands)this.trim(rec,true)
   }
   r.render(scene,camera);
   // In this pinned Three build, the frame advances *between* collecting
   // the eye draw list and uploading shadow casters. Shadow matrices then
   // occupy the key for the next eye (often the real eye after a reflection).
   // Give re-packed instances a fresh upload key or a prefix of the full
   // world buffer is drawn instead of the visible rows. No extra GPU pass.
   if(shadows)r.info.render.frame++;
   return
  }
  camera.updateMatrixWorld(true);
  this.clip.setFromProjectionMatrix(this.proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(this.root.matrixWorld));
  this.prepareOcclusion(camera);
  this.portals=camera.isPerspectiveCamera&&camera.near<=.35?this.windowCones():null;
  try{
   for(const rec of this.items){
    const o=rec.obj;
    if(!o.visible)continue;
    this.restrict=this.portals!==null&&!o.userData.venue;
    if(!this.visible(rec.box)||rec.rows&&!this.select(rec,false)||rec.bands&&!this.trim(rec,false)){
     this.hidden.push(o);o.visible=false
    }
   }
   r.render(scene,camera)
  }finally{
   for(const o of this.hidden)o.visible=true;
   this.hidden.length=0;this.restrict=false;this.portals=null
  }
 }
}
