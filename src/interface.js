'use strict';
let bookTab='tour';
function openPanel(id,parent=''){
  clearControls();freeMouse();
  S.panel=id;S.back=parent;$('panels').hidden=false;$('hud').inert=true;$('photo').inert=true;
  for(const el of $('panels').children)el.hidden=el.id!==id;
  $('arrival').hidden=true;$('toast').hidden=true;clearTimeout(toastTimer);
  const h=$(id);h.tabIndex=-1;h.focus({preventScroll:true});
}
function closePanel(all=false){
  if(S.panel==="chronos")campusClock.close();
  const parent=S.back;
  $('panels').hidden=true;$('hud').inert=S.portrait;$('photo').inert=S.portrait;
  for(const el of $('panels').children)el.hidden=true;
  S.panel=S.back='';clearControls();mark();
  if(!all&&parent==='journal')return openJournal(bookTab);
  if(!all&&parent==='menu')return openMenu();
  gameCanvas.focus({preventScroll:true});previousTime=performance.now();
}
function openMap(tab='all',choice=null){
  openPanel('atlas');atlas.show(tab,choice);$('list').scrollTop=0;
  if(choice)atlas.followList(choice);
}
function openMenu(){
  openPanel('menu');
  $('saveInfo').textContent='已步行 '+(S.walked<1000?Math.floor(S.walked)+' m':(S.walked/1000).toFixed(2)+' km')+'　·　打卡 '+S.progress.size+' / '+STAMPS.length+'　·　相册 '+photo.pictures.length+' 张';
}
function openDresser(){
  if(S.air)toggleAir(false);
  openPanel('dresser');if(!uiDraft)uiDraft=new Wardrobe();uiDraft.show();
}
function toggleHUD(){
  S.quiet=!S.quiet;$('hud').classList.toggle('clean',S.quiet);
  if(S.quiet)toast('按 H 恢复界面',1450);
}
function openSettings(){
  openPanel('settings','menu');const box=$('prefs');box.replaceChildren();
  function row(label,key,values,change){
    const el=document.createElement('div');el.className='settingRow';
    const title=document.createElement('b');title.textContent=label;el.append(title);
    const group=document.createElement('div');el.append(group);
    function highlight(){
      [...group.children].forEach((b,i)=>{
        const active=prefs[key]===values[i][0];b.classList.toggle('active',active);b.setAttribute('aria-pressed',active);
      });
    }
    for(const [value,name] of values)group.append(button(name,()=>{
      prefs[key]=value;remember();change?.();highlight();mark();
      if(key==='quality'||key==='style')drawWorld(0);
    },'choice'));
    box.append(el);highlight();
  }
  const onOff=[[true,'开'],[false,'关']];
  row('画面质量','quality',[['low','流畅'],['auto','均衡'],['high','精细']],pictureQuality);
  row('画面风格','style',[['summer','晴夏'],['natural','自然']],()=>campusClock.refresh());
  row('显示校园学生','students',onOff,()=>drawWorld(0));
  row('视角灵敏度','sense',[[.65,'低'],[1,'标准'],[1.45,'高']]);
  row('步行起伏','bob',onOff);
  row('操作提示','hints',onOff,()=>{S.showHelp=performance.now()+10000;updateContext()});
  row('游戏音效','sfx',onOff,()=>{audioUI();if(prefs.sfx)sfx.ready()});
}
function openJournal(tab='tour'){
  bookTab=tab;
  openPanel('journal');$('journalBtn').classList.remove('notify');
  for(const t of $$('#bookTabs button'))t.classList.toggle('on',t.dataset.book===tab);
  const out=$('pages');out.replaceChildren();out.scrollTop=0;
  const h=document.createElement('div');h.className='bookHeading';out.append(h);
  if(tab==='album'){
    h.textContent=photo.pictures.length+' 张照片　·　'+(photo.db?'保存在本机浏览器':'仅在本次游戏中保留');
    const group=document.createElement('div');group.className='gallery';out.append(group);
    if(!photo.pictures.length){
      const empty=document.createElement('div');empty.className='empty';
      empty.innerHTML=icon('camera')+'<b>相册还是空的</b><p>打开相机，把校园的第一道风景留在这里。</p>';
      empty.append(button('开始拍照',()=>{closePanel(true);photo.open()},'primary','camera'));out.append(empty);
    }
    for(const pic of photo.pictures){
      let b=button('',()=>photo.review(pic),'snapshot');
      const im=new Image();im.alt=pic.spot;im.src=pic.url;im.loading='lazy';b.append(im);
      const name=document.createElement('span');name.textContent=pic.spot;b.append(name);group.append(b);
    }
    return;
  }
  h.innerHTML='<b>校园寻光</b><span>'+S.progress.size+' / '+STAMPS.length+'</span>';
  const intro=document.createElement('p');intro.className='guideText';
  intro.textContent=S.progress.size===STAMPS.length?'已集齐 '+STAMPS.length+' 张校园印记。再去看看不同光线下的校园吧。':'选一个地点，在地图里导航或传送。用相机对准目标，出现「可打卡」时按下快门。';
  out.append(intro);
  const stamps=document.createElement('div');stamps.className='missions';out.append(stamps);
  STAMPS.forEach((t,i)=>{
    let q=atlas.lookup[t.id],done=S.progress.has(t.id);
    const b=button('',()=>openMap('photo',q),'mission'+(done?' done':''));
    b.innerHTML='<em>'+(done?icon('check'):String(i+1).padStart(2,'0'))+'</em><span><b>'+t.title+'</b><small>'+t.hint+'</small></span>'+icon('right');
    stamps.append(b);
  });
}
function nearestItem(list){
  let best=null,d=Infinity;
  for(const q of list){
    const dist=distance(P,q);
    if(dist<d){d=dist;best=q}
  }
  return best;
}
function setAction(text,fn){
  S.action=fn;$('action').hidden=!fn||S.air;
  $('action').querySelector('span').textContent=text;
}
function performAction(){if(S.action&&!S.air&&allowed()&&S.mode==='play')S.action()}
function updateContext(){
  if(!P)return;
  const flying=S.air;
  const nearest=nearestItem(atlas.outside);
  const name=P.surface.level?.title||nearest?.area||'澳门科技大学';
  if($('place').querySelector('span').textContent!==name)$('place').querySelector('span').textContent=name;
  $('keyHelp').hidden=!!(S.quiet||flying||!prefs.hints||P.pitch<-.78||performance.now()>S.showHelp);
  $('mouseHint').hidden=S.locked;
  if(flying){setAction('',null);return}
  const port=atlas.levels.nearby();
  if(port){setAction(P.surface===G?port.title:port.exit,()=>atlas.levels.cross(port));return}
  const task=STAMPS.find(t=>{
    const q=atlas.lookup[t.id];
    if(!atlas.levels.local(q))return false;
    return Math.abs(diff(P.yaw,Math.atan2(q.tx-P.x,q.ty-P.y)))<1.12&&Math.abs(P.pitch)<.9&&!S.progress.has(t.id)&&distance(P,q)<7.2;
  });
  if(task){setAction('拍下'+task.title,()=>photo.open());return}
  setAction('',null);
}
function drawCompass(){
  let angle=(S.air?air.yaw:P.yaw)/RAD;
  const labels=['北','NE','东','SE','南','SW','西','NW'];
  const center=Math.round(angle/15);
  [...$('compassTape').children].forEach((el,i)=>{
    const n=center+i-5,major=n%3===0;
    el.style.left=(50+(n*15-angle)*.85)+'%';el.classList.toggle('major',major);
    el.textContent=major?labels[((n/3)%8+8)%8]:'';
  });
}
function initInterface(){
  for(let i=0;i<11;i++)$('compassTape').append(document.createElement('i'));
  syncView();
  $('miniWrap').onclick=$('place').onclick=()=>openMap();
  $('menuBtn').onclick=openMenu;
  $('heroBtn').onclick=openDresser;
  $('journalBtn').onclick=()=>openJournal();
  $('photoBtn').onclick=()=>photo.open();
  $('action').onclick=performAction;$('perspective').onclick=switchView;
  $('resume').onclick=()=>closePanel(true);$('land').onclick=()=>toggleAir(false);
  $('backHome').onclick=()=>{closePanel(true);if(S.air)toggleAir(false);if(S.quiet)toggleHUD();clearControls();freeMouse();showTitle()};
  $('panels').onclick=e=>{if(e.target===$('panels'))closePanel()};
  for(const b of $$('.close'))b.onclick=()=>closePanel();
  for(const b of $$('#bookTabs button'))b.onclick=()=>openJournal(b.dataset.book);
  const grid=$('menuGrid');
  for(const [name,fn,ic] of [
    ['校园地图',()=>openMap(),'map'],['探索手册',()=>openJournal(),'quest'],['我的相册',()=>openJournal('album'),'album'],
    ['角色外观',openDresser,'user'],['回出生点',()=>go(atlas.lookup.N),'home'],['游戏设置',openSettings,'tune']
  ])grid.append(button(name,fn,'secondary',ic));
  $('controlList').innerHTML=(touch?['左侧摇杆移动','右侧滑动转向','按住跑步','轻点跳跃']:['WASD　移动','Shift　跑步','空格　跳跃','V　切换视角','M　地图','P　拍照','E　互动','J　手册','C　外观','T　校园时间','Shift + T　切换光线','H　隐藏界面','Esc　菜单']).map(t=>'<span>'+t+'</span>').join('')+(touch?'':'<p>拖动转向，单击锁定鼠标，按 Esc 释放。</p>')+'<p>助跑起跳可越过低障碍。想站在上面，跳到顶面上方就松开方向。</p>';
}
