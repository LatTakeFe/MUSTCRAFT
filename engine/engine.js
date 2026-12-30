/* Geometry from Blender, ENU in metres. Render coordinates are east, up, south.
   No runtime fetching. Keep the baked-in colour of the scene under changing light. */
'use strict';
class CampusRenderer {
 static async decode(progress){
  if(typeof DecompressionStream==='undefined')throw Error('请用支持 DecompressionStream 的新版 Chrome、Edge、Safari 或 Firefox 打开。');
  const source=atob(B64),bytes=new Uint8Array(source.length);B64=null;
  for(let i=0;i<bytes.length;i++)bytes[i]=source.charCodeAt(i);
  const buffer=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  const n=new DataView(buffer).getUint32(0,true),meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)));
  if(![2,3].includes(meta.version))throw Error('校园模型版本不兼容。');
  progress(24,'载入地形、道路与建筑');
  return {buffer,offset:4+n,meta}
 }
 constructor(el,metadata){
  const T=THREE;
  this.meta=metadata;this.mobile=matchMedia('(pointer:coarse)').matches;this.details=[];this.fly=false;
  this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(57,1,.105,5900);
  this.root=new T.Group();this.root.rotation.x=-Math.PI/2;this.scene.add(this.root);this.visibility=new CampusVisibility(this.root);
  this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  const r=this.renderer;r.info.autoReset=false;
  r.setClearColor(0xc2dae2,1);r.outputColorSpace=T.SRGBColorSpace;
  r.shadowMap.enabled=true;r.shadowMap.autoUpdate=false;r.shadowMap.type=T.PCFSoftShadowMap;
  el.appendChild(r.domElement);this.canvas=r.domElement;this.canvas.setAttribute('aria-label','校园三维视图，可拖动转向');
  this.skyLight=new T.HemisphereLight(0xe6f3ff,0xdfc9ad,1.72);
  this.sun=new T.DirectionalLight(0xfff4de,2.65);this.sun.castShadow=true;
  const sh=this.sun.shadow,res=Math.min(this.mobile?1536:3072,r.capabilities.maxTextureSize);
  sh.mapSize.set(res,res);sh.radius=1.55;sh.camera.near=5;sh.camera.far=2200;sh.bias=-.000035;sh.normalBias=.042;
  this.scene.add(this.skyLight,this.sun,this.sun.target);this.scene.fog=new T.FogExp2(0xd0dce2,.00116);
  this.uniforms={...CampusFinishes.uniforms(BAG.atlas),uSummer:{value:1},uSky:{value:null},uNight:{value:0},uWarm:{value:0},uSpin:{value:0},uOvercast:{value:0},uHaze:{value:this.scene.fog.color}};
  this.day=new CampusDay(this);
  this.reflection=new ReadingRoomGlass(this,BAG.reflector);
  this.sunVec=new T.Vector3();this.material=this.surfaces();this.venues=new VenueRenderer(this);
  this.pond=new ForecourtPond(this,metadata.map.details);
  this.foliage=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,alphaTest:.225});
  this.gentleWind=matchMedia('(prefers-reduced-motion: reduce)');
  this.foliage.shadowSide=T.DoubleSide;
  this.foliage.onBeforeCompile=sh=>{
   sh.uniforms.uWind=this.uniforms.uWind;sh.uniforms.uNight=this.uniforms.uNight;
   sh.vertexShader='uniform float uWind;\n'+sh.vertexShader.replace('#include <project_vertex>', `
     #ifdef USE_INSTANCING
      vec3 sw=(instanceMatrix*vec4(position,1.)).xyz;
      float sway=sin(dot(sw.xy,vec2(.72,.251))+uWind*1.38)+.46*sin(sw.z*1.84-uWind*2.06+sw.y*.66);
      transformed.x+=sway*min(.046,max(position.z,0.)*.008);
      transformed.y+=sway*min(.022,max(position.z,0.)*.005);
     #endif
     #include <project_vertex>`);
   sh.fragmentShader='uniform float uNight;\n'+sh.fragmentShader.replace('#include <opaque_fragment>', `
    outgoingLight+=diffuseColor.rgb*(.166-.124*uNight);
    #include <opaque_fragment>`);
  };
  this.lastSpot=new T.Vector3(Infinity,Infinity,Infinity);
  this.focus=new T.Vector3();this.temp=new T.Vector3();this.lightIndex=0;this.scale=1;this.makeContactPass();this.resize();
 }
 // Resolution-aware contact shadows. Use neighbouring depth samples to find the
 // less discontinuous tangent on each axis. All radius and bias values are metres.
 makeContactPass(){
  const T=THREE,r=this.renderer;
  if(!r.capabilities.isWebGL2)return;
  const floatOK=!!r.extensions.has('EXT_color_buffer_float');
  const z=new T.DepthTexture(1,1,T.UnsignedIntType),buf=new T.WebGLRenderTarget(1,1,{
    samples:this.mobile?0:Math.min(4,r.capabilities.maxSamples),depthTexture:z,
    type:floatOK?T.HalfFloatType:T.UnsignedByteType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,
    stencilBuffer:false,depthBuffer:true
  });
  buf.texture.name='Campus | view radiance';
  const s=new T.Scene(),c=new T.OrthographicCamera(-1,1,1,-1,0,1),u={
   lit:{value:buf.texture},depthData:{value:z},dxy:{value:new T.Vector2(1,1)},
   raySize:{value:new T.Vector2(1,1)},rayShift:{value:new T.Vector2()},frustum:{value:new T.Vector2(.11,5900)},amount:{value:1},paint:{value:1}
  };
  const material=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:u,
   vertexShader:`varying vec2 tc;
    void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`varying vec2 tc;
    uniform sampler2D lit,depthData;uniform vec2 dxy,raySize,rayShift,frustum;uniform float amount,paint;
    float depthAt(vec2 point){
     float z=texture2D(depthData,point).r;
     return frustum.x/(1.-z*(1.-frustum.x/frustum.y));
    }
    vec3 positionAt(vec2 pt){
      return vec3((pt*2.-1.+rayShift)*raySize,-1.)*depthAt(pt);
    }
    vec3 grad(vec2 dp,vec3 origin){
      vec3 u=origin-positionAt(tc-dp),v=positionAt(tc+dp)-origin;
      return dot(u,u)<dot(v,v)?u:v;
    }
    float shadow(vec3 p){
     float z=-p.z;
     vec3 a=grad(vec2(dxy.x,0.),p), b=grad(vec2(0.,dxy.y),p);
     vec3 n=normalize(cross(a,b));
     float rad=clamp(z*.087,.375,2.24);
     vec2 r=clamp(rad*.5/(z*raySize.y),.002,.088)*vec2(raySize.y/raySize.x,1.);
     float base=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*2.0;
     vec2 dir=vec2(cos(base),sin(base));
     mat2 rot=mat2(-.737369,.67549,-.67549,-.737369);
     float sum=0.;
     for(int i=0;i<16;i++){
      float sp=(float(i)+1.)*.0625;
      vec2 uv=tc+r*dir*(.052+sp*sp*.948);
      vec3 d=positionAt(uv)-p;
      float d2=dot(d,d)+.00001;
      float horizon=(dot(d,n)-(.001+.00062*z))*inversesqrt(d2);
      float k=clamp(1.-d2/(rad*rad),0.,1.);
      sum+=max(0.,horizon-.036)*k*k;
      dir=rot*dir;
     }
     return min(.49,sum*.194)*(1.-smoothstep(57.,148.,z));
    }
    void main(){
      vec3 p=positionAt(tc),color=texture2D(lit,tc).rgb;
      if(-p.z<148.) color*=vec3(1.)-amount*shadow(p)*vec3(.94,.972,1.);
      vec3 highlights=max(vec3(0.),color-.77);
      color=min(color,vec3(.77))+.23*(1.-exp(-highlights*4.34782));
      color*=mix(vec3(.984,1.,1.018),vec3(1.011,1.,.988),smoothstep(.08,.66,color.g));
      float lum=dot(color,vec3(.2126,.7152,.0722));
      vec3 grade=mix(vec3(lum),color,1.16);
      grade=grade*vec3(.995,1.01,1.028)+vec3(.005,.012,.022)*(1.-smoothstep(.09,.36,lum));
      grade+=vec3(.028,.009,.0)*smoothstep(.54,.92,lum);
      gl_FragColor=vec4(max(vec3(.0),mix(color,grade,paint)),1.);
      #include <colorspace_fragment>
    }`});
  const layer=new T.Mesh(new T.PlaneGeometry(2,2),material);layer.frustumCulled=false;s.add(layer);
  this.post={s,c,buf,u};this.contact=!this.mobile;
 }
 present(){
  const r=this.renderer,c=this.camera;r.info.reset();
  // Do not bake moving students into the cached reflection passes.
  if(this.life)this.life.group.visible=false;
  if(this.venues.active){this.venues.reflect();this.pond.seen=false}else{this.reflection.refresh();this.pond.update()}
  this.life?.show(c);
  const draw=()=>this.visibility.render(r,this.scene,c);
  if(!this.post||!this.contact||this.fly){draw();return}
  const {s,c:overlay,buf,u}=this.post, w=r.domElement.width,h=r.domElement.height;
  if(buf.width!==w||buf.height!==h)buf.setSize(w,h);
  u.paint.value=prefs.style==="summer"?1.:0.;u.dxy.value.set(1/w,1/h);const P=c.projectionMatrix.elements;
  u.raySize.value.set(1/P[0],1/P[5]);u.rayShift.value.set(P[8],P[9]);u.frustum.value.set(c.near,c.far);
  r.setRenderTarget(buf);draw();r.setRenderTarget(null);r.render(s,overlay)
 }

 resize(){
  const w=innerWidth,h=innerHeight,r=this.renderer;
  const limit=(this.mobile?1.18e6:2.45e6)*this.scale;
  r.setPixelRatio(Math.min(devicePixelRatio||1,this.mobile?1.48:1.7,Math.sqrt(limit/(w*h))));
  r.setSize(w,h,false);this.camera.aspect=w/h;
  this.camera.fov=this.fly?47:Math.max(55,Math.min(76,60+(1.33-w/h)*14));this.camera.updateProjectionMatrix()
 }
 async lightTextures(){
  const T=THREE,load=new T.TextureLoader();
  const [atlas,sprays,...skies]=await Promise.all([CampusFinishes.load(this.renderer,BAG.atlas),...[BAG.foliage,...BAG.skies].map(src=>load.loadAsync(src))]);
  sprays.colorSpace=T.SRGBColorSpace;sprays.anisotropy=Math.min(4,this.renderer.capabilities.getMaxAnisotropy());
  this.foliage.map=sprays;this.foliage.needsUpdate=true;
  this.uniforms.uAtlas.value=atlas;this.skies=skies;
  for(const sky of skies){sky.wrapS=T.RepeatWrapping;sky.colorSpace=T.SRGBColorSpace;sky.needsUpdate=true}
  const dome=new T.Mesh(new T.SphereGeometry(4000,48,24),new T.ShaderMaterial({uniforms:this.uniforms,side:T.BackSide,fog:false,depthWrite:false,depthTest:true,
   vertexShader:`varying vec3 vDir;
    void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w; }`,
   fragmentShader:`    varying vec3 vDir;
    uniform sampler2D uSky,uDusk;
    uniform float uNight,uWarm,uSpin,uOvercast,uSummer;
    uniform vec3 uSolar,uLunar,uHaze;
    float speck(vec3 cell){
     vec3 q=fract(cell*vec3(.1031,.11369,.13787));
     q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
    }
    void main(){
     vec3 d=normalize(vDir);float h=max(0.,d.y);
     vec2 uv=vec2(atan(d.z,d.x)*.159154943+.5+uSpin,asin(clamp(d.y,-1.,1.))*.318309886+.5);
     float face=max(0.,dot(d,uSolar)),moon=max(0.,dot(d,uLunar));
     float high=smoothstep(-.03,.83,h),rim=pow(1.-h,3.);
     vec3 env=textureLod(uSky,uv,0.).rgb;
     float b=dot(env,vec3(.217,.687,.096));
     float cloud=smoothstep(.225,.89,b);
     float soft=dot(textureLod(uDusk,vec2(uv.x-.19,uv.y),0.).rgb,vec3(.212,.685,.103));
     vec3 blue=mix(vec3(.455,.714,.923),vec3(.049,.224,.54),high);
     blue=mix(blue,mix(vec3(.296,.653,.949),vec3(.02,.187,.59),high),.56*uSummer);
     vec3 fair=mix(blue,vec3(1.,.988,.97),cloud);
     vec3 sky=mix(env,fair,.59+.18*uSummer);
     vec3 horizon=mix(vec3(.66,.33,.29),vec3(1.,.43,.135),pow(face,3.));
     vec3 afterglow=mix(horizon,vec3(.055,.105,.29),smoothstep(.0,.86,h));
     afterglow+=vec3(1.,.33,.083)*pow(face,8.)*.36*rim;
     afterglow=mix(afterglow,mix(vec3(.95,.54,.36),vec3(.37,.323,.476),high),cloud*.44+min(soft,.6)*.32);
     sky=mix(sky,afterglow,uWarm);
     vec3 nocturne=mix(vec3(.055,.091,.167),vec3(.004,.012,.042),smoothstep(.0,.65,h));
     nocturne+=vec3(.022,.033,.049)*cloud+vec3(.008,.015,.034)*soft;
     sky=mix(sky,nocturne,uNight);
     if(uNight>.07&&h>.015){
      vec3 space=d*158.;vec3 cell=floor(space);float seed=speck(cell);
      float star=1.-smoothstep(.034,.167,length(fract(space)-.5));
      sky+=vec3(.56,.72,1.)*(step(.865,seed)*star*(.24+seed*.64)*smoothstep(.02,.30,h)*uNight*uNight*(1.-.89*cloud));
      float m=length(d-uLunar);
      float disk=1.-smoothstep(.012,.0136,m);
      sky+=vec3(.64,.817,1.)*uNight*(.055*pow(moon,69.)+.16*pow(moon,1180.)+.88*disk)*(1.-.55*cloud);
     }
     float sa=length(d-uSolar);
     vec3 sunColor=mix(vec3(1.,.96,.8),vec3(1.,.538,.183),uWarm);
     float glare=pow(face,16.)*.19+pow(face,177.)*.47+pow(face,1590.)*.48;
     sky+=(sunColor*glare+vec3(1.55,1.07,.61)*(1.-smoothstep(.012,.0147,sa)))*(1.-uNight)*(1.-cloud*.68);
     vec3 grey=mix(vec3(.48,.522,.588),vec3(.15,.196,.256),high)+vec3(.29,.30,.32)*b;
     grey=mix(grey,grey*vec3(.92,.754,.711),uWarm);
     grey=mix(grey,nocturne*.91,uNight);
     sky=mix(sky,grey,uOvercast);
     sky=mix(uHaze,sky,smoothstep(-.035,.094,h));
     gl_FragColor=vec4(sky,1.);
     #include <colorspace_fragment>
    }
