'use strict';
function chartBackground(maps){
 const mapCache=document.createElement('canvas'),res=3,padX=544,padY=440;
 mapCache.width=1024*res;mapCache.height=884*res;
 function baseMap(){
  const c=mapCache.getContext('2d');c.setTransform(res,0,0,-res,padX*res,padY*res);
  c.fillStyle='#cce5df';c.fillRect(-padX,-444,1024,884);c.lineJoin='round';c.lineCap='round';
  function path(a){c.beginPath();for(let i=0;i<a.length;i++)c[i?'lineTo':'moveTo'](...a[i])}
  function poly(a,fill,edge,w=.6){path(a);c.closePath();c.fillStyle=fill;c.fill();if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}}
  function stroke(a,f,w){path(a);c.lineWidth=w;c.strokeStyle=f;c.stroke()}
  function circle(x,y,r,f){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=f;c.fill()}
  poly(maps.yard,'#f5f0d9','#98b6a6',1.9);
  for(const a of maps.lawn)poly(a,'#a9d6a4','#bcd2b0');
  for(const [w,q] of maps.drives)stroke(q,'#d3d9d1',w+1.15);
  for(const [w,q] of maps.drives)stroke(q,'#fffdf5',w);
  for(const [w,q] of maps.paths)stroke(q,'#fffffc',w+.4);
  if(maps.serviceRoad){
   const {frame:[a,b,u,v],alignment,width,limits:[lo,hi]}=maps.serviceRoad;
   const points=alignment.filter(([x])=>x<hi);
   const [x,y]=points.at(-1),[X,Y]=alignment.at(-1);
   points.push([hi,y+(Y-y)*(hi-x)/(X-x)]);
   const line=points.map(([x,y])=>[a+x*u-y*v,b+x*v+y*u]);
   stroke(line,'#c5c9bf',width+.75);stroke(line,'#edefe8',width);
   c.setLineDash([2,2.36]);stroke(line,'#acb8ae',.36);c.setLineDash([])
  }
  for(const a of maps.borders){stroke(a,'#a6b7b1',5.5);stroke(a,'#f2f4ed',3.3);c.setLineDash([2.4,3]);stroke(a,'#8d9e9b',1.25);c.setLineDash([])}
  c.save();path(maps.yard);c.clip();
  for(const a of maps.courts)poly(a,'#90c1b2','#fcfcf4',.85);
  for(const [x,y] of maps.trees)circle(x,y,2.52,'#59a98097');
  for(const [x,y,w,d,a,h] of maps.obstacles)if(h>1&&w>1.1&&h<2.5){c.save();c.translate(x,y);c.rotate(a);c.fillStyle='#bdc9be';c.fillRect(-w/2,-d/2,w,d);c.restore()}
  c.save();const [x,y,a]=maps.track;c.translate(x,y);c.rotate(a);
  for(const [r,col] of [[51.6,'#8ec5b6'],[46.3,'#ce8879'],[36.5,'#79b990']]){
   c.beginPath();c.arc(0,42.195,r,0,Math.PI);c.arc(0,-42.195,r,Math.PI,TAU);c.closePath();c.fillStyle=col;c.fill()
  }
  c.lineWidth=.76;c.strokeStyle='#fffaeedd';c.strokeRect(-34,-52.5,68,105);
  c.beginPath();c.arc(0,0,9.15,0,TAU);c.stroke();stroke([[-34,0],[34,0]],'#f6ffeb',.75);c.restore();
  for(const [k,a] of Object.entries(maps.buildings)){
   poly(a.map(p=>[p[0]+2,p[1]-2.25]),'#717d752e');
   poly(a,k==='N'?'#77b6c3':k==='R'?'#c7a587':'#97b1bd','#638b9a',.92)
  }
  for(const [x,y,w,d,a]of maps.platforms){c.save();c.translate(x,y);c.rotate(a);c.fillStyle='#abc2b9';c.fillRect(-w/2,-d/2,w,d);c.restore()}
  if(maps.details?.pond)poly(maps.details.pond.boundary,'#3a9eaa','#fbfff6',.48);
  for(const [name,pts]of maps.surfaces)if(name==='N · 观鱼木台')poly(pts,'#bc8964','#fff8e9',.28);
  c.restore();path(maps.yard);c.closePath();c.strokeStyle='#628f8d';c.setLineDash([4.3,3]);c.lineWidth=1.13;c.stroke();c.setLineDash([]);
 }
 baseMap();

 const labels=[];
 for(let [id,points]of Object.entries(maps.buildings))if(/^[A-R]$/.test(id)){
  let x=0,y=0;for(let v of points){x+=v[0];y+=v[1]}
  labels.push([id,x/points.length,y/points.length])
 }
