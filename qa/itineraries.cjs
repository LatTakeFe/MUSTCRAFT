'use strict';
// Independent enumeration of valid entrances and exits. Compare the active
// HUD's choice with the sum of the actual routes on the relevant walk meshes.
// Both ends of a walk-through gate coincide. Distances include physical hallways and stairs.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),Grounds=require('../engine/walkmesh.js');
const Network=require('../src/levels.js'),data=require('../assets/game-data.json');
const sha=name=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex');
let buf=zlib.inflateSync(fs.readFileSync(path.join(root,'assets/campus.bin')));
const map=JSON.parse(buf.toString('utf8',4,4+buf.readUInt32LE(0))).map;buf=null;
const g=new Grounds(map,require('../assets/contacts.json')).useGraph(data.nav);
const net=new Network(g,Grounds);
const layers=Object.fromEntries(Object.values(map.levels).map(d=>[d.id,Grounds.level(d)]));
const station=id=>{
 const p=data.places.find(v=>v[0]===id);assert(p,id);
 return {x:p[3],y:p[4],id}
};
const lengths=new Map();
function metres(a,b){
 assert.equal(a.level,b.level);
 const key=[a.level||'',a.id,b.id].join('/');
 if(!lengths.has(key)){
  const r=(layers[a.level]||g).route([a.x,a.y],[b.x,b.y]);
  assert.ok(r&&r.length>=2,key);
  lengths.set(key,r.slice(1).reduce((sum,[x,y],i)=>sum+Math.hypot(x-r[i][0],y-r[i][1]),0))
 }
 return lengths.get(key)
}
const ports=k=>net.ports.filter(p=>p.level===k);
function all(a,b){
 const options=[];
 if(a.level===b.level)options.push([b,metres(a,b)]);
 else if(!a.level)for(const e of ports(b.level))options.push([e.street,metres(a,e.street)+metres(e.landing,b)]);
 else if(!b.level)for(const x of ports(a.level))options.push([x.landing,metres(a,x.landing)+metres(x.street,b)]);
 else for(const x of ports(a.level))for(const e of ports(b.level)){
  options.push([x.landing,metres(a,x.landing)+metres(x.street,e.street)+metres(e.landing,b)])
 }
 return options.sort((a,b)=>a[1]-b[1])
}
let total=0,alternatives=0,maxError=0;
function verify(a,b){
 const opts=all(a,b);assert.ok(opts.length);alternatives+=opts.length;
 const journey=net.itinerary(a,b);
 const best=opts[0][1];const error=Math.abs(journey.metres-best);
 assert.ok(error<.0001,a.id+' to '+b.id+' expected '+best+', got '+journey.metres);
 assert.ok(opts.some(([q,n])=>q.id===journey.to.id&&Math.abs(n-best)<.0001));
 assert.deepEqual(journey.line[0],[a.x,a.y]);
 assert.deepEqual(journey.line.at(-1),[journey.to.x,journey.to.y]);
 // The in-game polyline advances by dropping points as the player walks.
 journey.line.shift();
 assert.deepEqual(net.itinerary(a,b).line[0],[a.x,a.y],'mutated route cache');
 total++;maxError=Math.max(maxError,error)
}
const areas=['H','A','N','I','IT','IUP','IFR','J','R','P','G','NW','NKS','ME','MXB','IW','Q'];
for(const area of areas)for(const p of net.places.filter(x=>['JH','RL'].includes(x.level)))verify(station(area),p);
const inbound=total;
for(const a of net.places){
 for(const b of net.places)if(a!==b)verify(a,b);
 for(const b of ['IUP','N','P'])verify(a,station(b))
}
for(const key of Object.keys(layers)){
 const list=ports(key);assert.equal(new Set(list.map(p=>p.street.name)).size,list.length)
}
assert.equal(inbound,153);assert.equal(total,408);
const result={sha256:sha('MUSTCRAFT.html'),mesh:sha('assets/campus.bin'),code:sha('src/levels.js'),
 inbound,localAndOutbound:total-inbound,journeys:total,alternatives,maxErrorMetres:maxError};
console.log(result);
if(process.argv.includes('--write')){
 fs.mkdirSync(path.join(__dirname,'venues'),{recursive:true});
 fs.writeFileSync(path.join(__dirname,'venues/itineraries.json'),JSON.stringify(result,null,2)+'\n')
}
