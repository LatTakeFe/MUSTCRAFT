'use strict';
const $=id=>document.getElementById(id), $$=s=>[...document.querySelectorAll(s)], T=THREE,
 PI=Math.PI,TAU=PI*2,RAD=PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b)),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const icon=k=>'<svg aria-hidden="true"><use href="#i-'+k+'"/></svg>';
const setIcon=(el,k)=>el.querySelector('use').setAttribute('href','#i-'+k);
function button(caption,fn,cl='',ic=''){
 const b=document.createElement('button');b.type='button';b.className=cl;b.innerHTML=ic?icon(ic):'';
 if(caption)b.append(document.createTextNode(caption));b.onclick=fn;return b
}
const waitForPaint=()=>new Promise(ok=>requestAnimationFrame(()=>setTimeout(ok,0)));
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
let toastTimer=0;
function toast(text,ms=1900){
 const e=$('toast');e.textContent=text;e.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.hidden=true,ms)
}
const STORAGE='mustcraft.v1.',storeGame={
 available:true,
 read(k,fallback){try{let val=localStorage.getItem(STORAGE+k);return val==null?fallback:JSON.parse(val)}catch(e){this.available=false;return fallback}},
 write(k,v){try{localStorage.setItem(STORAGE+k,JSON.stringify(v));return true}catch(e){this.available=false;return false}}
};
const prefs=Object.assign({third:false,sfx:true,students:true,quality:'auto',sense:1,bob:!matchMedia('(prefers-reduced-motion:reduce)').matches,style:'summer',hints:true,ambient:true,lock:false},storeGame.read('settings',{}));
// Each new game starts at eye level, including after an earlier third-person session.
prefs.third=false;
const remember=()=>{const {third,...settings}=prefs;storeGame.write('settings',settings)};
const STYLE0={hair:0,hue:0,tone:1,shirt:0,bag:0,eye:0,face:1,glasses:0,
 eyeShape:0,spacing:0,brow:0,mouth:0,detail:0,clip:1,outfit:4,pants:3,gear:3};
