'use strict';
// World sounds share core's gesture-unlocked context. Camera and UI cues stay
// on their original path so that opening a menu only quiets the world.
sfx.campus=(()=>{
 const beds={canopy:{},night:{},pond:{}},soles=new Map(),shoe={};
 let bus,airFilter,active=false,next=0,release,landed=-1,nearby=0;
 let treeX=Infinity,treeY=Infinity,shade=0;
 const audible=()=>S.ready&&P&&prefs.sfx&&sfx.ctx?.state==='running'&&allowed()&&S.mode!=='title';
 const side=(x,y)=>clamp((x*Math.cos(P.yaw)-y*Math.sin(P.yaw))/Math.max(1,Math.hypot(x,y)),-1,1);

 // Blend in decoded samples, so encoder padding and output sample rate
 // cannot insert a gap. The wrap continues the head just after the blend.
 async function decode(name,bed){
  bed.loading=true;
  try{
   const raw=atob(BAG.audio[name]),bytes=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
   const b=await sfx.ctx.decodeAudioData(bytes.buffer);
   if(bed===shoe){
    if(b.duration<1.11)throw Error('脚步录音过短');
    shoe.buffer=b;soles.clear();return
   }
   const guard=Math.round(.12*b.sampleRate),n=Math.round(1.65*b.sampleRate),end=b.length-guard;
   if(end<guard+2*n)throw Error('录音过短');
   for(let ch=0;ch<b.numberOfChannels;ch++){
    const a=b.getChannelData(ch);
    for(let i=0;i<n;i++){
     const u=i/(n-1),j=end-n+i;
     a[j]=a[j]*Math.sqrt(1-u)+a[guard+i]*Math.sqrt(u)
    }
   }
   bed.start=(guard+n)/b.sampleRate;bed.end=end/b.sampleRate;bed.buffer=b
  }catch(err){
   bed.failed=true;console.warn('无法解码环境音',name,err)
  }finally{bed.loading=false}
 }
 function stop(bed){
  if(!bed.source)return;
  bed.source.stop();bed.source.disconnect();bed.level.disconnect();bed.pan?.disconnect();
  bed.source=bed.level=bed.pan=null
 }
 function mix(name,target,pan=0){
  const bed=beds[name],c=sfx.ctx,t=c.currentTime;
  if(target<.0001)target=0;
  if(!bed.buffer){
   if(target&&!bed.loading&&!bed.failed)decode(name,bed);
   return
  }
  if(!bed.source){
   if(!target)return;
   const src=bed.source=c.createBufferSource();
   src.buffer=bed.buffer;src.loop=true;src.loopStart=bed.start;src.loopEnd=bed.end;
   const level=bed.level=c.createGain();level.gain.value=0;bed.target=0;
   src.connect(level);
   if(name==='pond'){
    bed.pan=c.createStereoPanner();bed.pan.pan.value=pan;
    level.connect(bed.pan).connect(bus)
   }else level.connect(airFilter);
   src.start(t,bed.start+Math.random()*(bed.end-bed.start))
  }
  if(target!==bed.target){
   bed.level.gain.setTargetAtTime(target,t,name==='pond'?.23:.42);
   bed.target=target;bed.changed=t
  }
  if(bed.pan&&Math.abs(pan-bed.pan.pan.value)>.005)bed.pan.pan.setTargetAtTime(pan,t,.095);
  // Wait out the fade, including short reversals across the pond boundary.
  if(!target&&t-bed.changed>5)stop(bed)
 }
 function gate(on){
  if(active===on)return;
  const c=sfx.ctx,t=c.currentTime;
  if(!bus){
   bus=c.createGain();bus.gain.value=0;bus.connect(c.destination);
   airFilter=c.createBiquadFilter();airFilter.frequency.value=9500;airFilter.Q.value=-3;airFilter.connect(bus)
  }
  const gain=bus.gain,value=gain.value;
  gain.cancelScheduledValues(t);gain.setValueAtTime(value,t);
  gain.linearRampToValueAtTime(on?1:0,t+(on?.22:.05));
  active=on;next=0;clearTimeout(release);
  if(!on)release=setTimeout(()=>Object.values(beds).forEach(stop),2000)
 }
 // Visibility and page lifecycle changes can be the last events before RAF stops.
 document.addEventListener('visibilitychange',()=>{if(document.hidden)gate(false)});
 addEventListener('pagehide',()=>gate(false));
 portraitQuery.addEventListener('change',()=>{if(portraitQuery.matches)gate(false)});
 function update(now){
  gate(!!audible());
  if(!active||now<next)return;
  next=now+100;
  if(!shoe.buffer&&!shoe.loading&&!shoe.failed)decode('sole',shoe);
  const level=P.surface.level,inside=level?.kind==='hall'||level?.kind==='lobby';
  const {minute}=campusClock.read();
  const light=clamp(Math.min((minute-300)/100,(1190-minute)/100),0,1)*PI/2;
  if(Math.hypot(P.x-treeX,P.y-treeY)>1.5){
   treeX=P.x;treeY=P.y;
   let d2=18*18;
   for(const [x,y] of G.map.trees)d2=Math.min(d2,(treeX-x)**2+(treeY-y)**2);
   shade=1-Math.sqrt(d2)/18
  }
  const exposure=S.air?.36:inside?.21:level?.kind==='open'?.65:.76+.34*shade;
  const hz=inside&&!S.air?780:9500;
  if(Math.abs(airFilter.frequency.value-hz)>1)airFilter.frequency.setTargetAtTime(hz,sfx.ctx.currentTime,.21);
  mix('canopy',.151*exposure*Math.sin(light));
  mix('night',.091*exposure*Math.cos(light));
  const [x,y]=E.pond.pool.jet,dx=x-P.x,dy=y-P.y;
  const range=Math.hypot(dx,dy,E.pond.pool.level-P.z);
  const water=S.air||inside?0:clamp((22-range)/19,0,1);
  mix('pond',.29*water*water,.62*side(dx,dy))
 }

 // Match the court, raised deck and stadium geometry used by the map.
 // Paths and drives win over the larger lawn polygons underneath them.
 function material(x,y){
  const level=P.surface.level;
  if(level){
   if(level.kind==='hall'){
    const [a,b,c,s]=level.frame,u=x-a,v=y-b;
    return Math.abs(u*c+v*s)<7.55&&Math.abs(v*c-u*s)<14.05?'court':'hall'
   }
   return level.kind==='lobby'?'hall':'paver'
  }
  for(const t of G.cell(x,y))if(t.k===5&&t.tag==='N · 观鱼木台'&&Grounds.inside(x,y,t.pts))return 'wood';
  const m=G.map,[cx,cy,a]=m.track,dx=x-cx,dy=y-cy,c=Math.cos(a),s=Math.sin(a);
  const r=Math.hypot(dx*c+dy*s,Math.max(0,Math.abs(dy*c-dx*s)-42.195));
  if(r<36.5)return 'grass';
  if(r<51.6||m.courts.some(p=>Grounds.inside(x,y,p)))return 'rubber';
  if(m.lawn.some(p=>Grounds.inside(x,y,p))){
   for(const group of [m.paths,m.drives])for(const [width,path]of group){
    for(let i=1;i<path.length;i++){
     const [u,v]=path[i-1],a=path[i][0]-u,b=path[i][1]-v;
     const t=clamp(((x-u)*a+(y-v)*b)/(a*a+b*b||1),0,1);
     if((x-u-a*t)**2+(y-v-b*t)**2<width*width/4)return 'paver'
    }
   }
   return 'grass'
  }
  return 'paver'
 }
 // Heel resonance, sole noise bandwidth/strength, toe drag, room response, shoe level.
 const finishes={
  paver:[123,1950,.16,.055,0,.52],wood:[178,1320,.135,.04,0,.37],
  grass:[79,2250,.036,.096,0,.17],rubber:[98,890,.105,.044,0,.28],
  court:[148,1540,.14,.064,.19,.45],hall:[118,2250,.148,.044,.14,.53]
 };
 // Four sole impressions per finish, built lazily from core's noise buffer.
 // Bake the short early reflections into each impression: one source per contact.
 function sole(kind){
  const variant=Math.floor(Math.random()*4),key=kind+variant;
  if(soles.has(key))return soles.get(key);
  const c=sfx.ctx,rate=c.sampleRate,noise=sfx.noise.getChannelData(0);
  const [hz,cut,hit,scuff,room,volume]=finishes[kind];
  const buffer=c.createBuffer(1,Math.round(rate*(room?.4:.28)),rate),a=buffer.getChannelData(0);
  const slot=Math.round(variant*.28*rate),foley=shoe.buffer?.getChannelData(0);
  const offset=Math.floor(variant*.065*rate),toe=.038+.006*variant;
  const k=1-Math.exp(-TAU*cut/rate),body=kind==='grass'?.014:.043;
  const decay=kind==='wood'||kind==='court'?28:47;
  let low=0,slow=0,soleLow=0;
  for(let i=0;i<a.length;i++){
   const t=i/rate,q=Math.max(0,t-toe);
   low+=k*(noise[i+offset]-low);slow+=k*.22*(low-slow);
   const heel=Math.min(1,t*310)*Math.exp(-decay*t);
   const drag=Math.min(1,q*80)*Math.exp(-(kind==='grass'?22:36)*q);
   const phase=TAU*hz*(t*.59+.009*(1-Math.exp(-58*t)));
   const tap=body*heel*(Math.sin(phase)+.36*Math.sin(phase*1.79));
   const grit=(low-slow)*(heel*hit+drag*scuff);
   if(foley){
    const raw=t<.28?foley[slot+i]||0:0;
    soleLow+=(1-(1-k)**3)*(raw-soleLow);
    a[i]=soleLow*volume+tap*(kind==='wood'?.97:.55)+grit*(kind==='grass'?.6:.32)
   }else a[i]=tap+grit;
   if(room)for(const ms of [37,61,94,133]){
    const j=i-Math.round(ms*.001*rate);
    if(j>=0)a[i]+=a[j]*room*(37/ms)
   }
   a[i]*=Math.min(1,(a.length-1-i)/(.015*rate))
  }
  soles.set(key,buffer);return buffer
 }
 function effect(k,actor){
  if(k!=='step'&&k!=='land'&&k!=='jump')return false;
  // A culled contact is still handled: never fall through to the old step.
  if(!audible()||S.air||!sfx.noise)return true;
  if(actor?prefs.students===false:S.mode!=='play')return true;
  const c=sfx.ctx,t=c.currentTime,a=actor||P;
  let pan=0,gain=1,rate=1;
  if(actor){
   if(P.surface!==G||nearby>=4)return true;
   const dx=a.x-P.x,dy=a.y-P.y,d=Math.hypot(dx,dy,a.z-P.z);
   if(!(d<7)||!G.line(P.x,P.y,a.x,a.y,.18))return true;
   pan=.86*side(dx,dy);
   gain=.49*(1-d/7)**1.6*(.78+.22*(a.gait??1));
   rate=.91+.08*(a.speed||1)
  }else{
   if(k==='step'&&t-landed<.095)return true;
   if(k==='land')landed=t;
   gain=k==='land'?1.23+P.landing*9:k==='jump'?.61:.92+.41*P.runMix;
   rate=k==='land'?.82:k==='jump'?1.13:1+.09*P.runMix;
   pan=Math.floor(P.phase/PI)%2?.085:-.085
  }
  const src=c.createBufferSource(),level=c.createGain(),direction=c.createStereoPanner();
  src.buffer=sole(material(a.x,a.y));
  src.playbackRate.value=rate*(.945+.11*Math.random());
  level.gain.value=gain*(.92+.16*Math.random());direction.pan.value=pan;
  gate(true);src.connect(level).connect(direction).connect(bus);
  if(actor){nearby++;src.onended=()=>nearby--}
  src.start(t);return true
 }
 return {update,effect}
})();
