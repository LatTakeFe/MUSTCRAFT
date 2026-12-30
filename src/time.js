'use strict';
// Calendar-independent game day. Only the Macau option reads the wall clock.
// 'rate' is the number of real minutes per day, 0 holds the selected minute.
const campusClock=(()=>{
 const wrap=x=>((x%1440)+1440)%1440;
 const macau=()=>wrap(Date.now()/60000+480);
 const key='campus-time',saved=storeGame.read(key,null);
 const rates=[60,24,6,0,-1],defaultMinute=615;
 let minute=Number.isFinite(saved?.minute)?wrap(saved.minute):defaultMinute;
 let rate=rates.includes(saved?.rate)?saved.rate:24, cloudy=saved?.cloudy===true;
 let last=-1,queued=0,lastSaved=0,previous=null;
 if(rate===-1)minute=macau();
 const copy=()=>({minute,rate,cloudy});
 function save(){if(S.processed)storeGame.write(key,previous||copy());lastSaved=performance.now()}
 function fmt(x=minute){const n=Math.floor(wrap(x));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
 function period(){
  if(minute<300||minute>=1320)return '深夜';
  if(minute>=1185)return '夜晚';
  if(minute<360)return '破晓';
  if(minute<510)return '清晨';
  if(minute<690)return '上午';
  if(minute<810)return '正午';
  if(minute<1000)return '午后';
  if(minute<1080)return '斜阳';
  if(minute<1140)return '日落';
  return '暮色'
 }
 const describe=()=>fmt()+' '+period()+(cloudy?' · 阴天':'');
 function labels(){
  const text=fmt(),ic=cloudy?'cloud':minute<350||minute>1115?'moon':minute<466||minute>=1000?'sunset':'sun';
  const tag=describe()+' · 校园时间 T';
  $('clockFace').textContent=text;
  for(const k of ['weather','cameraTime']){setIcon($(k),ic);$(k).title=tag;$(k).setAttribute('aria-label',tag)}
  $('weather').dataset.hold=rate===0?'yes':'no';
  if(S.panel==='chronos'){
   $('skyRead').textContent=text;$('timePeriod').textContent=period();
   const seek=$('timeSeek');seek.value=Math.floor(minute);
   seek.setAttribute('aria-valuetext',text+' '+period());
   for(const el of $$('#dayRate [data-rate]'))el.setAttribute('aria-pressed',Number(el.dataset.rate)===rate);
   for(const el of $$('#skyType [data-cloud]'))el.setAttribute('aria-pressed',!!Number(el.dataset.cloud)===cloudy);
   for(const el of $$('#dayStops button'))el.setAttribute('aria-pressed',+el.dataset.minute===Math.floor(minute));
   $('clockHint').textContent=rate===-1?'同步澳门当地时间':rate===0?'时间已固定':'现实 '+rate+' 分钟过完一天';
   setIcon($('timeGlyph'),ic);
  }
 }
 function apply(force=false){
  const n=Math.floor(minute),phase=cloudy?3:n<336||n>=1140?2:n>=996||n<438?1:0;
  S.phase=phase;E.daylight(minute,cloudy,phase,force);
  if(force||n!==last){labels();last=n}
  mark()
 }
 function refresh(){
  apply(true);
  if(S.panel==='chronos'&&!queued)queued=requestAnimationFrame(()=>{
   queued=0;if(S.panel==='chronos'&&S.ready)drawWorld(0)
  })
 }
 function update(seconds,now){
  if(rate===0||S.mode!=='play')return;
  minute=rate===-1?macau():wrap(minute+seconds*24/rate);
  // Keep an idle campus alive at low cost. During motion update on each draw.
  if(S.dirty||Math.floor(minute)!==last||now-S.lastRender>=(touch?400:235)&&rate!==-1)apply();
  if(now-lastSaved>20000)save();
 }
 function choose(m){
  minute=wrap(m);if(rate===-1)rate=0;refresh()
 }
 function quick(i,announce){
  const n=((i%4)+4)%4;
  cloudy=n===3;minute=CampusDay.presets[n];if(rate===-1)rate=0;
  refresh();save();if(announce)toast(describe(),1200)
 }
 function show(){
  if(S.panel||!S.ready)return;
  previous=copy();openPanel('chronos');
  document.body.classList.add('timeOpen');labels();
  $('timeSeek').focus({preventScroll:true});
 }
 function close(cancel=false){
  if(!previous)return;
  if(cancel)({minute,rate,cloudy}=previous);
  previous=null;document.body.classList.remove('timeOpen');
  if(rate===-1)minute=macau();
  apply(true);save();
 }
 function init(){
  $('weather').onclick=$('cameraTime').onclick=show;
  $('timeSeek').oninput=e=>choose(e.target.valueAsNumber);
  $('timeBack').onclick=()=>choose(Math.floor(minute)-15);
  $('timeNext').onclick=()=>choose(Math.floor(minute)+15);
  for(const b of $$('#dayStops button'))b.onclick=()=>choose(+b.dataset.minute);
  for(const b of $$('#dayRate button'))b.onclick=()=>{
   rate=Number(b.dataset.rate);if(rate===-1)minute=macau();refresh()
  };
  for(const b of $$('#skyType button'))b.onclick=()=>{cloudy=!!Number(b.dataset.cloud);refresh()};
  $('timeDone').onclick=()=>closePanel(true);
  $('timeCancel').onclick=()=>{close(true);closePanel(true)};
  addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',()=>{
   previousTime=performance.now();
   if(document.hidden)save();
   else if(rate===-1&&S.mode==='play'&&!S.panel){minute=macau();apply(true)}
  });
  apply(true)
 }
 return {init,update,quick,show,close,refresh,describe,fmt,read:copy,save}
})();
function setLight(i,announce=false){campusClock.quick(i,announce)}
