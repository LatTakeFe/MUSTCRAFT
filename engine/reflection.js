/* N's reading room. A single physical opening, 44 × 10 panes.
   Project the front half-space through the opening, as seen by a reflected
   observer. The near plane clips the back building without a fragment discard.
   Cached views remain valid when only the viewing direction changes. */
class ReadingRoomGlass {
 constructor(engine,q){
  const T=THREE,[x,y,z]=q.center,cs=Math.cos(q.azimuth),sn=Math.sin(q.azimuth);
  this.view=engine;this.enabled=true;this.normal=new T.Vector3(sn,0,cs);
  this.origin=new T.Vector3(x,z,-y);this.up=new T.Vector3(0,1,0);this.axis=new T.Vector3(cs,0,-sn);
  this.w=q.width+1.55;this.h=q.height+.92;this.camera=new T.PerspectiveCamera();
  this.camera.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(this.axis.clone().negate(),this.up,this.normal.clone().negate()));
  this.delta=new T.Vector3();this.clip=new T.Frustum();this.proj=new T.Matrix4();
  this.bounds=new T.Box3();this.corners=[];
  for(let a of [-1,1])for(let b of [-1,1]){
   const v=this.origin.clone().addScaledVector(this.axis,this.w*.5*a).addScaledVector(this.up,this.h*.5*b);
   this.corners.push(v);this.bounds.expandByPoint(v)
  }
  this.past=new T.Vector3(Infinity,Infinity,Infinity);this.passes=0;this.time=-1e3;
  this.u={uGardenView:{value:null},uPaneAmount:{value:0},uPaneOrigin:{value:this.origin},uPaneAxis:{value:this.axis},uPaneGate:{value:new T.Vector4(1/this.w,1/this.h,44/q.width,10/q.height)}};
  Object.assign(engine.uniforms,this.u)
 }
 refresh(){
  const e=this.view,r=e.renderer,eye=e.camera,u=this.u,T=THREE,d=this.delta.subVectors(eye.position,this.origin),away=d.dot(this.normal),sq=d.lengthSq();
  u.uPaneAmount.value=0;
  if(!this.enabled||!eye.isPerspectiveCamera||away<=.42||sq>230*230)return;
  eye.updateMatrixWorld(true);
  this.clip.setFromProjectionMatrix(this.proj.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
  if(!this.clip.intersectsBox(this.bounds)||this.clip.planes.some(p=>this.corners.every(k=>p.distanceToPoint(k)<0)))return;
  const amount=1-T.MathUtils.smoothstep(Math.sqrt(sq),146,230);
  const now=performance.now(),tight=e.scale>=.73;
  const w=e.mobile?480:tight?1120:720,h=Math.round(w*this.h/this.w);
  const modes=e.day.version*2+Number(e.fly);
  const err=this.past.distanceToSquared(eye.position);
  if(this.buffer&&this.buffer.width===w&&this.mode===modes&&(err<.000001||(err<.09&&now-this.time<(e.mobile||!tight?68:31)))){
   u.uPaneAmount.value=amount;return
  }
  if(!this.buffer){
   const type=r.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
   this.buffer=new T.WebGLRenderTarget(w,h,{type,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,stencilBuffer:false});
   this.buffer.texture.name='N | field and approach'
  }else if(this.buffer.width!==w)this.buffer.setSize(w,h);
  const c=this.camera,L=d.dot(this.axis),V=d.y;
  c.position.copy(eye.position).addScaledVector(this.normal,-2*away);
  c.near=away+.129;c.far=2850;c.updateMatrixWorld(true);
  const k=c.near/away;
  c.projectionMatrix.makePerspective((L-this.w*.5)*k,(L+this.w*.5)*k,(this.h*.5-V)*k,(-this.h*.5-V)*k,c.near,c.far);
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  const before=r.getRenderTarget();
  // No framebuffer feedback, including programs shared with the backdrop.
  u.uGardenView.value=null;
  try{
   e.dome.position.copy(c.position);r.setRenderTarget(this.buffer);e.visibility.render(r,e.scene,c);
  }finally{
   r.setRenderTarget(before);e.dome.position.copy(eye.position)
  }
  u.uGardenView.value=this.buffer.texture;u.uPaneAmount.value=amount;
  this.past.copy(eye.position);this.time=now;this.mode=modes;this.passes++
 }
}
