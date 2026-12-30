/* Local east/north metres; all headings clockwise from north. Static obstacles
   and stair treads come from the same placements as the Blender geometry. */
'use strict';
/* Piecewise horizontal finishes relative to the sloping terrain. Keep cell
   interiors constant and clip only the triangles crossing each cell. The
   low layers are packed in descending order, so the first hit is on top. */
class StreetSurface {
 constructor(data){
  if(data.format!==2&&data.format!==3)throw Error('未知的路面格式');
  if(data.format===3&&!(data.entries&&data.entries.length))throw Error('缺少入口铺地');
  this.low=data.base*.001;
  this.cells=new Map();this.step=3;
  const step=this.step,cell=this.cells,unit=data.xyUnit||1000;
  let prev=Infinity;
  for(const [mm,points]of data.layers){
   if(mm>=prev||points.length%6)throw Error('路面分层顺序或三角网异常');
   prev=mm;
   const h=mm*.001;
   for(let i=0;i<points.length;i+=6){
    const x=points[i]/unit,y=points[i+1]/unit,a=points[i+2]/unit,b=points[i+3]/unit,c=points[i+4]/unit,d=points[i+5]/unit;
    const i0=Math.floor(Math.min(x,a,c)/step),i1=Math.floor(Math.max(x,a,c)/step);
    const j0=Math.floor(Math.min(y,b,d)/step),j1=Math.floor(Math.max(y,b,d)/step);
    const sign=Math.sign((a-x)*(d-y)-(b-y)*(c-x));
    if(!sign)continue;
    const q=[h];
    for(const [px,py,qx,qy]of [[x,y,a,b],[a,b,c,d],[c,d,x,y]]){
     const u=(py-qy)*sign,v=(qx-px)*sign;
     q.push(u,v,-u*px-v*py+1.e-9*Math.hypot(u,v))
    }
    for(let k=i0;k<=i1;k++)for(let l=j0;l<=j1;l++){
     const key=k*4096+l;let item=cell.get(key);
     if(item&&item.z>=h)continue;
     const cx=(k+.5)*step,cy=(l+.5)*step;
     let partial=false,hit=true;
     for(let z=1;z<10;z+=3){
      const p=q[z]*cx+q[z+1]*cy+q[z+2],lim=(Math.abs(q[z])+Math.abs(q[z+1]))*step*.5;
      if(p< -lim){hit=false;break}
      if(p<lim)partial=true
     }
     if(!hit)continue;
     if(!item)cell.set(key,item={z:this.low,t:[]});
     if(partial)item.t.push(q);
     else item.z=h
    }
   }
  }
 }
 local(x,y){
  const c=this.cells.get(Math.floor(x/this.step)*4096+Math.floor(y/this.step));
  if(!c)return this.low;
  for(let j=0;j<c.t.length;j++){
   const v=c.t[j];
   if(v[1]*x+v[2]*y+v[3]>=0&&v[4]*x+v[5]*y+v[6]>=0&&v[7]*x+v[8]*y+v[9]>=0)return v[0]
  }
  return c.z
 }
 intervals(x,y,a,b,t0,t1,push){
  // Split at grid crossings as well as the true entry and exit of each
  // support. The cached solid interiors have no triangle edges to test.
  if(!a&&!b)return;
  const seen=new Set(),s=this.step,cuts=[t0,t1];
  for(const [v,d]of [[x,a],[y,b]]){
   if(Math.abs(d)<1e-12)continue;
   const l=(v+t0*d)/s,r=(v+t1*d)/s;
   for(let i=Math.ceil(Math.min(l,r));i<=Math.floor(Math.max(l,r));i++){
    const t=(s*i-v)/d;
    if(t>t0&&t<t1){cuts.push(t);push(t)}
   }
  }
  cuts.sort((u,v)=>u-v);
  for(let i=1;i<cuts.length;i++){
   const t=(cuts[i]+cuts[i-1])*.5;
   const c=this.cells.get(Math.floor((x+a*t)/s)*4096+Math.floor((y+b*t)/s));
   if(!c)continue;
   for(const q of c.t){
    if(seen.has(q))continue;
    seen.add(q);let lo=t0,hi=t1;
    for(let z=1;z<10;z+=3){
     const f=q[z]*x+q[z+1]*y+q[z+2],d=q[z]*a+q[z+1]*b;
     if(d>1e-15)lo=Math.max(lo,-f/d);
     else if(d< -1e-15)hi=Math.min(hi,-f/d);
     else if(f<0){hi=-Infinity;break}
    }
    if(hi>=lo){push(lo);push(hi)}
   }
  }
 }
}
class Grounds {
 static level(q){
  const g=new Grounds({base:q.walkBase??q.base,yard:q.yard,volumes:q.volumes,surfaces:q.surfaces,ceiling:q.ceiling,
   buildings:{},steps:[],platforms:[],obstacles:[],discs:[],track:[0,0,0]});
  g.level=q;
  if(q.nav)g.useGraph(q.nav);
  return g
 }
 constructor(map,contacts={}) {
  this.paving=map.pavement?new StreetSurface(map.pavement):null;
  this.rampBase=map.rampBase??.08;
  this.map=map;[this.gradeE,this.gradeN]=map.grade||[0,0];this.cells=new Map();this.grid=8;this.radius=.308;
  this.ring=map.yard;this.bldg=[];
  const add=(obj,x,y,w,h)=>{
    let a=Math.floor((x-w-1)/8),b=Math.floor((x+w+1)/8),c=Math.floor((y-h-1)/8),d=Math.floor((y+h+1)/8);
    for(let i=a;i<=b;i++) for(let j=c;j<=d;j++){let key=i*4096+j,L=this.cells.get(key);if(!L)this.cells.set(key,L=[]);L.push(obj);if(obj.k>=3&&(obj.h>.231||obj.k===5))L.heightEdges=true}
  }
  for(const [k,points] of Object.entries(map.buildings)){
   let u=points.map(p=>p[0]),v=points.map(p=>p[1]);let x0=Math.min(...u),x1=Math.max(...u),y0=Math.min(...v),y1=Math.max(...v);
   let x=(x0+x1)/2,y=(y0+y1)/2;const item={x,y,u:(x1-x0)/2,v:(y1-y0)/2,pts:points,tag:k,k:2,h:80,over:map.walkOver?.[k]??Infinity};this.bldg.push(item);add(item,x,y,item.u,item.v)
  }
  const rect=([x,y,w,d,a,h],k=1,foot=0,cap=null)=>{let c=Math.cos(a),s=Math.sin(a),u=w/2,v=d/2;add({x,y,u,v,c,s,h,k,foot,cap},x,y,Math.abs(c*u)+Math.abs(s*v),Math.abs(c*v)+Math.abs(s*u))}
  // ENU boxes with explicit lower and upper elevations let a walkway share
  // a footprint with the grade below it. A landing, if present, is a true cap.
  for(const [x,y,w,d,a,lo,top,kind]of map.volumes||[]){
   const c=Math.cos(a),s=Math.sin(a),u=w/2,v=d/2;
   add({x,y,c,s,u,v,lo,top,k:1,h:Infinity,cap:kind?[kind,top]:null},x,y,Math.abs(c*u)+Math.abs(s*v),Math.abs(s*u)+Math.abs(c*v))
  }
  for(const [i,q]of map.obstacles.entries())rect(q,1,0,contacts.boxes?.[i]);
  for(const [i,q]of map.discs.entries()){let [x,y,r,h]=q;add({x,y,r,h,k:0,cap:contacts.discs?.[i]},x,y,r,r)}
  for(const [x,y,r,lo,top] of map.people||[])add({x,y,r,k:0,h:Infinity,lo,top},x,y,r,r);
  for(const q of [...map.platforms,...map.steps])rect(q,3);
  for(const [i,q]of (map.ramps||[]).entries())rect(q,4,(this.paving&&map.rampFeet)?map.rampFeet[i]:this.rampBase);
  // Each sloping face comes from the same triangle that is rendered in Blender.
  // Level landings and mitred stair runs may be concave polygons.
  const profiles=(map.surfaces||[]).slice();
  if(this.paving)for(const [block,pts]of map.pavement.rigid)profiles.push([block+' 外台阶',pts,true]);
  if(this.paving)for(const [block,pts]of map.pavement.entries||[])profiles.push([block+' 入口铺地',pts,true]);
  for(const [tag,pts,fixed=false] of profiles){
   const xs=pts.map(a=>a[0]),ys=pts.map(a=>a[1]);
   const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
   const [[x,y,z],[a,b,c],[e,f,g]]=pts,den=(a-x)*(f-y)-(b-y)*(e-x);
   let kx=0,ky=0;
   if(!pts.every(p=>Math.abs(p[2]-z)<.00001)){
    if(pts.length!==3||Math.abs(den)<1e-6)throw Error('坡面缺少有效三角形 '+tag);
    kx=((c-z)*(f-y)-(g-z)*(b-y))/den;ky=((a-x)*(g-z)-(e-x)*(c-z))/den;
   }
   const t={tag,pts,x,y,k:5,h:z,fixed,kx,ky,x0,x1,y0,y1};
   add(t,(x0+x1)/2,(y0+y1)/2,(x1-x0)/2,(y1-y0)/2)
  }
 }
 static inside(x,y,v){let odd=false; for(let i=0,j=v.length-1;i<v.length;j=i++){const a=v[i],b=v[j];if((a[1]>y)!=(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])odd=!odd}return odd}
 static onedge(x,y,v,r){
  for(let i=0,j=v.length-1;i<v.length;j=i++){
   const a=v[i],b=v[j],dx=b[0]-a[0],dy=b[1]-a[1],z=(x-a[0])*dx+(y-a[1])*dy,l=dx*dx+dy*dy;
   const u=l?Math.min(1,Math.max(0,z/l)):0;const px=x-a[0]-dx*u,py=y-a[1]-dy*u;if(px*px+py*py<r*r)return true
  }
  return false
 }
 cell(x,y){return this.cells.get(Math.floor(x/8)*4096+Math.floor(y/8))||Grounds.empty}
 static empty=[];
 grade(x,y){
  const grid=this.map.terrain;
  if(!grid)return this.gradeE*x+this.gradeN*y;
  const [x0,y0,step,w,h,z]=grid;
  const a=(x-x0)/step,b=(y-y0)/step;
  if(a<0||a>=w-1||b<0||b>=h-1)return 0;
  const i=a|0,j=b|0,u=a-i,v=b-j,k=j*w+i;
  return (u>=v?(1-u)*z[k]+(u-v)*z[k+1]+v*z[k+w+1]:
    (1-v)*z[k]+(v-u)*z[k+w]+u*z[k+w+1])*.0001
 }
 floor(x,y){
  const ground=this.grade(x,y);
  let h=this.paving?this.paving.local(x,y):(this.map.base??.092);
  const [cx,cy,a]=this.map.track;
  if(!this.paving&&this.map.base==null&&Math.abs(x)<117&&Math.abs(y)<117){let dx=x-cx,dy=y-cy,u=dx*Math.cos(a)+dy*Math.sin(a),v=-dx*Math.sin(a)+dy*Math.cos(a);if(Math.abs(u)<55&&Math.abs(v)<91)h=.156}
  for(const t of this.cell(x,y)){
   if(t.k<3||(this.paving&&t.k===3))continue;let u=x-t.x,v=y-t.y;
   if(t.k===5){
    if(x>=t.x0-.0002&&x<=t.x1+.0002&&y>=t.y0-.0002&&y<=t.y1+.0002&&(Grounds.inside(x,y,t.pts)||Grounds.onedge(x,y,t.pts,.00018)))h=Math.max(h,t.h+u*t.kx+v*t.ky-(t.fixed?ground:0));
    continue
   }
   if(Math.abs(t.c*u+t.s*v)<=t.u&&Math.abs(t.c*v-t.s*u)<=t.v)
     h=Math.max(h,t.k===4?t.foot+(t.h-t.foot)*(.5+(t.c*u+t.s*v)/(2*t.u)):t.h)
  }return h+ground
 }
 // Aerial screen rays are expressed in the same ENU coordinates as floor().
 // Intersect the first actual walk surface, including the fronts of the risers,
 // before moving a blocked target to its nearest reachable position.
 intersect(origin,dir){
  const [x,y,z]=origin,[a,b,c]=dir;
  if(![...origin,...dir].every(Number.isFinite)||c>=-1e-8)return null;
  if(!this.rayBounds){
   const m=this.map,all=[...m.platforms,...m.steps,...(m.ramps||[])];
   let maxH=.156,minG=0,maxG=0;
   for(const v of all)maxH=Math.max(maxH,v[5]);
   for(const [tag,pts]of m.surfaces||[])for(const p of pts)maxH=Math.max(maxH,p[2]);
   if(m.terrain){for(const i of m.terrain[5]){minG=Math.min(minG,i*.0001);maxG=Math.max(maxG,i*.0001)}}
   else for(const [e,n]of this.ring){const u=this.grade(e,n);minG=Math.min(minG,u);maxG=Math.max(maxG,u)}
   const e=this.ring.map(p=>p[0]),n=this.ring.map(p=>p[1]);
   this.rayBounds=[[Math.min(...e)-1,Math.max(...e)+1],[Math.min(...n)-1,Math.max(...n)+1],[minG-.4,maxG+maxH+.4]]
  }
  let t0=0,t1=Infinity;
  for(let i=0;i<3;i++){
   const [u,v]=this.rayBounds[i],o=origin[i],d=dir[i];
   if(Math.abs(d)<1e-10){if(o<u||o>v)return null;continue}
   const r=(u-o)/d,s=(v-o)/d;t0=Math.max(t0,Math.min(r,s));t1=Math.min(t1,Math.max(r,s));
   if(t1<t0)return null
  }
  const delta=t=>z+t*c-this.floor(x+a*t,y+b*t),answer=t=>[x+a*t,y+b*t];
  if(delta(t0)<-.0001)return null;
  // Split the ray at every change of support. Even a 1 mm corner can be
  // the first tread hit. Regular ray marching can jump over this interval.
  // Between breaks the terrain is a plane and the floor is the maximum
  // of planes. The signed clearance is concave on that interval.
  if(!this.supports){
   const records=new Set();
   for(const items of this.cells.values())for(const q of items)if(q.k>=3&&(!this.paving||q.k!==3))records.add(q);
   const [x,y,r]=this.map.track;
   this.supports=[...records];if(!this.paving)this.supports.push({x,y,c:Math.cos(r),s:Math.sin(r),u:55,v:91,k:3})
  }
  const cuts=[t0,t1],push=t=>{if(t>t0&&t<t1)cuts.push(t)};
  const split=(u,du,h)=>{
   if(Math.abs(du)<1e-12)return;
   const l=u+t0*du,r=u+t1*du;
   for(let i=Math.ceil(Math.min(l,r)/h);i*h<Math.max(l,r);i++)push((i*h-u)/du)
  };
  if(this.map.terrain){
   const [ox,oy,h]=this.map.terrain;
   split(x-ox,a,h);split(y-oy,b,h);split(x-y-ox+oy,a-b,h)
  }
  const clip=(u,d,min,max,range)=>{
   if(Math.abs(d)<1e-12)return u>=min&&u<=max;
   let lo=(min-u)/d,hi=(max-u)/d;
   if(lo>hi){const q=lo;lo=hi;hi=q}
   range[0]=Math.max(range[0],lo);range[1]=Math.min(range[1],hi);
   return range[1]>=range[0]
  };
  if(this.paving)this.paving.intervals(x,y,a,b,t0,t1,push);
  const horiz=a*a+b*b;
  if(horiz>1e-19)for(const s of this.supports){
   const p=x-s.x,q=y-s.y,range=[t0,t1];
   if(s.k!==5){
    if(!clip(p*s.c+q*s.s,a*s.c+b*s.s,-s.u,s.u,range)||
       !clip(q*s.c-p*s.s,b*s.c-a*s.s,-s.v,s.v,range))continue;
    push(range[0]);push(range[1]);continue
   }
   if(!clip(x,a,s.x0-.0002,s.x1+.0002,range)||!clip(y,b,s.y0-.0002,s.y1+.0002,range))continue;
   push(range[0]);push(range[1]);
   const pts=s.pts,r=.00018;
   for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const l=pts[i],u=x-l[0],v=y-l[1],dx=pts[j][0]-l[0],dy=pts[j][1]-l[1];
    // Include the small rounded edge tolerance used by floor().
    const cross=dx*b-dy*a,d0=dx*v-dy*u,reach=r*Math.hypot(dx,dy);
    if(Math.abs(cross)>1e-13){
     push(-d0/cross);push((reach-d0)/cross);push((-reach-d0)/cross)
    }
    const central=-(u*a+v*b)/horiz;
    const h2=r*r-(u+a*central)**2-(v+b*central)**2;
    if(h2>=0){const dt=Math.sqrt(h2/horiz);push(central-dt);push(central+dt)}
   }
  }
  cuts.sort((m,n)=>m-n);
  let left=t0;
  for(let i=1;i<cuts.length;i++){
   const next=cuts[i];if(next<=left)continue;
   const eps=Math.min((next-left)*.25,1e-8);
   for(const t of [left+eps,next-eps,next]){
    if(delta(t)>1e-10)continue;
    let lo=left,hi=t;
    for(let j=0;j<36;j++){const mid=(lo+hi)*.5;if(delta(mid)>1e-10)lo=mid;else hi=mid}
    return answer(hi)
   }
   left=next
  }
  return null
 }
 free(x,y,r=this.radius,feet=.09,walking=false){
  const level=feet;feet-=this.grade(x,y);
  if(!Grounds.inside(x,y,this.ring))return false;
  if(this.level&&(Grounds.onedge(x,y,this.ring,r+.03)||level>this.map.ceiling-.08&&this.map.ceiling!=null))return false;
  for(const t of this.cell(x,y)){
   if(walking&&t.cap)continue; // travel() handles these against the live sole height.
   // Discs are solid posts or planted islands. A computed lawn surface
   // at their crown must not make the planter disappear under the visitor.
   if(t.top!=null&&(t.top<level+.025||t.lo>level+1.77))continue;
   if(t.k>2||t.h<feet+(this.paving&&t.k===0?.019:.19))continue;
   let u=x-t.x,v=y-t.y;
   if(t.k===0){let R=t.r+r;if(u*u+v*v<R*R)return false}
   else if(t.k===2){if(level>=t.over||Math.abs(u)>t.u+r||Math.abs(v)>t.v+r)continue;if(Grounds.inside(x,y,t.pts)||Grounds.onedge(x,y,t.pts,r+.15))return false}
   else{
    let dx=Math.max(0,Math.abs(t.c*u+t.s*v)-t.u);if(dx>=r)continue;
    let dy=Math.max(0,Math.abs(t.c*v-t.s*u)-t.v);if(dx*dx+dy*dy<r*r)return false
   }
  }
  return true
 }
 // A post blocks horizontal travel. Beams above us instead bound the
 // trajectory of the player's head, even if a jump starts directly below one.
 overhead(x,y,sole,r=.244){
  let top=this.level?.ceiling??Infinity;
  if(!this.level)return top;
  for(const t of this.cell(x,y)){
   if(t.k!==1||t.lo==null||t.lo<sole+1.74||t.lo>=top)continue;
   if(Grounds.gap(t,x,y)<r)top=t.lo
  }
  return top
 }
 stand(x,y,r=this.radius){const h=this.floor(x,y);return this.free(x,y,r,h)}
 useGraph(d){
  const {nx,ny,step,sx,sy}=d,bytes=atob(d.data),links=new Uint8Array(nx*ny);
  let cur=0;for(let i=0;i<bytes.length;i+=2){let num=bytes.charCodeAt(i);links.fill(bytes.charCodeAt(i+1),cur,cur+num);cur+=num}
  if(cur!==links.length)throw Error('步道数据不完整');
  this.net={nx,ny,step,sx,sy,links};return this
 }
 reachable(x,y,r){
  if(!this.stand(x,y,r))return false;
  if(!this.net)return true;
  const {nx,step,sx,sy,links}=this.net;
  const root=Math.round((y-sy)/step)*nx+Math.round((x-sx)/step);
  for(let d of [0,-1,1,nx,-nx,nx+1,nx-1,-nx-1,-nx+1]){
   let i=root+d;
   if(links[i]&&this.routeLine(x,y,sx+i%nx*step,sy+Math.floor(i/nx)*step))return true
  }
  return false
 }
 nearest(x,y,max=50,r=this.radius){
  if(this.reachable(x,y,r))return [x,y];
  for(let rad=.35;rad<=max;rad+=.46){let steps=Math.ceil(rad*9.7);
   for(let i=0;i<steps;i++){let a=i*2*Math.PI/steps,u=x+rad*Math.cos(a),v=y+rad*Math.sin(a);if(this.reachable(u,v,r))return [u,v]}
  }
  return null
 }
 // Distance from the player's centre to each oriented footprint. The body
 // stops at a wall first. Only the smaller shoe contact patch can stand on it.
 static gap(t,x,y){
  const u=x-t.x,v=y-t.y;
  if(!t.k)return Math.hypot(u,v)-t.r;
  const a=Math.abs(t.c*u+t.s*v)-t.u,b=Math.abs(t.c*v-t.s*u)-t.v;
  return a>0&&b>0?Math.hypot(a,b):Math.max(a,b)
 }
 static crown(t,x,y){
  const [,z,kx=0,ky=0]=t.cap;
  return z+kx*(x-t.x)+ky*(y-t.y)
 }
 static passageDepth=.71;
 static jambInset=.029;
 // The graphs are baked before the floors are joined. Remove the few
 // local edges that would switch surfaces during a same-floor walk.
 addPassage(link){
  (this.passages??=[]).push(link);
  if(!this.net)return;
  const {sx,sy,step,nx,ny,links}=this.net;
  const ix=Math.round((link.X-sx)/step),iy=Math.round((link.Y-sy)/step);
  const reach=Math.ceil((link.width+Grounds.passageDepth)/step)+1;
  const directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
  for(let j=Math.max(0,iy-reach);j<=Math.min(ny-1,iy+reach);j++){
   for(let i=Math.max(0,ix-reach);i<=Math.min(nx-1,ix+reach);i++){
    const k=i+j*nx,x=sx+i*step,y=sy+j*step;
    for(let n=0;n<8;n++)if(links[k]&(1<<n)){
     const [dx,dy]=directions[n];
     if(this.crossesPassage(link,x,y,x+dx*step,y+dy*step))links[k]&=~(1<<n)
    }
   }
  }
 }
 // Clip a segment to the depth of the door's transfer rectangle, then
 // test its lateral span. The sill itself is a legal end of either leg.
 crossesPassage({X,Y,c,s,width},x,y,u,v){
  const a=(x-X)*c+(y-Y)*s,b=(u-X)*c+(v-Y)*s;
  if(Math.max(a,b)<=1e-8||Math.min(a,b)>Grounds.passageDepth)return false;
  const left=(y-Y)*c-(x-X)*s,right=(v-Y)*c-(u-X)*s;
  const half=width-this.radius-Grounds.jambInset;
  if(a===b)return Math.min(left,right)<=half&&Math.max(left,right)>=-half;
  const slope=(right-left)/(b-a);
  const from=left+(Math.max(1e-8,Math.min(a,b))-a)*slope;
  const to=left+(Math.min(Grounds.passageDepth,Math.max(a,b))-a)*slope;
  return Math.min(from,to)<=half&&Math.max(from,to)>=-half
 }
 routeLine(x,y,u,v,r){
  if(this.passages)for(const door of this.passages)if(this.crossesPassage(door,x,y,u,v))return false;
  return this.line(x,y,u,v,r)
 }
 // The player and the third-person camera use the same aperture width.
 // The registration area is inside both meshes and ends before the old wall.
 passage(x,y,r){
  if(!this.passages)return;
  for(const link of this.passages){
   const {X,Y,c,s,width}=link,dx=x-X,dy=y-Y;
   if(Math.abs(dx)>2.5||Math.abs(dy)>2.5)continue;
   const t=dx*c+dy*s;
   if(t>1e-8&&t<=Grounds.passageDepth&&Math.abs(dy*c-dx*s)<=width-r-Grounds.jambInset)return link
  }
 }
 // Two registered floors meet along the threshold. Test the actual next
 // movement substep, with normal shoulder, head and stair constraints. No
 // coordinate, velocity, controller or camera reset occurs on a crossing.
 travel(p,x,y,transferred=false){
  const link=!transferred&&this.passage(x,y,this.radius);
  if(link){
   const {next,top}=link;
   if(Math.abs(this.floor(x,y)-next.floor(x,y))>.24||p.z+1.776>top)return false;
   if(next.travel(p,x,y,true)){p.surface=next;p.lastPassage=link.id;return true}
   return false
  }
  let h=this.floor(x,y),support=null;
  if(p.grounded&&!p.support){
   if(h-p.h>.259||p.h-h>.51)return false
  }else if(h>p.z+(p.grounded?.259:.002))return false;
  if(!this.free(x,y,this.radius,h,true))return false;
  if(this.level&&!p.grounded&&this.overhead(x,y,p.h,this.radius)<p.z+1.775&&
     this.overhead(p.x,p.y,p.h,this.radius)>=p.z+1.775)return false;
  for(const t of this.cell(x,y)){
   if(!t.cap||t.lo!=null&&t.lo>p.z+1.77)continue;
   const gap=Grounds.gap(t,x,y);if(gap>=this.radius)continue;
   const top=Grounds.crown(t,x,y);
   if(top<=h+.001)continue;
   // A sloping rail can rise a few millimetres every substep. Grant that
   // tolerance only after touching down on this very surface.
   if(top>p.z+(p.grounded&&p.support===t?.047:.001)){
    // After stepping off, shoulders may still overlap the old footprint.
    // Permit tangential or outward motion, never a new penetration.
    if(gap<Grounds.gap(t,p.x,p.y)-1e-8)return false;
    continue
   }
   if(gap<.145){h=top;support=t}
  }
  p.x=x;p.y=y;p.h=h;p.support=support;return true
 }
 move(p,dx,dy){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.042));dx/=n;dy/=n;
  for(let i=0;i<n;i++){
   if((p.surface||this).travel(p,p.x+dx,p.y+dy))continue;
   if(Math.abs(dx)>Math.abs(dy)){
    if(dx)(p.surface||this).travel(p,p.x+dx,p.y);if(dy)(p.surface||this).travel(p,p.x,p.y+dy)
   }else{
    if(dy)(p.surface||this).travel(p,p.x,p.y+dy);if(dx)(p.surface||this).travel(p,p.x+dx,p.y)
   }
  }
 }
 line(x,y,toX,toY,r=.332){
  // The tangent to a stair corner can be much shorter than a normal tread.
  // Densify only near level changes, checking opposite ends of a walking
  // increment too. Otherwise graph smoothing could hop across a riser that
  // stops the player on a render frame with a different time step.
  const dx=toX-x,dy=toY-y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.14));
  let h=this.floor(x,y),back1=h,back2=h,back3=h;
  for(let i=1;i<=n;i++){
   let a=x+dx*i/n,b=y+dy*i/n;
   if(this.cell(a,b).heightEdges){
    // Carry the preceding samples across .14 m segment boundaries.
    // A short corner on a stair must not let one .042 m stride skip two risers.
    let prev=h;
    for(let j=1;j<=6;j++){
     const u=x+dx*((i-1)+j/6)/n,v=y+dy*((i-1)+j/6)/n;
     const z=this.floor(u,v);
     if(Math.abs(z-prev)>.248||Math.abs(z-back1)>.248||Math.abs(z-back2)>.248||Math.abs(z-back3)>.248||!this.free(u,v,r,z))return false;
     back3=back2;back2=back1;back1=prev;prev=z
    }
    h=prev
   }else{
    let c=this.floor(a,b);if(Math.abs(c-h)>.248||!this.free(a,b,r,c))return false;h=back1=back2=back3=c
   }
  }
  return true
 }
 route(A,B){
  // A* searches all exterior paving and grass. Verify diagonal clearance between nodes.
  if(this.routeLine(...A,...B))return [A,B];
  const {step,sx,sy,nx,ny,links}=this.net||{step:1.12,sx:-387,sy:-251,nx:638,ny:503},size=nx*ny;
  const gx=i=>sx+i%nx*step,gy=i=>sy+Math.floor(i/nx)*step,ind=(x,y)=>Math.round((y-sy)/step)*nx+Math.round((x-sx)/step);
  if(!this.cache||this.cache.dist.length!==size)this.cache={flags:new Int8Array(size),prev:new Int32Array(size),dist:new Float32Array(size)};
  const {flags,prev,dist}=this.cache;flags.fill(0);dist.fill(Infinity);prev.fill(-1);
  let open=[],best=Infinity,end=-1,vis=0;
  const push=(node,score)=>{let h=open.length;open.push([node,score]);while(h){let p=(h-1)>>1;if(open[p][1]<=score)break;open[h]=open[p];h=p}open[h]=[node,score]};
  const pop=()=>{let r=open[0],e=open.pop();if(open.length){let h=0;while(h*2+1<open.length){let k=h*2+1;if(k+1<open.length&&open[k+1][1]<open[k][1])k++;if(open[k][1]>=e[1])break;open[h]=open[k];h=k}open[h]=e}return r[0]};
  let start=ind(...A);
  for(let iy=-2;iy<=2;iy++)for(let ix=-2;ix<=2;ix++){
   let n=start+ix+iy*nx,x=gx(n),y=gy(n);
   if((!links||links[n])&&this.routeLine(...A,x,y,this.radius)){let d=Math.hypot(x-A[0],y-A[1]);dist[n]=d;push(n,d+Math.hypot(x-B[0],y-B[1]))}
  }
  const neigh=[1,-1,nx,-nx,nx+1,nx-1,-nx+1,-nx-1];
  while(open.length&&vis<size){
   const k=pop();if(flags[k]===2)continue;flags[k]=2;vis++;
   let x=gx(k),y=gy(k),d=Math.hypot(x-B[0],y-B[1]);
   if(d<2.9&&this.routeLine(x,y,...B)){end=k;best=dist[k]+d;break}
   for(let j=0;j<8;j++){
    if(links&&!(links[k]&(1<<j)))continue;
    let c=k+neigh[j];if(c<0||c>=size||flags[c]<0||flags[c]===2)continue;
    let val=dist[k]+step*(j>=4?1.41421356:1);if(val>=dist[c]-.0001)continue;
    let u=gx(c),v=gy(c);
    if(!links&&!flags[c]&&!this.stand(u,v)){flags[c]=-1;continue}
    flags[c]=1;
    if(!links&&!this.routeLine(x,y,u,v))continue;
    prev[c]=k;dist[c]=val;push(c,val+1.06*Math.hypot(u-B[0],v-B[1]))
   }
  }
  if(end<0||!isFinite(best))return null;
  let raw=[B];for(let i=end;i>=0;i=prev[i])raw.push([gx(i),gy(i)]);raw.push(A);raw.reverse();
  let result=[A];for(let i=0;i<raw.length-1;){let j=i+1;for(let k=j+1;k<Math.min(raw.length,i+56);k++){if(!this.routeLine(...raw[i],...raw[k]))break;j=k}result.push(raw[j]);i=j}
  return result
 }
}
if(typeof module!=='undefined')module.exports=Grounds;
