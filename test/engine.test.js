'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),G=require('../engine'),R=require('../public/rules');
function setup(classes=['sentinel','duelist','arcanist','warden'],seed=42,difficulty='abyss'){
 const r=G.room('123456',G.player('P1',classes[0]),classes.length===1);
 for(let i=1;i<classes.length;i++){const p=G.player('P'+(i+1),classes[i]);p.ready=true;r.players.push(p);}
 G.start(r,{seed,difficulty,mode:'short'});return r;
}
function fight(r,kind='battle',type='brute',f=1){r.floor=f;r.act=Math.ceil(f/4);G.enter(r,{id:'test',kind,name:'Test',description:'Test',types:[type]});return r;}
function plans(r,entries){r.players.forEach((p,i)=>{if(p.hp>0&&entries[i])r.plans[p.id]=entries[i];});}
test('90 distinct skills, 52 relics, 12 classes, 12-floor map and forced boss at every fourth floor',()=>{
 assert.equal(Object.keys(R.SKILLS).length,90);assert.equal(Object.keys(R.RELICS).length,52);assert.equal(Object.keys(R.CLASSES).length,12);
 const r=setup();
 assert.equal(r.map.length,12);for(let f=1;f<=12;f++){const n=r.map[f-1];assert.equal(n.floor,f);assert.equal(new Set(n.nodes.map(x=>x.id)).size,n.nodes.length);
 if(f%4===0){assert.equal(n.nodes.length,1);assert.equal(n.nodes[0].kind,'boss');assert.equal(n.nodes[0].types[0],R.BOSSES[f/4-1]);}else assert.ok(n.nodes.every(x=>x.kind!=='boss'));}
 assert.deepEqual(setup().map,r.map);
});
test('lobby requires ready players and starts class-specific HP',()=>{
 const r=G.room('a',G.player('a'));assert.throws(()=>G.start(r));
 r.players.push(G.player('b','warden'));assert.throws(()=>G.start(r));
 r.players[1].ready=true;G.start(r,{seed:1});assert.equal(r.players[0].maxHp,115);assert.equal(r.players[1].maxHp,96);
 assert.throws(()=>G.start(r));
});
test('route vote, tie, and timeout choose displayed first route',()=>{
 const r=setup(['sentinel','duelist']);
 const [a,b]=r.players,[first,second]=r.map[0].nodes;const seq=r.seq;
 G.choose(r,a,seq,second.id);assert.equal(r.phase,'route');G.choose(r,b,seq,first.id);assert.equal(r.node.id,first.id);assert.equal(r.phase,'combat');
 assert.throws(()=>G.choose(r,a,seq,second.id));
 const q=setup(['sentinel']);G.resolve(q);assert.equal(q.node.id,q.map[0].nodes[0].id);
});
test('planning validates target, energy, cooldown, class, sequence and lock; plans visible without credentials',()=>{
 const r=fight(setup(['sentinel','arcanist'])),[a,b]=r.players,e=r.enemies[0],seq=r.seq;
 assert.throws(()=>G.planning(r,a,seq,{skill:'nova',target:e.id}));
 assert.throws(()=>G.planning(r,a,seq-1,{skill:'strike',target:e.id}));
 assert.throws(()=>G.planning(r,a,seq,{skill:'strike',target:b.id}));
 assert.throws(()=>G.planning(r,b,seq,{skill:'nova'})); // 4 energy needed
 G.planning(r,a,seq,{skill:'bulwark',target:b.id});G.lock(r,a,seq,true);assert.throws(()=>G.planning(r,a,seq,{skill:'guard'}));
 let v=G.view(r,b);assert.equal(v.players[0].plan.skill,'bulwark');assert.equal(v.players[0].locked,true);assert.ok(v.players.every(x=>!('token'in x)));
 G.lock(r,a,seq,false);G.planning(r,a,seq,{skill:'crush',target:e.id});
 G.planning(r,b,seq,{skill:'shatter',target:e.id});G.lock(r,a,seq,true);G.lock(r,b,seq,true);
 assert.ok(r.seq>seq);assert.equal(r.plans[a.id],undefined);
});
test('coordinated break cancels enemy action and carries no accumulated poise into next turn',()=>{
 const r=fight(setup(['sentinel','arcanist'])),[a,b]=r.players,e=r.enemies[0];e.hp=e.maxHp=500;e.maxPoise=5;
 e.intent={kind:'area',label:'致命波',targets:[a.id,b.id],damage:100};
 plans(r,[{skill:'crush',target:e.id},{skill:'shatter',target:e.id}]);G.resolve(r);
 assert.equal(a.hp,a.maxHp);assert.equal(b.hp,b.maxHp);assert.equal(e.poise,0);assert.equal(e.broken,false);assert.equal(a.stats.breaks+b.stats.breaks,1);
 assert.equal(a.energy,2);assert.equal(b.energy,2);assert.equal(r.turn,2);
});
test('cooldowns skip next turn, energy regeneration and guard fallback',()=>{
 const r=fight(setup(['duelist','sentinel'])),[a,b]=r.players,e=r.enemies[0];e.hp=e.maxHp=500;e.maxPoise=99;
 e.intent={kind:'single',label:'hit',targets:[b.id],damage:20};
 plans(r,[{skill:'flurry',target:e.id}]);G.resolve(r);
 assert.equal(a.energy,1);assert.equal(a.cooldowns.flurry,1);assert.equal(b.hp,b.maxHp);assert.ok(b.stats.blocked>=20);assert.equal(b.energy,5);
 assert.throws(()=>G.planning(r,a,r.seq,{skill:'flurry',target:e.id}));
 G.resolve(r);assert.equal(a.cooldowns.flurry,undefined);
});
test('shield absorbs direct damage; bleed bypasses shield and purge clears both statuses',()=>{
 const r=fight(setup(['warden','sentinel'])),[a,b]=r.players,e=r.enemies[0];e.hp=e.maxHp=500;
 b.bleed=2;b.weaken=2;b.hp=70;e.intent={kind:'single',label:'hit',targets:[b.id],damage:15};
 plans(r,[{skill:'purge',target:b.id},{skill:'guard'}]);G.resolve(r);
 assert.equal(b.bleed,0);assert.equal(b.weaken,0);assert.equal(b.hp,81);
 b.shield=30;const before=b.hp;G.hurt(r,b,6,{piercing:true});assert.equal(b.hp,before-6);assert.equal(b.shield,30);
});
test('intercept protects teammate but not multi-target or area attacks',()=>{
 const r=fight(setup(['sentinel','duelist'])),[a,b]=r.players,e=r.enemies[0];e.hp=e.maxHp=500;
 e.intent={kind:'single',label:'hit',targets:[b.id],damage:44};plans(r,[{skill:'intercept'},{skill:'strike',target:e.id}]);G.resolve(r);
 assert.equal(b.hp,b.maxHp);assert.equal(a.hp,a.maxHp-4);assert.equal(a.stats.blocked,40);
 const q=fight(setup(['sentinel','duelist','warden'])),[x,y,z]=q.players,f=q.enemies[0];q.enemies=[f];f.hp=f.maxHp=500;
 f.intent={kind:'multi',label:'hit',targets:[y.id,z.id],damage:30};plans(q,[{skill:'intercept'},{skill:'strike',target:f.id},{skill:'strike',target:f.id}]);G.resolve(q);
 assert.equal(x.hp,x.maxHp);assert.equal(y.hp,y.maxHp-30);assert.equal(z.hp,z.maxHp-30);
});
test('victory revives a downed teammate with wound and awards personal relic choices',()=>{
 const r=fight(setup(['sentinel','duelist'])),[a,b]=r.players;
 G.hurt(r,b,10000);assert.equal(b.hp,0);assert.equal(b.wounds,1);assert.equal(b.maxHp,80);
 r.enemies=r.enemies.slice(0,1);r.enemies[0].hp=1;plans(r,[{skill:'strike',target:r.enemies[0].id}]);G.resolve(r);
 assert.equal(r.phase,'reward');assert.ok(b.hp>=Math.ceil(b.maxHp*.25)-1);assert.equal(a.shards,2);assert.equal(b.shards,2);
 for(const p of r.players){const opts=G.options(r,p);assert.equal(opts.filter(x=>R.RELICS[x.id]).length,3);assert.equal(new Set(opts.map(o=>o.id)).size,opts.length);}
 const selected=G.options(r,a)[0].id;G.choose(r,a,r.seq,selected);G.choose(r,b,r.seq,'heal');assert.ok(a.relics.includes(selected));assert.ok(b.hp>20);assert.equal(r.floor,2);
});
test('shared embers revive once per target and duplicate plans cannot double-charge',()=>{
 const r=fight(setup(['sentinel','duelist','warden'])),[a,b,c]=r.players,e=r.enemies[0];r.enemies=[e];e.hp=e.maxHp=500;e.intent={kind:'barrier',label:'wait',targets:[],shield:0};
 G.hurt(r,b,10000);plans(r,[{skill:'revive',target:b.id},null,{skill:'revive',target:b.id}]);G.resolve(r);
 assert.equal(r.embers,2);assert.equal(b.hp,Math.ceil(b.maxHp*.35));assert.equal(c.energy,5);assert.equal(a.energy,1);
});
test('all-down party fails; practice rescue and phoenix are bounded',()=>{
 const r=fight(setup(['sentinel','duelist']));r.enemies=[r.enemies[0]];r.enemies[0].hp=999;r.enemies[0].intent={kind:'area',label:'doom',targets:r.players.map(p=>p.id),damage:1000};
 G.resolve(r);assert.equal(r.result.win,false);
 const q=fight(setup(['sentinel'])),p=q.players[0];q.embers=1;G.acquire(q,p,'phoenix');G.hurt(q,p,999);assert.equal(p.phoenixUsed,true);assert.ok(p.hp>0);assert.equal(q.embers,1);
 G.hurt(q,p,999);assert.equal(q.embers,0);assert.ok(p.hp>0);G.hurt(q,p,999);assert.equal(p.hp,0);
});
test('relic acquisition is unique and correct for permanent stats',()=>{
 const r=setup(['sentinel','duelist']),p=r.players[0],base=G.attackPower(p);
 G.acquire(r,p,'keen');assert.equal(G.attackPower(p),base+5);assert.equal(G.acquire(r,p,'keen'),false);
 G.acquire(r,p,'heart');assert.equal(p.maxHp,131);assert.equal(p.hp,131);
 G.acquire(r,p,'reservoir');assert.equal(p.maxEnergy,6);
});
test('elite reward offers rare relic, boss changes form next turn, difficulty and party scaling',()=>{
 const r=fight(setup(['sentinel','duelist']),'boss','gate',4),e=r.enemies[0];e.hp=Math.floor(e.maxHp*.49);G.assignIntents(r);assert.equal(e.phase,2);
 const n=fight(setup(['sentinel','duelist'],42,'nightmare'),'boss','gate',4);assert.ok(n.enemies[0].maxHp>e.maxHp);
 const four=fight(setup(),'boss','gate',4);assert.ok(four.enemies[0].maxHp/4>e.maxHp/2);assert.equal(four.enemies[0].intent.kind,'multi');assert.equal(four.enemies[0].intent.targets.length,2);
 const rare=fight(setup(['sentinel','duelist']),'elite','reaper');rare.enemies.forEach(x=>x.hp=1);plans(rare,[{skill:'strike',target:rare.enemies[0].id},{skill:'strike',target:rare.enemies.at(-1).id}]);G.resolve(rare);
 assert.equal(rare.phase,'reward');assert.ok(G.options(rare,rare.players[0]).some(x=>x.rarity==='rare'));
});
test('forge shared resource cap: no extra charge if concurrent purchases fill the lamp',()=>{
 const r=setup(['sentinel','duelist']);r.embers=2;r.players.forEach(p=>p.shards=6);
 G.enter(r,{id:'forge',kind:'forge',name:'forge'});const [a,b]=r.players;G.choose(r,a,r.seq,'kindle');G.choose(r,b,r.seq,'kindle');
 assert.equal(r.embers,3);assert.equal(a.shards+b.shards,8);assert.equal(r.phase,'route');
});
test('camp heals wounds; event HP costs are nonlethal; cache gives a relic',()=>{
 const r=setup(['sentinel','duelist']),[a,b]=r.players;a.wounds=1;a.maxHp-=8;a.hp=40;
 G.enter(r,{id:'camp',kind:'camp',name:'camp'});G.choose(r,a,r.seq,'repair');G.choose(r,b,r.seq,'rest');assert.equal(a.wounds,0);assert.equal(a.maxHp,115);assert.ok(a.hp>40);
 G.enter(r,{id:'shrine',kind:'event',event:'shrine',name:'shrine'});a.hp=2;G.choose(r,a,r.seq,'sacrifice');G.choose(r,b,r.seq,'study');assert.equal(a.hp,1);assert.equal(a.relics.length,1);assert.equal(b.shards,3);
 G.enter(r,{id:'cache',kind:'cache',name:'cache'});G.choose(r,a,r.seq,'relic');G.choose(r,b,r.seq,'shards');assert.equal(a.relics.length,2);assert.equal(b.shards,7);
});
test('final boss victory and rematch keep identity while resetting run progress',()=>{
 const r=fight(setup(['sentinel','duelist']),'boss','core',12),[a,b]=r.players,id=a.id,token=a.token;r.enemies[0].hp=1;
 plans(r,[{skill:'strike',target:'e1'},{skill:'guard'}]);G.resolve(r);assert.equal(r.result.win,true);assert.equal(r.phase,'result');
 G.rematch(r);assert.equal(r.phase,'lobby');assert.equal(r.players[0].id,id);assert.equal(r.players[0].token,token);assert.equal(r.players[0].relics.length,0);assert.equal(r.floor,0);assert.equal(r.players[0].hp,115);
});

