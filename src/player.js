'use strict';
/* Movement is integrated in metric coordinates, independently of rendering.
   A player's h is the walk surface, z the soles, eye a smoothed view. */
class Walker {
 constructor(surface,events=()=>{}){this.surface=surface;this.event=events;this.warp(0,0,0,0,0)}
 warp(x,y,yaw=0,pitch=0,z){
  this.x=x;this.y=y;this.support=null;this.lastPassage=null;this.h=z??this.surface.floor(x,y);this.z=this.h;this.eye=this.z+1.58;
  this.pivot=this.h;this.yaw=yaw;this.pitch=pitch;this.facing=yaw;this.vx=0;this.vy=0;this.vz=0;
  this.phase=0;this.stride=0;this.speed=0;this.grounded=true;this.landing=0;this.queue=0;this.bob=0;this.airTime=0;this.gait=0;this.coyote=.075;this.runMix=0;this.jumpCount=0
 }
 halt(){this.vx=this.vy=this.queue=this.speed=this.stride=this.gait=0;this.runMix=0}
 leap(){if(this.grounded||this.coyote>0||this.vz<0&&this.z-this.h<.32)this.queue=.135}
 step(dt,u,v,run,motion=true){
  if(!(dt>0))return false;
  dt=Math.min(dt,.14);
  const length=Math.hypot(u,v),m=Math.min(1,length),mul=(run?5.85:2.36)/Math.max(1,length);
  const x=(Math.sin(this.yaw)*v+Math.cos(this.yaw)*u)*mul,y=(Math.cos(this.yaw)*v-Math.sin(this.yaw)*u)*mul;
  const n=Math.ceil(dt*105),t=dt/n;
  let d=0,old=this.eye,oldS=this.gait,oldZ=this.z;
  for(let j=0;j<n;j++){
   const a=this.grounded?(m>.012?18:this.support?34:24):(m>.012?6.8:17),f=1-Math.exp(-t*a);
   this.vx+=(x-this.vx)*f;this.vy+=(y-this.vy)*f;
   if(Math.abs(this.vx)<.001)this.vx=0;if(Math.abs(this.vy)<.001)this.vy=0;
   if(this.queue>0&&(this.grounded||this.coyote>0)){
    // 1.44 m of sole clearance, enough for a recycling lid or low rail.
    this.grounded=false;this.vz=7.6;this.coyote=0;this.landing=0;this.queue=0;this.jumpCount++;this.event('jump')
   }
   this.queue=Math.max(0,this.queue-t);
   const ox=this.x,oy=this.y,oh=this.h,wasOn=this.support;
   if(this.vx||this.vy)this.surface.move(this,this.vx*t,this.vy*t);
   const dd=Math.hypot(this.x-ox,this.y-oy);d+=dd;
   if(this.grounded&&oh-this.h>(wasOn?.055:.255)){this.grounded=false;this.vz=0}
   if(!this.grounded){
    this.airTime+=t;this.coyote=Math.max(0,this.coyote-t);
    const g=20;
    this.z+=this.vz*t-g*t*t*.5;this.vz-=g*t;
    const ceiling=this.surface.level?this.surface.overhead(this.x,this.y,this.h):null;
    if(ceiling!=null&&this.z>ceiling-1.79){
     this.z=Math.max(this.h,ceiling-1.79);this.vz=Math.min(0,this.vz)
    }
    if(this.z<=this.h&&this.vz<=0){this.z=this.h;this.grounded=true;this.landing=Math.min(.078,.009*Math.abs(this.vz));if(this.airTime>.09)this.event('land');this.airTime=0;this.vz=0}
    else if(this.z<this.h)this.z=this.h
   }
   if(this.grounded){this.z=this.h;this.coyote=.075}
   this.landing*=Math.exp(-t*16);
   const prev=this.phase;
   this.phase+=dd*(run?2.41:3.92);
   this.gait+=(Math.min(1,dd/t/1.6)-this.gait)*(1-Math.exp(-t*17));
   this.runMix+=((run&&m>.05?1:0)-this.runMix)*(1-Math.exp(-t*11));
   if(this.grounded&&Math.floor(prev/Math.PI)!==Math.floor(this.phase/Math.PI))this.event('step');
   if(dd>.00002){
    const heading=Math.atan2(this.x-ox,this.y-oy),delta=heading-this.facing;
    this.facing+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-t*19))
   }
   const raw=this.z-this.h;
   // While airborne h can switch instantly between pavement and a lid.
   // Track the actual curved flight path. Smooth only ordinary stair treads.
   if(!this.grounded||wasOn||this.support)this.pivot=this.h;
   else this.pivot+=(this.h-this.pivot)*(1-Math.exp(-t*20));
   this.bob=motion&&this.grounded?(-Math.cos(2*this.phase)*(.015+.014*this.runMix)*this.gait-this.landing):0;
   this.eye=this.pivot+1.58+raw+this.bob;
  }
  this.speed=d/dt;this.stride+=d;
  if(this.gait<.001)this.gait=0;if(this.runMix<.001)this.runMix=0;
  if(Math.abs(this.pivot-this.h)<.0001)this.pivot=this.h;
  if(this.landing<.0001)this.landing=0;
  return d>.00001||Math.abs(old-this.eye)>.00002||oldZ!==this.z||!!this.gait||!!oldS||!!this.landing||!this.grounded
 }
}
if(typeof module!=='undefined')module.exports={Walker};