// The option catalogue loads after core. Use the same bounds for saves and NPCs.
function validLook(raw,options){
 const result={...STYLE0};
 for(const [key,,choices] of options){
  const i=raw?.[key];
  if(Number.isInteger(i)&&i>=0&&i<choices.length)result[key]=i;
 }
 return result
}
let look=storeGame.read('look',{});
const S={mode:'title',panel:'',back:'',phase:0,air:false,dash:false,locked:false,dirty:true,tk:0,ready:false,place:null,stamp:null,goal:null,journey:null,route:null,progress:new Set(storeGame.read('stamps',[])),jump:0,walked:0,processed:false,input:false,quiet:false,lookAt:null,portrait:portraitQuery.matches,age:0,sticky:0};
const keys=new Set(),joy={x:0,y:0,id:null},air={x:-34,y:23,yaw:.36,elevation:.92,radius:522};
const touch=matchMedia('(pointer:coarse)').matches;
let E,G,P,atlas,character,photo,miniTimer=0,gameCanvas,uiDraft;
const mark=()=>S.dirty=true,mode=m=>{S.mode=m;document.body.dataset.mode=m},allowed=()=>!S.panel&&!S.portrait&&!document.hidden;
function progress(n){const el=$('load');el.querySelector('i').style.width=n+'%';$('loadNote').textContent='正在进入校园　'+Math.round(n)+'%'}
function warnGame(err){
 console.error(err);firstLaunch.failed=true;firstLaunch.ready=false;$('load').hidden=false;
 $('loadNote').textContent=/WebGL|context|shader|accel/i.test(String(err))?'此浏览器未能启动 3D 图形加速，请启用 WebGL 2 后重试。':'游戏未能载入。'+String(err?.message||err).slice(0,90);
 $('playLabel').textContent='重新载入';$('start').hidden=false;$('title').hidden=false;mode('title')
}
function showTitle(){mode('title');$('title').hidden=false;$('hud').hidden=true;$('photo').hidden=true;$('load').hidden=true;$('start').hidden=false;$('playLabel').textContent='继续游戏';firstLaunch.clicked=false;clearTimeout(toastTimer);$('toast').hidden=true}
function arrival(title,sub=''){
 const el=$('arrival');el.querySelector('strong').textContent=title;el.querySelector('small').textContent=sub;el.hidden=true;void el.offsetHeight;el.hidden=false;
 clearTimeout(S.arrivalTimer);S.arrivalTimer=setTimeout(()=>el.hidden=true,2600)
}
function cover(){const v=$('veil');v.style.transition='none';v.classList.add('covered');void v.offsetWidth;v.style.transition='';requestAnimationFrame(()=>requestAnimationFrame(()=>v.classList.remove('covered')))}
const sfx={
 ctx:null,ready(){if(!prefs.sfx)return;try{if(!this.ctx){let Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;const c=this.ctx=new Audio();this.noise=c.createBuffer(1,c.sampleRate*.6,c.sampleRate);let a=this.noise.getChannelData(0),random=rng(87);for(let i=0;i<a.length;i++)a[i]=random()*2-1}if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})}catch(error){console.warn('本机暂时无法播放音效',error)}},
 sound(k){
  const c=this.ctx;if(!prefs.sfx||!c||c.state!=='running'||document.hidden||S.portrait)return;
  if(this.campus?.effect(k))return;
  const t=c.currentTime;
  function pulse(hz,to,g,d,wait=0,type='sine'){
   let o=c.createOscillator(),f=c.createGain();o.type=type;o.frequency.setValueAtTime(hz,t+wait);o.frequency.exponentialRampToValueAtTime(to,t+wait+d);f.gain.setValueAtTime(.00005,t+wait);f.gain.linearRampToValueAtTime(g,t+wait+.006);f.gain.exponentialRampToValueAtTime(.00005,t+wait+d);o.connect(f);f.connect(c.destination);o.start(t+wait);o.stop(t+wait+d+.016)
  }
  const noise=(hz,a,d,wait=0)=>{const o=c.createBufferSource(),f=c.createGain(),lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=hz;o.buffer=this.noise;o.playbackRate.value=.95+Math.random()*.2;f.gain.setValueAtTime(.00001,t+wait);f.gain.linearRampToValueAtTime(a,t+wait+.005);f.gain.exponentialRampToValueAtTime(.0001,t+wait+d);o.connect(lp);lp.connect(f);f.connect(c.destination);o.start(t+wait);o.stop(t+wait+d)};
  if(k==='step'){noise(910,.105,.116);pulse(115,60,.03,.105)}
  if(k==='jump')noise(1150,.055,.14);
  if(k==='land'){noise(850,.16,.2);pulse(114,47,.063,.178)}
  if(k==='camera'){noise(6200,.21,.051);noise(2700,.19,.087,.068);pulse(410,185,.036,.055)}
  if(k==='warp'){noise(1450,.046,.41);pulse(320,870,.034,.32)}
  if(k==='tap')pulse(630,405,.042,.06);
  if(k==='badge')pulse(1090,1660,.048,.31);
 }
};
window.startAudio=()=>{sfx.ready();sfx.sound('warp')};
function audioUI(){for(const b of $$('.soundBtn')){setIcon(b,prefs.sfx?'audio':'muted');b.setAttribute('aria-label',prefs.sfx?'关闭音效':'开启音效');b.title=prefs.sfx?'关闭音效':'开启音效';if(b.querySelector('span'))b.querySelector('span').textContent=prefs.sfx?'音效开':'音效关'}}
for(const b of $$('.soundBtn'))b.onclick=()=>{prefs.sfx=!prefs.sfx;remember();audioUI();if(prefs.sfx){sfx.ready();sfx.sound('tap')}};
function fullUI(){const on=!!(document.fullscreenElement||document.webkitFullscreenElement);for(const b of $$('.fullBtn')){setIcon(b,on?'fit':'fs');b.title=on?'退出全屏':'全屏';b.setAttribute('aria-label',b.title);if(b.querySelector('span'))b.querySelector('span').textContent=b.title}}
async function fullscreen(){try{if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);else{const root=document.documentElement,fn=root.requestFullscreen||root.webkitRequestFullscreen;if(!fn)return toast('此浏览器不支持全屏，可使用横屏模式');await fn.call(root)}fullUI()}catch{toast('此浏览器暂时无法切换全屏')}}
for(const b of $$('.fullBtn'))b.onclick=fullscreen;
document.addEventListener('fullscreenchange',fullUI);document.addEventListener('webkitfullscreenchange',fullUI);
addEventListener('pointerdown',ev=>{if(ev.isTrusted&&prefs.sfx&&(!sfx.ctx||sfx.ctx.state!=='running'))sfx.ready()},{capture:true});
document.addEventListener('click',ev=>{if(ev.target.closest('button:not(#shutter):not(#start):not(#jump):not(.soundBtn)'))sfx.sound('tap')},true);
audioUI();fullUI();
{
 const random=rng(87);
 for(let i=0;i<16;i++){
  const el=document.createElement('i'),s=4+9*random();el.style.cssText='left:'+(-22+107*random())+'%;top:-3%;width:'+s+'px;height:'+s*.53+'px;background:'+(i%3===0?'#e0f78a':i%3===1?'#ff9db3':'#fff0cf')+';--duration:'+(11+10*random())+'s;--delay:'+(-32*random())+'s';$('dapple').append(el)
 }
}
function addTo(parent,obj,x=0,y=0,z=0){obj.position.set(x,y,z);parent.add(obj);return obj}
function group(parent,x=0,y=0,z=0){return addTo(parent,new T.Group(),x,y,z)}
function dropGroup(parent,keep=new Set()){
 const mats=new Set(),geo=new Set(),tex=new Set();
 parent.traverse(q=>{if(q.geometry)geo.add(q.geometry);if(q.material)for(const m of [].concat(q.material)){if(keep.has(m))continue;mats.add(m);if(m.map&&!m.map.userData.shared)tex.add(m.map)}});
 for(let q of [...geo,...mats,...tex])q.dispose();parent.removeFromParent()
}
function crestTexture(){
 if(!window.crestMap){const t=new T.Texture($('emblem'));t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,E.renderer.capabilities.getMaxAnisotropy());t.userData.shared=true;t.needsUpdate=true;window.crestMap=t}
 return window.crestMap
}
function clockMark(ms){return new Intl.DateTimeFormat('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(ms))}
function shade(c,factor){return new T.Color(c).multiplyScalar(factor)}
function fixtureReset(){E.lastSpot.setScalar(Infinity);E.reflection.past.setScalar(Infinity);mark()}
