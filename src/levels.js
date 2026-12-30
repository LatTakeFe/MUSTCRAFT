'use strict';
// A place is addressed by both its ENU coordinate and its walk surface.
// Never snap a destination on a balcony onto the street directly below it.
class LevelNetwork{
 constructor(campus,GroundType=Grounds){
  this.walks=new Map();campus.passages=[];
  this.campus=campus;this.surfaces=new Map();this.ports=[];this.places=[];
  for(const d of Object.values(campus.map.levels||{})){
   const floor=GroundType.level(d);this.surfaces.set(d.id,floor);
   for(const v of d.landmarks){
    const [x,y]=v.xy,[tx,ty,tz]=v.target;
    if(!floor.stand(x,y))throw Error('地标与可走区域不符 '+v.id);
    this.places.push({id:v.id,name:v.name,area:v.area,level:d.id,x,y,tx,ty,tz,alias:v.alias,ref:v.ref})
   }
   for(const portal of d.portals){
    const [x,y,tx,ty]=portal.street,[a,b,u,v]=portal.landing;
    const name=d.portals.length>1?portal.exit.replace(/^返回\s*/,'').replace(/外$/,''):portal.title.replace(/^前往|^进入/,'')+'入口';
    const street={x,y,tx,ty,id:portal.id,name,area:d.block+' 座 · 楼外',gate:true};
    const landing={x:a,y:b,tx:u,ty:v,id:portal.id+'X',name:portal.exit,area:d.title,level:d.id,gate:true};
    if(!campus.stand(x,y)||!floor.stand(a,b))throw Error('出入口受阻 '+portal.id);
    const port={...portal,level:d.id,street,landing};this.ports.push(port);
    if(port.walk){
     const {axis:[c,s],half,top}=port.walk;
     if(Math.hypot(x-a,y-b)>.001||Math.abs(campus.floor(x,y)-floor.floor(a,b))>.09)throw Error('门槛未对齐 '+port.id);
     street.walk=landing.walk=true;
     const link={id:port.id,X:x,Y:y,width:half,top};
     campus.addPassage({...link,c,s,next:floor});
     floor.addPassage({...link,c:-c,s:-s,next:campus})
    }
   }
  }
 }
 surface(q){return q?.level?this.surfaces.get(q.level):this.campus}
 local(it){return (it?.level||'')===(P.surface.level?.id||'')}
 nearby(){
  let best,dist=Infinity;
  for(const port of this.ports){
   if(port.walk)continue;
   const outside=P.surface===this.campus;
   if(!outside&&port.level!==P.surface.level.id)continue;
   const anchor=outside?port.street:port.landing;
   const d=distance(P,anchor);
   const range=outside?port.range:Math.min(1.95,port.range);
   if(d>range||d>=dist||Math.abs(P.z-P.surface.floor(anchor.x,anchor.y))>1.53)continue;
   if(d>.55&&!P.surface.line(P.x,P.y,anchor.x,anchor.y,.221))continue;
   best=port;dist=d;
  }
  return best
 }
 // A keyed transfer remains only for the open-air N terrace. Its library
 // interior is not a playable space and contains no passage meshes.
 cross(port){
  if(!port||port.walk||port!==this.nearby())return;
  const incoming=P.surface===this.campus,from=incoming?port.street:port.landing;
  const goal=S.journey;
  const target=incoming?{...port.landing,name:port.landing.area,area:'',id:port.level+'-in'}:
     {...port.street,name:port.exit.replace(/^返回|^回到/,''),area:'校园室外',
      tx:2*port.street.x-port.street.tx,ty:2*port.street.y-port.street.ty};
  go(target);
  if(goal&&(!incoming||goal.level===port.level)&&goal.id!==from.id){
   if(!this.local(goal)||distance(P,goal)>1.1)atlas.guide(goal);
   else arrival(goal.name,goal.area)
  }
 }
 // Compare distances along actual walkways on both sides of each door.
 // The nearest facade may hide a fence, switchback, or bank of seats.
 walk(a,b){
  if((a.level||'')!==(b.level||''))throw Error('不能跨层搜索单段步道');
  const key=[a.level||'',a.x,a.y,b.x,b.y].join('/');
  if(this.walks.has(key))return this.walks.get(key);
  const line=this.surface(a).route([a.x,a.y],[b.x,b.y]);
  if(!line)return null;
  let metres=0;
  for(let i=1;i<line.length;i++)metres+=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]);
  const leg={line,metres};
  if(this.walks.size>=128)this.walks.delete(this.walks.keys().next().value);
  this.walks.set(key,leg);
  return leg
 }
 itinerary(a,b){
  const here=a.level||'',there=b.level||'';
  const doors=k=>k?this.ports.filter(p=>p.level===k):[null];
  const sets=[];
  if(here===there)sets.push([[a,b]]);
  else for(const exit of doors(here))for(const entry of doors(there)){
   const steps=[];
   if(exit)steps.push([a,exit.landing]);
   steps.push([exit?exit.street:a,entry?entry.street:b]);
   if(entry)steps.push([entry.landing,b]);
   sets.push(steps)
  }
  // Only skip a candidate if even an obstacle-free walk through all its
  // remaining legs would be longer than the best complete route so far.
  const lower=([p,q])=>Math.hypot(p.x-q.x,p.y-q.y);
  const direct=steps=>steps.reduce((s,leg)=>s+lower(leg),0);
  sets.sort((l,r)=>direct(l)-direct(r));
  let winner=null;
  for(const steps of sets){
   let total=direct(steps),first=null;
   for(const pair of steps){
    if(winner&&total>=winner.metres)break;
    const next=this.walk(...pair);
    if(!next){total=Infinity;break}
    if(!first)first=next;
    total+=next.metres-lower(pair)
   }
   if(Number.isFinite(total)&&(!winner||total<winner.metres)){
    // The HUD consumes waypoints. Do not let it modify cached routes.
    winner={to:steps[0][1],line:first.line.slice(),metres:total}
   }
  }
  return winner
 }
 // North-up room plan uses the exact clearance and table geometry.
 plan(c,g,xy,k,mini){
  const d=g.level;if(!d)return;
  const pal={bed:'#82b578',table:'#bf8050',seat:'#6c9dc6',column:'#647d8c',wall:'#8d9ea4',line:'#fff9e8',floor:'#e2c59d',stage:'#8a9ba1',rug:'#84adc2',stair:'#b1b4ab',stand:'#7b94a9',glass:'#83c2ca'};
  c.save();c.lineJoin='round';c.beginPath();
  for(let i=0;i<d.yard.length;i++)c[i?'lineTo':'moveTo'](...xy(...d.yard[i]));
  c.closePath();c.fillStyle='#f4eee0';c.fill();c.strokeStyle='#476e7b';c.lineWidth=mini?5:2;c.stroke();
  for(const [x,y,w,h,a,type]of d.symbols){
   c.save();c.translate(...xy(x,y));c.rotate(-a);c.fillStyle=pal[type]||'#698898';
   c.fillRect(-k*w/2,-k*h/2,Math.max(1,w*k),Math.max(1,h*k));c.restore()
  }
  // Retain recognisable playing lines at every zoom without loading a tile service.
  if(d.id==='JH'){
   const [X,Y,C,S]=d.frame;
   c.save();c.translate(...xy(X,Y));c.rotate(-Math.atan2(S,C));c.scale(k,k);
   c.strokeStyle='#fff9ee';c.lineWidth=Math.max(.09,1.3/k);
   c.strokeRect(-7.5,-14,15,28);c.beginPath();c.moveTo(-7.5,0);c.lineTo(7.5,0);c.stroke();
   c.beginPath();c.arc(0,0,1.8,0,TAU);c.stroke();
   for(const a of [-1,1]){
    c.strokeRect(-2.45,14*a,4.90,-5.8*a);c.beginPath();c.arc(0,8.2*a,1.8,0,TAU);c.stroke();
    c.beginPath();c.arc(0,12.425*a,6.75,-Math.PI*a/2-1.36,-Math.PI*a/2+1.36);c.stroke()
   }
   c.restore()
  }
  if(mini)for(const p of this.ports)if(p.level===d.id){
   const q=p.landing,[x,y]=xy(q.x,q.y);c.fillStyle='#23795f';c.strokeStyle='white';c.lineWidth=mini?3:1.5;
   const a=mini?10:6;c.fillRect(x-a,y-a,2*a,2*a);c.strokeRect(x-a,y-a,2*a,2*a);
   c.font='bold '+(mini?18:12)+'px system-ui';c.textAlign='center';c.textBaseline='middle';
   c.strokeText('出口',x,y-a-11);c.fillText('出口',x,y-a-11);
  }
  c.restore()
 }
}
// Compute the same walk as the HUD without doing a campus-wide A* search
// for each row on the UI thread. The portable file can make its own worker
// from the exact classes loaded above, even when the machine is offline.
function walkingWorker(){
 let network;
 self.onmessage=({data})=>{
  if(data.map){
   network=new LevelNetwork(new Grounds(data.map,data.contacts).useGraph(data.nav));
   return
  }
  const route=network.itinerary(data.start,data.end);
  self.postMessage(route?.metres??null)
 }
}
class WalkingDistances{
 constructor(atlas){
  this.atlas=atlas;
  this.cache=new Map();
  this.rows=[];
  this.current=null;
  $('list').addEventListener('scroll',()=>this.prioritize(),{passive:true})
 }
 init(){
  if(this.worker||this.fallback)return;
  try{
   const source=[StreetSurface,Grounds,LevelNetwork].map(c=>c.toString()).join('\n')+
    '\n;('+walkingWorker.toString()+')()';
   const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
   try{this.worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
   this.worker.onmessage=e=>this.finish(e.data);
   this.worker.onerror=e=>{e.preventDefault();this.useFallback(e.message)};
   this.worker.postMessage({map:this.atlas.g.map,contacts:BAG.contacts,nav:BAG.nav})
  }catch(error){this.useFallback(error)}
 }
 useFallback(error){
  console.warn('后台寻路不可用，改为逐项计算步行路线',error);
  this.worker?.terminate();this.worker=null;this.fallback=true;
  if(this.current){this.current=null;this.prioritize()}
 }
 setList(rows){
  const start=this.atlas.walkStart();
  const key=start&&[start.level||'',start.x,start.y].join('/');
  if(this.key!==key)this.cache.clear();
  this.key=key;this.start=start;this.rows=rows;this.visible=[];
  for(const row of rows)this.paint(row);
  this.prioritize()
 }
 paint({end,node}){
  const metres=this.start?this.cache.get(end):null;
  node.textContent=metres===undefined?'步行 …':metres===null?'仅传送':'步行 '+Math.round(metres)+' m'
 }
 select(end,node){
  this.selected=end?{end,node}:null;
  if(end)this.paint(this.selected);
  this.pump()
 }
 prioritize(){
  if(this.frame||S.panel!=='atlas')return;
  this.frame=requestAnimationFrame(()=>{
   this.frame=0;
   if(S.panel!=='atlas')return;
   const box=$('list').getBoundingClientRect();
   this.visible=this.rows.filter(row=>{
    const r=row.node.getBoundingClientRect();
    return r.bottom>box.top&&r.top<box.bottom
   });
   this.pump()
  })
 }
 pump(){
  if(this.current||!this.start||S.panel!=='atlas')return;
  const needs=row=>row&&!this.cache.has(row.end);
  const row=needs(this.selected)?this.selected:this.visible?.find(needs)||
   (!this.fallback&&this.rows.find(needs));
  if(!row)return;
  this.init();
  const job=this.current={start:this.start,end:row.end,key:this.key};
  if(this.worker)this.worker.postMessage(job);
  else requestAnimationFrame(()=>{
   if(S.panel==='atlas'&&job.key===this.key)
    this.finish(this.atlas.levels.itinerary(job.start,job.end)?.metres??null);
   else{this.current=null;this.pump()}
  })
 }
 finish(metres){
  const job=this.current;this.current=null;
  if(job.key===this.key){
   this.cache.set(job.end,metres);
   for(const row of this.rows)if(row.end===job.end)this.paint(row);
   if(this.selected?.end===job.end)this.paint(this.selected)
  }
  this.pump()
 }
}
if(typeof module!=='undefined')module.exports=LevelNetwork;
