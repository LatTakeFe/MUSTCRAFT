'use strict';
// A repeating fair-weather day in the campus ENU frame. This is an art-directed
// solar arc (sunrise about 06:00, solar noon 12:15), not a dated ephemeris.
class CampusDay {
 static presets=[735,1080,1305,735];
 constructor(e){
  this.e=e;this.version=0;this.lastTime=-Infinity;this.shadowAt=-Infinity;
  this.blue=new THREE.Color();this.tone=new THREE.Color();this.lamps=[];
  const u=e.uniforms;
  const {sign,gate,teaching}=e.meta.map.evening;
  const basis=([x,y,a])=>new THREE.Vector4(x,y,Math.cos(a),Math.sin(a));
  u.uCrest={value:basis(sign)};u.uEntry={value:basis(gate)};u.uTower={value:basis(teaching)};
  Object.assign(u,{uDusk:{value:null},uSolar:{value:new THREE.Vector3()},uLunar:{value:new THREE.Vector3()},
   uLights:{value:0},uOccupancy:{value:1},uWind:{value:0},uLampMap:{value:null}});
 }
 set(time,cloud,phase,force=false){
  const e=this.e,u=e.uniforms,hot=prefs.style==='summer',t=THREE.MathUtils;
  const h=(time-735)*Math.PI/720,s=Math.sin(h),c=Math.cos(h);
  const sun=u.uSolar.value.set(-s,.943*c+.056,.335*c-.116).normalize();
  const moon=u.uLunar.value.set(s,-.90*c-.085,-.442*c+.13).normalize();
  const y=sun.y,ss=t.smoothstep,day=ss(y,-.197,.128),night=1-ss(y,-.237,.028);
  const warm=ss(y,-.225,.024)*(1-ss(y,.044,.523)),direct=ss(y,-.025,.19);
  const gold=1-ss(y,.015,.46),moonlight=1-ss(y,-.32,-.083);
  const lights=1-ss(y,-.127,.074);
  const change=force||cloud!==this.cloud||hot!==this.hot||phase!==e.lightIndex;
  this.hot=hot;this.time=time;this.cloud=cloud;e.lightIndex=phase;
  u.uNight.value=night;u.uWarm.value=warm;u.uOvercast.value=Number(cloud);
  u.uSummer.value=Number(hot);u.uSpin.value=(time-735)/1440-.122;
  u.uLights.value=lights;
  u.uOccupancy.value=.34+.66*(1-ss(Math.cos((time-180)*Math.PI/720),.21,.89));
  u.uSky.value=e.skies[0];u.uDusk.value=e.skies[1];
  const color=(target,dayColor,goldColor,nightColor)=>{
   target.setHex(dayColor).lerp(this.tone.setHex(goldColor),warm).lerp(this.blue.setHex(nightColor),night);
  };
  color(e.skyLight.color,cloud?0xe5edf9:0xcde3ff,cloud?0xe9deeb:0xfadace,0x99b6ea);
  color(e.skyLight.groundColor,cloud?0xc7c6c1:0xcabfa9,0xffad85,0x8089ac);
  e.skyLight.intensity=t.lerp(.61,cloud?1.76:hot?1.025:.94,day)+.18*warm;
  if(y<-.058){
   e.sunVec.copy(moon);e.sun.color.setHex(0xb0cdff);
   e.sun.intensity=(cloud?.10:.41)*moonlight
  }else{
   e.sunVec.copy(sun);
   e.sun.color.setHex(hot?0xfff4e3:0xfff8ed).lerp(this.tone.setHex(s>0?0xff9956:0xffbb87),gold);
   e.sun.intensity=direct*(cloud?.43:(hot?3.85:3.61)-.47*gold)
  }
  e.sunVec.y=Math.max(.105,e.sunVec.y);e.sunVec.normalize().multiplyScalar(965);
  color(e.scene.fog.color,cloud?0xcfd8df:hot?0xc7e2f5:0xcaddeb,cloud?0xe1c5bf:s>0?0xffb27d:0xffd6b1,0x354b6a);
  e.scene.fog.density=((cloud?.00205:.00136)+.00026*warm+.00018*night)*(e.fly?.52:1);
  // Refresh costly off-screen views independently of the main image.
  if(change||Math.abs(time-this.lastTime)>(e.mobile?2.1:1.12)){
   this.lastTime=time;this.version++
  }
  if(change||Math.abs(time-this.shadowAt)>(e.mobile?1.33:.63)){
   e.lastSpot.setScalar(Infinity);this.shadowAt=time
  }
 }
 // The fixture transforms are the actual transformed poles in the campus file.
 // Their light footprints are splatted once into a world-space attenuation map.
 fixtures(name,instances){
  const high=name==='Streetlight';
  if(!high&&name!=='Short garden light')return;
  for(let i=0;i<instances.length;i+=7){
   const a=instances[i+3],reach=high?instances[i+5]*1.24:0,h=instances[i+6];
   this.lamps.push([instances[i]+Math.sin(a)*reach,instances[i+1]-Math.cos(a)*reach,
    instances[i+2],h*(high?6.445:.79),high?8.2*h:2.35*h])
  }
 }
 bake(){
  const size=1024,pixels=new Uint8Array(size*size*4),points=[],energy=[];
  for(const [x,y,z,height,radius] of this.lamps){
   const u=x+size/2-.5,v=y+size/2-.5,power=height>3?1:.72;
   for(let j=Math.max(0,Math.floor(v-radius));j<=Math.min(size-1,v+radius);j++)
    for(let i=Math.max(0,Math.floor(u-radius));i<=Math.min(size-1,u+radius);i++){
     const d=((i-u)**2+(j-v)**2)/(radius*radius);
     if(d>=1)continue;
     const k=(j*size+i)*4,b=Math.round(255*power*(1-d)**2/(1+1.65*d));
     if(b>pixels[k]){
      pixels[k]=b;pixels[k+1]=THREE.MathUtils.clamp(Math.round((z+20)*4),0,255);pixels[k+2]=Math.min(255,Math.round(height*20));pixels[k+3]=255
     }
    }
   points.push(x,z+height,-y);energy.push(height>3?1:.52)
  }
  const tex=new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat);
  tex.minFilter=tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  const e=this.e;e.uniforms.uLampMap.value=tex;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.setAttribute('energy',new THREE.Float32BufferAttribute(energy,1));
  const mat=new THREE.ShaderMaterial({uniforms:{power:e.uniforms.uLights,display:{value:900}},transparent:true,
   blending:THREE.AdditiveBlending,depthWrite:false,depthTest:true,
   vertexShader:'attribute float energy; uniform float display; varying float alpha; void main(){vec4 v=modelViewMatrix*vec4(position,1.);float z=-v.z;v.z+=.14;gl_Position=projectionMatrix*v;gl_PointSize=clamp(display*energy*projectionMatrix[1][1]*.68/max(z,1.),2.,88.);alpha=energy*(1.-smoothstep(90.,250.,z));}',
   fragmentShader:'uniform float power; varying float alpha; void main(){vec2 p=gl_PointCoord-.5;float d=dot(p,p);float k=exp(-d*27.)*.16+exp(-d*290.)*.64;gl_FragColor=vec4(1.,.68,.28,alpha*power*k); \n#include <colorspace_fragment>\n}'
  });
  this.halos=new THREE.Points(geo,mat);this.halos.name='Courtyard and path light halos';this.halos.renderOrder=4;e.scene.add(this.halos)
 }
}
