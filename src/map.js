'use strict';
function chartBackground(maps){
 const mapCache=document.createElement('canvas'),res=3,padX=544,padY=440;
 mapCache.width=1024*res;mapCache.height=884*res;
 function baseMap(c){
  c.fillStyle='#cce5df';c.fillRect(-padX,-444,1024,884);c.lineJoin='round';c.lineCap='round';
  function path(a){c.beginPath();for(let i=0;i<a.length;i++)c[i?'lineTo':'moveTo'](...a[i])}
  function poly(a,fill,edge,w=.6){path(a);c.closePath();c.fillStyle=fill;c.fill();if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}}
  function stroke(a,f,w){path(a);c.lineWidth=w;c.strokeStyle=f;c.stroke()}
  function circle(x,y,r,f){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=f;c.fill()}
  poly(maps.yard,'#f5f0d9','#98b6a6',1.9);
  for(const a of maps.lawn)poly(a,'#a9d6a4','#bcd2b0');
  c.save();path(maps.yard);c.clip();
  for(const [x,y,w,d,a]of maps.platforms){c.save();c.translate(x,y);c.rotate(a);c.fillStyle='#abc2b9';c.fillRect(-w/2,-d/2,w,d);c.restore()}
  c.restore();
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
  if(maps.details?.pond)poly(maps.details.pond.boundary,'#3a9eaa','#fbfff6',.48);
  for(const [name,pts]of maps.surfaces)if(name==='N · 观鱼木台')poly(pts,'#bc8964','#fff8e9',.28);
  c.restore();path(maps.yard);c.closePath();c.strokeStyle='#628f8d';c.setLineDash([4.3,3]);c.lineWidth=1.13;c.stroke();c.setLineDash([]);
 }
 const cached=mapCache.getContext('2d');
 cached.setTransform(res,0,0,-res,padX*res,padY*res);baseMap(cached);

 const labels=[];
 for(let [id,points]of Object.entries(maps.buildings))if(/^[A-R]$/.test(id)){
  let x=0,y=0;for(let v of points){x+=v[0];y+=v[1]}
  labels.push([id,x/points.length,y/points.length])
 }
 return{mapCache,labels,padX,padY,res,baseMap}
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
// Categories describe activities. A place can appear in several filters.
const MAP_CATEGORIES={
 '教学办公':'A AB B BC C D DR O R RN RLB RLG RME RSC Q QA T AD N NDOOR',
 '运动场馆':'G G2 GT GP GCN I IS IF IE IC IR IW IUP IST IFR IWT J JS J0 J3 JG JIN JCL JSB JST JPR P2T P2C P2W S',
 '餐饮商店':'C E EC ET EL FX P PF ME MK MC MF MA OF',
 '生活服务':'F FG FT GG H HC HP HW HS PE PQ NP M MW MP MJ MD ML L LA LW LP MXB',
 '校园景观':'N NC NX N4 N5 NZ NY NU C5 CZ NW NE NQ NK NKD NKS NRT NWT NGV IT JA JC RJ JX PD MS MF MXB',
 '出入交通':'A DL FG NR NT NB NS NU NE NDOOR HC HP IS IE JS J0 J3 JG JE JC P PQ MW MS LA QA'
};
const MAP_FLOORS={JH:'J 座 · 体育馆',NRT:'N 座 · 室外露台',P2:'P 座 · 二楼平台',RL:'R 座 · 大堂'};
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
  this.distances=new WalkingDistances(this);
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
  const category=$('mapCategory').value;
  if(category){
   const codes=new Set(MAP_CATEGORIES[category].split(' '));
   options=options.filter(v=>codes.has(v.id))
  }
  if(this.scope)options=options.filter(v=>v.level===this.scope);
  if(this.group)options=options.filter(v=>this.group.includes(v));
  if(q)options=options.filter(v=>cleanText(v.id+v.name+v.area+(v.alias||'')+(PLACES_ALIAS[v.id]||'')+(STAMPS.find(s=>s.id===v.id)?.title||'')).includes(q));
  if(q)options.sort((a,b)=>Number(cleanText(b.id)===q)-Number(cleanText(a.id)===q));
  return options
 }
 list(){
  const box=$('list'),measure=[];box.replaceChildren();this.filtered=this.rows();
  $('mapCount').textContent=this.filtered.length+' 个地点';
  $('mapUnpack').hidden=!this.group;
  $('mapCategory').parentElement.classList.toggle('active',!!$('mapCategory').value);
  $('pin').querySelector('strong').textContent=this.group||this.scope||this.filtered.length<2?'点选地点或空地':'点数字展开地点';
  for(const it of this.filtered){
   const b=button('',()=>{this.choose(it,true);this.followList()},'destination');b.dataset.id=it.id;
   const stamp=STAMPS.find(k=>k.id===it.id);
   const label=it.id==='NDOOR'?'N':it.id;
   b.innerHTML='<em>'+label+'</em><span><b>'+(this.tab==='photo'&&stamp?stamp.title:it.name)+'</b><small>' +it.area+'</small></span><span class="stretch"></span>'+(S.progress.has(it.id)?icon('check'):'')+'<small class="walkLength"></small>';
   measure.push({end:it,node:b.lastElementChild});
   b.classList.toggle('active',this.chosen===it);
   box.append(b)
  }
  if(!box.children.length){let d=document.createElement('div');d.className='empty';d.textContent='未找到地点，试试切换分类或搜索“火箭”。';box.append(d)}
  this.distances.setList(measure)
 }
 reset(){
  this.x=-30;this.y=27;this.z=1;this.floorView=null;
 }
 floorAt(g){
  if(!g?.level)return;
  const v=g.level.yard,x=v.map(p=>p[0]),y=v.map(p=>p[1]);
  this.x=(Math.max(...x)+Math.min(...x))/2;this.y=(Math.max(...y)+Math.min(...y))/2;
  this.floorView=g;this.z=1
 }
 // The level picker scopes browsing. Search can still find another building
 // from inside a room. Previewing a search result never discards its siblings.
 browse(g){
  this.group=null;this.scope=g?.level?.id||'';
  $('query').value='';
  if(this.scope)this.floorAt(g);else this.reset();
  this.refresh()
 }
 refresh(){
  this.chosen=null;this.list();$('list').scrollTop=0;this.choose(null)
 }
 show(tab='all',selected=null){
  this.pointers.clear();this.tab=tab;
  $('mapCategory').value='';
  for(let el of $$('#tabs button'))el.classList.toggle('on',el.dataset.tab===tab);
  this.browse(!selected&&tab==='all'?P.surface:null);
  if(selected)this.choose(selected,true)
 }
 scale(w,h){
  if(!this.floorView)return Math.min((w-68)/688,(h-88)/528);
  const yard=this.floorView.level.yard;
  const span=i=>Math.max(...yard.map(p=>p[i]))-Math.min(...yard.map(p=>p[i]));
  return Math.max(2.32,Math.min(23,(w-120)/span(0),(h-128)/span(1)))
 }
 zoom(f,a=this.vw/2,b=this.vh/2){
  const old=this.z;this.z=clamp(old*f,this.floorView?1:.88,(this.floorView?48:24)*old/this.k);
  this.x+=(a-this.vw/2)/this.k*(1-old/this.z);this.y-=(b-this.vh/2)/this.k*(1-old/this.z);this.draw()
 }
 unpack(items){
  // Even coincident pins are individually selectable in the side list.
  if(!this.group)this.beforeGroup={x:this.x,y:this.y,z:this.z,floorView:this.floorView};
  this.group=items;
  const xs=items.map(q=>q.x),ys=items.map(q=>q.y);
  this.x=(Math.min(...xs)+Math.max(...xs))/2;this.y=(Math.min(...ys)+Math.max(...ys))/2;
  const fit=Math.min((this.vw-142)/(Math.max(...xs)-Math.min(...xs)),(this.vh-140)/(Math.max(...ys)-Math.min(...ys)));
  this.z*=Math.min(this.floorView?48:24,Math.max(this.k,fit))/this.k;
  this.refresh()
 }
 choose(v,center=false){
  this.chosen=v||null;const el=$('chosen');el.hidden=!v;$('pin').hidden=!!v;
  if(v){
   $('chosenTitle').textContent=v.name;
   const scoped=v.level&&!this.levels.local(v);
   const transfer=v.level==='NRT'||P.surface.level?.id==='NRT';
   const detail=document.createElement('span');
   detail.textContent=scoped?(transfer?(touch?'露台入口轻触通行':'露台入口按 E'):'可直接步行进入'):v.area;
   detail.title=detail.textContent;
   $('chosenInfo').replaceChildren(detail);
   if(v.level&&(v.level!==this.floorView?.level.id||center))this.floorAt(this.levels.surface(v));
   else if(!v.level&&this.floorView)this.reset();
   $('routeTo').title=this.levels.local(v)||!transfer?'步行导航':'在 N 座室外露台入口按 E 或轻触提示';
   $('teleport').innerHTML=icon('plane')+'传送';
   if(!v.level&&center){
    this.x=v.x;this.y=v.y;this.z=Math.max(this.z,2.65/this.scale(this.vw,this.vh))
   }
  }
  const length=document.createElement('span');length.className='walkLength';
  if(v)$('chosenInfo').append(length);
  this.distances.select(v,length);
  for(const b of $$('#list button'))b.classList.toggle('active',!!v&&b.dataset.id===v.id);
  this.draw()
 }
 draw(mini=false){
  const el=mini?$('mini'):this.canvas,w=mini?336:el.clientWidth,h=mini?336:el.clientHeight;if(!w||!h)return;
  const dpr=mini?1:Math.min(2,devicePixelRatio||1);
  if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=Math.round(w*dpr);el.height=Math.round(h*dpr)}
  const c=el.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.imageSmoothingEnabled=true;c.imageSmoothingQuality=mini?'low':'high';
  if(!mini){this.hit=[];this.vw=w;this.vh=h}
  const focusFloor=mini?P.surface:(this.floorView||this.g);
  if(!mini){
   const floor=focusFloor.level;
   $('floorTitle').hidden=!floor;$('exitRoute').hidden=!floor||P.surface!==focusFloor;
   $('mapFloor').value=floor?.id||'';
  }
  const k=mini?(focusFloor.level?Math.max(4.8,Math.min(10,305/(Math.max(...focusFloor.level.yard.map(a=>a[0]))-Math.min(...focusFloor.level.yard.map(a=>a[0]))))):2.42):this.scale(w,h)*this.z;
  if(!mini)this.k=k;
  let ox=mini?P.x:this.x,oy=mini?P.y:this.y;
  const xy=(x,y)=>[w*.5+(x-ox)*k,h*.5-(y-oy)*k];
  const dot=(x,y,r,b,o,ww=1.4)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=b;c.fill();if(o){c.strokeStyle=o;c.lineWidth=ww;c.stroke()}};
  const label=(s,x,y,size=13,col='#1d4764',bg='#ffffffde')=>{c.textAlign='center';c.textBaseline='middle';c.font='bold '+size+'px "Avenir Next",system-ui,sans-serif';if(bg){c.strokeStyle=bg;c.lineWidth=mini?4.2:3.1;c.strokeText(s,x,y)}c.fillStyle=col;c.fillText(s,x,y)};
  c.lineCap='round';c.lineJoin='round';c.fillStyle='#cce5df';c.fillRect(0,0,w,h);
  {
   const {mapCache,labels,res,padX,padY,baseMap}=this.bg;
   // Detail views outgrow the overview cache. Render the survey geometry
   // at screen resolution without increasing the permanent canvas budget.
   if(!mini&&!focusFloor.level&&k*dpr>res*1.5){
    c.save();c.translate(...xy(0,0));c.scale(k,-k);baseMap(c);c.restore()
   }else c.drawImage(mapCache,...xy(-padX,padY),mapCache.width*k/res,mapCache.height*k/res);
   if(!mini){
    c.strokeStyle='#326c7820';c.lineWidth=.7;c.beginPath();
    for(let i=-1200;i<1200;i+=100){c.moveTo(...xy(i,-800));c.lineTo(...xy(i,800));c.moveTo(...xy(-1200,i));c.lineTo(...xy(1200,i))}c.stroke()
   }
   if(focusFloor.level){
    if(!mini){c.fillStyle='#eaf5f0d4';c.fillRect(0,0,w,h)}
    this.levels.plan(c,focusFloor,xy,k,mini)
   }else if(mini){
    for(const [t,x,y]of labels)label(t,...xy(x,y),21,'#244a68','#fffef1');
    label('田径场',...xy(0,0),18,'#315f58','#e8f6df');
    for(const {street:v} of this.levels.ports){
     if(distance(P,v)>57)continue;
     const [px,py]=xy(v.x,v.y);
     c.fillStyle='#23795f';c.strokeStyle='#fff';c.lineWidth=3;
     c.fillRect(px-8,py-8,16,16);c.strokeRect(px-8,py-8,16,16);
     label('入口',px,py-21,18,'#205c4d','#fffff6')
    }
   }
   if(S.route&&focusFloor===P.surface){
    c.beginPath();c.moveTo(...xy(P.x,P.y));for(let q of S.route.slice(1))c.lineTo(...xy(...q));
    c.lineWidth=mini?12:6;c.strokeStyle='white';c.stroke();c.lineWidth=mini?7:3.6;c.strokeStyle='#147da8';c.stroke();dot(...xy(S.goal.x,S.goal.y),mini?8:5,'#e88631','#fff',2)
   }
   if(!mini)this.pins(c,xy,dot,label);
   else{
    for(let it of STAMPS){
     const v=this.lookup[it.id];if(!this.levels.local(v)||distance(P,v)>76||distance(P,v)<5)continue;
     const [x,y]=xy(v.x,v.y);dot(x,y,7,S.progress.has(it.id)?'#30a778':'#ffbb3c','#fff',2.8)
    }
    playerDot(c,...xy(P.x,P.y),P.yaw,15)
   }
  }
 }
 // Work in CSS pixels. Reserve text and controls before placing points.
 // A displaced pin gets a short leader to keep its true position legible.
 pins(c,xy,dot,label){
  const {vw:w,vh:h,k,chosen,hit}=this,floor=this.floorView?.level,small=w<600||h<500;
  const occupied=[],onMap=(x,y)=>x>=0&&x<w&&y>=0&&y<h;
  const reserve=(x,y,a,b)=>occupied.push([x,y,a,b]);
  const free=(x,y,a,b)=>x-a>=2&&y-b>=2&&x+a<=w-2&&y+b<=h-2&&
   !occupied.some(([u,v,s,t])=>Math.abs(x-u)<a+s&&Math.abs(y-v)<b+t);
  for(const el of $$('.mapPaper > :not(canvas)')){
   if(el.offsetWidth)reserve(el.offsetLeft+el.offsetWidth/2+(el.id==='exitRoute'?-el.offsetWidth/2:0),el.offsetTop+el.offsetHeight/2,el.offsetWidth/2+3,el.offsetHeight/2+3)
  }
  const locate=(x,y,a,b,limit)=>{
   if(free(x,y,a,b))return [x,y];
   for(let r=6;r<=limit;r+=5)for(let i=0;i<12;i++){
    const u=x+r*Math.cos(i*PI/6),v=y+r*Math.sin(i*PI/6);
    if(free(u,v,a,b))return [u,v]
   }
  };
  const leader=(x,y,u,v,col='#527a87')=>{
   if(Math.hypot(x-u,y-v)<9)return;
   c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=1.3;c.stroke();
   dot(x,y,2,col)
  };
  const north=small?21:28;
  reserve(north,30,13,25);label('N',north,17,12);
  c.fillStyle='#19486b';c.beginPath();c.moveTo(north,26);c.lineTo(north+6,43);c.lineTo(north,39);c.lineTo(north-6,43);c.closePath();c.fill();
  const bars=[100,50,20,10,5,2,1].find(b=>b*k<=(small?72:105)),sy=h-(small?19:68);
  reserve(16+bars*k/2,sy-6,bars*k/2+8,15);
  c.fillStyle='#446e79';c.fillRect(16,sy,bars*k,2);label(bars+' m',16+bars*k*.5,sy-11,10);
  const [px,py]=xy(P.x,P.y),player=(!floor||P.surface===this.floorView)&&onMap(px,py);
  if(player)reserve(px,py,14,14);
  const [sx,syPin]=chosen?xy(chosen.x,chosen.y):[-1,-1],selected=onMap(sx,syPin);
  if(selected)reserve(sx,syPin,12,12);
  if(!floor){
   for(const [t,u,v]of this.bg.labels){
    const [x,y]=xy(u,v);if(!onMap(x,y))continue;
    const size=clamp(15*k**.2,12,19),a=size*.52,b=size*.6;
    const pos=locate(x,y,a,b,42);if(!pos)continue;
    reserve(...pos,a,b);label(t,...pos,size,'#173861','#fffef1')
   }
  }
  const captions=[];
  let tag;
  if(selected){
   c.font='bold 13px "Avenir Next",system-ui,sans-serif';
   const a=c.measureText(chosen.name).width/2+11,cx=clamp(sx,a+3,w-a-3);
   const pos=[[cx,syPin-33],[cx,syPin+33],[sx+a+18,syPin],[sx-a-18,syPin]].find(([u,v])=>free(u,v,a,14))||locate(cx,syPin-33,a,14,126);
   if(pos){
    reserve(...pos,a,14);leader(sx,syPin,...pos,'#b48023');
    tag={x:pos[0],y:pos[1],a}
   }
  }
  const gates=this.levels.ports.filter(p=>floor?p.level===floor.id:k>=1.7&&this.tab!=='photo');
  for(const gate of gates){
   const v=floor?gate.landing:gate.street;
   if(v===chosen)continue;
   const [x,y]=xy(v.x,v.y);if(!onMap(x,y))continue;
   const pos=locate(x,y,12,12,56);if(!pos)continue;
   const [u,t]=pos;reserve(u,t,12,12);hit.push([u,t,v]);
   leader(x,y,u,t,'#23795f');
   c.fillStyle='#23795f';c.strokeStyle='white';c.lineWidth=2;
   c.beginPath();c.roundRect(u-8,t-8,16,16,4);c.fill();c.stroke();
   label(floor?'出':'入',u,t,10,'white',null);
   if(!small||!floor)captions.push([v.name.replace(/^返回\s*/,''),u,t,'#175941'])
  }
  // Merge neighbouring points, updating each centre as it grows. Keep the
  // members themselves so that no zoom level or shared coordinate hides one.
  const groups=[],gap=floor?25:small?40:46;
  for(const v of this.filtered){
   if(v===chosen||floor&&v.level!==floor.id)continue;
   const [x,y]=xy(v.x,v.y);if(!onMap(x,y))continue;
   let nearest,d=gap;
   for(const g of groups){const a=Math.hypot(g.x-x,g.y-y);if(a<d){nearest=g;d=a}}
   if(nearest){
    const n=nearest.items.push(v);
    nearest.x+=(x-nearest.x)/n;nearest.y+=(y-nearest.y)/n
   }else groups.push({x,y,items:[v]})
  }
  groups.sort((a,b)=>b.items.length-a.items.length);
  for(const g of groups){
   const {x,y,items}=g,many=items.length>1,v=items[0],stamp=STAMPS.some(it=>it.id===v.id);
   const a=many?16:touch?13:10,pos=locate(x,y,a,a,small?75:62);
   if(!pos)continue;
   const [u,t]=pos;
   reserve(u,t,a,a);hit.push([u,t,many?g:v]);leader(x,y,u,t);
   if(many){
    dot(u,t,13,this.tab==='photo'?'#a85a00':'#18587a','#fffef7',2);
    label(String(items.length),u,t,12,'#fff',null)
   }else{
    const color=S.progress.has(v.id)?'#23836b':stamp?'#dc8a14':'#227599';
    dot(u,t,stamp?6.5:5.5,color,'#fffff7',2);
    if(floor||this.group||this.filtered.length<18||k>5)captions.push([v.name,u,t,'#234962'])
   }
  }
  if(!floor)for(const [s,x,y]of [['田径场',0,0],['大潭山',-176,192],['北门 2',-292,12],['东门',261,2],['南门',-45,-229]]){
   const [u,v]=xy(x,y),a=s.length*6+3;
   if(free(u,v,a,8)){reserve(u,v,a,8);label(s,u,v,12,'#366f70','#e8f6df')}
  }
  if(selected){
   const here=player&&Math.hypot(sx-px,syPin-py)<12;
   dot(sx,syPin,here?16:12,'#ffd359','#fff',2.5);
   if(!here)dot(sx,syPin,6,chosen.gate?'#23795f':'#173861');
   hit.push([sx,syPin,chosen])
  }
  if(player)playerDot(c,px,py,P.yaw,9.4);
  for(const [s,x,y,color]of captions){
   c.font='bold 11px "Avenir Next",system-ui,sans-serif';
   const a=c.measureText(s).width/2+4,cx=clamp(x,a+3,w-a-3);
   const pos=[[cx,y-22],[cx,y+22],[x+a+14,y],[x-a-14,y]].find(([u,v])=>free(u,v,a,8));
   if(!pos)continue;
   reserve(...pos,a,8);label(s,...pos,11,color,'#fffef1')
  }
  if(tag){
   const {x,y,a}=tag;
   c.fillStyle='#ffdc69';c.strokeStyle='white';c.lineWidth=2;
   c.beginPath();c.roundRect(x-a,y-14,a*2,28,10);c.fill();c.stroke();
   label(chosen.name,x,y,13,'#173861',null)
  }
 }
 events(){
  const el=this.canvas,xy=e=>{const b=el.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
  const pinch=()=>{
   const [[x,y],[u,v]]=[...this.pointers.values()];
   return {x:(x+u)/2,y:(y+v)/2,size:Math.max(1,Math.hypot(x-u,y-v))}
  };
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);const [x,y]=xy(e);this.pointers.set(e.pointerId,[x,y]);this.drag={x,y,ox:this.x,oy:this.y,id:e.pointerId,moved:this.pointers.size>1};if(this.pointers.size>1)this.startPinch=pinch()};
  el.onpointermove=e=>{
   if(!this.pointers.has(e.pointerId))return;const [x,y]=xy(e);this.pointers.set(e.pointerId,[x,y]);
   if(this.pointers.size>1){
    const old=this.startPinch,next=pinch();this.startPinch=next;
    this.x+=(old.x-next.x)/this.k;this.y-=(old.y-next.y)/this.k;
    this.zoom(next.size/old.size,next.x,next.y);return
   }
   const p=this.drag;if(!p||p.id!==e.pointerId)return;
   const a=x-p.x,b=y-p.y;if(!p.moved&&Math.hypot(a,b)<5)return;p.moved=true;
   this.x=clamp(p.ox-a/this.k,-390,319);this.y=clamp(p.oy+b/this.k,-255,298);this.draw()
  };
  el.onpointerup=e=>{
   const p=this.drag;this.pointers.delete(e.pointerId);this.drag=null;
   if(!p||p.moved||this.pointers.size)return;
   const [x,y]=xy(e);let near=null,best=Infinity;
   for(const [a,b,v]of this.hit){const d=Math.hypot(a-x,b-y);if(d<=best&&d<=(v.items?17:touch?16:11)){near=v;best=d}}
   if(near?.items)return this.unpack(near.items);
   if(near){this.choose(near);this.followList();return}
   const u=this.x+(x-this.vw/2)/this.k,v=this.y-(y-this.vh/2)/this.k;
   if(!Grounds.inside(u,v,this.map.yard))return toast('请在校园边界内选点');
   const room=this.floorView?.level;
   const scoped=room&&Grounds.inside(u,v,room.yard);
   if(room&&!scoped)return toast('点击左上方的「全图」返回校园。');
   const q=scoped?this.floorView.nearest(u,v,6,.34):this.g.nearest(u,v,44,.36);
   if(!q)return toast('这里没有可站立的位置');
   this.choose({name:'自选落点',id:'',level:scoped?room.id:null,area:scoped?room.title:Math.hypot(q[0]-u,q[1]-v)>1?'已移至附近步道':'校园室外',x:q[0],y:q[1]})
  };
  el.onpointercancel=e=>{this.pointers.delete(e.pointerId);this.drag=null};
  el.addEventListener('wheel',e=>{e.preventDefault();this.zoom(Math.exp(-e.deltaY*.0017),...xy(e))},{passive:false});
  $('mapPlus').onclick=()=>this.zoom(1.32);$('mapMinus').onclick=()=>this.zoom(1/1.32);
  for(const [id,title]of Object.entries(MAP_FLOORS))if(this.levels.surfaces.has(id))$('mapFloor').add(new Option(title,id));
  for(const title of Object.keys(MAP_CATEGORIES))$('mapCategory').add(new Option(title,title));
  $('mapFloor').onchange=e=>this.browse(this.levels.surfaces.get(e.target.value));
  $('mapCategory').onchange=()=>{
   this.group=null;
   if(this.scope)this.floorAt(this.levels.surfaces.get(this.scope));else this.reset();
   this.refresh()
  };
  $('mapUnpack').onclick=()=>{Object.assign(this,this.beforeGroup);this.group=null;this.refresh()};
  $('mapReset').onclick=$('floorTitle').onclick=()=>this.browse(null);
  $('exitRoute').onclick=()=>{
   const exits=this.levels.ports.filter(p=>p.level===P.surface.level?.id).map(p=>p.landing);
   const options=exits.map(q=>[q,this.pathTo(q)]).filter(([,r])=>r);
   const score=([q,r])=>r.slice(1).reduce((s,v,i)=>s+Math.hypot(v[0]-r[i][0],v[1]-r[i][1]),0);
   options.sort((a,b)=>score(a)-score(b));
   if(options.length)this.guide(options[0][0])
  };
  $('mapFocus').onclick=()=>{this.show('all');if(!P.surface.level){this.x=P.x;this.y=P.y;this.z=2.65/this.k;this.draw()}};
  $('query').oninput=()=>{
   this.scope='';this.group=null;this.reset();this.refresh();
   if(this.filtered.length===1)this.choose(this.filtered[0],true)
  };
  $('query').onkeydown=e=>{if(e.key==='Enter'&&this.filtered.length){e.preventDefault();this.choose(this.filtered[0],true);$('query').blur()}};
  for(let t of $$('#tabs button'))t.onclick=()=>this.show(t.dataset.tab);
  $('teleport').onclick=()=>{if(this.chosen)go(this.chosen)};
  $('routeTo').onclick=()=>{if(this.chosen)this.guide(this.chosen)};
  $('cancelNav').onclick=()=>this.stop();$('flyBtn').onclick=()=>toggleAir(true)
 }
 followList(){const b=$('list').querySelector('button.active');if(b)b.scrollIntoView({block:'nearest'})}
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
 walkStart(){
  const start=P.surface.stand(P.x,P.y)?[P.x,P.y]:P.surface.nearest(P.x,P.y,12,.34);
  return start&&{x:start[0],y:start[1],level:P.surface.level?.id}
 }
 planTo(to){
  const start=this.walkStart();
  return start&&this.levels.itinerary(start,to)
 }
 pathTo(to){return this.planTo(to)?.line}
 throughDoor(){
  const dest=S.journey||S.goal;
  this.stop();updateContext();this.draw(true);mark();
  const door=this.levels.ports.find(p=>p.id===P.lastPassage);
  if(dest&&dest!==door?.street&&dest!==door?.landing){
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
  // Include all walks after this exit/entrance. The current leg shortens
  // while walking. Crossing a threshold chooses a new plan from there.
  const first=line.slice(1).reduce((s,[x,y],i)=>s+Math.hypot(x-line[i][0],y-line[i][1]),0);
  this.afterGate=Math.max(0,route.metres-first);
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
  while(r.length>2&&Math.hypot(P.x-r[1][0],P.y-r[1][1])<1.45&&P.surface.routeLine(P.x,P.y,...r[2],.305)){r.shift();changed=true}
  if(now-this.navTime>650&&Math.hypot(P.x-this.navX,P.y-this.navY)>2.42){
   this.navTime=now;this.navX=P.x;this.navY=P.y;
   if(!P.surface.routeLine(P.x,P.y,...r[1],.302)||Math.hypot(r[0][0]-P.x,r[0][1]-P.y)>8){const newLine=this.pathTo(S.goal);if(newLine){S.route=r=newLine;changed=true}}
  }
  if(changed){if(P.surface.stand(P.x,P.y))r[0]=[P.x,P.y];this.paintTrail(r)}
  let sum=0,x=P.x,y=P.y;
  for(let [u,v]of r.slice(1)){sum+=Math.hypot(u-x,v-y);x=u;y=v}
  this.legMetres=Math.round(sum);
  const total=Math.round(sum+this.afterGate),target=S.journey||S.goal;
  const caption=S.goal.walk&&d<1.88?'直接穿过门口':target.name+(S.journey?' · 经'+S.goal.name:'');
  $('navTag').hidden=false;$('navTag').querySelector('span').textContent=caption+'　'+total+' m'
 }
 markerScreen(){
  const out=$('way');if(!S.goal||S.air||S.mode!=='play'){out.hidden=true;return}
  const q=S.goal,p=new T.Vector3(q.x,P.surface.floor(q.x,q.y)+2.437,-q.y).project(E.camera);
  const heading=diff(Math.atan2(q.x-P.x,q.y-P.y),P.yaw);let v=p.z>1?Math.sign(heading||1)*.9:clamp(p.x,-.86,.86);
  out.querySelector('svg').style.transform='rotate('+(heading/RAD-90)+'deg)';
  out.style.left=(v*.5+.5)*100+'%';out.style.top=(p.z>1?.52:clamp(.5-p.y*.5,.23,.76))*100+'%';out.hidden=false;out.querySelector('span').textContent=(S.journey?'到门口 ':'')+this.legMetres+' m'
 }
}
