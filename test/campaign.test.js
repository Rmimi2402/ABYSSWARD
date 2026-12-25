const {test}=require('node:test'),assert=require('node:assert/strict');
const G=require('../engine'),R=require('../public/rules');
const {CLASSES,SKILLS,RELICS}=R;
function run(seed,classes,mode='abyss',strategy=true,elite=false,expedition='story',stop=0){
 const r=G.room('123456',G.player('p1',classes[0]),classes.length===1);for(let i=1;i<classes.length;i++){const p=G.player('p'+(i+1),classes[i]);p.ready=true;r.players.push(p);}
 G.start(r,{seed,difficulty:mode,mode:expedition});let events=0,turns=0,lowest=100,used=new Set();
 while(r.phase!=='result'&&events++<500){
  if(r.phase==='combat'){
   const living=G.alive(r),es=G.enemies(r),target=[...es].sort((a,b)=>a.hp-b.hp)[0];
   let remainingPoise=target.maxPoise-target.poise;
   const sorted=[...living].sort((a,b)=>({arcanist:0,sentinel:1,warden:2,duelist:3}[a.classId]-{arcanist:0,sentinel:1,warden:2,duelist:3}[b.classId]));
   const danger=Object.fromEntries(living.map(p=>[p.id,es.filter(e=>e.intent.targets.includes(p.id)).reduce((s,e)=>s+e.intent.damage,0)]));
   const access=(p,k)=>p.energy>=SKILLS[k].cost&&!(p.cooldowns[k]>0);
   for(const p of sorted){
    let skill='strike',t=target.id;
    if(strategy){
     const weak=[...living].sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0],injured=living.filter(x=>x.maxHp-x.hp>=20);
     const fallen=r.players.find(x=>x.hp===0);
     if(fallen&&r.embers&&access(p,'revive')&&p.classId!=='duelist'){skill='revive';t=fallen.id;}
     else if(p.classId==='warden'&&injured.length>=2&&access(p,'sanctuary')){skill='sanctuary';t=null;}
     else if(p.classId==='warden'&&weak.hp<weak.maxHp*.58&&access(p,'mend')){skill='mend';t=weak.id;}
     else if(p.classId==='warden'&&(weak.bleed||weak.weaken)&&weak.hp<weak.maxHp*.85&&access(p,'purge')){skill='purge';t=weak.id;}
     else if(p.classId==='sentinel'&&living.filter(x=>danger[x.id]>=16).length>=2&&access(p,'rally')&&target.hp>living.length*20){skill='rally';t=null;}
     else if(p.classId==='sentinel'&&weak!==p&&danger[weak.id]>weak.hp*.8&&access(p,'bulwark')){skill='bulwark';t=weak.id;}
     else if(p.hp<p.maxHp*.4&&access(p,'firstaid')&&danger[p.id]<p.hp+22){skill='firstaid';t=null;}
     else if(p.classId==='arcanist'&&remainingPoise<=3&&access(p,'shatter')){skill='shatter';remainingPoise-=3;}
     else if(p.classId==='sentinel'&&access(p,'crush')){skill='crush';remainingPoise-=3;}
     else if(p.classId==='arcanist'&&es.length>=2&&access(p,'nova')){skill='nova';t=null;}
     else if(p.classId==='arcanist'&&es.length>=2&&access(p,'storm')){skill='storm';t=null;}
     else if(p.classId==='arcanist'&&target.vulnerable===0&&access(p,'hex')){skill='hex';remainingPoise--;}
     else if(p.classId==='arcanist'&&access(p,'shatter')){skill='shatter';remainingPoise-=3;}
     else if(p.classId==='duelist'&&target.hp/target.maxHp<=.35&&access(p,'execute')){skill='execute';}
     else if(p.classId==='duelist'&&access(p,'flurry')){skill='flurry';remainingPoise-=2;}
     else if(p.classId==='duelist'&&access(p,'rend')){skill='rend';remainingPoise--;}
     else if(p.classId==='duelist'&&danger[p.id]>=10&&access(p,'riposte')){skill='riposte';remainingPoise--;}
     else if(p.classId==='warden'&&access(p,'judgment')){skill='judgment';remainingPoise--;}
     else if(remainingPoise===2&&access(p,'feint')&&target.hp>living.length*12){skill='feint';remainingPoise-=2;}
     else if(p.energy<=1&&danger[p.id]>=8&&target.hp>living.length*15){skill='focus';t=null;}
    }
    r.plans[p.id]={skill,target:t};used.add(skill);
   }
   G.resolve(r);turns++;lowest=Math.min(lowest,...r.players.map(p=>p.hp/p.maxHp*100));
  }else{
   const picks=r.players.map(p=>{
    const opts=G.options(r,p);if(r.phase==='route'){
     if(estimate(r)<.7&&opts.some(n=>n.kind==='camp'))return opts.find(n=>n.kind==='camp').id;
     if(estimate(r)>.8&&elite&&opts.some(n=>n.kind==='elite'))return opts.find(n=>n.kind==='elite').id;
     for(const k of ['camp','forge','cache','event','battle','boss','elite']){const n=opts.find(n=>n.kind===k);if(n)return n.id;}
    }
    if(r.phase==='reward'){if(p.hp/p.maxHp<.64)return 'heal';const priority=['spark','keen','blood','medic','heart','reservoir','vigor','crucible','iron','laststand','phoenix','brace','rupture','clarity'];return priority.find(k=>opts.some(o=>o.id===k))||opts[0].id;}
    if(r.phase==='merchant')return 'skip';
    if(r.phase==='checkpoint')return r.floor>=stop&&stop?'retreat':'continue';
    if(r.phase==='camp')return p.wounds&&p.hp>p.maxHp*.5?'repair':'rest';
    if(r.phase==='forge')return p.shards>=3?(p.hp>p.maxHp*.7?'temper':'armor'):'repair';
    if(r.phase==='cache')return p.hp/p.maxHp<.5?'heal':'relic';
    if(r.phase==='event'){const safe=opts.find(o=>['rest','pass','repair'].includes(o.id));return (p.hp/p.maxHp>.8&&opts.some(o=>o.id==='sacrifice')?'sacrifice':safe?.id)||opts.at(-1).id;}
    return opts[0].id;
   });r.players.forEach((p,i)=>r.choices[p.id]=picks[i]);G.resolve(r);
  }
 }
 return {win:r.result?.win,reason:r.result?.reason,floor:r.floor,turns,lowest,downs:r.players.reduce((n,p)=>n+p.stats.downs,0),used:[...used],hp:r.players.map(p=>p.hp),relics:r.players.map(p=>p.relics)};
}
function estimate(r){return r.players.reduce((n,p)=>n+p.hp/p.maxHp,0)/r.players.length;}
test('seeded complete 4-player expedition succeeds using coordinated skills and fails with basic attacks only',()=>{
 const team=['sentinel','duelist','arcanist','warden'];
 const good=run(42,team,'nightmare',true,true);
 const bad=run(42,team,'nightmare',false,false);
 assert.equal(good.win,true);assert.equal(good.floor,36);assert.equal(bad.win,false);
 assert.ok(good.used.includes('crush')&&good.used.includes('shatter')&&good.used.includes('judgment'));
});

test('6-player long expedition and endless expedition to floor 48, 2-player campaign',()=>{
 const six=['sentinel','duelist','arcanist','warden','duelist','warden'];
 const story=run(42,six,'abyss',true,true);
 assert.equal(story.win,true);assert.equal(story.floor,36);
 const endless=run(42,six,'abyss',true,true,'endless',48);
 assert.equal(endless.win,true);assert.equal(endless.floor,48);assert.match(endless.reason,/帰還/);
 const two=run(42,['sentinel','warden'],'abyss',true,true);
 assert.equal(two.win,true);assert.equal(two.floor,36);
});
