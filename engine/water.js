/* ENU pond in the actual N forecourt. A mirrored off-axis frustum covers only
   the pool, so turning in place reuses the reflection. Fish live below the
   water plane. Their neutral pose is part of the shared Blender mesh. */
'use strict';
class ForecourtPond{
 constructor(e,data){
  const T=THREE,p=data.pond,[x,y]=p.center;
  this.engine=e;this.pool=p;this.motion=data.fish;this.fish=[];this.time=0;this.changed=-1;
  this.center=new T.Vector3(x,p.level,-y);this.cached=new T.Vector3(Infinity,Infinity,Infinity);
  this.clock={value:0};this.seen=false;this.reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  this.projection=new T.Matrix4();this.frustum=new T.Frustum();
  this.bounds=new T.Box3().setFromPoints(p.boundary.map(([a,b])=>new T.Vector3(a,p.level,-b))).expandByScalar(.32);
  const mid=this.bounds.getCenter(new T.Vector3()),extent=this.bounds.getSize(new T.Vector3());
  this.sample=new T.Vector4(mid.x,mid.z,extent.x+.5,extent.z+.5);
  this.camera=new T.PerspectiveCamera();
  this.camera.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(1,0,0),new T.Vector3(0,0,1),new T.Vector3(0,-1,0)));
  this.u={clock:this.clock,basinUV:{value:this.sample},mirrored:{value:null},weight:{value:0},
   shoal:{value:Array.from({length:6},()=>new T.Vector2())},aerator:{value:new T.Vector2(p.jet[0],-p.jet[1])},uNight:e.uniforms.uNight,uWarm:e.uniforms.uWarm};
  this.water=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,uniforms:this.u,
   vertexShader:pondVertex,
   fragmentShader:pondFragment});
  this.vessel=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x474438,shininess:33});
  this.vessel.onBeforeCompile=shader=>{
    shader.uniforms.kTime=this.clock;
    shader.vertexShader='uniform float kTime; attribute vec3 swim; \n'+shader.vertexShader.replace('#include <begin_vertex>',[
      '#include <begin_vertex>',
      'float bend=pow(clamp(.22-position.x/swim.x,0.,1.),1.7);',
      'transformed.y+=sin(kTime*swim.y+swim.z+position.x/swim.x*6.)*swim.x*.17*bend;'
    ].join('\n'));
    shader.uniforms.kLevel={value:this.pool.level};
    shader.vertexShader='varying float below; uniform float kLevel;\n'+shader.vertexShader.replace('#include <project_vertex>','below=max(0.,kLevel-(modelMatrix*vec4(transformed,1.)).y);\n#include <project_vertex>');
    shader.fragmentShader='varying float below;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight*.87+diffuseColor.rgb*.103,vec3(.012,.058,.046),smoothstep(.089,.37,below)*.63);\n#include <opaque_fragment>');
  };
  this.screens=new T.MeshPhongMaterial({color:0xbcd8d8,side:T.DoubleSide,transparent:true,opacity:.285,depthWrite:false,shininess:79,specular:0x7c999d});
 }
 attach(o){
  const d=this.motion[o.name];
  if(o.name==='N | Koi water'){this.surface=o;o.material=this.water;o.castShadow=false;o.renderOrder=3;return false}
  if(o.name==='I | Shelter clear panels'||o.name==='N | Forecourt glazing'){o.material=this.screens;o.castShadow=false;return false}
  if(!d)return false;
  const T=THREE,g=o.geometry;
  g.translate(-d.origin[0],-d.origin[1],-d.Z);g.rotateZ(-d.angle);
  const n=g.getAttribute('position').count,w=new Float32Array(n*3);
  for(let i=0;i<n;i++)w.set([d.length,4.2+Math.abs(d.rate)*7,d.theta*3.13],i*3);
  g.setAttribute('swim',new T.BufferAttribute(w,3));g.computeBoundingSphere();
  o.material=this.vessel;o.castShadow=false;o.matrixAutoUpdate=false;o.frustumCulled=true;
  this.fish.push([o,d]);this.swim(o,d,0);return true
 }
 swim(o,d,t){
  const a=d.theta+d.rate*t+.065*(Math.sin(t*.79+d.theta*2.71)-Math.sin(d.theta*2.71));
  const x=d.rx*Math.cos(a),y=d.ry*Math.sin(a),axis=this.pool.axis,c=Math.cos(axis),s=Math.sin(axis);
  o.rotation.z=axis+Math.atan2(d.ry*Math.cos(a)*Math.sign(d.rate),-d.rx*Math.sin(a)*Math.sign(d.rate));
  o.position.set(this.center.x+c*x-s*y,-this.center.z+s*x+c*y,d.Z+.009*Math.sin(t*2+d.theta)-.058*(.5+.5*Math.cos(t*.73+d.theta*2.08)));
  o.updateMatrix();
 }
 animate(now){
  if(this.reduced.matches||!this.seen)return false;
  return now-this.tick>=(this.engine.mobile?65:42)
 }
 update(){
  const e=this.engine,T=THREE,c=e.camera,now=performance.now(),h=c.position.y-this.center.y;
  const distance=c.position.distanceToSquared(this.center);
  c.updateMatrixWorld(true);
  this.seen=distance<26*26&&h>0&&this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)).intersectsBox(this.bounds);
  this.tick=now;
  const visible=distance<58*58;
  for(const [o]of this.fish)o.visible=visible;
  if(!this.seen){this.u.weight.value=0;return}
  if(!this.reduced.matches)this.time=S.age;
  this.clock.value=this.time;
  for(const [o,d]of this.fish)this.swim(o,d,this.time);
  for(let i=0;i<6;i++){
   const pos=this.fish[i*4+1][0].position;
   this.u.shoal.value[i].set(pos.x,-pos.y)
  }
  if(!e.reflection.enabled||h<.12){this.u.weight.value=0;return}
  this.u.weight.value=1-T.MathUtils.smoothstep(Math.sqrt(distance),17,26);
  const err=this.cached.distanceToSquared(c.position);
  if(this.target&&this.revision===e.day.version&&e.lightIndex===this.changed&&(err<.00002||(err<.15&&now-this.last<(e.mobile?105:55))))return;
  const q=this.camera,r=e.renderer,a=this.sample;
  if(!this.target){
   const w=e.mobile?288:544;
   this.target=new T.WebGLRenderTarget(w,Math.round(w*a.w/a.z),{type:r.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,stencilBuffer:false});
   this.target.texture.name='N | Reflected cloister';
  }
  q.position.copy(c.position);q.position.y-=2*h;q.near=h+.017;q.far=2800;
  const dx=a.x-q.position.x,dy=a.y-q.position.z,k=q.near/h;
  q.projectionMatrix.makePerspective((dx-a.z/2)*k,(dx+a.z/2)*k,(dy+a.w/2)*k,(dy-a.w/2)*k,q.near,q.far);
  q.projectionMatrixInverse.copy(q.projectionMatrix).invert();q.updateMatrixWorld(true);
  const prev=r.getRenderTarget(),sun=r.shadowMap.needsUpdate,shown=this.surface.visible;
  this.surface.visible=false;this.u.mirrored.value=null;
  try{
   r.shadowMap.needsUpdate=false;e.dome.position.copy(q.position);r.setRenderTarget(this.target);e.visibility.render(r,e.scene,q)
  }finally{
   r.setRenderTarget(prev);r.shadowMap.needsUpdate=sun;this.surface.visible=shown;e.dome.position.copy(c.position)
  }
  this.cached.copy(c.position);this.revision=e.day.version;this.changed=e.lightIndex;this.last=now;this.u.mirrored.value=this.target.texture
 }
}
const pondVertex=[
 'varying vec3 poolPoint;',
 'void main(){vec4 p=modelMatrix*vec4(position,1.);poolPoint=p.xyz;',
 'gl_Position=projectionMatrix*viewMatrix*p;}'
].join('\n');
const pondFragment=[
 'varying vec3 poolPoint; uniform sampler2D mirrored; uniform float weight,clock,uNight,uWarm;',
 'uniform vec4 basinUV;uniform vec2 aerator;uniform vec2 shoal[6];',
 'vec2 circular(vec2 p,float t,float r){float d=max(length(p),.035);',
 'return p/d*sin(d*29.-t*5.+r)*.042*exp(-d*1.53);}',
 'void main(){vec2 p=poolPoint.xz-basinUV.xy;float t=clock;',
 'vec2 v=poolPoint.xz-aerator;',
 'vec2 rip=vec2(.012*sin(dot(p,vec2(7.1,9.4))+1.52*t)+.009*cos(dot(p,vec2(15.7,-19.1))-.93*t),',
 '.016*cos(dot(p,vec2(-11.4,8.3))+.87*t)+.008*sin(dot(p,vec2(13.8,24.1))-1.24*t));',
 'rip+=circular(v,t,0.)+circular(v-vec2(.05,.198),t,2.)+circular(v+vec2(.04,.202),t,-.9);',
 'for(int i=0;i<6;i++){vec2 h=poolPoint.xz-shoal[i];rip+=circular(h,t*1.2,float(i)*.74)*.29;}',
 'float fold=cos(dot(p,vec2(38.,55.))+2.1*t+sin(p.x*12.-t));',
 'rip+=vec2(fold*.0035,.0032*sin(dot(p,vec2(57.,-47.))-.99*t));',
 'float chord=length(v);vec2 axis=v/max(.04,chord);',
 'float wave=sin(chord*58.-t*6.+.3*fold+.09*sin(dot(p,vec2(53.,39.))));',
 'vec2 fine=vec2(sin(dot(p,vec2(89.,55.))+.86*t+fold),cos(dot(p,vec2(67.,-76.))-.91*t+.8*fold));',
 'rip=.71*rip+.0062*fine+axis*wave*exp(-chord*1.54)*.044;',
 'vec3 eye=normalize(cameraPosition-poolPoint);vec3 N=normalize(vec3(rip.x,1.,rip.y));',
 'float angle=clamp(dot(eye,N),0.,1.);float fresnel=pow(1.-angle,2.6);',
 'vec2 uv=clamp(p/basinUV.zw+.5+rip*.67,vec2(.002),vec2(.998));',
 'vec3 sky=vec3(.20,.37,.41)*(1.-.76*uNight);',
 'vec3 reflected=mix(sky,texture2D(mirrored,uv).rgb,weight);',
 'float glint=pow(max(0.,dot(reflect(-eye,N),normalize(vec3(.45,.78,-.52)))),160.);',
 'float bubbles=smoothstep(.024,.091,length(rip))*exp(-length(v)*2.4);',
 'vec3 tint=vec3(.009,.033,.027)*(1.-.73*uNight);',
 'gl_FragColor=vec4(mix(tint,min(reflected*vec3(.84,1.,.98),vec3(.96)),.80+fresnel*.19)+vec3(.70,.82,.80)*(bubbles*.59+.39*glint+.08*max(0.,wave)*exp(-chord*.98))*(1.-uNight*.75),clamp(.30+fresnel*.65+bubbles*.77+.11*smoothstep(.12,.72,dot(reflected,vec3(.22,.67,.11))),.0,.92));',
 '#include <colorspace_fragment>',
 '}'
].join('\n');
