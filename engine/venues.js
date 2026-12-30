'use strict';
/* Room-local finishes are evaluated in metres. Polished wood, stone and blue
   sports flooring use a reflected view with a near plane at the actual floor. */
class VenueRenderer{
 constructor(e){
  this.e=e;this.items=[];this.rooms=new Map();this.active=null;
  this.uniforms=new Map();this.finishes=new Map();
  this.u={mirrorPower:{value:0}};
  for(const d of Object.values(e.meta.map.levels||{}))for(const zone of d.zones)this.rooms.set(zone,d);
  this.occlusion=new WeakMap();
  this.glass=new THREE.MeshPhongMaterial({color:0x9dd5da,transparent:true,opacity:.174,depthWrite:false,side:THREE.DoubleSide,specular:0xdeeeff,shininess:80});
  this.camera=new THREE.PerspectiveCamera();this.lastEye=new THREE.Matrix4();this.previous=null;
 }
 attach(obj){
  const level=this.rooms.get(obj.userData.sector);
  if(!level)return false;
  const name=obj.name,glass=name.includes('Clear glazing'),floor=name.includes('floor finish');
  // Each venue keeps its own coordinate frame, contact map and reflection
  // uniforms even when viewed from the street or through a second doorway.
  if(!this.uniforms.has(level)){
   const e=this.e,{tex,box}=this.bounce(level);
   const u={venueFrame:{value:new THREE.Vector4().fromArray(level.frame)},venueBase:{value:level.base},
    hallKind:{value:level.kind==='hall'?2:level.kind==='lobby'?3:1},uNight:e.uniforms.uNight,
    uWarm:e.uniforms.uWarm,uOvercast:e.uniforms.uOvercast,venueSun:{value:e.sunVec},roomBox:{value:box},
    occlusionMap:{value:tex},mirrorPower:{value:0},polishedFloor:{value:null},mirrorVP:{value:new THREE.Matrix4()}};
   this.uniforms.set(level,u);this.finishes.set(level,this.finish(u))
  }
  obj.material=glass?this.glass:this.finishes.get(level);
  if(level.emblem?.mesh===name){
   const {origin:[X,Y,H],right:[u,v],diameter}=level.emblem;
   const g=obj.geometry,pos=g.getAttribute('position'),uv=new Float32Array(pos.count*2);
   for(let i=0;i<pos.count;i++){
    uv[2*i]=.5+((pos.getX(i)-X)*u+(pos.getY(i)-Y)*v)/diameter;
    uv[2*i+1]=.5+(pos.getZ(i)-H)/diameter
   }
   g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
   const img=document.getElementById('emblem'),label=new THREE.Texture(img);
   label.name='MUST · 1283 px enamel';label.colorSpace=THREE.SRGBColorSpace;
   label.anisotropy=Math.min(8,this.e.renderer.capabilities.getMaxAnisotropy());
   if(img.complete&&img.naturalWidth)label.needsUpdate=true;
   else img.addEventListener('load',()=>{label.needsUpdate=true},{once:true});
   obj.material=this.finish(this.uniforms.get(level));obj.material.map=label
  }
  obj.castShadow=!glass&&!floor&&!name.includes('Skylight');
  obj.visible=true;obj.userData.venue=level.id;this.items.push({obj,level,floor});
  return true
 }
 // Integrate the furniture footprints into a room-sized diffuse contact map.
 // Resolution is independent of the canvas, and the texture is built once.
 bounce(d){
  const [X,Y,c,s]=d.frame;
  const xy=(x,y)=>[(x-X)*c+(y-Y)*s,(y-Y)*c-(x-X)*s];
  const ring=d.yard.map(p=>xy(...p)),sx=Math.min(...ring.map(p=>p[0])),sy=Math.min(...ring.map(p=>p[1]));
  const W=Math.max(...ring.map(p=>p[0]))-sx,H=Math.max(...ring.map(p=>p[1]))-sy;
  const w=Math.ceil(W*18),h=Math.ceil(H*18),dx=W/w,dy=H/h,lut=new Uint8Array(w*h).fill(255);
  for(const [x,y,a,b,angle,lo,top,kind]of d.volumes){
    if(lo>d.base+.09||a<.046||b<.046)continue;
    const [u,v]=xy(x,y),C=c*Math.cos(angle)+s*Math.sin(angle),S=c*Math.sin(angle)-s*Math.cos(angle);
    const r=Math.min(1.24,.27+Math.min(.95,(top-d.base)*.34)),bw=Math.abs(C*a/2)+Math.abs(S*b/2)+r,bh=Math.abs(S*a/2)+Math.abs(C*b/2)+r;
    const t=Math.max(0,Math.floor((u-sx-bw)/dx)),z=Math.min(w,Math.ceil((u-sx+bw)/dx));
    const l=Math.max(0,Math.floor((v-sy-bh)/dy)),e=Math.min(h,Math.ceil((v-sy+bh)/dy));
    for(let j=l;j<e;j++)for(let i=t;i<z;i++){
     const A=sx+(i+.5)*dx-u,B=sy+(j+.5)*dy-v;
     const ax=Math.abs(C*A+S*B),ay=Math.abs(C*B-S*A);
     const dist=Math.hypot(Math.max(0,ax-a/2),Math.max(0,ay-b/2));
     const fade=Math.max(0,1-dist/r),feet=kind==='pingTop'||kind==='desk'||kind==='chair';
     let dim=feet?.25*fade*fade:.29*fade*fade+.27*Math.exp(-dist*16.);
     if(feet){const ankle=Math.hypot(ax-a*.413,ay-b*.412);dim+=.51*Math.exp(-ankle*10)}
     lut[i+j*w]=Math.min(lut[i+j*w],Math.max(42,255*(1-dim)))
    }
  }
  const tex=new THREE.DataTexture(lut,w,h,THREE.RedFormat);
  tex.minFilter=THREE.LinearFilter;tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  const rec={tex,box:new THREE.Vector4(sx,sy,1/W,1/H)};this.occlusion.set(d,rec);return rec
 }
 setLevel(d){
  const e=this.e;
  if(!d?.zones.length)d=null;
  // Only constrain rays when the eye is actually inside the main room.
  // A player in a vestibule or a stairwell can look out of the front door.
  let windowZone=null;
  if(d?.windows){
   const [X,Y,c,s]=d.frame,p=e.camera.position,x=(p.x-X)*c+(-p.z-Y)*s;
   if((d.id==='P2'&&x<6.72)||(d.id==='RL'&&x> -5.26)||(d.id==='JH'&&x> -20.1))windowZone=d
  }
  if(this.windowZone!==windowZone){
   this.windowZone=windowZone;e.visibility.windows=windowZone?.windows||null
  }
  if(this.active===d)return;
  this.u.mirrorPower.value=0;
  // The reflection target is shared. Retire the previous room's sampler
  // before rendering into it, even with that material's blend weight at zero.
  if(this.u.polishedFloor)this.u.polishedFloor.value=null;
  this.previous=null;this.active=d;
  this.floors=this.items.filter(v=>v.level===d&&v.floor).map(v=>v.obj);
  if(d)this.u=this.uniforms.get(d)
 }
 reflect(){
  const e=this.e,u=this.u,area=this.active,r=e.renderer,eye=e.camera,T=THREE;
  // Lower P stair landings lie below the reflecting plane. Suppress the
  // upside-down render there, and in the two galleries outside the court.
  const localX=area?((eye.position.x-area.frame[0])*area.frame[2]+(-eye.position.z-area.frame[1])*area.frame[3]):0;
  if(!area||!e.reflection.enabled||!this.floors.length||eye.position.y<=area.base+.18||
     (area.id==='P2'&&localX>11.73)||(area.id==='JH'&&localX< -23.18)){
   u.mirrorPower.value=0;this.previous=null;return
  }
  const now=performance.now(),h=area.base,cam=this.camera,factor=e.mobile?.292:.435;
  const w=Math.max(128,Math.round(factor*r.domElement.width)),H=Math.max(96,Math.round(factor*r.domElement.height));
  if(this.previous===area&&this.target?.width===w&&this.target.height===H&&this.light===e.day.version&&this.quality===prefs.style&&
    (this.lastEye.equals(eye.matrixWorld)&&this.fov===eye.fov||now-this.time<(e.mobile?85:36))){
   u.mirrorPower.value=1;return
  }
  if(!this.target){
   const type=r.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
   this.target=new T.WebGLRenderTarget(w,H,{type,depthBuffer:true,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
   this.target.texture.name='MUSTCRAFT · polished ground'
  }else if(w!==this.target.width||H!==this.target.height)this.target.setSize(w,H);
  const p=eye.position;cam.position.set(p.x,2*h-p.y,p.z);
  const forward=new T.Vector3(0,0,-1).applyQuaternion(eye.quaternion);forward.y*=-1;
  cam.up.set(0,1,0).applyQuaternion(eye.quaternion);cam.up.y*=-1;
  cam.lookAt(forward.add(cam.position));cam.near=eye.near;cam.far=eye.far;
  cam.updateMatrixWorld(true);cam.projectionMatrix.copy(eye.projectionMatrix);
  // Clip landscaping, streets and the undercroft below the polished floor.
  const plane=new T.Plane(new T.Vector3(0,1,0),-h+.004).applyMatrix4(cam.matrixWorldInverse);
  const clip=new T.Vector4(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
  const m=cam.projectionMatrix.elements;
  const q=new T.Vector4((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
  clip.multiplyScalar(2/clip.dot(q));m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  u.mirrorVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  const before=r.getRenderTarget(),shadow=r.shadowMap.needsUpdate,openings=e.visibility.windows;
  u.polishedFloor.value=null;u.mirrorPower.value=0;
  for(const o of this.floors)o.visible=false;
  try{
   // Oblique near-plane projection and the filtered reflection footprint
   // extend beyond the eye frustum. Keep the ordinary frustum pass for
   // reflected rays, including glancing reflections at the base of a wall.
   e.visibility.windows=null;
   r.shadowMap.needsUpdate=false;e.dome.position.copy(cam.position);
   r.setRenderTarget(this.target);e.visibility.render(r,e.scene,cam)
  }finally{
   e.visibility.windows=openings;
   r.setRenderTarget(before);r.shadowMap.needsUpdate=shadow;
   for(const o of this.floors)o.visible=true;
   e.dome.position.copy(p)
  }
  this.fov=eye.fov;this.light=e.day.version;this.quality=prefs.style;this.time=now;this.previous=area;
  this.lastEye.copy(eye.matrixWorld);u.polishedFloor.value=this.target.texture;u.mirrorPower.value=1
 }
 finish(uniforms){
  const T=THREE,m=new T.MeshPhongMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide,specular:0x131414,shininess:39});
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,uniforms);
   s.vertexShader='attribute float coat; varying vec3 placePos;varying float surfaceId;varying vec4 mirrored;uniform mat4 mirrorVP;\n'+
    s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplacePos=position;surfaceId=coat;mirrored=mirrorVP*modelMatrix*vec4(position,1.);');
   s.fragmentShader='varying vec3 placePos;varying float surfaceId;varying vec4 mirrored;\n'+
   'uniform vec4 venueFrame;uniform vec3 venueSun;uniform float venueBase,hallKind,uNight,uWarm,uOvercast,mirrorPower;uniform sampler2D polishedFloor,occlusionMap;uniform vec4 roomBox;\n'+
   VenueRenderer.glsl+s.fragmentShader.replace('#include <opaque_fragment>',VenueRenderer.shade+'\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey=()=> 'MUSTCRAFT-venues-v1';return m
 }
 static coats={pCourt:11,pCourtB:11,pCourtC:11,pBlue:16,jMaple:12,jMapleA:12,jMapleB:12,jMapleC:12,rPearl:13,rSlate:14,rSlateB:14,rSlateC:14,rCloud:15,jPanel:17,rStud:18,vSteel:19,vAlloy:19,vShine:19};
 static glsl=`
  float vh(vec2 p){
   vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);
  }
  float vn(vec2 p){
   vec2 d=floor(p),u=fract(p);u=u*u*(3.-2.*u);
   return mix(mix(vh(d),vh(d+vec2(1.,0.)),u.x),mix(vh(d+vec2(0.,1.)),vh(d+1.),u.x),u.y);
  }
  float vhaze(vec2 u){
   return vn(u)*.51+vn(u*2.16+.7)*.244+vn(u*4.42-5.1)*.137+vn(u*9.3)*.075+vn(u*18.7)*.034;
  }
  float vstripe(float p,float w){float a=max(.00001,fwidth(p));return (1.-smoothstep(w-a*.5,w+a*.5,abs(fract(p+.5)-.5)))*clamp(w*1.35/a,0.,1.);}
 `;
 static shade=`
  vec2 vDelta=placePos.xy-venueFrame.xy;vec2 across=venueFrame.zw,along=vec2(-across.y,across.x);
  vec3 room=vec3(dot(vDelta,across),dot(vDelta,along),placePos.z-venueBase);
  vec3 normWS=normalize(inverseTransformDirection(normal,viewMatrix));
  vec2 faceXY=vec2(normWS.x,-normWS.z);float sideX=abs(dot(faceXY,across));
  vec2 surf=abs(normWS.y)>.61?room.xy:vec2(sideX>.64?room.y:room.x,room.z);
  float distEye=length(vViewPosition),sId=surfaceId;
  vec3 vTint=diffuseColor.rgb;
  float detail=1.-smoothstep(6.,38.,distEye);
  float vAngle=abs(dot(normal,normalize(vViewPosition)));
  float floorMask=0.;float polish=0.;float wave=0.;
  if(sId>10.5&&sId<11.5){
    float streak=vn(surf*vec2(1.5,27.));vTint*=.973+.054*streak+.032*(vn(surf*64.)-.5)*detail;
    floorMask=1.;polish=.128;wave=(streak-.5)*.002;
  }else if(sId>11.5&&sId<12.5){
    float row=floor(surf.y*12.7);float shift=vh(vec2(row,22.))*1.823;
    vec2 samplePos=vec2(surf.x*.453+shift,surf.y*12.7);
    vec2 plank=floor(samplePos);
    float grain=vn(surf*vec2(1.046,87.)+vh(plank)*15.);
    float value=(vh(plank)-.5)*.099+(grain-.5)*.073*detail+.039*(vn(surf*vec2(2.3,36.))-.5);
    vTint*=1.+value-.135*max(vstripe(samplePos.x,.001),vstripe(samplePos.y,.007));
    floorMask=1.;polish=.14;wave=.0024*(grain-.5);
  }else if(sId>12.5&&sId<15.5){
    float w=vhaze(surf*vec2(1.372,.931)+.428);
    float vein=abs(sin(surf.x*1.62+surf.y*.91+6.43*w+.15*vn(surf*26.)));
    float stain=vhaze(surf*vec2(4.71,5.45));
    if(sId<13.5){
      vTint*=1.+(stain-.5)*.064+(w-.5)*.061-.265*(1.-smoothstep(.009,.098,vein))*smoothstep(.27,.60,stain);
      vTint.gb-=vec2(.045,.027)*max(0.,(1.-smoothstep(.05,.293,vein))*(stain-.297));
    }else if(sId<14.5){
      vTint*=.846+(stain-.5)*.241+.18*(vn(surf*77.)-.5)*detail+.072*(1.-smoothstep(.0,.048,vein));
      floorMask=1.;polish=.136;wave=.0023*(w-.5);
    }else{vTint*=.86+.32*w+.15*stain-.19*(1.-smoothstep(.012,.115,vein));}
  }else if(sId>16.5&&sId<17.5){
    vTint*=.962+.062*vn(surf*vec2(2.5,39.))-.085*vstripe(surf.y*39.,.085)*detail;
  }else if(sId>17.5&&sId<18.5){
    vec2 uv=vec2((room.y+.176)*5.012,(room.z-4.327)*5.061);
    float rim=length((fract(uv)-.5)*vec2(1.,1.05));
    float diffusion=.847+.37*vh(floor(uv))+.388*smoothstep(.32,.563,rim);
    vTint*=diffusion+.287*vn(uv*vec2(3.,4.));
  }
  float fill=.67+.14*normWS.y;float day=1.-.73*uNight;float edgeShade=1.;
  vec3 vLight=vec3(1.);
  if(hallKind<1.5){
    float sky=clamp(.59-room.x*.061+room.y*.013,.08,1.);
    fill=.473+.103*normWS.y+sky*.26*day+max(0.,room.y-4.9)*.064*day;
    edgeShade=clamp(.69+.31*smoothstep(.0,1.15,min(7.15-abs(room.x),9.48-abs(room.y))),.71,1.);
    vLight=mix(vec3(1.,.943,.866),vec3(.935,.977,1.017),sky*day);
    fill+=.073*pow(.5+.5*cos(room.x*2.-.29),2.)+.046*pow(.5+.5*cos(room.y*1.79),2.);
  }else if(hallKind<2.5){
    fill=.412+.225*normWS.y+.162*day;
    // Bright central skylights fade into the seating bays and corners.
    float beam=exp(-.0115*room.x*room.x);
    fill+=(.115+.075*day)*beam;
    fill*=1.-.18*smoothstep(13.,20.,abs(room.x))*(1.-smoothstep(1.6,11.,room.z));
    fill+=.118*(1.-smoothstep(4.,24.,length(room.xy)))+.104*smoothstep(9.,16.,room.z);
    fill+=.054*pow(.5+.5*cos(room.y*1.31),2.);
    vLight=mix(vec3(1.064,.943,.854),vec3(.995,1.,1.035),day);
    // Back-project the four glazed strips in gym.structure through the
    // barrel vault. The cross members diffuse the light on the playing floor.
    if(room.z<8.9 && uNight<.5 && uOvercast<.5){
      vec2 ray=vec2(venueSun.x,-venueSun.z)/max(venueSun.y,1.);
      vec2 sunSlope=vec2(dot(ray,across),dot(ray,along));
      vec2 hit=room.xy+(18.912-room.z)*sunSlope;
      hit-=.01287*hit.x*hit.x*sunSlope;
      float ax=abs(hit.x);
      float slit=1.-smoothstep(-.125,.224,min(ax-1.3172,abs(ax-4.6102)-.6586));
      float rib=abs(mod(hit.y+1.3305,2.661)-1.3305);
      float opening=slit*(1.-smoothstep(18.697,19.87,abs(hit.y)));
      opening*=.32+.68*smoothstep(.005,.306,rib);
      opening*=.48+.52*smoothstep(.022,.221,abs(mod(ax+.6586,1.3172)-.6586));
      float facing=max(0.,dot(normWS,normalize(venueSun)));
      float sunlit=opening*(.032+facing*1.32);
      fill+=sunlit;vLight+=sunlit*vec3(.068,.023,-.054);
    }
  }else{
    float window=clamp(.48-room.x*.068,.0,1.);
    float pool=pow(.5+.5*cos((room.y-.156)*1.617),3.);
    fill=.524+.147*normWS.y+.304*window*day+.062*pool;
    fill+=.33*pool*smoothstep(2.31,6.61,room.z)*smoothstep(4.7,5.73,room.x);
    edgeShade=.765+.235*smoothstep(.0,.92,min(5.89-abs(room.x),21.03-abs(room.y)));
    vLight=mix(vec3(1.02,.995,.981),vec3(.944,.996,1.036),window*day);
  }
  if(sId>1.5&&sId<2.5){
    outgoingLight=vTint*(1.48+.52*uNight)+outgoingLight*.12;
  }else{
    float baseBounce=.85+.15*smoothstep(.0,.32,room.z);
    float wallAO=abs(normWS.y)>.60?edgeShade:baseBounce;
    outgoingLight=vTint*fill*wallAO*vLight+outgoingLight*(hallKind==2.?.13:.162);
    if(room.z<.17&&normWS.y>.76){
      float contact=texture2D(occlusionMap,(room.xy-roomBox.xy)*roomBox.zw).r;
      outgoingLight*=mix(contact,1.,smoothstep(.025,.17,room.z));
    }
    if(sId>18.5&&sId<19.5)outgoingLight+=vec3(.117,.127,.146)*(.24+pow(1.-vAngle,2.));
    if(sId>15.5&&sId<16.5)outgoingLight+=vec3(.078,.093,.121)*pow(1.-vAngle,2.);
    if(floorMask>.5&&mirrored.w>.0&&mirrorPower>.0&&normWS.y>.65){
      vec2 p=mirrored.xy/mirrored.w*.5+.5+vec2(wave,wave*2.);
      vec2 dp=vec2(.00073,.00282)*(.76+vAngle);
      vec3 ref=texture2D(polishedFloor,p).rgb*.31;
      ref+=.1725*(texture2D(polishedFloor,p+dp).rgb+texture2D(polishedFloor,p-dp).rgb+
                 texture2D(polishedFloor,p+dp*vec2(-1.83,2.63)).rgb+texture2D(polishedFloor,p+dp*vec2(1.83,-2.63)).rgb);
      outgoingLight=mix(outgoingLight,ref,polish*(.42+1.42*pow(1.-vAngle,2.))*
           smoothstep(.0,.025,min(min(p.x,p.y),min(1.-p.x,1.-p.y))));
    }
  }`;
}