test('story map has nine distinct bosses; endless extends beyond 36 with bounded map and return vote',()=>{
 const r=G.room('x',G.player('a','oracle'),false);r.players.push(G.player('b','chrono'));r.players[1].ready=true;G.start(r,{seed:42,mode:'endless'});
 for(let f=1;f<=48;f++){
  assert.equal(r.floor,f);assert.ok(r.map.find(n=>n.floor===f));G.advance(r);
  if(f%4===0){assert.equal(r.phase,'checkpoint');const choice=f===48?'retreat':'continue';const seq=r.seq;r.players.forEach(p=>G.choose(r,p,seq,choice));}
 }
 assert.equal(r.result.win,true);assert.equal(r.result.cleared,48);assert.ok(r.map.length<=26);
 G.rematch(r);r.players[1].ready=true;G.start(r,{seed:42,mode:'story'});assert.equal(r.map.length,36);
 assert.equal(new Set(r.map.filter(n=>n.floor%4===0).map(n=>n.nodes[0].types[0])).size,9);
});
test('equipment stats, private bag, talent, skill training, loadout and max level enforce limits',()=>{
 const P=require('../progression'),r=setup(['monk','alchemist']),[a,b]=r.players;
 G.grantXp(r,a,400);assert.ok(a.level>=4);assert.ok(G.skillList(a).includes(R.CLASSES.monk.ultimate));assert.ok(a.talentPoints>=3);
 const atk=G.attackPower(a);G.buildAction(r,a,r.seq,{action:'talent',key:'might'});assert.equal(G.attackPower(a),atk+2);
 const item=P.generate(r,G.rng,{min:4,slot:'weapon'});G.dropGear(r,a,item);assert.equal(a.equipment.weapon,item.id);
 const second=P.generate(r,G.rng,{min:0,slot:'weapon'});G.dropGear(r,a,second);
 const v=G.view(r,a);assert.equal(v.players[0].attack,G.attackPower(a));assert.equal(v.players[0].inventory.length,2);assert.equal(v.players[1].inventory,undefined);
 assert.throws(()=>G.buildAction(r,b,r.seq,{action:'equip',itemId:second.id,slot:'weapon'}));
 assert.throws(()=>G.buildAction(r,a,r.seq,{action:'salvage',itemId:item.id}));
 G.buildAction(r,a,r.seq,{action:'equip',itemId:second.id,slot:'weapon'});assert.equal(a.equipment.weapon,second.id);
 const shards=a.shards;G.buildAction(r,a,r.seq,{action:'salvage',itemId:item.id});assert.equal(a.shards,shards+P.value(item));
 for(const k of R.LEARNABLE.slice(0,5))assert.equal(G.acquireSkill(r,a,k),true);
 assert.equal(a.loadout.length,4);assert.throws(()=>G.buildAction(r,a,r.seq,{action:'loadout',key:R.LEARNABLE[4]}));
 G.buildAction(r,a,r.seq,{action:'loadout',key:R.LEARNABLE[0]});G.buildAction(r,a,r.seq,{action:'loadout',key:R.LEARNABLE[4]});assert.ok(G.skillList(a).includes(R.LEARNABLE[4]));
 a.shards=100;G.buildAction(r,a,r.seq,{action:'train',key:'iron_palm'});assert.equal(a.skillRanks.iron_palm,2);assert.equal(a.shards,95);
 G.grantXp(r,a,1e8);assert.equal(a.level,R.MAX_LEVEL);assert.equal(a.xp,0);
 fight(r);assert.throws(()=>G.buildAction(r,a,r.seq,{action:'talent',key:'might'}));
});
test('merchant supports multiple purchases, prevents duplicate payments and exits per player',()=>{
 const r=setup(['oracle','chrono']),[a,b]=r.players;a.shards=100;G.enter(r,{id:'shop',kind:'merchant',name:'merchant'});
 const [x,y]=G.options(r,a).filter(o=>o.id.startsWith('buy:')),seq=r.seq;
 G.choose(r,a,seq,x.id);G.choose(r,a,seq,y.id);assert.equal(a.inventory.length,2);assert.equal(a.shards,100-x.cost-y.cost);assert.throws(()=>G.choose(r,a,seq,x.id));
 G.choose(r,a,seq,'skip');assert.throws(()=>G.choose(r,a,seq,G.options(r,a).find(o=>o.id.startsWith('buy:')).id));G.choose(r,b,seq,'skip');assert.equal(r.phase,'route');
});
test('all twelve classes can execute their four skills and ultimate with finite values',()=>{
 for(const [id,c] of Object.entries(R.CLASSES))for(const k of [...c.skills,c.ultimate]){
  const r=setup([id,'warden']),[a,b]=r.players;G.grantXp(r,a,2000);fight(r);a.energy=a.maxEnergy;a.charge=R.ULT_CHARGE;
  r.enemies.forEach(e=>{e.hp=e.maxHp=99999;e.maxPoise=99;e.intent={kind:'barrier',label:'wait',targets:[],shield:0,damage:0};});b.hp=Math.floor(b.maxHp*.5);
  const s=R.SKILLS[k],target=s.target==='enemy'?r.enemies[0].id:s.target==='ally'?b.id:null;
  G.planning(r,a,r.seq,{skill:k,target});G.resolve(r);assert.ok(Number.isFinite(a.hp)&&Number.isFinite(b.hp)&&r.enemies.every(e=>Number.isFinite(e.hp)),k);
  assert.ok(r.log.some(l=>l.text.includes(s.name)),k);if(s.ultimate)assert.equal(a.charge,0,k);
 }
});
