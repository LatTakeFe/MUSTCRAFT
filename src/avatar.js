'use strict';
/* A student built from tapered profiles and joint chains. Forward is local +Z.
   Re-use the same rig in the wardrobe, third person and the camera. */
const STYLE=[
 ['hair','发型',['高马尾','短发','双丸子','齐肩发']],
 ['hue','发色',['#282334','#613c35','#b67848','#3f4d65','#855072']],
 ['face','脸型',['圆脸','椭圆','窄脸']],
 ['eye','瞳色',['#684327','#2d6874','#495488','#38292a','#45744d']],
 ['tone','肤色',['#ffe4ce','#f8c9a5','#dda07b','#b67351','#884c38']],
 ['glasses','眼镜',['不戴','深色圆框','金属细框']],
 ['shirt','上衣',['#fffcf2','#9edbeb','#f99579','#9dcfa9','#243e65','#d4b7ea']],
 ['bag','背包',['#ffad22','#277e8e','#db6455','#768d54','#53527d','#d0bb98']]
];
function styleValue(q,key){const ar=STYLE.find(s=>s[0]===key)[2];return ar[q[key]]??ar[0]}
function loft(rows,n=20){
 const pos=[],uv=[],tri=[];
 for(let i=0;i<rows.length;i++){
  const [h,rx,rz,z=0,x=0]=rows[i];
  for(let j=0;j<n;j++){
   const a=TAU*j/n;
   pos.push(x+Math.sin(a)*rx,h,z+Math.cos(a)*rz);uv.push(j/n,i/(rows.length-1));
   if(i>0){let k=i*n+j,l=i*n+(j+1)%n;tri.push(k-n,l-n,l,k-n,l,k)}
  }
 }
 const k=(rows.length-1)*n;
 for(let j=1;j<n-1;j++)tri.push(0,j+1,j,k,k+j,k+j+1);
 let g=new T.BufferGeometry();g.setIndex(tri);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g
}
function rounded(w,h,d,r){
 const s=new T.Shape(),x=-w/2,y=-h/2,a=w/2,b=h/2;
 r=Math.min(r,w*.49,h*.49,d*.48);
 s.moveTo(x+r,y);s.lineTo(a-r,y);s.quadraticCurveTo(a,y,a,y+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(x+r,b);s.quadraticCurveTo(x,b,x,b-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
 const g=new T.ExtrudeGeometry(s,{steps:1,depth:d-2*r,bevelThickness:r,bevelSize:.6*r,bevelSegments:3,curveSegments:4});g.center();return g
}
class Student{
 constructor(q){
  this.root=new T.Group();this.root.name='MUSTCRAFT | Student';this.cfg={...q};this.parts=[];
  const skin=styleValue(q,'tone'),cloth=styleValue(q,'shirt'),hair=styleValue(q,'hue'),bag=styleValue(q,'bag'),iris=styleValue(q,'eye');
  const ink='#222839',navy='#193964',denim='#3d6289',leather='#804627',gold='#ffd15d',ivory='#fdf8e8',shoe='#f7f4dc';
  const clothEdge=q.shirt===4?'#fbcc54':navy;
  const mats=new Map(),sphere=new T.SphereGeometry(1,20,14);
  const mat=c=>{if(c.isMaterial)return c;const key=c.isColor?c.getHexString():c;
   if(!mats.has(key))mats.set(key,new T.MeshStandardMaterial({color:c,roughness:.81,metalness:.01}));return mats.get(key)};
  const mesh=(p,g,c,x=0,y=0,z=0)=>{const o=addTo(p,new T.Mesh(g,mat(c)),x,y,z);o.receiveShadow=true;return o};
  const ball=(p,c,x,y,z,w,h,d)=>{const o=mesh(p,sphere,c,x,y,z);o.scale.set(w,h,d);return o};
  const box=(p,c,x,y,z,w,h,d,r=.01)=>mesh(p,r?rounded(w,h,d,r):new T.BoxGeometry(w,h,d),c,x,y,z);
  const ring=(p,c,rows,n)=>mesh(p,loft(rows,n),c);
  const curve=(p,c,points,w,div=9)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a))),div,w,7,false),c);
  const patchMat=new T.MeshBasicMaterial({map:crestTexture(),side:T.DoubleSide});
  this.hips=group(this.root,0,.862,0);this.body=group(this.hips,0,.04,0);
  const b=this.body,hip=this.hips;
  this.waist=ring(hip,denim,[[-.072,.137,.091],[-.033,.165,.119],[.05,.154,.115],[.113,.143,.10]]);
  ring(b,cloth,[[-.007,.162,.122],[.022,.168,.124],[.095,.142,.108],[.195,.151,.107],[.28,.172,.118,.007],[.365,.191,.113],[.404,.199,.105],[.439,.13,.082],[.457,.073,.069]],28);
  ring(b,clothEdge,[[.009,.168,.125],[.018,.17,.126]]);
  ring(b,shade(cloth,.86),[[.026,.168,.124],[.036,.165,.123]]);
  ring(b,skin,[[.406,.063,.069],[.52,.059,.059],[.54,.073,.072]]);
  ring(b,clothEdge,[[.428,.126,.091],[.451,.103,.084],[.463,.079,.073]]);
  ring(b,ivory,[[.45,.107,.086],[.455,.101,.084]]);
  mesh(b,new T.CircleGeometry(.033,32),patchMat,-.082,.311,.114).rotation.y=-.34;
  const chest=group(b,0,.24,.144);
  for(const s of [-1,1])curve(b,ink,[[s*.104,.431,-.06],[s*.12,.443,.02],[s*.084,.346,.114],[s*.064,.261,.145]],.0054);
  box(chest,'#334153',0,0,0,.146,.081,.049,.009);box(chest,'#b6bcc0',0,.034,.002,.148,.019,.052,.004);box(chest,ink,.009,.048,.006,.055,.02,.035,.004);
  for(const [r,z,col] of [[.039,.034,'#202231'],[.031,.047,'#747d87'],[.024,.05,'#152232'],[.017,.054,'#254764']]){const o=mesh(chest,new T.CylinderGeometry(r,r,.014,20),col,.012,0,z);o.rotation.x=Math.PI/2}
  ball(chest,'#9deeef',.018,.007,.063,.004,.004,.002);
  for(const s of [-1,1]){
   const leg=group(hip,s*.089,-.009,0),calf=group(leg,0,-.391,.003),foot=group(calf,0,-.37,0);
   ring(leg,denim,[[-.414,.065,.065,.006],[-.357,.07,.076,.004],[-.23,.074,.08],[-.107,.083,.094],[.005,.08,.102],[.04,.072,.09]]);
   ball(leg,denim,0,-.387,.004,.067,.066,.068);
   curve(leg,'#547da3',[[s*.079,-.048,-.025],[s*.077,-.23,-.009],[s*.064,-.362,-.007]],.0034);
   ring(calf,denim,[[-.356,.053,.065],[-.28,.058,.063,-.011],[-.15,.072,.076,-.014],[-.05,.065,.064],[.017,.065,.067]]);
   ring(calf,'#698eac',[[-.34,.055,.07],[-.301,.059,.071]]);
   ball(foot,ivory,0,.016,.004,.047,.053,.045);ball(foot,shoe,0,-.029,.049,.069,.056,.133);
   box(foot,'#e3e7e6',0,-.071,.046,.136,.034,.244,.013);
   box(foot,navy,0,-.02,-.058,.104,.042,.032,.007);
   for(let j=0;j<3;j++)box(foot,'#c7cdd6',0,-.001+j*.006,.101-j*.021,.082,.009,.009,.003).rotation.y=-s*.07;
   const arm=group(b,s*.192,.383,0),fore=group(arm,0,-.251,0);arm.rotation.z=s*.095;
   ball(arm,cloth,0,-.025,0,.08,.086,.085);
   ring(arm,cloth,[[-.172,.072,.076],[-.065,.081,.081],[.002,.075,.073],[.038,.058,.056]]);
   ring(arm,clothEdge,[[-.177,.073,.077],[-.154,.075,.079]]);
   ring(arm,skin,[[-.266,.04,.045],[-.18,.048,.052],[-.135,.052,.054]]);
   ball(arm,skin,0,-.25,0,.042,.045,.045);
   ring(fore,skin,[[-.222,.029,.031],[-.143,.033,.035],[-.066,.041,.044],[-.015,.041,.044],[.001,.039,.042]]);
   ball(fore,skin,0,-.254,.006,.035,.063,.041);ball(fore,skin,-s*.014,-.243,.037,.018,.033,.017).rotation.x=-.49;
   if(s<0){ring(fore,'#2b3b4e',[[-.207,.036,.038],[-.179,.035,.039]]);box(fore,'#678ca2',s*.031,-.192,0,.013,.037,.035,.004)}
   this.parts.push({s,leg,calf,foot,arm,fore});
   curve(b,shade(bag,.72),[[s*.144,.098,-.162],[s*.172,.07,-.024],[s*.152,.21,.073],[s*.143,.394,.075],[s*.14,.44,-.013],[s*.129,.386,-.138]],.023,21);
   box(b,leather,s*.15,.26,.081,.036,.053,.02,.006).rotation.z=s*.08
  }
  const pack=this.pack=group(b,0,.226,-.184);
  box(pack,shade(bag,.68),0,0,.021,.324,.386,.123,.045);
  box(pack,bag,0,.006,-.021,.31,.379,.145,.049);
  box(pack,shade(bag,.75),0,-.06,-.104,.284,.177,.07,.023);
  box(pack,bag,0,-.052,-.118,.283,.153,.056,.02);
  box(pack,shade(bag,1.13),0,.094,-.099,.325,.14,.06,.021).rotation.x=-.09;
  curve(pack,leather,[[-.064,.188,-.012],[-.046,.233,-.02],[.046,.233,-.02],[.064,.188,-.012]],.011);
  for(let s of [-1,1]){
   box(pack,leather,s*.094,.034,-.139,.024,.146,.014,.004);
   box(pack,gold,s*.094,.024,-.149,.034,.03,.014,.004);
   box(pack,leather,s*.094,.025,-.158,.019,.016,.008,.003);
   box(pack,shade(bag,.76),s*.154,-.087,-.018,.05,.141,.113,.02)
  }
  box(pack,leather,0,-.085,-.15,.091,.041,.009,.004);
  box(pack,'#ffe0a1',0,-.084,-.157,.06,.01,.006,.002);
  const charm=this.charm=group(pack,-.124,.03,-.159);
  curve(charm,ivory,[[0,0,0],[.009,-.026,0],[.007,-.045,-.006]],.0021);
  const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute([-.036,-.077,0,.038,-.038,0,-.01,-.083,-.018,-.01,-.083,-.018,.038,-.038,0,.023,-.115,-.01],3));pg.computeVertexNormals();mesh(charm,pg,new T.MeshBasicMaterial({color:0xfffbdf,side:T.DoubleSide}));
  const head=this.head=group(b,0,.603,.008);head.scale.set([1.07,1,.945][q.face]||1,[.96,1,1.035][q.face]||1,1);
  ring(head,skin,[[-.149,.027,.039,.043],[-.138,.067,.075,.028],[-.103,.105,.099,.015],[-.055,.135,.124,.008],[.014,.141,.133],[.078,.136,.13],[.13,.098,.089],[.153,.05,.044],[.164,.012,.012]],36);
  this.eyes=[];
  for(let s of [-1,1]){
   ball(head,skin,s*.138,-.033,-.001,.026,.042,.024);ball(head,shade(skin,.76),s*.151,-.031,.014,.009,.023,.01);
   ball(head,'#ffdb75',s*.146,-.068,.005,.008,.011,.008);
   const eye=group(head,s*.056,-.026,.125);eye.rotation.y=s*.34;this.eyes.push(eye);
   ball(eye,'#fffaf0',0,0,0,.033,.021,.008);
   ball(eye,ink,0,.001,.005,.018,.024,.006);
   ball(eye,iris,0,-.001,.009,.015,.018,.004);
   ball(eye,'#241929',0,.005,.011,.01,.014,.003);
   ball(eye,'#ffffff',-.005,.01,.014,.005,.006,.0029);
   ball(eye,'#ffebba',.006,-.01,.014,.003,.003,.002);
   curve(eye,ink,[[-s*.03,.009,.002],[0,.022,.007],[s*.025,.015,.005],[s*.037,.021,.004]],.0036);
   curve(head,hair,[[s*.022,.022,.132],[s*.056,.031,.126],[s*.089,.025,.105]],.0041);
   ball(head,'#ed977f',s*.085,-.057,.102,.025,.007,.004).rotation.y=s*.53;
   if(q.glasses){const frame=q.glasses===2?'#ab8252':'#34333c';const m=mesh(head,new T.TorusGeometry(.048,.0032,8,36),frame,s*.055,-.029,.149);m.scale.y=.88;m.rotation.y=s*.12;
    curve(head,frame,[[s*.101,-.02,.144],[s*.137,-.005,.069],[s*.149,-.003,0]],.0028);
    curve(head,frame,[[s*.008,-.021,.155],[0,-.018,.159],[-s*.008,-.021,.155]],.0024)}
  }
  ball(head,shade(skin,.92),0,-.058,.134,.009,.009,.009);
  curve(head,'#a3514a',[[-.023,-.089,.124],[0,-.095,.125],[.023,-.089,.124]],.0028);
  // Back cap and a swept hairline with tapered, curved side locks.
  ball(head,hair,0,.028,-.046,.159,.165,.139);
  ball(head,hair,0,.089,-.011,.159,.112,.158);
  const strand=(p,c,pts,w)=>{
   const curve=new T.CatmullRomCurve3(pts.map(t=>new T.Vector3(...t))),g=new T.TubeGeometry(curve,13,w,9,false),a=g.attributes.position,pt=new T.Vector3(),v=new T.Vector3();
   for(let j=0;j<=13;j++){const t=j/13;curve.getPointAt(t,pt);const f=Math.max(.046,Math.pow(1-t,.65)*(1+.6*Math.sin(t*PI)));for(let k=0;k<=9;k++){const i=j*10+k;v.fromBufferAttribute(a,i).sub(pt).multiplyScalar(f).add(pt);a.setXYZ(i,v.x,v.y,v.z)}}g.computeVertexNormals();return mesh(p,g,c)
  };
  for(let s of [-1,1]){
   for(let j=0;j<5;j++){
    const a=j/4;
    strand(head,j%2===0?hair:shade(hair,1.19),[[.01*s,.16,.006-a*.07],[s*(.071+.065*a),.124,.11-.105*a],[s*(.123+.033*a),.053,.086-.137*a],[s*(.114+.05*a),q.hair===1?-.035-a*.039:-.122-.025*a,.083-.135*a]],.031+.012*a)
   }
   if(q.hair===2){ball(head,hair,s*.135,.125,-.09,.089,.088,.092);ball(head,bag,s*.111,.11,-.075,.056,.071,.066)}
   if(q.hair===3){for(let j=0;j<5;j++)strand(head,shade(hair,.85+j*.09),[[s*.08,.108,-.07],[s*.14,.022,-.077+j*.022],[s*.138,-.128,-.102+j*.022],[s*(.16-.011*j),-.265+.012*j,-.126+j*.024]],.053)}
  }
  for(let j=0;j<5;j++){
   const x=(j-2)*.036;
   strand(head,shade(hair,1+(j%2)*.16),[[.028,.161,.062],[x*.53,.121,.119],[x-.029,.077,.132-.014*Math.abs(j-2)],[x-.041,.013+.012*Math.abs(j-2)+.013*(j%2),.135-.01*Math.abs(j-2)]],.029)
  }
  if(q.hair===0){
   this.tail=group(head,0,.116,-.157);ball(this.tail,bag,0,.002,-.011,.066,.055,.033);
   for(let j=0;j<7;j++)strand(this.tail,shade(hair,.89+j*.065),[[0,.008,-.021],[(j-3)*.021,.035,-.103],[.013+(j-3)*.02,-.096,-.177-j*.003],[.046+(j-3)*.016,-.228-j*.01,-.179-j*.011],[.001+(j-3)*.021,-.292-j*.011,-.231-j*.005]],.04)
  }
  this.root.traverse(o=>{if(o.isMesh){o.castShadow=false;o.frustumCulled=false}});
  this.pose(0,0,0,true,0,0)
 }
 pose(phase,speed,run,ground,vz,time,balancing=false){
  const gait=clamp(speed,0,1),swing=Math.sin(phase),bounce=ground?(1-Math.cos(2*phase))*.014*gait:0;
  this.hips.position.y=.862+bounce;
  this.hips.rotation.y=swing*gait*.09;this.body.rotation.y=-swing*gait*.19;
  this.body.rotation.x=ground?.036+gait*(.055+.109*run):.15;
  this.head.rotation.x=-this.body.rotation.x*.62+.013*Math.sin(time*1.4);
  this.head.rotation.y=ground?gait*swing*.046:.04;
  this.pack.rotation.x=gait*(.035+.064*run)*Math.cos(phase*2);
  this.charm.rotation.z=.25*Math.sin(time*3)+swing*gait*.67;
  if(this.tail){this.tail.rotation.x=.04+Math.cos(phase*2)*gait*.25+(!ground?.36:0);this.tail.rotation.z=.22*Math.sin(time*2.34)+swing*gait*.27}
  for(let eye of this.eyes)eye.scale.y=(time%4.7>4.57)?.105:1;
  for(let o of this.parts){
   const {s,leg,calf,foot,arm,fore}=o;
   const stride=swing*s,knee=Math.max(0,-s*Math.cos(phase));
   // Narrow the stance and open the arms slightly on top of a rail.
   leg.rotation.z=balancing?-s*.025:0;foot.rotation.z=-leg.rotation.z;
   leg.rotation.x=ground?(-.042-stride*(.49+.26*run)*gait-.09*gait):s<0?-.84:-.1;
   calf.rotation.x=ground?.085+.055*gait+knee*knee*(.61+.61*run)*gait:s<0?1.03:.87;
   foot.rotation.x=ground?-leg.rotation.x*.37-calf.rotation.x*.4:.22;
   arm.rotation.x=ground?(.07+stride*(.39+.43*run)*gait+.13*gait):-.55+s*.66;
   arm.rotation.z=s*(balancing?.53+.13*gait:ground?.105+.04*gait:.46);fore.rotation.x=ground?-.19-gait*(.3+.59*run):-.6;
  }
 }
 perspective(first){
  if(this.first===first)return;
  this.first=first;
  // The eye sits in front of the shoulders. Exclude the rear of the
  // shirt, hair, bag and hip cap from the near view, keeping the limbs.
  this.waist.visible=!first;
  for(const child of this.body.children){
   child.visible=!first||this.parts.some(p=>p.arm===child);
  }
 }
 dispose(){dropGroup(this.root)}
}
class Wardrobe{
 constructor(){
  const canvas=$('model3d');
  this.view=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  this.view.setClearColor(0x000000,0);this.scene=new T.Scene();this.eye=new T.PerspectiveCamera(31,1,.05,30);
  this.scene.add(new T.HemisphereLight(0xfffdf4,0xdceaf8,2.04));
  addTo(this.scene,new T.DirectionalLight(0xffebd2,2.5),4,6,5);
  addTo(this.scene,new T.DirectionalLight(0xffedcf,2.15),-3,3,-2);
  let start=null;
  canvas.onpointerdown=e=>{start=e.clientX;canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(start!==null){this.angle+=(e.clientX-start)*.014;start=e.clientX;this.draw()}};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>start=null;
  $('headshot').onclick=()=>{this.close=!this.close;this.angle=-.16;this.draw()};
  $('saveLook').onclick=()=>{look={...this.q};storeGame.write('look',look);replaceAvatar();closePanel(true);toast('已换上新造型')};
  $('restoreLook').onclick=()=>{this.q={...look};this.angle=-.15;this.build()}
 }
 show(){this.q={...look};this.close=false;this.angle=-.15;this.build()}
 build(){
  this.actor?.dispose();this.actor=new Student(this.q);this.scene.add(this.actor.root);
  $('styleList').replaceChildren();
  for(let [key,label,values]of STYLE){
   const row=document.createElement('div');row.className='option';row.innerHTML='<b>'+label+'</b>';
   const opts=document.createElement('div');row.append(opts);
   values.forEach((v,i)=>{
    const color=v.startsWith('#'),sel=this.q[key]===i;
    let b=button(color?'':v,()=>{this.q[key]=i;this.close=['face','glasses','eye','tone','hue','hair'].includes(key);this.angle=key==='bag'?PI+.32:key==='hair'?-.59:-.17;this.build()},(color?'swatch':'choice')+(sel?' active':''));
    if(color){b.style.background=v;b.setAttribute('aria-label',label+(i+1));if(sel)b.innerHTML=icon('check')}
    b.dataset.option=key;b.dataset.index=i;b.setAttribute('aria-pressed',sel);opts.append(b)
   });$('styleList').append(row)
  }
  this.draw()
 }
 draw(){
  if(!this.actor)return;
  const s=$('studio'),w=s.clientWidth,h=s.clientHeight;
  if(!w||!h)return;
  const r=this.view;r.setPixelRatio(Math.min(2,devicePixelRatio||1));r.setSize(w,h,false);
  this.eye.aspect=w/h;this.eye.updateProjectionMatrix();let y=this.close?1.485:.905,dist=(this.close?1.42:3.73)*Math.max(1,.55/(w/h));
  this.eye.position.set(0,y+.06,dist);this.eye.lookAt(0,y,0);this.actor.root.rotation.y=this.angle;
  this.actor.pose(0,0,0,true,0,1.3);r.render(this.scene,this.eye);
  $('headshot').querySelector('span').textContent=this.close?'全身预览':'面部特写'
 }
}
