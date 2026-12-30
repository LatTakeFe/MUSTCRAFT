'use strict';
/* A student built from tapered profiles and joint chains. Forward is local +Z.
   Re-use the same rig in the wardrobe, third person and the camera. */
const STYLE=[
 ['hair','发型',['高马尾','短发','双丸子','齐肩发','侧分','双辫','短卷','公主切']],
 ['hue','发色',['#282334','#613c35','#b67848','#3f4d65','#855072']],
 ['clip','发饰',['无','星芒夹','双边夹']],
 ['face','脸型',['圆脸','椭圆','窄脸','方圆']],
 ['tone','肤色',['#ffe4ce','#f8c9a5','#dda07b','#b67351','#884c38']],
 ['eyeShape','眼型',['杏眼','圆眼','凤眼','下垂眼']],
 ['spacing','眼距',['自然','偏近','偏宽']],
 ['eye','瞳色',['#684327','#2d6874','#495488','#38292a','#45744d']],
 ['brow','眉型',['弯月','平眉','挑眉','浓眉']],
 ['mouth','嘴型',['浅笑','露齿笑','抿嘴','俏皮']],
 ['detail','脸部细节',['无','雀斑','泪痣','腮红','鼻贴']],
 ['glasses','眼镜',['不戴','深色圆框','金属细框','方框','猫眼框']],
 ['outfit','穿搭',['校徽衫','棒球夹克','针织背心','连帽衫','海风领巾']],
 ['shirt','上衣',['#fffcf2','#9edbeb','#f99579','#9dcfa9','#243e65','#d4b7ea']],
 ['pants','下装',['牛仔裤','运动短裤','工装裤','百褶裙']],
 ['gear','随身物品',['背包相机','耳机','斜挎包','双肩包']],
 ['bag','配件颜色',['#ffad22','#277e8e','#db6455','#768d54','#53527d','#d0bb98']]
];
// Existing eight-option saves retain the original T-shirt, denim and camera.
if(Number.isInteger(look?.hair)&&look.outfit===undefined)look={...look,outfit:0,clip:0,pants:0,gear:0};
look=validLook(look,STYLE);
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
 // Duplicate cap rims so their flat normals do not crease cuffs and collars.
 const k=rows.length*n;
 pos.push(...pos.slice(0,3*n),...pos.slice(-3*n));uv.push(...uv.slice(0,2*n),...uv.slice(-2*n));
 for(let j=1;j<n-1;j++)tri.push(k,k+j+1,k+j,k+n,k+n+j,k+n+j+1);
 let g=new T.BufferGeometry();g.setIndex(tri);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g
}
function rounded(w,h,d,r){
 const s=new T.Shape(),x=-w/2,y=-h/2,a=w/2,b=h/2;
 r=Math.min(r,w*.49,h*.49,d*.48);
 s.moveTo(x+r,y);s.lineTo(a-r,y);s.quadraticCurveTo(a,y,a,y+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(x+r,b);s.quadraticCurveTo(x,b,x,b-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
 const g=new T.ExtrudeGeometry(s,{steps:1,depth:d-2*r,bevelThickness:r,bevelSize:.6*r,bevelSegments:1,curveSegments:2});g.center();return g
}
// Parametric patches keep normals continuous on the painted face, eyes and hair.
function studentPatch(columns,rows,sample){
 const pos=[],colors=[],tri=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
  const [x,y,z,c]=sample(i/columns,j/rows);
  pos.push(x,y,z);if(c)colors.push(c.r,c.g,c.b);
  if(i&&j){const a=pos.length/3-1,b=a-columns-1;tri.push(b-1,b,a,b-1,a,a-1)}
 }
 const g=new T.BufferGeometry();
 g.setIndex(tri);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 if(colors.length)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.computeVertexNormals();return g
}
// Bake local transforms and linear colours once per rigid joint. The eyes,
// pack, charm and ponytail must stay independent for pose() and first person.
function batchStudent(root){
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.76});
 function bake(p){
  const meshes=p.children.filter(o=>o.isMesh&&o.material.isMeshStandardMaterial);
  if(!meshes.length)return;
  const count=meshes.reduce((num,m)=>num+m.geometry.attributes.position.count,0);
  const pos=new Float32Array(count*3),normal=new Float32Array(count*3),colors=new Float32Array(count*3);
  const indices=[],v=new T.Vector3(),n=new T.Matrix3();
  let offset=0;
  for(const m of meshes){
   m.updateMatrix();n.getNormalMatrix(m.matrix);
   const g=m.geometry,{position,normal:norm,color}=g.attributes,c=m.material.color;
   for(let i=0;i<position.count;i++){
    const k=3*(offset+i);
    v.fromBufferAttribute(position,i).applyMatrix4(m.matrix).toArray(pos,k);
    v.fromBufferAttribute(norm,i).applyNormalMatrix(n).toArray(normal,k);
    if(color)v.fromBufferAttribute(color,i).toArray(colors,k);
    else c.toArray(colors,k)
   }
   if(g.index)for(const i of g.index.array)indices.push(i+offset);
   else for(let i=0;i<position.count;i++)indices.push(i+offset);
   offset+=position.count;p.remove(m);
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  for(const [name,data]of [['position',pos],['normal',normal],['color',colors]])g.setAttribute(name,new T.BufferAttribute(data,3));
  const merged=new T.Mesh(g,material);merged.receiveShadow=true;p.add(merged);
 }
 root.traverse(p=>{if(p.isGroup)bake(p)})
}
class Student{
 // Pure looks in stable order. Presentation names live in the wardrobe only.
 static presets=[
  {...STYLE0},
  {...STYLE0,hair:1,hue:1,face:3,tone:2,clip:0,brow:3,eyeShape:2,mouth:1,outfit:1,shirt:4,bag:2,pants:1,gear:1},
  {...STYLE0,hair:2,hue:4,face:0,eyeShape:1,spacing:2,eye:2,mouth:3,detail:1,glasses:2,outfit:3,shirt:5,bag:4,pants:2,gear:2},
  {...STYLE0,hair:3,hue:2,tone:0,clip:2,eyeShape:3,brow:1,eye:4,glasses:1,detail:2,outfit:2,shirt:3,bag:5,gear:0},
  {...STYLE0,hair:4,hue:3,face:2,tone:1,clip:0,eyeShape:2,spacing:1,brow:2,mouth:2,glasses:3,outfit:2,shirt:4,bag:1,pants:0,gear:2},
  {...STYLE0,hair:5,hue:1,face:0,tone:3,clip:2,eyeShape:1,eye:1,mouth:1,detail:3,outfit:1,shirt:2,bag:0,pants:0,gear:1},
  {...STYLE0,hair:6,hue:0,face:3,tone:4,clip:0,eyeShape:3,brow:3,detail:4,mouth:1,outfit:3,shirt:1,bag:3,pants:1,gear:3},
  {...STYLE0,hair:7,hue:0,face:2,tone:0,clip:1,eyeShape:0,brow:1,mouth:3,eye:2,detail:2,glasses:4,outfit:0,shirt:4,bag:4,pants:3,gear:0}
 ];
 constructor(options){
  const q=validLook(options,STYLE);
  this.root=new T.Group();this.root.name='MUSTCRAFT | Student';this.cfg={...q};this.parts=[];
  const skin=styleValue(q,'tone'),cloth=styleValue(q,'shirt'),hair=styleValue(q,'hue'),bag=styleValue(q,'bag'),iris=styleValue(q,'eye');
  const ink='#222839',navy='#193964',denim=q.pants===2?'#948968':'#3d6289',leather='#804627',gold='#ffd15d',ivory='#fdf8e8',shoe='#f7f4dc';
  const mats=new Map(),sphere=new T.SphereGeometry(1,14,10);
  const mat=c=>{if(c.isMaterial)return c;const key=c.isColor?c.getHexString():c;
   if(!mats.has(key))mats.set(key,new T.MeshStandardMaterial({color:c,roughness:.81,metalness:.01}));return mats.get(key)};
  const mesh=(p,g,c,x=0,y=0,z=0)=>{const o=addTo(p,new T.Mesh(g,mat(c)),x,y,z);o.receiveShadow=true;return o};
  const ball=(p,c,x,y,z,w,h,d)=>{const o=mesh(p,sphere,c,x,y,z);o.scale.set(w,h,d);return o};
  const box=(p,c,x,y,z,w,h,d,r=.01)=>mesh(p,r?rounded(w,h,d,r):new T.BoxGeometry(w,h,d),c,x,y,z);
  const ring=(p,c,rows,n)=>mesh(p,loft(rows,n),c);
  const curve=(p,c,points,w,div=9)=>{
   const line=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)));
   line.arcLengthDivisions=div*3;
   return mesh(p,new T.TubeGeometry(line,div,w,7,false),c)
  };
  this.hips=group(this.root,0,.862,0);this.body=group(this.hips,0,.04,0);
  const b=this.body,hip=this.hips;
  const jacket=q.outfit===1,vest=q.outfit===2,hood=q.outfit===3,sailor=q.outfit===4;
  const skirt=q.pants===3,shorts=q.pants===1||skirt,cargo=q.pants===2,backpack=q.gear===0||q.gear===3;
  const sleeve=jacket||vest?ivory:cloth,trim=q.shirt===4?gold:navy;
  this.waist=group(hip);
  ring(this.waist,shorts?navy:denim,[[-.03,.092,.063],[-.018,.145,.082],[.011,.166,.107],[.05,.154,.115],[.113,.143,.10]]);
  ring(b,cloth,[[.012,.165,.125],[.049,.174,.127],[.115,.16,.116],[.2,.161,.114],[.28,.178,.123,.007],[.365,.194,.118],[.404,.199,.108],[.439,.13,.082],[.452,.081,.07]],28);
  ring(b,trim,[[-.004,.166,.126],[.014,.169,.129],[.035,.173,.129]]);
  ring(b,ivory,[[.008,.17,.131],[.015,.171,.131]]);
  ring(b,shade(skin,.8),[[.404,.064,.069],[.518,.059,.059],[.54,.073,.072]]);
  if(hood){
   ball(b,shade(cloth,.74),0,.4,-.108,.161,.091,.092);
   curve(b,cloth,[[-.1,.433,-.09],[-.115,.446,.015],[0,.415,.094],[.115,.446,.015],[.1,.433,-.09]],.032,24);
   for(const s of [-1,1]){
    curve(b,ivory,[[s*.035,.422,.116],[s*.04,.353,.123],[s*.031,.31,.132]],.004);
    box(b,trim,s*.031,.306,.132,.01,.021,.01,.002)
   }
   box(b,shade(cloth,.9),0,.105,.109,.195,.087,.029,.012);
   for(const s of [-1,1])curve(b,trim,[[s*.058,.143,.126],[s*.07,.112,.128],[s*.092,.089,.126]],.004)
  }else{
   ring(b,vest?ivory:trim,[[.424,.145,.102],[.446,.106,.089],[.46,.077,.076]]);
   ring(b,vest?navy:ivory,[[.439,.123,.096],[.446,.109,.092]]);
   if(sailor){
    const ribbon=q.shirt===2?'#762d4c':'#c83f46';
    for(const s of [-1,1]){
     curve(b,navy,[[s*.122,.431,.049],[s*.08,.392,.105],[s*.01,.325,.13]],.026);
     curve(b,ivory,[[s*.13,.435,.069],[s*.086,.392,.131],[s*.012,.326,.156]],.004);
     const loop=ball(b,ribbon,s*.044,.334,.168,.051,.035,.018);
     loop.rotation.z=s*.32;
     ball(b,shade(ribbon,.6),s*.057,.332,.18,.027,.011,.008).rotation.z=s*.32;
     box(b,ribbon,s*.028,.282,.161,.033,.107,.014,.005).rotation.z=s*.38
    }
    ball(b,'#982c42',0,.324,.186,.022,.023,.013);
    ball(b,gold,0,.324,.196,.012,.013,.007);
   }
   if(vest){
    for(const s of [-1,1]){
     curve(b,trim,[[s*.098,.431,.065],[s*.048,.382,.113],[0,.315,.125]],.013);
     curve(b,ivory,[[s*.098,.432,.074],[s*.048,.383,.125],[0,.316,.137]],.003);
     box(b,ivory,s*.037,.418,.094,.063,.056,.021,.005).rotation.z=-s*.46;
    }
    box(b,navy,0,.379,.119,.037,.084,.016,.004);
    box(b,'#c44a41',0,.411,.129,.042,.029,.015,.005)
   }
   if(jacket){
    curve(b,ivory,[[0,.033,.131],[0,.185,.119],[0,.3,.132],[0,.425,.099]],.006);
    for(let j=0;j<4;j++)ball(b,gold,.015,.066+j*.086,[.128,.119,.124,.13][j],.009,.009,.006);
    for(const s of [-1,1])curve(b,ivory,[[s*.071,.086,.114],[s*.098,.117,.094],[s*.132,.157,.066]],.009)
   }
  }
  if(!sailor){
   const patchMat=new T.MeshBasicMaterial({map:crestTexture(),side:T.DoubleSide});
   const x=q.gear===2?.07:-.069;
   mesh(b,new T.CircleGeometry(.03,24),patchMat,x,.328,.119).rotation.y=x*3.9
  }
  if(q.gear===0){
   const chest=group(b,0,sailor?.165:.225,.156);
   for(const s of [-1,1])curve(b,ink,[[s*.086,.439,-.052],[s*.119,.446,.027],[s*.113,.384,.104],[s*.106,.318,.128],[s*.065,sailor?.19:.243,.158]],.005,14);
   box(chest,'#334153',0,0,0,.146,.081,.049,.009);box(chest,'#b6bcc0',0,.034,.002,.148,.019,.052,.004);box(chest,ink,.009,.048,.006,.055,.02,.035,.004);
   for(const [r,z,col] of [[.039,.034,'#202231'],[.031,.047,'#747d87'],[.024,.05,'#152232'],[.017,.054,'#254764']]){const o=mesh(chest,new T.CylinderGeometry(r,r,.014,20),col,.012,0,z);o.rotation.x=Math.PI/2}
   ball(chest,'#9deeef',.018,.007,.063,.004,.004,.002);
  }
  for(const s of [-1,1]){
   const leg=group(hip,s*.086,-.009,0),calf=group(leg,0,-.391,.003),foot=group(calf,0,-.37,0);
   const trouser=shorts?navy:denim;
   if(shorts){
    ring(leg,skin,[[-.401,.055,.061,.005],[-.305,.062,.069],[-.179,.072,.078]]);
    ring(leg,trouser,[[skirt?-.194:-.276,.084,.09],[-.145,.086,.098],[.005,.09,.11],[.04,.088,.104]]);
    if(!skirt)ring(leg,ivory,[[-.262,.089,.094],[-.25,.09,.094]]);
    if(!skirt)curve(leg,gold,[[s*.081,-.019,0],[s*.088,-.125,0],[s*.087,-.268,0]],.005)
   }else{
    ring(leg,denim,[[-.403,.066,.07,.006],[-.357,.07,.076,.004],[-.23,.075,.081],[-.107,.086,.095],[.005,.09,.11],[.04,.088,.104]]);
    curve(leg,cargo?leather:'#547da3',[[s*.082,-.048,-.025],[s*.077,-.23,-.009],[s*.067,-.362,-.007]],.0034);
    if(cargo){
     box(leg,'#797456',s*.073,-.216,.018,.044,.147,.124,.015);
     box(leg,'#bab08c',s*.087,-.169,.018,.027,.053,.133,.009);
     ball(leg,leather,s*.104,-.183,.018,.004,.009,.009)
    }
   }
   const lower=shorts?skin:denim;
   ball(leg,lower,0,-.387,.004,shorts?.055:.064,.061,shorts?.061:.068);
   const shin=ring(calf,lower,[[-.356,.053,.065],[-.28,.058,.063,-.011],[-.15,.072,.076,-.014],[-.05,.065,.064],[.017,.065,.067]]);
   if(shorts)shin.scale.set(.85,1,.91);
   if(skirt){
    ring(calf,navy,[[-.369,.052,.062],[-.26,.059,.067,-.012],[-.152,.064,.072,-.014],[-.072,.059,.069,-.005]]);
    for(const h of [-.112,-.093])ring(calf,ivory,[[h,.063,.074,-.009],[h+.008,.063,.074,-.009]])
   }else if(shorts){
    ring(calf,ivory,[[-.369,.052,.062],[-.26,.058,.066,-.012],[-.193,.064,.072,-.014]]);
    for(const h of [-.244,-.224])ring(calf,navy,[[h,.064,.073,-.013],[h+.01,.065,.074,-.013]])
   }else ring(calf,cargo?'#756d55':'#698eac',[[-.34,.058,.073,-.006],[-.301,.061,.073,-.009]]);
   ball(foot,ivory,0,.016,.004,.047,.053,.045);
   ring(foot,shoe,[[-.065,.069,.127,.048],[-.032,.07,.125,.046],[-.006,.062,.101,.024],[.023,.055,.062,-.003],[.032,.049,.051,-.006]]);
   ring(foot,'#d7dce0',[[-.09,.065,.121,.048],[-.076,.072,.13,.048],[-.054,.072,.13,.048]]);
   ring(foot,navy,[[-.063,.073,.131,.048],[-.057,.073,.131,.048]]);
   for(let j=0;j<3;j++)box(foot,ivory,0,-.003+j*.009,.115-j*.022,.077,.009,.012,.002);
   for(const k of [-1,1])curve(foot,trim,[[k*.052,.016,-.03],[k*.07,-.026,.03],[k*.057,-.033,.112]],.006);
   const arm=group(b,s*.182,.383,0),fore=group(arm,0,-.251,0);arm.rotation.z=s*.095;
   ring(arm,sleeve,[[-.172,.071,.077],[-.071,.082,.083],[.002,.079,.079],[.035,.065,.065],[.056,.043,.042],[.063,.014,.014]]);
   if(jacket||hood){
    ring(arm,sleeve,[[-.257,.062,.066],[-.193,.072,.077],[-.134,.078,.08]]);
    ball(arm,sleeve,0,-.249,0,.063,.063,.066);
    ring(fore,sleeve,[[-.189,.046,.052],[-.159,.059,.064],[-.043,.064,.067],[.003,.062,.064]]);
    ring(fore,trim,[[-.207,.041,.045],[-.166,.051,.054]]);
    ring(fore,ivory,[[-.194,.047,.05],[-.187,.048,.051]]);
    ring(fore,skin,[[-.235,.03,.036],[-.197,.036,.036]]);
    if(jacket)for(const h of [-.135,-.106])ring(arm,cloth,[[h,.083,.084],[h+.014,.084,.085]])
   }else{
    ring(arm,trim,[[-.177,.073,.078],[-.152,.077,.08]]);
    if(sailor)ring(arm,ivory,[[-.165,.077,.081],[-.16,.077,.082]]);
    ring(arm,skin,[[-.26,.042,.046],[-.18,.048,.052],[-.135,.052,.054]]);
    ball(arm,skin,0,-.25,0,.042,.045,.045);
    ring(fore,skin,[[-.222,.029,.031],[-.143,.033,.035],[-.066,.041,.044],[-.015,.042,.046],[.004,.042,.046]]);
    if(s<0){ring(fore,'#2b3b4e',[[-.207,.036,.038],[-.179,.035,.039]]);box(fore,'#678ca2',s*.031,-.192,0,.013,.037,.035,.004)}
   }
   ring(fore,skin,[[-.313,.015,.022,.01],[-.304,.026,.035,.011],[-.281,.031,.043,.008],[-.246,.033,.044,.006],[-.21,.029,.03,0]],14);
   ball(fore,skin,-s*.016,-.246,.04,.017,.034,.017).rotation.x=-.47;
   this.parts.push({s,leg,calf,foot,arm,fore});
   if(backpack)curve(b,shade(bag,.72),[[s*.144,.098,-.162],[s*.172,.07,-.024],[s*.152,.21,.073],[s*.143,.394,.075],[s*.14,.44,-.013],[s*.129,.386,-.138]],.023,21);
   if(backpack)box(b,leather,s*.15,.26,.101,.034,.053,.016,.006).rotation.z=s*.08
  }
  const pack=this.pack=group(b,0,.226,-.184);
  const charm=this.charm=group(pack,-.124,.03,-.159);
  if(backpack){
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
   curve(charm,ivory,[[0,0,0],[.009,-.026,0],[.007,-.045,-.006]],.0021);
   const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute([-.036,-.077,0,.038,-.038,0,-.01,-.083,-.018,-.01,-.083,-.018,.038,-.038,0,.023,-.115,-.01],3));pg.computeVertexNormals();mesh(charm,pg,new T.MeshBasicMaterial({color:0xfffbdf,side:T.DoubleSide}));
  }
  if(q.gear===2){
   const satchel=group(b,.097,.096,.142);
   satchel.rotation.z=.18;satchel.rotation.y=.28;
   curve(b,leather,[[-.123,.39,-.074],[-.123,.433,.025],[-.092,.371,.13],[.014,.247,.173],[.078,.153,.164]],.014,23);
   curve(b,leather,[[-.123,.401,-.054],[-.053,.312,-.129],[.149,.164,-.075],[.18,.111,.094],[.14,.103,.152]],.014,23);
   box(satchel,shade(bag,.75),0,0,0,.206,.148,.082,.024);
   box(satchel,bag,0,.033,.032,.212,.094,.042,.015);
   box(satchel,leather,0,-.013,.057,.036,.079,.012,.005);
   box(satchel,gold,0,-.015,.066,.041,.026,.009,.003);
  }
  const head=this.head=group(b,0,.628,.016);
  head.scale.set([1.09,1.035,.976,1.065][q.face],[.98,1.02,1.052,1][q.face],1.04);
  const jaw=[1.065,1,.93,1.087][q.face];
  const profile=[[-.149,.016,.024,.056],[-.145,.042,.053,.043],[-.133,.067*jaw,.072,.038],
   [-.112,.092*(.25+jaw*.75),.089,.029],[-.087,.115*(.55+jaw*.45),.105,.021],[-.06,.134,.123,.011],
   [-.025,.145,.136,.003],[.025,.147,.139],[.07,.14,.134],[.117,.118,.11],[.15,.076,.072],[.17,.012,.012]];
  const section=y=>{
   const i=Math.max(1,profile.findIndex(row=>row[0]>=y)),a=profile[i-1],b=profile[i];
   const t=clamp((y-a[0])/(b[0]-a[0]),0,1);
   return [1,2,3].map(k=>(a[k]||0)*(1-t)+(b[k]||0)*t)
  };
  const gauss=(x,y)=>Math.exp(-x*x-y*y);
  const nose=(x,y)=>.009*gauss(x/.012,(y+.063)/.01)+.005*gauss(x/.011,(y+.046)/.024);
  const front=(x,y)=>{const [rx,rz,z]=section(y);return z+rz*Math.sqrt(Math.max(0,1-(x/rx)**2))+nose(x,y)};
  const surface=(p,w,h,fn)=>mesh(p,studentPatch(w,h,fn),'#ffffff');
  const flesh=new T.Color(skin),rouge=new T.Color(q.tone>2?'#bf594c':'#f27766');
  surface(head,64,42,(u,v)=>{
   const y=-.149+.319*v,[rx,rz,z]=section(y);
   // Concentrate samples at the nose, keeping the back of the skull sparse.
   const t=2*u-1,a=PI*t*(.36+.64*Math.abs(t)),x=rx*Math.sin(a),cos=Math.cos(a);
   const c=flesh.clone().multiplyScalar(.98-.22*clamp((y-.026)*12,0,1)-.14*clamp((-y-.105)*22,0,1));
   if(cos>0){
    c.lerp(rouge,(q.detail===3?.64:.32)*gauss((Math.abs(x)-.082)/.031,(y+.064)/.016)+.23*gauss(x/.015,(y+.064)/.009));
    c.multiplyScalar(1-.18*gauss((Math.abs(x)-.057)/.039,(y+.005)/.017))
   }
   return [x,y,z+rz*cos+(cos>0?nose(x,y):0),c]
  });
  // Tapered ink strokes follow the same curved cheeks as the eye whites.
  const stroke=(p,color,start,end,line,width,depth=front,n=20)=>{
   const c=new T.Color(color);
   surface(p,n,2,(u,v)=>{
    u=(1-Math.cos(u*PI))/2;
    const x=start+(end-start)*u,y=line(u)+(v-.5)*width(u);
    return [x,y,depth(x,y,u)+.001+v*(1-v)*.001,c]
   })
  };
  this.eyes=[];
  const gap=[.056,.048,.064][q.spacing],shape=q.eyeShape;
  const ew=[.033,.031,.036,.034][shape],eh=[.021,.025,.016,.019][shape],tilt=[.002,0,.008,-.005][shape];
  const lash='#281c2a',browColor=shade(hair,.64);
  for(const s of [-1,1]){
   ball(head,skin,s*.142,-.039,-.001,.027,.039,.024);
   ball(head,shade(skin,.72),s*.155,-.037,.014,.01,.023,.009);
   ball(head,gold,s*.15,-.071,.006,.008,.009,.008);
   const eye=group(head,0,-.027,0);this.eyes.push(eye);
   const cx=s*gap,eyez=(x,y)=>{
    const t=(x-cx)/ew;
    return front(x,y-.027)+.002+.006*Math.max(0,1-t*t-((y-s*tilt*t)/eh)**2)
   };
   const white=new T.Color('#fff9f1');
   surface(eye,24,8,(u,v)=>{
    const t=-Math.cos(u*PI),x=cx+t*ew,y=s*tilt*t+Math.sqrt(Math.max(0,1-t*t))*eh*(1.8*v-.83);
    return [x,y,eyez(x,y),white.clone().multiplyScalar(1-.34*v**4)]
   });
   const ir=eh*.98,irisColor=new T.Color(iris);
   // Concentric colour stops give the iris a dark rim, pool of colour and pupil.
   const stops=[[0,.04],[.48,.05],[.54,.18],[.6,.9],[.82,1.2],[.9,.35],[1,.13]];
   surface(eye,32,stops.length-1,(u,v)=>{
    const [r,f]=stops[Math.round(v*(stops.length-1))],a=TAU*u;
    const x=cx+ir*.91*Math.sin(a)*r,y=eh*(.076+.905*Math.cos(a)*r)+s*tilt*(x-cx)/ew;
    const c=irisColor.clone().multiplyScalar(f*(1.28-1.04*Math.cos(a))).add(new T.Color('#170f21'));
    return [x,y,eyez(x,y)+.0014+.001*(1-r),c]
   });
   for(const [dx,dy,r,c] of [[-.31,.45,.227,'#fffdf3'],[.26,-.43,.101,'#ffebad'],[-.5,-.32,.065,ivory]]){
    const x=cx+dx*ir,y=dy*eh;
    ball(eye,c,x,y,eyez(x,y)+.0027,r*eh,r*eh,.0012).rotation.y=s*.4
   }
   const arc=t=>Math.sqrt(Math.max(0,1-t*t));
   const local=u=>2*(s===1?u:1-u)-1;
   stroke(eye,lash,cx-ew,cx+ew,u=>tilt*local(u)+eh*.96*arc(local(u)),
    u=>.0037+.004*Math.sin(u*PI)+.002*local(u),(x,y)=>eyez(x,y)+.002);
   stroke(eye,lash,cx-ew,cx+ew,u=>tilt*local(u)-eh*.826*arc(local(u)),
    u=>.0016+.0013*local(u),(x,y)=>eyez(x,y)+.0007);
   const wing=ew+.008;
   stroke(eye,lash,cx+Math.min(s*.77*ew,s*wing),cx+Math.max(s*.77*ew,s*wing),
    u=>tilt+eh*(.38+.26*local(u)**2),u=>.0042*(1-local(u)),(x,y)=>eyez(x,y)+.0015);
   const [height,slope,arch,thick]=[[.014,-.001,.009,.007],[.016,.001,.002,.008],[.013,.007,.007,.007],[.016,.004,.004,.012]][q.brow];
   stroke(head,browColor,cx-.035,cx+.035,u=>height+slope*local(u)+arch*Math.sin(PI*u),
    u=>thick*(1-.36*local(u))*Math.pow(Math.sin(PI*u),.27));
   if(q.detail===1)for(const [x,y,r] of [[.04,-.059,2],[.054,-.065,1.9],[.066,-.057,2.6],[.077,-.065,2.5],[.087,-.056,1.7],[.062,-.071,1.5]]){
    ball(head,shade(skin,.45),s*x,y,front(x,y),r*.001,r*.001,.0014)
   }
   if(q.detail===3)for(let j=0;j<3;j++){
    const x=s*(.069+.009*j);
    stroke(head,shade(rouge,.81),x-.0023,x+.0023,u=>-.068+.008*u,()=>.0027)
   }
  }
  if(q.detail===2)ball(head,lash,.079,-.057,front(.079,-.057),.003,.003,.002);
  if(q.detail===4){
   stroke(head,'#e4a374',-.032,.032,()=>-.059,()=>.016);
   stroke(head,'#ffdfaf',-.014,.014,()=>-.059,()=>.014,(x,y)=>front(x,y)+.0009)
  }
  const lip=q.tone===4?'#4b2427':'#883f3f';
  if(q.mouth===1){
   stroke(head,lip,-.027,.027,u=>-.09-.008*Math.sin(PI*u),u=>.018*Math.sin(PI*u));
   stroke(head,ivory,-.024,.024,u=>-.091-.003*Math.sin(PI*u),u=>.008*Math.sin(PI*u),(x,y)=>front(x,y)+.001)
  }else{
   const w=[.023,0,.017,.021][q.mouth];
   stroke(head,lip,-w,w,u=>-.093+[.007,0,-.001,.004][q.mouth]*((2*u-1)**2-.38)+(q.mouth===3?.0026*Math.cos(4*PI*u)+.006*u:0),
    u=>.001+.0036*Math.sin(PI*u)**.55)
  }
  if(q.glasses){
   const frame=['',ink,'#ae804b','#324961','#932e43'][q.glasses],gx=.056;
   const square=q.glasses===3,cat=q.glasses===4;
   for(const s of [-1,1]){
    const points=[];
    for(let i=0;i<=32;i++){
     const a=TAU*i/32,coord=v=>Math.sign(v)*Math.abs(v)**(square?.49:1);
     const dx=coord(Math.cos(a)),dy=coord(Math.sin(a));
     const flare=cat?Math.max(0,dx)**4:0;
     points.push([s*(gx+.048*dx+.01*flare),-.026+(square?.033:cat?.036:.041)*dy+.026*flare,.155-.012*dx])
    }
    curve(head,frame,points,q.glasses===2?.0021:.0037,48);
    curve(head,frame,[[s*(cat?.114:.104),cat?0:-.026,.143],[s*.135,-.007,.08],[s*.156,-.009,.004]],.003);
    ball(head,gold,s*(cat?.114:.104),cat?0:-.026,.146,.004,.004,.003)
   }
   curve(head,frame,[[-.009,-.023,.167],[0,-.019,.169],[.009,-.023,.167]],.0027)
  }
  // A fitted cap leaves the forehead clear. Broad ribbon-like locks have a
  // rounded cross section oriented away from the head, with a soft sheen.
  const hairColor=new T.Color(hair),sheen=hairColor.clone().multiplyScalar(1.7).add(new T.Color('#39314a'));
  const short=q.hair===1||q.hair===4||q.hair===6,bob=q.hair===3||q.hair===7;
  surface(head,40,16,(u,v)=>{
   const a=TAU*u,front=Math.max(0,Math.cos(a)),b=(1-v)*(2.54-1.2*front**.6);
   const radius=Math.sin(b)*(1-(1-front)*Math.max(0,1-v*9)*.56);
   const x=Math.sin(a)*radius,y=Math.cos(b),z=Math.cos(a)*radius;
   return [.161*x,.022+.18*y,-.018+.161*z,hairColor.clone().multiplyScalar(.76+.42*v)]
  });
  const lock=(p,points,w,d,normal=[0,0,1],factor=1,tip=.025)=>{
   const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
   path.arcLengthDivisions=36;
   let center,side,out,r;
   surface(p,12,12,(u,t)=>{
    if(!u){
     center=path.getPointAt(t);
     const axis=path.getTangentAt(t);
     side=axis.clone().cross(new T.Vector3(...normal)).normalize();
     out=side.clone().cross(axis);
     r=(.54+.61*Math.sin(PI*(t+.04)))*Math.pow(1-t,.32)+tip*Math.pow(t,4)
    }
    const a=TAU*u,cos=Math.cos(a),v=center.clone().addScaledVector(side,Math.sin(a)*w*r).addScaledVector(out,cos*d*r);
    const c=hairColor.clone().multiplyScalar(factor*(.8+.27*cos-.25*t));
    c.lerp(sheen,Math.max(0,cos)**3*(.14+.73*Math.exp(-(((t-.47)/.078)**2))));
    return [v.x,v.y,v.z,c]
   })
  };
  for(const s of [-1,1]){
   for(let j=0;j<3;j++){
    const k=j/2;
    lock(head,[[s*.024,.178,-.02],[s*.12,.132,.052-.108*k],[s*.155,.044,.036-.148*k],
      [s*(.137-.041*k),short?-.028-k*.04:-.07-k*.019,.058-.168*k]],.049,.024,[s,0,.46-k],1.17-.2*k)
   }
   if(!short){
    lock(head,[[s*.076,.144,.053],[s*.124,.072,.09],[s*.127,-.021,.087],[s*.113,-.113,.096]],.024,.015,[s*.6,0,1],1.24);
   }
   if(q.hair===2){
    ball(head,bag,s*.13,.134,-.069,.073,.065,.067);
    ball(head,hair,s*.148,.16,-.087,.08,.075,.08);
    for(let i=0;i<3;i++)lock(head,[[s*.104,.134,-.049],[s*(.115+.018*i),.214,-.065],[s*.202,.186,-.05-i*.019],[s*.18,.119,-.051]],.029,.018,[s*.34,0,1],1+.16*i)
   }
   if(bob){
    for(let j=0;j<5;j++){
     const k=j/4,cut=q.hair===7&&j===0;
     lock(head,[[s*.084,.124,-.044],[s*.144,.045,.039-.16*k],[s*(.159-.039*k*k),-.086,.055-.201*k],
      [s*(.152-.042*k*k),cut?-.108:-.181-.011*k,.075-.212*k]],.042,.029,[s,0,.55-k],1.18-k*.31,.67)
    }
   }
   if(q.hair===5){
    const braid=group(head,s*.129,-.074,-.077);
    braid.rotation.z=s*.19;
    for(let i=0;i<6;i++){
     const dir=i%2?1:-1;
     const knot=ball(braid,shade(hair,.85+.21*(i%2)),dir*.01,-.025*i,0,.037-.002*i,.041-.002*i,.031-.001*i);
     knot.rotation.z=dir*.73
    }
    ball(braid,bag,0,-.155,0,.024,.018,.024);
    lock(braid,[[0,-.159,0],[s*.007,-.188,0],[s*.023,-.221,.011]],.022,.021)
   }
  }
  if(bob)for(let j=-2;j<=2;j++){
   const x=j*.044;
   lock(head,[[x,.134,-.068],[x,.027,-.16],[x,-.074,-.151],[x,-.171,-.135]],.041,.026,[0,0,-1],1+j*.052,.67)
  }
  if(q.hair===0){
   this.tail=group(head,0,.156,-.119);
   ball(this.tail,bag,0,.012,-.005,.075,.052,.051);
   for(let j=-2;j<=2;j++){
    const x=j*.025;
    lock(this.tail,[[0,.013,-.02],[x,.059,-.087],[x+.021,-.039,-.182],[x+.055,-.174,-.239],[x+.018,-.281+j*.019,-.276]],.052,.043,[.46*j,.7,-1],1.02+.1*j)
   }
  }
  if(q.hair===7){
   for(let j=-3;j<=3;j++){
    const x=j*.031;
    lock(head,[[x*.39,.176,.01],[x*.76,.14,.099],[x,.084,.138-x*x*2.3],[x,.041+.004*(j%2),.148-x*x*2.5]],.026,.014,[0,0,1],1.1+j*.04,.81)
   }
  }else if(q.hair===6){
   for(let j=-3;j<=3;j++){
    const x=j*.039;
    ball(head,shade(hair,1.2-.06*j),x,.117-.023*(j%2),.093-x*x*3,.053,.061,.051);
    lock(head,[[x,.132,.092-x*x*3],[x+.019,.099,.134-x*x*3],[x-.01,.067,.143-x*x*3],[x+.012,.032+.014*(j%2),.139-x*x*3]],.03,.021)
   }
  }else{
   const part=[.038,-.06,0,-.024,.062,0][q.hair];
   for(const s of [-1,1]){
    const span=.129-s*part;
    for(let j=0;j<4;j++){
     const k=j/3,x=part+s*span*(.35+.65*k);
     const y=q.hair===4?.054-.043*k:q.hair===1?.022+.027*k:.027+.019*k+.018*(j%2);
     lock(head,[[part*.41,.169,.008],[part*.73+s*.054*k,.152,.082],[x*.78,.093,.146-.0018*j-.0009*j*j],[x,y,.148-x*x*3.46]],.033+.01*k,.019,[s*.27,0,1],.94+.1*j)
    }
   }
   // Fine flyaways break the hard edge of the bangs.
   if(!short){
    lock(head,[[part,.17,.026],[part-.04,.146,.105],[part-.079,.092,.148],[part-.053,.055,.152]],.004,.003,[0,0,1],1.52);
    lock(head,[[part,.174,.028],[part+.019,.14,.109],[part+.064,.094,.124],[part+.079,.049,.115]],.004,.003,[0,0,1],1.52);
    lock(head,[[part,.165,.037],[part-.015,.121,.121],[part-.023,.078,.15],[part-.01,.039,.155]],.016,.011,[0,0,1],1.34)
   }
  }
  if(q.clip){
   const s=q.hair===1?-1:1;
   for(let i=0;i<(q.clip===2?2:1);i++){
    const x=s*(.12+.01*i),y=.079-.022*i;
    const pin=group(head,x,y,.118-.009*i);
    pin.rotation.y=s*.72;pin.rotation.z=-s*.34;
    box(pin,i?ivory:gold,0,0,0,.066,.01,.009,.003);
    if(q.clip===1){
     for(let j=0;j<4;j++){
      const a=TAU*j/4;
      const petal=ball(pin,'#ffca3f',.012*Math.sin(a),.012*Math.cos(a),.007,.007,.014,.005);
      petal.rotation.z=-a
     }
     ball(pin,ivory,0,0,.011,.009,.009,.004)
    }
   }
  }
  if(q.gear===1){
   // Padded headphones with a twin-layer arch and enamel discs.
   for(const [r,c,w] of [[.192,ink,.015],[.201,bag,.01]]){
    const points=[];
    for(let i=0;i<=14;i++)points.push([r*Math.cos(i*PI/14),.217*Math.sin(i*PI/14)+r-.188,-.014]);
    curve(head,c,points,w,30)
   }
   for(const s of [-1,1]){
    ball(head,ink,s*.177,-.023,-.014,.034,.068,.063);
    ball(head,bag,s*.199,-.023,-.014,.028,.062,.058);
    for(const [x,r,c]of [[.223,.041,ivory],[.228,.034,navy],[.231,.018,bag]]){
     mesh(head,new T.CylinderGeometry(r,r,.006,28),c,s*x,-.023,-.014).rotation.z=PI/2
    }
   }
  }
  batchStudent(this.root);
  if(skirt){
   // The pleats open with the stride. Keep sport shorts underneath on jumps.
   const rows=[[-.276,navy],[-.263,navy],[-.262,ivory],[-.255,ivory],[-.254,navy],
    [-.246,navy],[-.245,gold],[-.242,gold],[-.241,navy],[-.142,navy],[-.048,navy],[.018,navy],[.055,navy]];
   const pleats=studentPatch(80,rows.length-1,(u,v)=>{
    const [y,color]=rows[Math.round(v*(rows.length-1))],t=(.055-y)/.331;
    const a=u*TAU,fold=Math.cos(16*a+.16*t),r=.015*t*fold;
    return [(.162+.068*t+r)*Math.sin(a),y,(.126+.066*t+r)*Math.cos(a),
     new T.Color(color).multiplyScalar(.92+.18*fold+.31*t)]
   });
   const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.87});
   this.skirt=mesh(this.waist,pleats,material);
   this.hem=pleats.attributes.position.array.slice()
  }
  this.root.traverse(o=>{if(o.isMesh)o.frustumCulled=false});
  this.pose(0,0,0,true,0,0)
 }
 pose(phase=0,speed=0,run=0,ground=true,vz=0,time=0,balancing=false){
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
  if(this.skirt&&!this.first){
   const p=this.skirt.geometry.attributes.position,base=this.hem;
   const left=-Math.sin(this.parts[0].leg.rotation.x),right=-Math.sin(this.parts[1].leg.rotation.x);
   const spread=Math.abs(left-right)*.5,forward=(left+right)*.5;
   for(let i=0;i<p.count;i++){
    const x=base[3*i],y=base[3*i+1],z=base[3*i+2],drop=Math.max(0,-y);
    p.setY(i,y+drop*(spread*.355+Math.abs(forward)*.33));
    p.setZ(i,z+drop*(forward*1.1+(right-left)*x*2.07+spread*z*4.45))
   }
   p.needsUpdate=true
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
  const canvas=$('model3d'),studio=$('studio'),list=$('styleList');
  this.view=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  this.view.setClearColor(0x000000,0);this.scene=new T.Scene();this.eye=new T.OrthographicCamera(-1,1,1,-1,.05,10);
  this.scene.add(new T.HemisphereLight(0xfffdf4,0xdceaf8,2.02));
  addTo(this.scene,new T.DirectionalLight(0xffebdf,2.17),4,6,5);
  addTo(this.scene,new T.DirectionalLight(0xffedcf,2.15),-3,3,-2);
  let start=null;
  canvas.onpointerdown=e=>{start=e.clientX;canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(start!==null){this.angle+=(e.clientX-start)*TAU/studio.clientWidth;start=e.clientX;this.draw()}};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>start=null;
  const tools=document.createElement('div');tools.className='poseTools';
  for(const [name,icon,step]of [['向左转','back',-1],['正面','user',0],['向右转','right',1]]){
   const turn=button('',()=>{this.angle=step?this.angle+step*PI/4:0;this.draw()},'',icon);
   turn.title=name;turn.setAttribute('aria-label',name);tools.append(turn)
  }
  studio.append(tools);
  $('headshot').onclick=()=>{this.close=!this.close;this.angle=-.16;this.draw()};
  $('saveLook').onclick=()=>{
   look={...this.q};const saved=storeGame.write('look',look);
   replaceAvatar();closePanel(true);toast(saved?'已换上新造型':'已换装，浏览器未能保存外观')
  };
  $('restoreLook').onclick=()=>{this.q={...look};this.angle=-.15;this.build()};
  // Jump links leave every original data-option addressable in one scroller.
  const nav=document.createElement('nav');nav.setAttribute('aria-label','造型分类');
  list.before(nav);this.rows={};
  const tabs=[['preset','搭配'],['hair','发型'],['face','五官'],['mouth','细节'],['outfit','穿搭']];
  for(const [key,title]of tabs){
   const link=button(title,()=>{
    list.scrollTop=this.rows[key].offsetTop;
    this.close=key!=='outfit'&&key!=='preset';this.angle=key==='hair'?-.55:-.15;this.draw();this.syncNav()
   });
   link.dataset.section=key;nav.append(link)
  }
  this.syncNav=()=>{
   let current=0;
   tabs.forEach(([key],i)=>{if(this.rows[key].offsetTop<=list.scrollTop+5)current=i});
   if(list.scrollTop+list.clientHeight>=list.scrollHeight-2)current=tabs.length-1;
   [...nav.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===current))
  };
  list.onscroll=this.syncNav;
  const names=['海风来信','校队新秀','晴空手账','摄影社','辩论队','街舞社','晨跑搭档','文学社'];
  const presets=this.rows.preset=document.createElement('div');presets.className='lookbook';list.append(presets);
  this.thumbs=[];
  Student.presets.forEach((q,i)=>{
   const b=button(names[i],()=>{
    this.q={...STYLE0,...q};this.angle=-.21;this.build()
   });
   const img=document.createElement('img');img.alt='';b.prepend(img);this.thumbs.push(img);
   b.dataset.preset=i;presets.append(b)
  });
  for(const [key,label,values]of STYLE){
   const row=this.rows[key]=document.createElement('div');row.className='option';row.innerHTML='<b>'+label+'</b>';
   const opts=document.createElement('div');row.append(opts);
   values.forEach((v,i)=>{
    const color=v.startsWith('#');
    const b=button(color?'':v,()=>{
     this.q[key]=i;
     this.close=!['shirt','bag','outfit','pants'].includes(key);
     if(key==='gear'||key==='bag'){
      this.close=this.q.gear===1;this.angle=this.close?-.85:this.q.gear===2?-.45:key==='bag'?PI+.32:-.45
     }else this.angle=key==='hair'?-.52:key==='clip'?(this.q.hair===1?.49:-.49):-.09;
     this.build()
    },color?'swatch':'choice');
    if(color){b.style.background=v;b.setAttribute('aria-label',label+(i+1));b.innerHTML=icon('check')}
    b.dataset.option=key;b.dataset.index=i;opts.append(b)
   });list.append(row)
  }
 }
 show(){
  this.q={...look};this.close=false;this.angle=-.21;this.build();
  $('styleList').scrollTop=0;this.syncNav();
  if(!this.pending)this.thumbnail()
 }
 // Use the actual rig and existing WebGL context for the small portrait buttons.
 // Bake once, one per frame, stopping while the wardrobe is hidden.
 thumbnail(){
  const i=this.thumbs.findIndex(img=>!img.src);if(i<0)return;
  this.pending=requestAnimationFrame(()=>{
   this.pending=0;if(S.panel!=='dresser')return;
   const model=new Student(Student.presets[i]);
   this.actor.root.visible=false;this.scene.add(model.root);
   this.render(model,-.2,170,125,.71,1.46,0,1);
   this.thumbs[i].src=this.view.domElement.toDataURL();
   model.dispose();this.actor.root.visible=true;this.draw();this.thumbnail()
  })
 }
 build(){
  this.actor?.dispose();this.actor=new Student(this.q);this.scene.add(this.actor.root);
  for(const b of $$('#styleList [data-option]')){
   const active=this.q[b.dataset.option]===Number(b.dataset.index);
   b.classList.toggle('active',active);b.setAttribute('aria-pressed',active)
  }
  for(const b of this.rows.preset.children){
   const preset=Student.presets[b.dataset.preset];
   b.setAttribute('aria-pressed',STYLE.every(([key])=>this.q[key]===preset[key]))
  }
  this.draw()
 }
 render(actor,angle,w,h,span,y,x,dpr){
  const r=this.view,c=this.eye;
  if(r.getPixelRatio()!==dpr)r.setPixelRatio(dpr);
  if(r.domElement.width!==Math.floor(w*dpr)||r.domElement.height!==Math.floor(h*dpr))r.setSize(w,h,false);
  c.right=span*w/h/2;c.left=-c.right;c.top=span/2;c.bottom=-c.top;c.updateProjectionMatrix();
  c.position.set(x,y,3);actor.root.rotation.y=angle;
  actor.pose(0,0,0,true,0,1.3);
  // A relaxed stance for the fitting mirror. Keep the face still for editing.
  if(actor===this.actor&&!this.close){
   actor.body.rotation.y=.08;actor.head.rotation.y=.09;actor.head.rotation.z=-.048;
   for(const {s,leg,foot,arm,fore} of actor.parts){
    leg.rotation.z=s*.064;foot.rotation.z=-s*.064;foot.rotation.y=s*.19;
    leg.rotation.x+=s*.064;foot.rotation.x-=s*.053;
    arm.rotation.z=s*(s===1?.214:.15);arm.rotation.x+=s*.17;
    fore.rotation.x-=s===1?.31:.08
   }
  }else{
   actor.head.rotation.z=0;
   for(const {foot}of actor.parts)foot.rotation.y=0
  }
  r.render(this.scene,c)
 }
 draw(){
  if(!this.actor)return;
  const s=$('studio'),w=s.clientWidth,h=s.clientHeight;
  if(!w||!h)return;
  // Reserve extra room on the ponytail side as the model turns in profile.
  const side=this.q.hair===0?Math.sin(this.angle):0;
  const wide=this.q.hair===2||this.q.gear===1;
  const width=(wide?.562:.49)+.21*Math.abs(side);
  const span=this.close?Math.max(.591,width*h/w):Math.max(1.966,.95*h/w);
  this.render(this.actor,this.angle,w,h,span,this.close?1.523:.92,this.close?-.106*side:0,Math.min(2,devicePixelRatio||1));
  s.classList.toggle('portraitView',this.close);
  $('headshot').querySelector('span').textContent=this.close?'全身预览':'面部特写'
 }
}