`}));
  dome.frustumCulled=false;dome.renderOrder=30;this.scene.add(dome);this.dome=dome;this.light(0)
 }
 surfaces(){
  const T=THREE,m=new T.MeshPhongMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide,specular:0x161818,shininess:29});
  // Coordinates are metric. Project each diffuse map onto the dominant face plane.
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,this.uniforms);
   shader.vertexShader=`attribute vec4 finish;attribute float coat;varying vec4 vFinish;varying float vCoat;varying vec3 pointENU;
    `+shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
    vFinish=finish;vCoat=coat;
    vec4 absolutePoint=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      absolutePoint=instanceMatrix*absolutePoint;
    #endif
    pointENU=(modelMatrix*absolutePoint).xyz;`);
   shader.fragmentShader=`varying vec4 vFinish;varying float vCoat;varying vec3 pointENU;
    uniform sampler2D uGardenView;uniform float uPaneAmount;
    uniform vec3 uPaneOrigin,uPaneAxis;uniform vec4 uPaneGate;
    ${CampusFinishes.declarations}
    uniform vec4 uCrest,uEntry,uTower;
    vec2 relAt(vec3 point,vec4 f){
      vec2 d=vec2(point.x,-point.z)-f.xy;
      return vec2(dot(d,f.zw),dot(d,vec2(-f.w,f.z)));
    }
    float sqrMC(float x){return x*x;}
    uniform sampler2D uSky,uDusk,uLampMap;uniform float uNight,uWarm,uSpin,uOvercast,uLights,uOccupancy;
    `+shader.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
     ${CampusFinishes.normal}
     if(vCoat>8.5&&vCoat<10.5){
       // Wood follows the N wall frame. Suppress sub-pixel streaks at grazing angles.
       vec2 board=vec2(dot(pointENU.xz,uPaneAxis.xz),dot(pointENU.xz,vec2(-uPaneAxis.z,uPaneAxis.x)));
       if(aa.y<.6)board=vec2(board.x+board.y,pointENU.y);
       if(vCoat<9.5){
         float p=board.y*187.+2.35*sin(board.x*2.42+board.y*13.)+.57*cos(board.x*5.1-board.y*9.);
         float w=1.-smoothstep(1.,5.,fwidth(p));
         float grain=(.083*sin(p)+.04*cos(p*1.97+sin(p*.29))+.055*sin(p*.437));
         diffuseColor.rgb*=vec3(1.)+grain*w+(.11*glazeValue(vec3(floor(board*vec2(4.,52.)),7.))-.049)*w;
       }else{
         vec2 st=siteUV*224.;
         float g=glazeValue(vec3(floor(st),9.));
         float m=1.-smoothstep(.46,3.6,length(fwidth(st)));
         float vein=glazeValue(vec3(floor(siteUV*58.),4.));
         diffuseColor.rgb*=1.+m*(g-.5)*.47+(.12*vein-.061)*(1.-smoothstep(4.,18.,length(vViewPosition)));
       }
     }
     if(vCoat>2.5&&vCoat<3.5){
       float tint=clamp(.5+.5*sin(pointENU.x*11.32+pointENU.z*4.733+pointENU.y*3.19),0.,1.);
       diffuseColor.rgb*=.8+.33*tint;
     }`).replace('#include <lights_phong_fragment>',CampusFinishes.light).replace('#include <opaque_fragment>',`
     if(vCoat>10.5&&vCoat<12.5){
       // Broom finish, aggregate and a modest variation from slab to slab.
       vec2 slab=siteUV*vec2(1.7,1.62);
       float n=glazeValue(vec3(floor(slab*57.),9.1))-.5;
       float vein=glazeValue(vec3(floor(slab*7.),5.3))-.5;
       float speck=1.-smoothstep(.45,2.1,length(fwidth(slab*57.)));
       float pores=.12*vein*(1.-smoothstep(.56,2.2,length(fwidth(slab*7.))))+.28*n*speck;
       outgoingLight*=1.+pores*(vCoat<11.5?1.:.76);
       if(vCoat>11.5)outgoingLight*=.79+.06*sin(pointENU.x*3.1-pointENU.z);
     }
     if((vCoat>.5&&vCoat<1.5)||(vCoat>4.5&&vCoat<8.5)){
       vec3 vEye=normalize(pointENU-cameraPosition);vec3 ray=reflect(vEye,Nworld);
       float fresnel=pow(clamp(1.-abs(dot(Nworld,vEye)),0.,1.),3.);
       vec3 tSky=texture2D(uSky,vec2(atan(ray.z,ray.x)*.159154943+.5+uSpin,asin(clamp(ray.y,-1.,1.))*.318309886+.5)).rgb;
       tSky=mix(tSky,vec3(.48,.5,.546)+dot(tSky,vec3(.22,.685,.095))*vec3(.38,.363,.33),uOvercast);
       tSky=mix(tSky,vec3(.43,.25,.187)+.30*tSky,uWarm*.61);
       tSky*=mix(vec3(.84,.94,.97),vec3(.85,.68,.53),uWarm)*mix(1.,.135,uNight);
       vec3 lower=vec3(.065,.131,.122)*mix(1.,.23,uNight);
       tSky=mix(lower,tSky,smoothstep(-.08,.27,ray.y));
       float w=mix(.113,.52,fresnel);
       outgoingLight=mix(outgoingLight,tSky,w);
       if(vCoat>4.5&&uPaneAmount>.01){
         vec3 shift=pointENU-uPaneOrigin;
         vec2 xy=vec2(dot(shift,uPaneAxis),shift.y);
         vec2 uv=vec2(.5)+xy*vec2(-1.,1.)*uPaneGate.xy;
         vec2 phase=xy*uPaneGate.zw*6.2831853;
         float bow=(vCoat>6.5&&vCoat<7.5?-.57:.58+.077*(vCoat-5.));
         vec2 deflect=sin(phase)*(vec2(1.)-cos(phase.yx))*bow;
         uv+=deflect*vec2(.0028,.0098);
         vec3 outside=texture2D(uGardenView,clamp(uv,.001,.999)).rgb;
         vec3 transmission=mix(vec3(.005,.013,.024),vec3(.006,.012,.018),uNight);
         float through=mix(.89+.11*uNight,.31,uOvercast);
         vec3 silver=(outside*vec3(.30,.526,.596)+transmission)*through;
         float blend=.845+.079*fresnel+.012*(vCoat-6.)+.099*uOvercast;
         outgoingLight=mix(outgoingLight,silver,uPaneAmount*blend);
       }
       vec2 entry=relAt(pointENU,uEntry);
       bool libraryGlass=abs(entry.y)<3.6&&abs(entry.x)<31.&&pointENU.y<21.;
       vec2 bay=libraryGlass?vec2((entry.x+1.61)/4.41,(pointENU.y-.79)/3.92):siteUV/vec2(3.34,3.56);
       float lit=glazeValue(vec3(floor(bay),floor(dot(pointENU.xz,Nworld.xz)*.39)));
       float on=smoothstep(.92-.376*uOccupancy,1.01-.376*uOccupancy,lit);
       if(libraryGlass){
        float ribbon=1.-smoothstep(.11,.19,abs(fract(bay.y)-.59));
        on*=.21+.38*ribbon;
       }
       if(aa.y<.25&&uLights>.01){
        vec2 pane=abs(fract(bay)-.5);
        float trim=1.-smoothstep(.448,.497,max(pane.y,pane.x));
        vec3 tint=mix(vec3(.55,.288,.098),vec3(.236,.32,.401),smoothstep(.78,.98,lit));
        outgoingLight+=tint*on*uLights*(.24+.61*trim)*(.88+.12*cos(bay.x*25.));
       }
     }else if(vCoat>1.5&&vCoat<2.5){
       outgoingLight+=diffuseColor.rgb*(.25+1.60*uLights);
     }else if(vCoat>3.5&&vCoat<4.5){
       vec2 st=vec2(dot(pointENU.xz,vec2(.8632,-.5049))*7.55,pointENU.y*8.71);
       st.x+=floor(st.y)*.5;
       float f=length(fract(st)-.5);
       float dotHole=1.-smoothstep(.194,.275,f);
       outgoingLight*=1.-mix(.85*dotHole,.159,smoothstep(11.,36.,length(vViewPosition)));
     }
     if(uLights>.01&&pointENU.y<40.&&length(vViewPosition)<202.){
       vec2 atSign=relAt(pointENU,uCrest);
       vec2 portico=relAt(pointENU,uEntry);
       vec2 tower=relAt(pointENU,uTower);
       float h=pointENU.y;
       // Pools beneath the existing nine luminaire arms over the crest.
       float wash=0.;
       if(abs(atSign.x)<12.&&abs(atSign.y)<11.&&h<12.5){
        float dy=clamp(11.92-h,.01,12.);
        float edge=1.-smoothstep(5.89,6.67+dy*.325,abs(atSign.x));
        float rib=cos((atSign.x+5.91)*4.3006);
        float arc=.71+.29*rib*exp(-dy*.307);
        wash+=edge*(.45+1.55*exp(-dy*.213))*arc*exp(-sqrMC((atSign.y+.23)/(.43+.027*dy)));
        wash+=.26*edge*exp(-sqrMC((atSign.y+1.62)/3.12))*exp(-max(0.,h-1.4)*.69);
       }
       if(abs(portico.x)<23.&&abs(portico.y)<15.&&h<8.8){
        float reach=1.-smoothstep(15.,20.,abs(portico.x));
        float bulbs=.62+.38*cos(portico.x*1.4+.2);
        wash+=reach*(.175+.485*bulbs)*exp(-sqrMC((portico.y+1.13)/(3.82-.235*h)))*exp(-max(h-7.,0.)*4.);
       }
       if(abs(tower.x)<9.&&tower.y<1.&&tower.y> -12.&&h<7.){
        wash+=.63*exp(-sqrMC(tower.x/5.73)-sqrMC((tower.y+.36)/1.296)-sqrMC((h-2.71)/2.15));
        wash+=.18*exp(-sqrMC(tower.x/7.41)-sqrMC((tower.y+1.)/4.22)-sqrMC(h/1.35));
       }
       outgoingLight+=diffuseColor.rgb*vec3(1.,.795,.492)*wash*uLights;
       vec2 uvPool=vec2(pointENU.x,-pointENU.z)/1024.+.5;
       vec4 field=texture2D(uLampMap,uvPool);
       float z=pointENU.y-(field.g*63.75-20.);
       float proximity=smoothstep(-1.05,-.15,z)*(1.-smoothstep(.1,1.3,z/max(.75,field.b*12.75)));
       float strength=field.r*proximity*uLights*(1.-smoothstep(138.,198.,length(vViewPosition)))*(.243+.757*max(Nworld.y,0.));
       outgoingLight+=diffuseColor.rgb*vec3(1.28,.785,.311)*strength;
     }
     #include <opaque_fragment>`)
  };
  return m
 }
 palette(){
  return Object.entries(this.meta.colors).map(([name,[hex,r,m,glow]])=>{
   const road=/^rdCast/.test(name),stone=name==='rdKerb'||name==='rdCold';
   const base=road?BAG.surfaces.asphalt:stone?BAG.surfaces.concrete:null;
   let c=new THREE.Color(name==='nAntiSlip'?'#D2A044':'#'+hex),a=base?[base[0],road?2.38:3.12,road?.32:.41]:BAG.surfaces[name],tile=a?[BAG.tiles.indexOf(a[0]),a[1],Number(name==='nSpeck'),a[2]]:[-1,1,0,0];
   const coat=name==='nAntiSlip'||/^rd(Yellow|Ivory)$/.test(name)?12:road||stone?11:/^kc(Oak|Teak)/.test(name)?9:/^kc(Stone|Edge|Lip|Slate|Bowl|Tile|Grate)/.test(name)?10:/^glassN[0-3]$/.test(name)?5+Number(name.slice(-1)):glow>0?2:/^(glass|greenGlass|skyglass|deep$|lagoon$|aqua2|mint$|smoke$|curtain$|hotel$|terminal$|seaglass$|mcDoor$|mcGlazed$|kcPanel$|kcShellD$)/.test(name)?1:
    /^(pine|foliage|olive|fresh|leaf|lime$|palm|conegreen|hill|kcLeaf|kcVine|kcTurf)/.test(name)?3:/^(metalrose|oxide|corten)$/.test(name)?4:0;
   const leaves={leafSpray:[255,255,253],leafShade:[168,197,175],leafBright:[255,247,209]};
   return [leaves[name]||[c.r,c.g,c.b].map(n=>Math.round(n*255)),tile,VenueRenderer.coats[name]??coat]
  })
 }
 mesh(buffer,start,it,palette,lean){
  const [name,off,nv,nt,ni,detail,collection,sprays]=it,m=start+off,T=THREE;
  if(/^Pedestrian 0[0-9]$/.test(name))return;
  const Index=this.meta.version>=3?Uint16Array:Uint8Array,stride=palette.length;
  const coords=new Int32Array(buffer,m,nv*3),tri=new Uint32Array(buffer,m+nv*12,nt*3),
   copies=new Float32Array(buffer,m+nv*12+nt*12,ni*7),mat=new Index(buffer,m+nv*12+nt*12+ni*28,nt);
  this.day.fixtures(name,copies);
  const used=new Int32Array(nv).fill(-1),extra=new Map(),remap=[],ta=new Uint32Array(nt*3);
  for(let j=0,i=0;j<nt;j++){
   let code=mat[j];
   for(let k=0;k<3;k++,i++){
    const l=tri[i];
    if(used[l]===-1)used[l]=code;
    if(used[l]===code){ta[i]=l;continue}
    let id=l*stride+code,t=extra.get(id);
    if(t===undefined){t=nv+remap.length;extra.set(id,t);remap.push(id)}
    ta[i]=t
   }
  }
  const n=nv+remap.length,geo=new T.BufferGeometry(),xyz=new Float32Array(n*3),colour=new Uint8Array(n*3),finish=new Float32Array(n*4),coat=new Uint8Array(n);
  for(let i=0;i<n;i++){
   let old=i<nv?i:Math.floor(remap[i-nv]/stride),m=i<nv?Math.max(0,used[i]):remap[i-nv]%stride;
   const p=palette[m];
   for(let j=0;j<3;j++){xyz[i*3+j]=coords[old*3+j]*.001;colour[i*3+j]=p[0][j]}
   finish.set(p[1],i*4);coat[i]=p[2]
  }
  geo.setAttribute('position',new T.BufferAttribute(xyz,3));geo.setAttribute('color',new T.BufferAttribute(colour,3,true));
  geo.setAttribute('finish',new T.BufferAttribute(finish,4));geo.setAttribute('coat',new T.BufferAttribute(coat,1));
  geo.setIndex(new T.BufferAttribute(n<65535?new Uint16Array(ta):ta,1));geo.computeVertexNormals();geo.computeBoundingSphere();
  const laminated=name==='N | Laminated service balustrade';
  const material=laminated?new T.MeshPhongMaterial({color:0xbad8d5,transparent:true,opacity:.15,side:T.DoubleSide,depthWrite:false,specular:0xeeeeee,shininess:88}):sprays?this.foliage:this.material;
  if(sprays){
   const uv=new Uint16Array(buffer,(m+nv*12+nt*(12+Index.BYTES_PER_ELEMENT)+ni*28+3)&~3,nv*2),coords=new Uint16Array(n*2);
   coords.set(uv);
   for(let i=nv;i<n;i++){const j=Math.floor(remap[i-nv]/stride);coords[2*i]=uv[2*j];coords[2*i+1]=uv[2*j+1]}
   geo.setAttribute('uv',new T.BufferAttribute(coords,2,true))
  }
  const mount=(obj)=>{
   obj.name=name;obj.userData.sector=collection;obj.castShadow=!laminated&&!/terrain|Lane markings|Road markings|Aerial context|Taipa streets/i.test(name);
   obj.receiveShadow=true;this.root.add(obj);
   obj.updateMatrix();obj.matrixAutoUpdate=false;
   if(obj.isInstancedMesh)obj.computeBoundingSphere();
   if(this.pond.attach(obj))return;
   if(this.venues.attach(obj)){this.visibility.register(obj);return}
   this.visibility.register(obj);
   let b=obj.boundingSphere||geo.boundingSphere,keep=/^Forest sprays/.test(name)?415:detail?148:/^Banyan|^Crown |^Broadleaf|^Hill tree/.test(name)?410:/^Clipped|^Hedge shoots|Garden plant|^Shrub|^Pebble/.test(name)?155:0;
   if(keep&&b.radius<190)this.details.push({obj,x:b.center.x,y:b.center.y,r:b.radius+keep,detail})
  };
  if(!ni){mount(new T.Mesh(geo,material));return}
  const groups=new Map();
  for(let i=0;i<ni;i++){
   let k=ni<18?0:Math.floor(copies[i*7]/112)*65536+Math.floor(copies[i*7+1]/112);
   if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i)
  }
  const matrix=new T.Matrix4(),sc=new T.Vector3(),euler=new T.Euler();
  for(const rows of groups.values()){
   const obj=new T.InstancedMesh(geo,material,rows.length);
   for(let j=0;j<rows.length;j++){
    const i=rows[j]*7,tilt=lean&&lean[rows[j]];
    // Blender XYZ, local scale first. The road grade also tips parked vehicles.
    if(tilt)matrix.makeRotationFromEuler(euler.set(tilt[0],tilt[1],copies[i+3],'ZYX'));
    else matrix.makeRotationZ(copies[i+3]);
    matrix.scale(sc.fromArray(copies,i+4));matrix.setPosition(copies[i],copies[i+1],copies[i+2]);obj.setMatrixAt(j,matrix)
   }
   mount(obj)
  }
 }
 async populate(data,progress){
  const palette=this.palette(),records=data.meta.meshes;
  let start=performance.now();
  for(let i=0;i<records.length;i++){
   this.mesh(data.buffer,data.offset,records[i],palette,data.meta.lean?.[i]);
   if(performance.now()-start>52){
    progress(25+53*i/records.length,'组装楼座、绿化与地面细节');
    await new Promise(ok=>setTimeout(ok,0));start=performance.now()
   }
  }
  this.day.bake();this.root.updateMatrixWorld(true);
  progress(81,'校准光影与视角');
 }
 light(index){
  this.daylight(CampusDay.presets[index],index===3,index,true)
 }
 daylight(minute,cloud,phase,force=false){
  this.day.set(minute,cloud,phase,force)
 }
 updateShadows(){
  const n=this.fly?505:112,focus=this.focus;
  if(this.lastSpot.distanceToSquared(focus)<(this.fly?46:22)**2)return;
  this.lastSpot.copy(focus);let c=this.sun.shadow.camera;
  c.left=c.bottom=-n;c.right=c.top=n;c.updateProjectionMatrix();
  this.sun.shadow.bias=this.fly?-.000145:-.000075;this.sun.shadow.normalBias=this.fly?.21:.066;
  this.sun.target.position.copy(focus);this.sun.target.updateMatrixWorld();this.sun.position.copy(focus).add(this.sunVec);
  this.renderer.shadowMap.needsUpdate=true
 }
 // The first-person rig supplies a complete camera pose. The renderer only
 // manages model detail, lighting and the GPU passes for that pose.
 frame(x,y,fly,extent){
  if(this.fly!==fly){
   this.fly=fly;
    this.daylight(this.day.time,this.day.cloud,this.lightIndex,true);
  }
  this.day.halos.visible=this.uniforms.uLights.value>.01&&!fly;
  this.day.halos.material.uniforms.display.value=this.canvas.height;
  this.uniforms.uWind.value=this.gentleWind.matches?0:S.age;
  this.focus.set(x,fly?2:6,-y);
  // Open doors and their interiors share the same frustum on both sides.
  this.venues.setLevel(fly?null:this.level);
  for(const d of this.details){
   d.obj.visible=fly?(extent<315||!d.detail||d.r>170):((d.x-x)**2+(d.y-y)**2<d.r*d.r);
  }
  this.dome.position.copy(this.camera.position);
  this.updateShadows();this.present();
 }
}
