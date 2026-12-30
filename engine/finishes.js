/* A texture-array slice is one metric material. Wrapping, gradients and mipmaps
   are local to the material, including when a path is seen at a grazing angle. */
'use strict';
const CampusFinishes={
 async load(renderer,pack){
  if(!renderer.capabilities.isWebGL2)throw Error('此版漫游需要 WebGL 2，请启用图形加速后重试。');
  const T=THREE,count=pack.images.length;
  const canvas=document.createElement('canvas'),size=matchMedia('(pointer:coarse)').matches?Math.min(512,pack.size):pack.size;
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true,alpha:false});
  ctx.imageSmoothingQuality='high';
  ctx.setTransform(1,0,0,-1,0,size);
  const pixels=new Uint8Array(size*size*4*count);
  const srcs=pack.images.map(uri=>{const im=new Image();im.src=uri;return im});
  await Promise.all(srcs.map(async(im,i)=>{
   await im.decode();
   if(im.naturalWidth!==pack.size||im.naturalHeight!==pack.size)throw Error('贴图尺寸错误 '+BAG.tiles[i]);
   ctx.drawImage(im,0,0,size,size);
   pixels.set(ctx.getImageData(0,0,size,size).data,4*i*size*size);
  }));
  const tex=new T.DataArrayTexture(pixels,size,size,count);
  tex.name='Campus | linear colour, relief and roughness';
  tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate=true;
  return tex
 },
 uniforms(pack){
  const lookup=pack.lookup.map(v=>new THREE.Vector4(...v));
  while(lookup.length<16)lookup.push(new THREE.Vector4(1,0,0,0));
  return {uAtlas:{value:null},uFinishTable:{value:lookup},uTileAxis:{value:new THREE.Vector2(...pack.axis)},uRelief:{value:1}};
 },
 declarations:`
  uniform highp sampler2DArray uAtlas;
  uniform vec4 uFinishTable[16];
  uniform float uRelief;uniform vec2 uTileAxis;
  float glazeValue(vec3 cell){
    vec3 q=fract(mod(cell,3071.)*vec3(.1071,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  vec3 libraryTile(vec3 p,vec3 wall,vec3 nw){
    vec2 site=vec2(p.x,-p.z),across=uTileAxis,along=vec2(-across.y,across.x);
    float facing=abs(dot(vec2(nw.x,-nw.z),across));
    vec3 coord=vec3(dot(site,across)*10.48,dot(site,along)*10.5,p.y*16.189);
    vec2 sheet=vec2(facing>.7?coord.y:coord.x,coord.z);
    vec2 footprint=max(vec2(.0001),fwidth(sheet));
    float k=glazeValue(floor(coord));
    vec3 tone=mix(vec3(.237,.316,.272),vec3(.489,.509,.435),smoothstep(.04,.277,k));
    tone=mix(tone,vec3(.683,.697,.585),smoothstep(.267,.46,k));
    tone=mix(tone,vec3(.832,.837,.776),smoothstep(.59,.875,k));
    vec2 dist=abs(fract(sheet-.017+.5)-.5);
    vec2 joint=vec2(1.)-smoothstep(.017-.5*footprint,.017+.5*footprint,dist);
    joint*=clamp(.057/footprint,0.,1.);
    float seen=1.-smoothstep(.41,1.28,max(footprint.x,footprint.y));
    tone=mix(tone,vec3(.791,.813,.733),max(joint.x,joint.y));
    return mix(wall,mix(vec3(.634,.67,.578),tone,seen),.88);
  }
 `,
 normal:`
   vec3 Nworld=inverseTransformDirection(normal,viewMatrix);
   vec3 aa=abs(Nworld);
   vec2 siteUV=aa.y>=max(aa.x,aa.z)?vec2(pointENU.x,-pointENU.z):(aa.z>aa.x?pointENU.xy:vec2(-pointENU.z,pointENU.y));
   float matRoughness=-1.,matSpecularity=1.;
   if(vFinish.x>-.1){
    int layer=clamp(int(floor(vFinish.x+.5)),0,15);
    vec4 profile=uFinishTable[layer];
    float depth=length(vViewPosition);
    vec2 st=siteUV/vFinish.y;
    vec2 dx=dFdx(st),dy=dFdy(st);
    vec3 raw=textureGrad(uAtlas,vec3(st,float(layer)),dx,dy).rgb;
    float nearWeight=1.-smoothstep(110.,364.,depth);
    float textureWeight=1.-smoothstep(94.,292.,depth);
    float variation=(raw.r*2.-1.)*vFinish.w;
    if(profile.z>.5&&profile.z<4.5){
     // Large-scale variations share the same scanned source. Offset the repeat
     // so that tracks, joints and painted stripes stay in their own geometry.
     mat2 a=mat2(.2276,.1213,-.1213,.2276);
     vec2 lower=textureGrad(uAtlas,vec3(a*st+.31,float(layer)),a*dx,a*dy).rg;
     variation+=((lower.r-.50)*.21+(lower.g-.5)*.14)*(profile.z>3.5?.53:.83);
    }
    float grain=profile.x*(1.+clamp(variation*textureWeight,-.53,.57));
    diffuseColor.rgb*=mix(1.,grain,nearWeight);
    if(vFinish.z>.5)diffuseColor.rgb=libraryTile(pointENU,diffuseColor.rgb,Nworld);
    // Metric surface-gradient bump in camera space. Do not differentiate a
    // repeated UV at its seam, or approximate slopes in screen pixels alone.
    vec3 tu=dFdx(-vViewPosition),tv=dFdy(-vViewPosition);
    vec3 a=cross(tv,normal),b=cross(normal,tu);
    float det=dot(tu,a);
    vec2 slope=vec2(dFdx(raw.g),dFdy(raw.g));
    vec3 grad=sign(det)*(slope.x*a+slope.y*b)*profile.y/max(abs(det),1.e-10);
    float fade=(1.-smoothstep(16.,59.,depth))*uRelief;
    normal=normalize(normal-grad*(fade/(1.+1.9*length(grad))));
    bool rubber=profile.z==3.,grass=profile.z==1.;
    matRoughness=(rubber||grass)?.797+.134*raw.b:.39+.42*raw.b;
    matSpecularity=grass?.26:rubber?.43:profile.z==5.?.68:1.;
   }
 `,
 light:`
   #include <lights_phong_fragment>
   if(matRoughness>0.){
    material.specularShininess=clamp(2./pow(matRoughness,4.)-2.,4.,94.);
    material.specularColor=vec3(.018,.0185,.019)*matSpecularity;
   }
 `
};