return{mapCache,labels,padX,padY,res}
}
const STAMPS=[
 ['N','校名墙','图书馆前，找到蓝金校徽。'],['NW','长征五号','抬头，把火箭收入镜头。'],['I','田径场','站在跑道西侧，望向看台。'],
 ['IT','心形树','在 I 座和 R 座之间找一颗心。'],['RJ','MUST 立体字','在两座楼之间找到校名。'],['ME','科大點綻','从 P 座后街看向入口。'],
 ['IUP','看台上层','走上看台，朝跑道和对面的图书馆取景。'],
 ['P2T','球台与记分牌','走进 P 座运动平台，把蓝色球台拍进画面。'],
 ['JIN','体育馆主场','走到边线，从攀岩墙和大屏之间拍下观众席。'],
 ['RLB','综合教学楼大堂','沿着玻璃砖窗，把校名墙和尽头的屏幕一起框进来。'],
 ['NRT','露台一角','在校名墙后，把长桌和遮阳片拍进画面。'],
].map(([id,title,hint])=>({id,title,hint}));
// Keep existing outdoor stamps without carrying retired objectives into the counter.
S.progress=new Set(STAMPS.filter(t=>S.progress.has(t.id)).map(t=>t.id));
const PLACES_ALIAS={IUP:'观众席上层看台座位看臺体育场运动场球场MUST',IWT:'观众席看臺北侧',IST:'看台楼梯梯级',IFR:'看台座席前排',NK:'锦鲤池錦鯉池鱼池魚池图书馆N座木台koi',NKD:'木平台木棧道观鱼池畔锦鲤',NKS:'图书馆侧门雨棚池边',MXB:'宿舍街过街蓝字MUST花箱斑马线',IW:'看台饮水机替补席足球田径场',GCN:'网球球网网杆网门',N:'图书馆圖書館澳門科技大學澳门科技大学校徽校名牆校名墙library',NW:'火箭长征五号長征五號rocket',CZ:'长征五号火箭',C5:'长征五号火箭',IT:'爱心樹心形树',I:'运动场田徑場足球跑道操场',A:'校门北门二行政樓',G:'篮球场球場',H:'医院醫院北门一',P:'超市商店便利店',ME:'科大点绽食堂餐厅',MW:'宿舍',S:'南区网球篮球',NDOOR:'图书馆大门圖書館大門正门门外'};
// Original survey captions describe what was photographed. The map names
// the outdoor spot at which the player actually stands.
const OUTDOOR_NAMES={
 N:'图书馆校名墙', NY:'门前回折平台', NR:'图书馆前车道', CZ:'正门外看火箭',
 NT:'图书馆入口外侧', FG:'单车与宿舍门外', MD:'宿舍楼前'
};
const ADDITIONS=['IUP','NRT','P2T','JIN','RLB','IST','IFR','IWT'];
const ORDER=['N','NK',...ADDITIONS.slice(0,5),'NW','I','IT','RJ','ME','NDOOR','NKD','MXB','IW','GCN','A','MW','R','G','J','P','B','H','Q','C','F','O'];
const cleanText=s=>s.normalize('NFKC').trim().replace(/\s/g,'').toLowerCase();
function playerDot(c,x,y,yaw,r){
 c.save();c.translate(x,y);c.rotate(yaw);
 const g=c.createRadialGradient(0,0,0,0,0,r*4.96);g.addColorStop(0,'#006ab4ae');g.addColorStop(1,'#268ef900');
 c.beginPath();c.moveTo(0,0);c.arc(0,0,r*5,-PI/2-.63,-PI/2+.63);c.closePath();c.fillStyle=g;c.fill();
 c.beginPath();c.moveTo(0,-1.4*r);c.lineTo(.91*r,.96*r);c.lineTo(0,.6*r);c.lineTo(-.91*r,.96*r);c.closePath();
 c.lineJoin='round';c.lineWidth=r*.42;c.strokeStyle='white';c.shadowColor='#0b4373b8';c.shadowBlur=r*.45;c.stroke();c.fillStyle='#1261ba';c.fill();c.restore()
}
class Atlas{
 constructor(grounds){
  this.g=grounds;this.map=grounds.map;this.bg=chartBackground(grounds.map);
  this.outside=BAG.places.map(([id,name,area,x,y,tx,ty,tz])=>{
   const v=grounds.nearest(x,y,68,.36);if(!v)throw Error('无可用落点 '+id);
   return{id,name:OUTDOOR_NAMES[id]||name,area,x:v[0],y:v[1],tx,ty,tz:tz+grounds.grade(tx,ty)}
  });
  const [x,y]=grounds.map.sites.library;
  this.entry={id:'NDOOR',name:'图书馆门前',area:'N 座 · 室外',x:x+3.27,y:y+.978,tx:x-1.032,ty:y-.31,tz:2.71};
  this.outside.push(this.entry);
  this.levels=new LevelNetwork(grounds);
  this.all=[...this.outside,...this.levels.places];
  this.lookup=Object.fromEntries(this.all.map(it=>[it.id,it]));
  if(Object.keys(this.lookup).length!==this.all.length)throw Error('校园地点编号重复');
  const rank=o=>ORDER.indexOf(o.id)<0?99:ORDER.indexOf(o.id);
  this.sorted=this.all.slice().sort((a,b)=>rank(a)-rank(b));
  this.chosen=null;this.tab='all';this.canvas=$('map');this.hit=[];this.pointers=new Map();
  this.reset();this.events();this.navTime=0;this.navX=null;this.lineGeo=new T.CircleGeometry(.101,12);
  this.lineMat=new T.MeshBasicMaterial({color:0xffdb56,side:T.DoubleSide,depthWrite:false,transparent:true,opacity:.95});
 }
 rows(){
  const q=cleanText($('query').value);
  let options=this.tab==='photo'?STAMPS.map(s=>this.lookup[s.id]):this.sorted.slice();
  if(this.tab==='new')options=options.filter(v=>v.level||ADDITIONS.includes(v.id));
  if(q)options=options.filter(v=>cleanText(v.id+v.name+v.area+(v.alias||PLACES_ALIAS[v.id]||'')).includes(q));
  if(q)options.sort((a,b)=>Number(cleanText(b.id)===q)-Number(cleanText(a.id)===q));
  return options
 }
 list(){
  const box=$('list');box.replaceChildren();this.filtered=this.rows();
  for(const it of this.filtered){
   const b=button('',()=>this.choose(it,true),'destination');b.dataset.id=it.id;
   const stamp=STAMPS.find(k=>k.id===it.id);
   const label=it.id==='NDOOR'?'N':it.id;
   const metres=Math.round(distance(P,it))+' m';
   b.innerHTML='<em>'+label+'</em><span><b>'+(this.tab==='photo'&&stamp?stamp.title:it.name)+'</b><small>' +it.area+'</small></span><span class="stretch"></span>'+(S.progress.has(it.id)?icon('check'):'<small>'+metres+'</small>');
   b.classList.toggle('active',this.chosen===it);
   box.append(b)
  }
  if(!box.children.length){let d=document.createElement('div');d.className='empty';d.textContent='没找到地点，试试“火箭”或“校名墙”。';box.append(d)}
 }
 reset(){
  this.x=-40;this.y=27;this.z=1;this.floorView=null;
  if(S.panel==='atlas')this.draw()
 }
 floorAt(g){
  if(!g.level||!this.k)return;
  const v=g.level.yard,x=v.map(p=>p[0]),y=v.map(p=>p[1]);
  const W=Math.max(...x)-Math.min(...x),H=Math.max(...y)-Math.min(...y);
  this.x=(Math.max(...x)+Math.min(...x))/2;this.y=(Math.max(...y)+Math.min(...y))/2;
  const fit=Math.min(23,(this.vw-122)/W,(this.vh-126)/H);
  this.z=Math.max(2.32,fit)*this.z/this.k;
  this.floorView=g
 }
 show(tab='all',selected=null){
  this.pointers.clear();this.tab=tab;this.chosen=null;
  $('query').value='';
  for(let el of $$('#tabs button'))el.classList.toggle('on',el.dataset.tab===tab);
  this.list();this.reset();
  if(!selected&&P.surface.level&&tab==='all')this.floorAt(P.surface);
  this.choose(selected||null,true)
 }
 zoom(f,a=this.vw/2,b=this.vh/2){
  const old=this.z;this.z=clamp(old*f,.83,this.floorView?Math.max(7,42*old/this.k):7);
  if(this.floorView&&this.k*this.z/old<2.15)this.floorView=null;
  this.x+=(a-this.vw/2)/this.k*(1-old/this.z);this.y-=(b-this.vh/2)/this.k*(1-old/this.z);this.draw()
 }
 choose(v,center=false){
  this.chosen=v||null;const el=$('chosen');el.hidden=!v;$('pin').hidden=!!v;
  if(v){
   $('chosenTitle').textContent=v.name;
   const scoped=v.level&&!this.levels.local(v);
   const transfer=v.level==='NRT'||P.surface.level?.id==='NRT';
   $('chosenInfo').textContent=v.area+(scoped?(transfer?(touch?' · 露台入口轻触通行':' · 露台入口按 E'):' · 可直接步行进入'):'');
   if(v.level&&!v.gate&&v.level!==this.floorView?.level.id)this.floorAt(this.levels.surface(v));
   else if(!v.level&&this.floorView)this.reset();
   $('routeTo').title=this.levels.local(v)||!transfer?'步行导航':'在 N 座室外露台入口按 E 或轻触提示';
   $('teleport').innerHTML=icon('plane')+'传送';
   if(!v.level&&center&&(this.z>1.7||Math.abs((this.x-v.x)*this.k)>this.vw*.42||Math.abs((this.y-v.y)*this.k)>this.vh*.39)){this.x=v.x;this.y=v.y;this.z=Math.max(1.42,this.z)}
  }
  for(const b of $$('#list button'))b.classList.toggle('active',!!v&&b.dataset.id===v.id);
  this.draw()
 }
 draw(mini=false){
  const el=mini?$('mini'):this.canvas,rect=el.getBoundingClientRect(),w=mini?336:rect.width,h=mini?336:rect.height;if(!w||!h)return;
  const dpr=mini?1:Math.min(2,devicePixelRatio||1);
  if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=Math.round(w*dpr);el.height=Math.round(h*dpr)}
  const c=el.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.imageSmoothingEnabled=true;c.imageSmoothingQuality=mini?'low':'high';
  if(!mini){this.hit=[];this.vw=w;this.vh=h}
  const focusFloor=mini?P.surface:(this.floorView||this.g);
  if(!mini){
   const floor=focusFloor.level;
   $('floorTitle').hidden=!floor;$('exitRoute').hidden=!floor||P.surface!==focusFloor;
   if(floor)$('floorTitle').querySelector('span').textContent=floor.title;
  }
  const k=mini?(focusFloor.level?Math.max(4.8,Math.min(10,305/(Math.max(...focusFloor.level.yard.map(a=>a[0]))-Math.min(...focusFloor.level.yard.map(a=>a[0]))))):2.42):Math.min((w-76)/680,(h-62)/555)*this.z;
  if(!mini)this.k=k;
  let ox=mini?P.x:this.x,oy=mini?P.y:this.y;
  const xy=(x,y)=>[w*.5+(x-ox)*k,h*.5-(y-oy)*k];
  const dot=(x,y,r,b,o,ww=1.4)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=b;c.fill();if(o){c.strokeStyle=o;c.lineWidth=ww;c.stroke()}};
  const label=(s,x,y,size=13,col='#1d4764',bg='#ffffffde')=>{c.textAlign='center';c.textBaseline='middle';c.font='bold '+size+'px "Avenir Next",system-ui,sans-serif';if(bg){c.strokeStyle=bg;c.lineWidth=mini?4.2:3.1;c.strokeText(s,x,y)}c.fillStyle=col;c.fillText(s,x,y)};
  c.lineCap='round';c.lineJoin='round';c.fillStyle='#cce5df';c.fillRect(0,0,w,h);
  {
   const {mapCache,labels,res,padX,padY}=this.bg;c.drawImage(mapCache,...xy(-padX,padY),mapCache.width*k/res,mapCache.height*k/res);
   if(!mini){
    c.strokeStyle='#326c7820';c.lineWidth=.7;c.beginPath();
    for(let i=-1200;i<1200;i+=100){c.moveTo(...xy(i,-800));c.lineTo(...xy(i,800));c.moveTo(...xy(-1200,i));c.lineTo(...xy(1200,i))}c.stroke()
   }
   for(let [t,x,y]of labels){label(t,...xy(x,y),mini?21:clamp(13*k**.24,10,17),'#244a68','#fffef1')}
   label('田径场',...xy(0,0),mini?18:12,'#315f58','#e8f6df');
   if(!mini){label('大潭山',...xy(-176,192),13,'#6a9991','#e2f1e3');label('北门 2',...xy(-292,12),11);label('东门',...xy(261,2),11);label('南门',...xy(-45,-229),11);label('N',28,21,12);c.fillStyle='#19486b';c.beginPath();c.moveTo(28,30);c.lineTo(35,48);c.lineTo(28,44);c.lineTo(21,48);c.closePath();c.fill();
    const bars=k>12?5:k>5?10:k>2?20:50;c.fillStyle='#446e79';c.fillRect(20,h-26,bars*k,2);label(bars+' m',20+bars*k*.5,h-37,10)
   }
   if(focusFloor.level){
    if(!mini){c.fillStyle='#eaf5f0a8';c.fillRect(0,0,w,h)}
    this.levels.plan(c,focusFloor,xy,k,mini,mini?null:this.hit);
   }else if(mini||k>1.7||this.tab==='new'){
    for(const gate of this.levels.ports){
     const v=gate.street,[px,py]=xy(v.x,v.y);
     if(px<0||py<0||px>w||py>h||mini&&distance(P,v)>57)continue;
     if(!mini&&this.tab==='photo')continue;
     if(!mini&&k<=1.7)continue;
     const a=mini?8:5;
     c.fillStyle='#23795f';c.strokeStyle='#fff';c.lineWidth=mini?3:1.5;
     c.fillRect(px-a,py-a,2*a,2*a);c.strokeRect(px-a,py-a,2*a,2*a);
     if(mini||k>3.1)label((mini?'':v.area[0]+' 座')+'入口',px,py-a-(mini?13:10),mini?18:11,'#205c4d','#fffff6');
     if(!mini)this.hit.push([px,py,v])
    }
   }
   if(S.route){
    c.beginPath();c.moveTo(...xy(P.x,P.y));for(let q of S.route.slice(1))c.lineTo(...xy(...q));
    c.lineWidth=mini?12:6;c.strokeStyle='white';c.stroke();c.lineWidth=mini?7:3.6;c.strokeStyle='#147da8';c.stroke();dot(...xy(S.goal.x,S.goal.y),mini?8:5,'#e88631','#fff',2)
   }
   if(!mini){
    const places=this.filtered||this.sorted;
    for(let v of places.slice().reverse()){
     const [x,y]=xy(v.x,v.y);if(x<0||y<0||x>w||y>h)continue;
     if(focusFloor.level&&v.level!==focusFloor.level.id)continue;
     if(k<1.8&&this.hit.some(([a,b,it])=>Math.hypot(a-x,b-y)<10&&ORDER.includes(it.id))&&!ORDER.includes(v.id))continue;
     this.marker(c,v,x,y,dot,label)
    }
    if(this.chosen&&!this.chosen.gate)this.marker(c,this.chosen,...xy(this.chosen.x,this.chosen.y),dot,label,true)
   }else{
    for(let it of STAMPS){
     const v=this.lookup[it.id];if(!this.levels.local(v)||distance(P,v)>76||distance(P,v)<5)continue;
     const [x,y]=xy(v.x,v.y);dot(x,y,7,S.progress.has(it.id)?'#30a778':'#ffbb3c','#fff',2.8)
    }
   }
   playerDot(c,...xy(P.x,P.y),P.yaw,mini?15:8.4)
  }
  if(!mini&&this.chosen){
   const [x,y]=xy(this.chosen.x,this.chosen.y);
   if(x>0&&x<w&&y>0&&y<h){
    c.save();c.translate(x,y-15);c.rotate(PI/4);c.fillStyle='#ffb737';c.strokeStyle='#fff';c.lineWidth=2.2;c.shadowColor='#54492d66';c.shadowBlur=6;c.fillRect(-8,-8,16,16);c.strokeRect(-8,-8,16,16);c.restore();dot(x,y-15,3.5,'#18496b');label(this.chosen.name,clamp(x,70,w-70),Math.max(13,y-40),13)
   }
  }
 }
 marker(c,v,x,y,dot,label){
  const important=ORDER.includes(v.id),stamp=STAMPS.some(it=>it.id===v.id);
  let color=S.progress.has(v.id)?'#2fa385':stamp?'#e79c31':important?'#256b93':'#448c95';
  const sz=this.tab==='photo'?6:important?5.1:3.25;dot(x,y,sz,color,'#fffff7',important?1.7:1.16);
  this.hit.push([x,y,v])
 }
 events(){
  const el=this.canvas,xy=e=>{const b=el.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
  const separation=()=>{const [a,b]=[...this.pointers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])};
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);const [x,y]=xy(e);this.pointers.set(e.pointerId,[x,y]);this.drag={x,y,ox:this.x,oy:this.y,id:e.pointerId,moved:this.pointers.size>1};if(this.pointers.size>1)this.startSize=separation()};
  el.onpointermove=e=>{
   if(!this.pointers.has(e.pointerId))return;const [x,y]=xy(e);this.pointers.set(e.pointerId,[x,y]);
   if(this.pointers.size>1){const d=separation();this.zoom(d/Math.max(1,this.startSize));this.startSize=d;return}
   const p=this.drag;if(!p||p.id!==e.pointerId)return;
   const a=x-p.x,b=y-p.y;if(!p.moved&&Math.hypot(a,b)<5)return;p.moved=true;
   this.x=clamp(p.ox-a/this.k,-390,319);this.y=clamp(p.oy+b/this.k,-255,298);this.draw()
  };
  el.onpointerup=e=>{
   const p=this.drag;this.pointers.delete(e.pointerId);this.drag=null;
   if(!p||p.moved||this.pointers.size)return;
   const [x,y]=xy(e);let near=null,best=touch?16:10;
   for(const [a,b,v]of this.hit){const d=Math.hypot(a-x,b-y);if(d<=best){near=v;best=d}}
   if(near){this.choose(near);this.followList(near);return}
   const u=this.x+(x-this.vw/2)/this.k,v=this.y-(y-this.vh/2)/this.k;
   if(!Grounds.inside(u,v,this.map.yard))return toast('请在校园边界内选点');
   const room=this.floorView?.level;
   const scoped=room&&Grounds.inside(u,v,room.yard);
   if(room&&!scoped)return toast('点击左上方的区域名称可返回校园全图。');
   const q=scoped?this.floorView.nearest(u,v,6,.34):this.g.nearest(u,v,44,.36);
   if(!q)return toast('这里没有可站立的位置');
   this.choose({name:'自选落点',id:'',level:scoped?room.id:null,area:scoped?room.title:Math.hypot(q[0]-u,q[1]-v)>1?'已移至附近步道':'校园室外',x:q[0],y:q[1]})
  };
  el.onpointercancel=e=>{this.pointers.delete(e.pointerId);this.drag=null};
  el.addEventListener('wheel',e=>{e.preventDefault();this.zoom(Math.exp(-e.deltaY*.0017),...xy(e))},{passive:false});
  $('mapPlus').onclick=()=>this.zoom(1.32);$('mapMinus').onclick=()=>this.zoom(1/1.32);
  $('mapReset').onclick=$('floorTitle').onclick=()=>{this.chosen=null;this.reset();this.choose(null)};
  $('exitRoute').onclick=()=>{
   const exits=this.levels.ports.filter(p=>p.level===P.surface.level?.id).map(p=>p.landing);
   const options=exits.map(q=>[q,this.pathTo(q)]).filter(([,r])=>r);
   const score=([q,r])=>r.slice(1).reduce((s,v,i)=>s+Math.hypot(v[0]-r[i][0],v[1]-r[i][1]),0);
   options.sort((a,b)=>score(a)-score(b));
   if(options.length)this.guide(options[0][0])
  };
  $('mapFocus').onclick=()=>{this.show('all');if(!P.surface.level){this.x=P.x;this.y=P.y;this.z=2.65;this.draw()}};
  $('query').oninput=()=>{this.chosen=null;this.list();this.choose(null);if(this.filtered.length===1)this.choose(this.filtered[0],true)};
  $('query').onkeydown=e=>{if(e.key==='Enter'&&this.filtered.length){e.preventDefault();this.choose(this.filtered[0],true);$('query').blur()}};
  for(let t of $$('#tabs button'))t.onclick=()=>this.show(t.dataset.tab);
  $('teleport').onclick=()=>{if(this.chosen)go(this.chosen)};
  $('routeTo').onclick=()=>{if(this.chosen)this.guide(this.chosen)};
  $('cancelNav').onclick=()=>this.stop();$('flyBtn').onclick=()=>toggleAir(true)
 }
 followList(v){const b=$('list').querySelector('button.active');if(b)b.scrollIntoView({block:'nearest'})}
 stop(){
  S.goal=null;S.journey=null;S.route=null;S.follow=false;$('navTag').hidden=true;$('way').hidden=true;this.paintTrail(null);mark()
 }
 paintTrail(line){
  if(this.trail){this.trail.removeFromParent();this.trail.dispose();this.trail=null}
  if(!line)return;
  let pts=[];
  for(let i=1;i<line.length;i++){
   const [x,y]=line[i-1],[a,b]=line[i],n=Math.ceil(Math.hypot(a-x,b-y)/1.42);
   for(let j=1;j<=n;j++){const u=x+(a-x)*j/n,v=y+(b-y)*j/n;pts.push([u,P.surface.floor(u,v)+.079,-v])}
  }
  if(!pts.length)return;
  const o=this.trail=new T.InstancedMesh(this.lineGeo,this.lineMat,pts.length),matrix=new T.Matrix4().makeRotationX(-PI/2);
  for(let j=0;j<pts.length;j++){matrix.setPosition(...pts[j]);o.setMatrixAt(j,matrix)}
  o.frustumCulled=false;E.scene.add(o)
 }
 // Paths always start on the walking network. If the player is on a bin
 // or rail, guide them from the closest accessible patch without moving them.
 planTo(to){
  const start=P.surface.stand(P.x,P.y)?[P.x,P.y]:P.surface.nearest(P.x,P.y,12,.34);
  return start&&this.levels.itinerary({x:start[0],y:start[1],level:P.surface.level?.id},to)
 }
 pathTo(to){return this.planTo(to)?.line}
 throughDoor(){
  const dest=S.journey||S.goal;
  this.stop();updateContext();this.draw(true);mark();
  if(dest&&!dest.gate){
   if(this.levels.local(dest)&&distance(P,dest)<1.12)arrival(dest.name,dest.area);
   else this.guide(dest,true)
  }
 }
 guide(q,walking=false){
  const route=this.planTo(q);
  if(!route)return toast('这两处没有连通步道，可以使用传送。');
  const {to,line}=route;
  const gate=to.gate&&this.levels.nearby();
  if(gate&&(gate.landing===to||gate.street===to)){
   if(S.panel)closePanel(true);
   this.stop();if(to!==q)S.journey=q;updateContext();toast(touch?'轻触出入口提示继续。':'按 E 通过出入口。');return
  }
  if(!to.gate&&distance(P,to)<1.12){if(walking)arrival(q.name,q.area);else go(q);return}
  if(!walking){closePanel(true);toggleAir(false)}
  this.stop();S.goal=to;S.journey=to===q?null:q;S.route=line;
  this.paintTrail(line);this.navTime=0;this.navX=P.x;this.navY=P.y;this.updateRoute(0);mark();
 }
 updateRoute(now){
  if(!S.goal||!S.route)return;
  let r=S.route,d=distance(P,S.goal);
  if(d<1.0&&!S.goal.walk&&(!S.goal.gate||this.levels.nearby())){
   const name=S.goal.name;
   const next=S.journey;this.stop();S.journey=next;updateContext();
   toast(next||S.action&&this.levels.nearby()?(touch?'已到出入口，轻触提示继续。':'已到出入口，按 E 继续。'):'到达 · '+name);return
  }
  let changed=false;
  while(r.length>2&&Math.hypot(P.x-r[1][0],P.y-r[1][1])<1.45&&P.surface.line(P.x,P.y,...r[2],.305)){r.shift();changed=true}
  if(now-this.navTime>650&&Math.hypot(P.x-this.navX,P.y-this.navY)>2.42){
   this.navTime=now;this.navX=P.x;this.navY=P.y;
   if(!P.surface.line(P.x,P.y,...r[1],.302)||Math.hypot(r[0][0]-P.x,r[0][1]-P.y)>8){const newLine=this.pathTo(S.goal);if(newLine){S.route=r=newLine;changed=true}}
  }
  if(changed){if(P.surface.stand(P.x,P.y))r[0]=[P.x,P.y];this.paintTrail(r)}
  let sum=0,x=P.x,y=P.y;
  for(let [u,v]of r.slice(1)){sum+=Math.hypot(u-x,v-y);x=u;y=v}
  $('navTag').hidden=false;$('navTag').querySelector('span').textContent=(S.goal.walk&&d<1.88?'直接穿过门口':S.goal.name+'　'+Math.ceil(sum)+' m')
 }
 markerScreen(){
  const out=$('way');if(!S.goal||S.air||S.mode!=='play'){out.hidden=true;return}
  const q=S.goal,p=new T.Vector3(q.x,P.surface.floor(q.x,q.y)+2.437,-q.y).project(E.camera);
  const heading=diff(Math.atan2(q.x-P.x,q.y-P.y),P.yaw);let v=p.z>1?Math.sign(heading||1)*.9:clamp(p.x,-.86,.86);
  out.querySelector('svg').style.transform='rotate('+(heading/RAD-90)+'deg)';
  out.style.left=(v*.5+.5)*100+'%';out.style.top=(p.z>1?.52:clamp(.5-p.y*.5,.23,.76))*100+'%';out.hidden=false;out.querySelector('span').textContent=Math.round(distance(P,q))+' m'
 }
}
