'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),G=require('../engine'),R=require('../public/rules'),P=require('../progression');
function setup(classes=['sentinel','duelist','arcanist','warden'],mode='story',seed=42){const r=G.room('x',G.player('p1',classes[0]),classes.length===1);for(let i=1;i<classes.length;i++){const p=G.player('p'+(i+1),classes[i]);p.ready=true;r.players.push(p);}G.start(r,{seed,mode,seconds:600,prepSeconds:900});return r;}
function fight(r,kind='battle',type='brute',floor=1){r.floor=floor;r.act=Math.ceil(floor/4);G.enter(r,{id:'test',kind,name:'test',description:'test',types:[type]});return r;}
function order(r,units){r.initiative=units.map(u=>({id:u.id,name:u.name,enemy:!!u.type,min:1,max:100,roll:50}));}
function quiet(e){e.hp=e.maxHp=10000;e.maxPoise=1000;e.intent={kind:'barrier',label:'wait',targets:[],shield:0,damage:0};}
function plan(r,p,k,target=null){if(!p.loadout.includes(k))p.loadout=[k,'strike'];p.energy=p.maxEnergy;G.planning(r,p,r.seq,{skill:k,target});}
test('content and role ownership',()=>{assert.equal(Object.keys(R.SKILLS).length,322);assert.equal(Object.keys(R.GEAR).length,144);assert.equal(R.LEARNABLE.length,196);assert.equal(Object.keys(R.CLASSES).length,24);assert.equal(Object.keys(R.RELICS).length,85);assert.equal(Object.keys(R.TALENTS).length,10);assert.equal(Object.keys(R.EVENTS).length,56);for(const id of Object.keys(R.CLASSES))assert.ok(R.learnableFor({classId:id}).length>=7);});
test('lobby readiness, preparation deadline, 36 floors and route tie',()=>{const r=G.room('x',G.player('a'));assert.throws(()=>G.start(r));const b=G.player('b','warden');r.players.push(b);assert.throws(()=>G.start(r));b.ready=true;G.start(r,{seed:42,seconds:900,prepSeconds:1200});assert.equal(r.phase,'prepare');assert.equal(r.seconds,600);assert.equal(r.prepSeconds,900);assert.equal(r.map.length,36);assert.equal(new Set(r.map.filter(n=>n.floor%4===0).map(n=>n.nodes[0].types[0])).size,9);let seq=r.seq;G.choose(r,r.players[0],seq,'ready');G.choose(r,r.players[0],seq,'unready');assert.ok(!r.choices[r.players[0].id]);G.choose(r,r.players[0],seq,'ready');G.choose(r,b,seq,'ready');assert.equal(r.phase,'route');const [first,second]=r.map[0].nodes;seq=r.seq;G.choose(r,r.players[0],seq,second.id);G.choose(r,b,seq,first.id);assert.equal(r.node.id,first.id);assert.throws(()=>G.choose(r,b,seq,first.id));});
test('fixed common and ultimate slots, class-only equipment, paid rank refund and preview',()=>{const r=setup(['warden','duelist']),[a,b]=r.players;assert.equal(a.loadout.length,4);assert.throws(()=>G.buildAction(r,a,r.seq,{action:'loadout',key:'revive'}));assert.equal(G.acquireSkill(r,a,'v3_duelist_0'),false);assert.equal(G.acquireSkill(r,a,'v3_warden_0'),true);assert.equal(a.loadout.length,5);assert.throws(()=>G.buildAction(r,a,r.seq,{action:'loadout',key:'guard'}));assert.throws(()=>G.buildAction(r,a,r.seq,{action:'loadout',key:R.CLASSES.warden.ultimate}));G.grantXp(r,a,500);assert.ok(G.skillList(a).includes(R.CLASSES.warden.ultimate));assert.ok(R.COMMON.every(k=>G.skillList(a).includes(k)));G.buildAction(r,a,r.seq,{action:'loadout',key:'mend'});assert.ok(!G.skillList(a).includes('mend'));G.buildAction(r,a,r.seq,{action:'loadout',key:'mend'});a.insight=1000;const before=G.previews(a,r,'mend')[0].text;const n=a.insight;G.buildAction(r,a,r.seq,{action:'train',key:'mend'});assert.equal(n-a.insight,R.trainCost(1));assert.notEqual(G.previews(a,r,'mend')[0].text,before);assert.match(G.previews(a,r,'mend')[0].text,/\(\+\d+\)/);G.trainSkill(r,a,'mend');G.buildAction(r,a,r.seq,{action:'untrain',key:'mend'});assert.equal(a.insight,n-R.trainCost(1));G.buildAction(r,a,r.seq,{action:'untrain',key:'mend'});assert.equal(a.insight,n);assert.equal(a.skillRanks.mend,1);assert.ok(R.trainCost(10)>R.trainCost(1));assert.equal(R.SKILL_RANK_MAX,15);});
test('talent reset returns exact points and speed stats, gear private and equip validates slot',()=>{const r=setup(['monk','alchemist']),[a,b]=r.players;G.grantXp(r,a,1000);const total=a.talentPoints,base=G.view(r,a).players[0].fullStats.speedMin;G.buildAction(r,a,r.seq,{action:'talent',key:'agility'});assert.equal(G.view(r,a).players[0].fullStats.speedMin,base+1);G.buildAction(r,a,r.seq,{action:'refundTalent',key:'agility'});assert.equal(a.talentPoints,total);G.buildAction(r,a,r.seq,{action:'talent',key:'might'});G.buildAction(r,a,r.seq,{action:'resetTalents'});assert.equal(a.talentPoints,total);assert.deepEqual(a.talents,{});const i=P.generate(r,G.rng,{slot:'weapon'});G.dropGear(r,a,i);assert.equal(a.equipment.weapon,i.id);assert.throws(()=>G.buildAction(r,b,r.seq,{action:'equip',itemId:i.id,slot:'weapon'}));const v=G.view(r,a);assert.equal(v.players[0].inventory.length,1);assert.equal(v.players[1].inventory,undefined);assert.ok(v.players.every(p=>!('token'in p)));});
test('initiative is generated first and higher dice enemy acts first, dead actor does not act',()=>{const r=fight(setup(['duelist','warden'])),[a,b]=r.players,e=r.enemies[0];assert.equal(r.initiative.length,3);assert.ok(r.initiative.every(x=>x.roll>=x.min&&x.roll<=x.max));assert.deepEqual(r.initiative.map(x=>x.roll),[...r.initiative].map(x=>x.roll).sort((a,b)=>b-a));quiet(e);e.intent={kind:'single',label:'doom',targets:[a.id],damage:999};order(r,[e,a,b]);plan(r,a,'strike',e.id);plan(r,b,'strike',e.id);G.resolve(r);assert.equal(a.hp,0);assert.equal(a.stats.damage,0);assert.ok(b.stats.damage>0);assert.equal(r.turn,2);});
test('no unarmed/foreign/energy/sequence/locked action can pass API planner',()=>{const r=fight(setup(['sentinel','duelist'])),[a,b]=r.players,e=r.enemies[0];assert.throws(()=>G.planning(r,a,r.seq,{skill:'mend',target:b.id}));a.loadout=a.loadout.filter(k=>k!=='crush');assert.throws(()=>G.planning(r,a,r.seq,{skill:'crush',target:e.id}));assert.throws(()=>G.planning(r,a,r.seq-1,{skill:'strike',target:e.id}));assert.throws(()=>G.planning(r,a,r.seq,{skill:'strike',target:b.id}));a.energy=0;assert.throws(()=>G.planning(r,a,r.seq,{skill:'bulwark',target:b.id}));G.planning(r,a,r.seq,{skill:'strike',target:e.id});G.lock(r,a,r.seq,true);assert.throws(()=>G.planning(r,a,r.seq,{skill:'strike',target:e.id}));assert.equal(G.view(r,b).players[0].plan.skill,'strike');G.lock(r,a,r.seq,false);});
test('energy not instantly replenished, ultimate starts no higher than 2 and must reach 10',()=>{const r=setup(['chrono','warden']),[a,b]=r.players;G.grantXp(r,a,600);G.acquire(r,a,'starlight');G.acquire(r,a,'clockwork');fight(r);const e=r.enemies[0];quiet(e);assert.equal(a.maxEnergy,100);assert.equal(a.charge,2);a.loadout=[R.CLASSES.chrono.ultimate,'focus','strike'];a.energy=100;assert.throws(()=>G.planning(r,a,r.seq,{skill:R.CLASSES.chrono.ultimate}));for(let i=0;i<8;i++){quiet(e);plan(r,a,'strike',e.id);G.resolve(r);}assert.equal(a.charge,10);a.energy=100;G.planning(r,a,r.seq,{skill:R.CLASSES.chrono.ultimate});G.resolve(r);assert.equal(a.charge,0);assert.ok(r.battleLog.some(l=>l.text.includes(R.SKILLS[R.CLASSES.chrono.ultimate].name+'（E -28')));});
test('break over maximum remains visibly broken, one skipped action, +25% damage and reset after next turn',()=>{const r=fight(setup(['monk','arcanist']),'boss','gate',4),[a,b]=r.players,e=r.enemies[0];quiet(e);e.maxPoise=5;e.poise=4;e.intent={kind:'area',label:'doom',targets:[a.id,b.id],damage:90};order(r,[a,e,b]);const hp=a.hp;plan(r,a,'iron_palm',e.id);plan(r,b,'strike',e.id);G.resolve(r);assert.equal(e.poise,5);assert.equal(e.broken,true);assert.equal(e.breakSkip,false);assert.equal(a.hp,hp);assert.ok(G.view(r,a).enemies[0].statuses.some(x=>x.key==='break'));const formula=G.attackFormula(b,e,30,'strike').normal;e.broken=false;assert.ok(formula>G.attackFormula(b,e,30,'strike').normal);e.broken=true;quiet(e);order(r,[a,b,e]);G.resolve(r);assert.equal(e.broken,false);assert.equal(e.poise,0);});
test('persistent and instant shields consume separately and expire; multihit intercept shares all allies',()=>{const r=fight(setup(['sentinel','duelist','warden'])),[a,b,c]=r.players,e=r.enemies[0];r.enemies=[e];quiet(e);e.intent={kind:'area',label:'area',targets:[a.id,b.id,c.id],damage:30};order(r,[a,e,b,c]);plan(r,a,'intercept');plan(r,b,'strike',e.id);plan(r,c,'strike',e.id);const bHp=b.hp,cHp=c.hp;G.resolve(r);assert.equal(bHp-b.hp,15);assert.equal(cHp-c.hp,15);assert.ok(r.battleLog.some(x=>x.text.includes('肩代わり')));quiet(e);order(r,[a,b,c,e]);plan(r,a,'bulwark',b.id);G.resolve(r);assert.ok(b.barriers.some(v=>v.turns===2));assert.equal(a.shield,0);const old=b.hp;G.hurt(r,b,10,{source:'test'});assert.equal(b.hp,old);assert.ok(b.barriers[0].amount<30);for(let i=0;i<2;i++){quiet(e);G.resolve(r);}assert.equal(b.barriers.length,0);});
test('healer immediate and persistent effects, tiered DOT and cleansing; nonhealer firstaid weak',()=>{const r=fight(setup(['warden','duelist'])),[a,b]=r.players,e=r.enemies[0];quiet(e);order(r,[a,b,e]);b.hp=20;plan(r,a,'mend',b.id);plan(r,b,'strike',e.id);G.resolve(r);assert.ok(b.hp>=60);b.hp=30;quiet(e);plan(r,a,'sanctuary');plan(r,b,'strike',e.id);G.resolve(r);assert.ok(b.hots[0].turns===2&&b.hp>30);const weak=G.previews(b,r,'firstaid')[0].text;assert.match(weak,/即時HP [1-9]$/);G.applyStatus(r,b,'poison',3,3,e.id);assert.ok(G.effectDetails(b).some(o=>o.key==='poison'&&o.tier===3));quiet(e);plan(r,a,'purge',b.id);G.resolve(r);assert.equal(b.effects.poison,undefined);});
test('late bosses HP and poise grow, affix detail tier visible',()=>{const a=fight(setup(),'boss','gate',4),b=fight(setup(),'boss','finale',36);assert.ok(b.enemies[0].maxHp>a.enemies[0].maxHp*4);assert.ok(b.enemies[0].maxPoise>a.enemies[0].maxPoise);const e=b.enemies[0];e.affix='frenzy';e.affixTier=5;assert.match(G.view(b,b.players[0]).enemies[0].affixDescription,/40%/);});
test('reward count and rarity are probabilistic; skills owner-only and gear count variable',()=>{const counts=new Set(),sizes=new Set();let rare=0,relics=0;for(let seed=1;seed<=100;seed++){const r=fight(setup(['monk','warden'],'story',seed)),[a,b]=r.players,e=r.enemies[0];r.enemies=[e];e.hp=1;order(r,[a,b,e]);plan(r,a,'strike',e.id);G.resolve(r);assert.equal(r.phase,'reward');for(const p of r.players){const opts=G.options(r,p);const rs=opts.filter(x=>R.RELICS[x.id]);counts.add(rs.length);sizes.add(opts.length);rare+=rs.filter(x=>x.rarity!=='common').length;relics+=rs.length;for(const x of opts.filter(o=>o.id.startsWith('learn:')))assert.equal(R.SKILLS[x.id.slice(6)].owner,p.classId);}}assert.ok(counts.has(0)&&counts.size>=3);assert.ok(sizes.size>=3);assert.ok(rare/relics<.30);});
test('merchant purchases multiple items, duplicate rejection, prepare phase and endless return',()=>{const r=setup(['oracle','chrono'],'endless'),[a,b]=r.players;a.shards=100;G.enter(r,{id:'shop',kind:'merchant',name:'merchant'});const [x,y]=G.options(r,a).filter(o=>o.id.startsWith('buy:')),seq=r.seq;G.choose(r,a,seq,x.id);G.choose(r,a,seq,y.id);assert.equal(a.inventory.length,2);assert.throws(()=>G.choose(r,a,seq,x.id));G.choose(r,a,seq,'skip');G.choose(r,b,seq,'skip');assert.equal(r.phase,'prepare');for(let f=r.floor;f<=48;f++){r.floor=f;G.advance(r);if(f%4===0){assert.equal(r.phase,'checkpoint');const c=f===48?'retreat':'continue';const seq=r.seq;r.players.forEach(p=>G.choose(r,p,seq,c));}}assert.equal(r.result.cleared,48);assert.equal(r.result.win,true);assert.ok(r.map.length<30);});
test('all 322 skills execute safely from valid loadouts; every effect preview is finite',()=>{for(const [k,sk] of Object.entries(R.SKILLS)){const owner=sk.owner||Object.keys(R.CLASSES).find(id=>[...R.CLASSES[id].skills,R.CLASSES[id].ultimate].includes(k))||'warden';const r=setup([owner,'monk','warden']),[a,b,c]=r.players;G.grantXp(r,a,2000);if(sk.learnable)assert.equal(G.acquireSkill(r,a,k),true);fight(r);const e=r.enemies[0];quiet(e);b.hp=30;a.charge=10;a.energy=a.maxEnergy;a.ammo=4;a.echo=3;if(R.CLASSES[a.classId].resource)a[R.CLASSES[a.classId].resource.key]=R.CLASSES[a.classId].resource.max;a.loadout=[k];if(sk.target==='down')c.hp=0;const target=sk.target==='enemy'?e.id:sk.target==='ally'?b.id:sk.target==='down'?c.id:null;order(r,[a,b,c,e]);G.planning(r,a,r.seq,{skill:k,target,...(sk.target==='selected'?{targets:[c.id]}:{})});const preview=G.previews(a,r,k);assert.ok(preview.length>0&&!JSON.stringify(preview).includes('NaN'),k);G.resolve(r);assert.ok(r.players.every(p=>Number.isFinite(p.hp)&&Number.isFinite(p.energy)),k);assert.ok(r.battleLog.some(l=>l.text.includes(sk.name)),k);}});
test('battle and exploration logs separated; rematch retains identity',()=>{const r=fight(setup(['sentinel','warden'])),[a,b]=r.players,e=r.enemies[0];quiet(e);order(r,[a,b,e]);plan(r,a,'strike',e.id);G.resolve(r);assert.ok(r.battleLog.some(x=>x.kind==='attack'));assert.ok(r.log.every(x=>x.channel==='explore'));assert.ok(r.battleLog.every(x=>x.channel==='battle'));G.finish(r,false,'test');const id=a.id,token=a.token;G.rematch(r);assert.equal(r.phase,'lobby');assert.equal(r.players[0].id,id);assert.equal(r.players[0].token,token);assert.equal(r.players[0].inventory.length,0);});

test('E carry, level-scaled focus shield ignoring shield bonuses, specific gear refinement outside forge',()=>{const r=setup(['monk','warden']),[a,b]=r.players;a.energy=92;const gear=P.generate(r,G.rng,{slot:'armor'});G.dropGear(r,a,gear);a.ore=15;const shards=a.shards;G.buildAction(r,a,r.seq,{action:'refineItem',itemId:gear.id});assert.equal(gear.refine,1);assert.equal(a.ore,12);assert.equal(a.shards,shards);G.grantXp(r,a,4000);a.talents.devotion=12;fight(r);assert.ok(a.energy>=92);const preview=G.previews(a,r,'focus').find(o=>o.type==='shield');assert.equal(preview.metrics.shield,5+Math.min(14,Math.floor((a.level-1)/4))+Math.min(6,Math.floor(G.view(r,a).players[0].fullStats.defense/6)));a.energy=80;G.enter(r,{id:'second',kind:'battle',name:'test',types:['brute']});assert.ok(a.energy>=80);});
test('live resolution executes a single actor per step, fastest skills override dice, all clients see action',()=>{const r=fight(setup(['sentinel','warden'])),[a,b]=r.players,e=r.enemies[0];r.enemies=[e];r.liveResolution=true;a.energy=100;b.energy=100;quiet(e);r.initiative=[{id:e.id,name:e.name,enemy:true,roll:99,min:1,max:100},{id:b.id,name:b.name,enemy:false,roll:70,min:1,max:100},{id:a.id,name:a.name,enemy:false,roll:1,min:1,max:100}];plan(r,a,'intercept');plan(r,b,'strike',e.id);G.resolve(r);assert.equal(r.phase,'resolving');assert.equal(r.resolution.index,0);assert.equal(r.initiative[0].id,a.id);assert.throws(()=>G.planning(r,a,r.seq,{skill:'strike',target:e.id}));G.resolve(r);assert.equal(r.resolution.index,1);const v=G.view(r,b);assert.equal(v.resolution.active.id,a.id);assert.ok(v.resolution.lines.some(l=>l.text.includes('かばう')));assert.equal(e.hp,e.maxHp);G.resolve(r);assert.equal(r.resolution.index,2);assert.equal(G.view(r,a).resolution.active.id,e.id);while(r.phase==='resolving')G.resolve(r);assert.equal(r.turn,2);});
test('tier VII, new enemy mechanics and rare multi-affixes',()=>{const r=fight(setup(['monk','warden']),'battle','siphon',12),[a,b]=r.players,e=r.enemies[0];G.applyStatus(r,a,'bleed',2,7);assert.equal(G.effectDetails(a).find(x=>x.key==='bleed').tier,7);r.enemies=[e];e.intent={kind:'single',label:'drain',targets:[a.id],damage:1,drain:15,stripShield:.25};a.energy=80;a.barriers=[{amount:20,turns:3}];order(r,[e,a,b]);plan(r,a,'strike',e.id);a.energy=80;G.resolve(r);assert.equal(a.energy,76);assert.ok(a.barriers[0].amount<=15);e.affixes=[{id:'tenacious',tier:3},{id:'regenerate',tier:2}];assert.equal(G.view(r,a).enemies[0].affixDetails.filter(x=>['tenacious','regenerate'].includes(x.id)).length,2);});
test('each new event option executes safely, resources and effect cost visible',()=>{
 const ids=['crystal_rain','memory_smith','echo_archive','mana_pool','broken_seal','wandering_tutor','ancient_market','silver_bridge','star_clock','hollow_chapel','runic_obelisk','vein_mine'];
 for(const id of ids)for(const opt of R.EVENTS[id].choices){const r=setup(['monk','warden']),a=r.players[0];a.shards=30;a.energy=50;G.enter(r,{id,kind:'event',name:R.EVENTS[id].name,event:id});G.choose(r,a,r.seq,opt.id);G.resolve(r);assert.ok(a.ore>=0&&a.insight>=0&&Number.isFinite(a.energy)&&Number.isFinite(a.hp),id+' / '+opt.id);}
 const r=setup(['soulweaver','warden']),a=r.players[0];G.acquireSkill(r,a,'v4_soulweaver_0');a.skillRanks.v4_soulweaver_0=15;assert.equal(G.previews(a,r,'v4_soulweaver_0').find(x=>x.type==='sap').metrics.tier,7);
});

test('new tank redirects one target and gains and spends echo',()=>{
 const r=fight(setup(['prismguard','warden','duelist'])),[a,b,c]=r.players,e=r.enemies[0];r.enemies=[e];quiet(e);e.shield=0;e.intent={kind:'single',label:'strike',targets:[b.id],damage:30};order(r,[a,e,b,c]);
 const ah=a.hp,bh=b.hp;plan(r,a,'pg_taunt',e.id);G.resolve(r);assert.ok(a.hp<ah);assert.equal(b.hp,bh);assert.equal(a.echo,1);assert.ok(G.effectDetails(e).some(x=>x.key==='taunt'));assert.equal(G.view(r,a).players[0].resource.value,1);
 quiet(e);e.shield=0;a.echo=3;order(r,[a,e,b,c]);const base=G.previews({...a,echo:0},r,'pg_return')[0].metrics.damage,boosted=G.previews(a,r,'pg_return')[0].metrics.damage;assert.ok(boosted>base);plan(r,a,'pg_return',e.id);G.resolve(r);assert.equal(a.echo,0);
});
test('new support only buffs allies and consumes score on paid skill',()=>{
 const r=fight(setup(['scoreweaver','duelist'])),[a,b]=r.players,e=r.enemies[0];r.enemies=[e];quiet(e);e.shield=0;order(r,[a,b,e]);a.energy=a.maxEnergy;assert.throws(()=>G.planning(r,a,r.seq,{skill:'sw_motif',target:a.id}),/自分/);
 const k='flurry',cost=R.SKILLS[k].cost;plan(r,a,'sw_motif',b.id);plan(r,b,k,e.id);b.energy=60;b.charge=0;G.resolve(r);assert.equal(b.charge,2);assert.equal(b.energy,Math.min(b.maxEnergy,60-cost+R.SKILLS.sw_motif.effects.find(o=>o.type==='score').value+11));assert.ok(!b.effects.score);assert.ok(r.battleLog.some(l=>l.text.includes('共鳴譜発動')));
});
test('gunner ammo validation, shield penetration and reload',()=>{
 const r=fight(setup(['gunner','warden'])),[a,b]=r.players,e=r.enemies[0];r.enemies=[e];quiet(e);e.shield=1000;order(r,[a,b,e]);assert.equal(a.ammo,2);
 const hp=e.hp;plan(r,a,'gn_pierce',e.id);G.resolve(r);assert.ok(e.hp<hp);assert.equal(a.ammo,0);a.energy=a.maxEnergy;assert.throws(()=>G.planning(r,a,r.seq,{skill:'gn_shot',target:e.id}),/弾薬不足/);quiet(e);plan(r,a,'gn_reload');G.resolve(r);assert.equal(a.ammo,2);
});
test('binder blocks a support action and suppresses regeneration and curse',()=>{
 const r=fight(setup(['binder','warden'])),[a,b]=r.players,e=r.enemies[0];r.enemies=[e];quiet(e);e.shield=0;e.intent.shield=100;order(r,[a,e,b]);plan(r,a,'bd_seal',e.id);G.resolve(r);assert.equal(e.shield,0);assert.ok(!e.effects.seal);assert.ok(r.battleLog.some(l=>l.text.includes('術式封印で阻止')));
 e.hp=9000;e.affix='regenerate';e.affixTier=4;e.affixes=[{id:'regenerate',tier:4},{id:'cursed',tier:2}];e.intent={kind:'single',label:'attack',targets:[b.id],damage:20};b.shield=0;b.barriers=[];order(r,[a,e,b]);plan(r,a,'bd_dampen',e.id);G.resolve(r);assert.equal(e.hp,9000);assert.ok(!b.effects.bleed);assert.ok(G.effectDetails(e).some(x=>x.key==='suppress'));
});
test('new gear loot pools and universal relic stats are effective',()=>{
 const r=setup(['duelist','warden']),a=r.players[0];for(const [slot,prefix] of [['weapon','v41w'],['armor','v41a'],['accessory','v41x']]){
  const pool=Object.values(R.GEAR).filter(x=>x.slot===slot);assert.equal(pool.length,48);assert.equal(pool.filter(x=>x.id.startsWith(prefix)).length,12);
  for(const t of pool.filter(x=>x.id.startsWith(prefix))){let first=true;const item=P.generate(r,()=>{if(first){first=false;return (pool.indexOf(t)+.5)/pool.length;}return .3;},{slot});assert.equal(item.template,t.id);assert.ok(Object.entries(item.stats).every(([k,v])=>R.STAT_LABELS[k]&&Number.isFinite(v)));assert.ok(P.statText(item.stats).length);}
 }
 const before=G.defenseResult(a,100).damage;G.acquire(r,a,'v41_prism');assert.ok(G.defenseResult(a,100).damage<before);G.acquire(r,a,'v41_shell');assert.equal(G.attackFormula(a,null,100,'strike').pierce,10);G.acquire(r,a,'v41_symphony');assert.equal(G.view(r,a).players[0].fullStats.paidRefund,3);
});

function randomFixture(cls,k,count=1,seed=42){
 const r=setup([cls,'warden'],'story',seed),a=r.players[0],b=r.players[1];if(R.SKILLS[k].learnable)assert.ok(G.acquireSkill(r,a,k));fight(r);
 const template=r.enemies[0];r.enemies=Array.from({length:count},(_,i)=>({...template,id:'rnd'+i,name:'敵'+(i+1),effects:{},affix:null,affixes:[],shield:0,poise:0,broken:false}));
 for(const e of r.enemies)quiet(e);
 order(r,[a,b,...r.enemies]);r.liveResolution=true;a.energy=a.maxEnergy;a.ammo=4;a.charge=0;plan(r,a,k);return {r,a,b,es:r.enemies};
}
function firstAction(r){G.resolve(r);assert.equal(r.phase,'resolving');G.resolve(r);return r.resolution.lines;}
const hitLines=lines=>lines.filter(l=>l.kind==='attack'&&l.text.includes(' ダメージ（')&&l.text.includes('【'));

test('focus scales from level and actual defense, ignores shield bonuses, capped at 25 and applied exactly',()=>{
 const r=setup(['monk','warden']),a=r.players[0],b=r.players[1];
 const value=()=>G.previews(a,r,'focus').find(o=>o.type==='shield').metrics.shield;
 assert.equal(value(),6);a.level=21;G.recompute(a);assert.equal(value(),11);
 a.inventory.push({id:'focusarmor',template:'v41a1',slot:'armor',stats:{armor:18,shield:999},refine:0,rarity:0,tier:1,affixes:[]});a.equipment.armor='focusarmor';
 assert.equal(value(),14);a.relics.push('brace');a.talents.devotion=12;assert.equal(value(),14);
 a.level=80;a.inventory[0].stats.armor=200;G.recompute(a);assert.equal(value(),25);assert.equal(G.view(r,a).players[0].fullStats.focusShield,25);
 fight(r);const e=r.enemies[0];quiet(e);r.enemies=[e];order(r,[a,b,e]);r.liveResolution=true;plan(r,a,'focus');a.energy=30;a.shield=0;a.barriers=[];const lines=firstAction(r);
 assert.equal(a.shield,25);assert.equal(a.energy,48);assert.ok(lines.some(l=>l.text.includes('即時盾 +25')));
});
test('distinct random targets are unique, actually random beyond cap, and only hit a lone foe once',()=>{
 const selections=new Set();
 for(const seed of [42,43,44,45,46,47,48,49]){
  const {r,a,es}=randomFixture('arcanist','storm',4,seed);assert.equal(r.plans[a.id].target,null);
  const before=r.rngState;const v=G.view(r,a);assert.equal(before,r.rngState);assert.equal(v.targetPreviews.storm[es[0].id][0].randomKind,'randomDistinct');assert.match(v.skillPreviews.storm[0].text,/最大3体/);
  const lines=firstAction(r);const damaged=es.filter(e=>e.hp<e.maxHp);assert.equal(damaged.length,3);assert.equal(hitLines(lines).length,3);assert.equal(a.charge,1);assert.equal(a.energy,a.maxEnergy-R.SKILLS.storm.cost);selections.add(damaged.map(e=>e.id).join(','));
 }
 assert.ok(selections.size>1);
 const {r,es}=randomFixture('arcanist','storm',1);assert.equal(hitLines(firstAction(r)).length,1);assert.ok(es[0].hp<es[0].maxHp);
});
test('random repeated hits concentrate on a lone target, exact shield/BREAK forecast, E and charge once',()=>{
 const k='v42_duelist',{r,a,es}=randomFixture('duelist',k,1);const e=es[0];e.shield=20;e.maxPoise=3;e.poise=2;a.skillRanks[k]=6;
 const before=r.rngState,forecast=G.view(r,a).targetPreviews[k][e.id][0];assert.equal(before,r.rngState);assert.equal(forecast.randomKind,'randomHits');assert.equal(forecast.soloNormal.hits,4);assert.equal(forecast.normal,0);
 const oldHp=e.hp,lines=firstAction(r);assert.equal(hitLines(lines).length,4);assert.equal(oldHp-e.hp,forecast.soloNormal.damage);assert.equal(e.shield,0);assert.equal(e.broken,true);assert.equal(lines.filter(l=>l.text.includes('崩し +')).length,1);assert.equal(a.charge,1);assert.equal(a.energy,a.maxEnergy-R.SKILLS[k].cost);
});
test('random repeated hits reselect surviving enemies, stop at last kill, ammo and lifesteal apply once',()=>{
 const {r,a,es}=randomFixture('gunner','v42_gunner',2);for(const e of es)e.hp=e.maxHp=1;a.relics.push('blood');a.hp-=20;const hp=a.hp;
 const lines=firstAction(r);assert.equal(hitLines(lines).length,2);assert.ok(es.every(e=>e.hp===0));assert.equal(a.ammo,2);assert.equal(a.energy,a.maxEnergy-R.SKILLS.v42_gunner.cost);assert.equal(a.charge,1);assert.equal(a.stats.kills,2);assert.equal(a.hp,hp+1);
});
test('multiple random hits can distribute or repeat and apply breaking only once per target',()=>{
 let repeated=false,distributed=false;
 for(let seed=60;seed<68;seed++){
  const {r,es}=randomFixture('duelist','v42_duelist',3,seed);
  const lines=firstAction(r),hits=hitLines(lines),damaged=es.filter(e=>e.hp<e.maxHp);assert.equal(hits.length,4);
  assert.equal(lines.filter(l=>l.text.includes('崩し +')).length,damaged.length);
  assert.ok(damaged.every(e=>e.poise===1));if(damaged.length>1)distributed=true;if(hits.length>damaged.length)repeated=true;
 }
 assert.ok(repeated&&distributed);
});
test('new random skill ownership and ranking remain distinct from fixed basic slots',()=>{
 const r=setup(['ranger','warden']),[a,b]=r.players;assert.ok(!R.knownSkills(a).includes('v42_ranger_barrage'));assert.equal(G.acquireSkill(r,b,'v42_ranger_barrage'),false);assert.ok(G.acquireSkill(r,a,'v42_ranger_barrage'));assert.ok(G.skillList(a).includes('v42_ranger_barrage'));
 const base=G.previews(a,r,'v42_ranger_barrage')[0].metrics.damage;a.insight=1000;for(let i=0;i<5;i++)G.trainSkill(r,a,'v42_ranger_barrage');const boosted=G.previews(a,r,'v42_ranger_barrage')[0];assert.ok(boosted.metrics.damage>base);assert.match(boosted.text,/\(\+\d+\)/);
});

test('rank costs, damage and E growth, specialized break growth and unchanged Tier cadence',()=>{
 const r=setup(['monk','duelist','warden']),[a,b,c]=r.players;G.acquireSkill(r,a,'v4_monk_0');
 const value=(p,k,type,metric)=>G.previews(p,r,k).find(o=>o.type===type).metrics[metric];
 assert.equal(R.trainCost(1),5);assert.equal(R.trainCost(14),42);
 const base=value(b,'flurry','hit','damage');b.skillRanks.flurry=15;assert.ok(value(b,'flurry','hit','damage')>=Math.floor(base*1.42+28)-1);
 assert.equal(value(a,'v4_monk_0','energy','energy'),31);assert.equal(value(a,'v4_monk_0','shield','shield'),9);a.skillRanks.v4_monk_0=2;
 assert.equal(value(a,'v4_monk_0','energy','energy'),32);assert.equal(value(a,'v4_monk_0','shield','shield'),10);a.skillRanks.v4_monk_0=15;assert.equal(value(a,'v4_monk_0','energy','energy'),45);
 const br=value(a,'iron_palm','hit','break');a.skillRanks.iron_palm=3;assert.equal(value(a,'iron_palm','hit','break'),br+1);a.skillRanks.iron_palm=15;assert.equal(value(a,'iron_palm','hit','break'),br+7);
 assert.equal(value(c,'judgment','vulnerable','tier'),1);c.skillRanks.judgment=3;assert.equal(value(c,'judgment','vulnerable','tier'),1);c.skillRanks.judgment=4;assert.equal(value(c,'judgment','vulnerable','tier'),2);
});
test('gear refinement raises all stat categories and refunds exactly paid ore, never free rank value',()=>{
 const r=setup(['monk','warden']),a=r.players[0];const item={id:'growth-test',slot:'weapon',template:'v41w1',rarity:0,tier:1,stats:{atk:8,break:1,heal:10,crit:3,energy:5,hot:8,speedMin:4,pierce:3,paidRefund:1},affixes:[],refine:0,refinePaid:0};
 G.dropGear(r,a,item);a.ore=100;const orig=P.value(item);for(let i=0;i<3;i++)G.buildAction(r,a,r.seq,{action:'refineItem',itemId:item.id});
 assert.equal(item.refinePaid,15);assert.equal(a.ore,85);assert.equal(P.effective(item).break,2);for(const k of Object.keys(item.stats))assert.ok(P.effective(item)[k]>item.stats[k],k);
 assert.equal(G.view(r,a).players[0].fullStats.breakBonus,2);assert.ok(G.view(r,a).players[0].inventory.find(i=>i.id===item.id).nextEffective.heal>P.effective(item).heal);
 item.refine++; // a free event/refinement rank must not generate a material refund
 assert.equal(P.value(item),orig);assert.equal(P.salvageOre(item),16);
 assert.throws(()=>G.buildAction(r,a,r.seq,{action:'salvage',itemId:item.id}));
 G.buildAction(r,a,r.seq,{action:'unequip',slot:'weapon'});const shards=a.shards;G.buildAction(r,a,r.seq,{action:'salvage',itemId:item.id});assert.equal(a.ore,101);assert.equal(a.shards,shards+orig);
 assert.throws(()=>G.buildAction(r,a,r.seq,{action:'salvage',itemId:item.id}));
});
test('supply exchange has a shared per-player per-floor limit; merchant choice guaranteed before bosses',()=>{
 const r=setup(['warden','monk']),a=r.players[0],b=r.players[1];assert.ok(r.map.filter(n=>n.floor%4===3).every(n=>n.nodes.some(x=>x.kind==='merchant')));
 a.shards=30;G.buildAction(r,a,r.seq,{action:'exchange',key:'ore'});G.buildAction(r,a,r.seq,{action:'exchange',key:'insight'});G.buildAction(r,a,r.seq,{action:'exchange',key:'insight'});
 assert.equal(a.shards,15);assert.equal(a.ore,4);assert.equal(a.insight,8);assert.equal(a.supplyUsed,3);assert.equal(b.supplyUsed,0);
 assert.throws(()=>G.buildAction(r,a,r.seq,{action:'exchange',key:'ore'}),/上限/);
 assert.throws(()=>G.buildAction(r,a,r.seq,{action:'exchange',key:'shards'}));
 r.floor=2;G.buildAction(r,a,r.seq,{action:'exchange',key:'ore'});assert.equal(a.supplyUsed,1);assert.equal(a.ore,8);
 G.enter(r,{id:'shop',kind:'merchant',name:'商人'});assert.ok(G.options(r,a).filter(o=>o.gear).every(o=>o.description.includes({weapon:'武器',armor:'防具',accessory:'アクセサリー'}[o.gear.slot])));
});
test('disband votes are run-scoped, cancellable, strict majority, valid while resolving',()=>{
 const r=setup(['monk','warden','duelist','ranger']),[a,b,c,d]=r.players,run=r.runId;
 assert.equal(G.view(r,a).disband.required,3);
 G.voteDisband(r,a,run,true);G.voteDisband(r,a,run,true);assert.deepEqual(G.view(r,a).disband.votes,[a.id]);G.voteDisband(r,b,run,true);assert.notEqual(r.phase,'result');
 G.voteDisband(r,a,run,false);assert.deepEqual(G.view(r,a).disband.votes,[b.id]);assert.throws(()=>G.voteDisband(r,c,run+1,true));
 fight(r);r.liveResolution=true;G.resolve(r);assert.equal(r.phase,'resolving');c.hp=0;G.voteDisband(r,c,run,true);assert.notEqual(r.phase,'result');G.voteDisband(r,d,run,true);
 assert.equal(r.phase,'result');assert.equal(r.result.abandoned,true);assert.equal(r.result.win,false);assert.equal(r.resolution,null);assert.equal(r.deadline,0);
 G.rematch(r);r.players.slice(1).forEach(p=>p.ready=true);G.start(r,{seed:42});assert.notEqual(r.runId,run);assert.equal(G.view(r,a).disband.votes.length,0);assert.throws(()=>G.voteDisband(r,a,run,true));
});
test('ultimate charge persists across encounters, start bonus respects cap, ultimate consumes gauge once',()=>{
 const r=setup(['duelist','warden']),a=r.players[0];G.grantXp(r,a,800);a.charge=4;fight(r);assert.equal(a.charge,4);
 a.charge=9;G.acquire(r,a,'starlight');G.acquire(r,a,'clockwork');G.enter(r,{id:'next',kind:'battle',name:'次戦',types:['brute']});assert.equal(a.charge,10);
 const e=r.enemies[0];r.enemies=[e];quiet(e);order(r,[a,e,r.players[1]]);r.liveResolution=true;
 assert.ok(G.previews(a,r,'u_duelist')[0].metrics.damage>G.previews(a,r,'flurry')[0].metrics.damage);
 a.energy=a.maxEnergy;G.planning(r,a,r.seq,{skill:'u_duelist',target:e.id});firstAction(r);assert.equal(a.charge,0);assert.equal(a.energy,a.maxEnergy-28);
});
test('configurable resolution pacing and distinct learned skill niches',()=>{
 const r=fight(setup(['warden','duelist'])),a=r.players[0];r.stepSeconds=5;r.liveResolution=true;let now=Date.now();G.resolve(r);assert.ok(r.deadline>=now+4900);
 now=Date.now();G.resolve(r);assert.ok(r.deadline>=now+4900);
 assert.equal(R.SKILLS.l_mist.priority,1);assert.ok(R.SKILLS.l_mist.effects.some(o=>o.type==='heal'));assert.ok(R.SKILLS.l_mist.effects.some(o=>o.type==='hot'));
 assert.ok(R.SKILLS.l_focus.effects.find(o=>o.type==='energy').value>R.SKILLS.focus.effects.find(o=>o.type==='energy').value);
 assert.equal(R.SKILLS.l_reset.effects[0].value,2);assert.ok(R.SKILLS.l_finisher.effects[0].pierce>0);
});

test('v4.7 HoT final amount is 65% of v4.3.0, duration, instant healing and preview match real ticks',()=>{
 const r=fight(setup(['warden','duelist'])),[a,b]=r.players,e=r.enemies[0];
 G.grantXp(r,a,600);a.skillRanks.sanctuary=8;a.skillRanks.mend=8;G.acquire(r,a,'medic');
 function oldValue(k,hot){
  const base=R.SKILLS[k].effects.find(o=>o.type===(hot?'hot':'heal')).value;
  return Math.max(1,Math.floor((base+Math.floor((a.skillRanks[k]-1)*1.5))*(1+Math.min(hot?100:125,(P.stats(a)[hot?'hot':'heal']||0)+15)/100)*(1+Math.min(1.30,(a.level-1)*.035))));
 }
 const preview=G.previews(a,r,'sanctuary').find(x=>x.type==='hot').metrics;
 assert.equal(preview.hot,Math.max(1,Math.round(oldValue('sanctuary',true)*.65)));
 assert.equal(preview.duration,4);
 assert.equal(G.previews(a,r,'mend').find(x=>x.type==='heal').metrics.heal,oldValue('mend',false));
 assert.equal(G.view(r,a).players[0].fullStats.hotMultiplier,65);
 b.hp=1;b.maxHp=1000;quiet(e);order(r,[a,b,e]);plan(r,a,'sanctuary');plan(r,b,'strike',e.id);G.resolve(r);
 assert.equal(b.hp,1+preview.hot);
 assert.equal(b.hots[0].amount,preview.hot);
 assert.equal(b.hots[0].turns,preview.duration-1);
 assert.equal(G.effectDetails(b).find(x=>x.key==='hot').value,preview.hot);
});

test('v4.3.2 heavy single-target foes gain 15% native single attack power only; telegraph and real damage agree',()=>{
 const r=fight(setup(['monk','warden']),'battle','brute'),[a,b]=r.players,e=r.enemies[0];
 e.affix=null;e.affixes=[];e.affixTier=0;r.turn=3;G.assignIntents(r);
 assert.equal(e.intent.label,'骨砕き');assert.equal(e.intent.heavy,true);
 assert.equal(e.intent.damage,Math.round(25*.84*1.15));assert.equal(e.intent.baseDamage,e.intent.damage);
 const target=r.players.find(p=>p.id===e.intent.targets[0]);target.shield=0;target.barriers=[];
 const forecast=G.view(r,target).enemies[0];assert.equal(forecast.previewDamage,e.intent.damage);assert.equal(forecast.intent.heavy,true);
 const before=target.hp,expected=G.defenseResult(target,e.intent.damage).damage;
 r.liveResolution=true;order(r,[e,a,b]);plan(r,a,'strike',e.id);plan(r,b,'strike',e.id);G.resolve(r);G.resolve(r);
 assert.equal(before-target.hp,expected);
 const h=fight(setup(['monk','warden']),'battle','hound');h.enemies[0].affix=null;h.enemies[0].affixes=[];h.turn=1;G.assignIntents(h);assert.equal(h.enemies[0].intent.heavy,true);assert.equal(h.enemies[0].intent.damage,Math.round(26*.84*1.15));
 h.turn=2;G.assignIntents(h);assert.equal(h.enemies[0].intent.kind,'area');assert.equal(h.enemies[0].intent.damage,Math.round(13*.84));
 const k=fight(setup(['monk','warden']),'elite','elite_knight');k.enemies[0].affix=null;k.enemies[0].affixes=[];k.turn=2;G.assignIntents(k);assert.equal(k.enemies[0].intent.kind,'single');assert.equal(k.enemies[0].intent.heavy,false);assert.equal(k.enemies[0].intent.damage,Math.round(35*.84));
 const s=fight(setup(['monk','warden']),'battle','stalker');s.enemies[0].affix=null;s.enemies[0].affixes=[];s.turn=1;G.assignIntents(s);assert.equal(s.enemies[0].intent.heavy,false);assert.equal(s.enemies[0].intent.damage,Math.round(12*.84));
});

test('v4.3.3 uncapped break bonus grows beyond +6 and previews match applied poise',()=>{
 const r=setup(['monk','warden']),a=r.players[0],b=r.players[1];
 const expectedRaw=()=>P.stats(a).break||0;
 G.acquire(r,a,'spark');a.talents.precision=12;
 for(const slot of ['weapon','armor','accessory1','accessory2']){
  const type=slot.startsWith('accessory')?'accessory':slot,t=Object.values(R.GEAR).find(i=>i.slot===type);
  G.dropGear(r,a,{id:'break-'+slot,slot:type,template:t.id,rarity:0,tier:5,stats:{break:1},affixes:[],refine:9,refinePaid:0});
 }
 let full=G.view(r,a).players[0].fullStats;
 assert.equal(full.breakRaw,19);assert.equal(expectedRaw(),18);assert.equal(full.breakBonus,15);
 assert.equal(G.breakValue(a,9),24);
 a.inventory[0].stats.break+=2;full=G.view(r,a).players[0].fullStats;
 assert.equal(full.breakRaw,21);assert.equal(full.breakBonus,16);assert.equal(G.breakValue(a,9),25);assert.equal(G.breakValue(a,0),0);
 a.skillRanks.iron_palm=5;fight(r);const e=r.enemies[0];quiet(e);e.poise=0;
 const view=G.view(r,a),preview=view.skillPreviews.iron_palm[0].metrics.break;assert.equal(preview,25);assert.equal(view.targetPreviews.iron_palm[e.id][0].break,25);
 order(r,[a,b,e]);plan(r,a,'iron_palm',e.id);plan(r,b,'strike',e.id);G.resolve(r);
 assert.equal(e.poise,25);assert.ok(r.battleLog.some(l=>l.text.includes('崩し +25')&&l.text.includes('付与 25')));
 // True enemy gauge limits and BREAK behavior still apply.
 e.poise=0;e.maxPoise=20;quiet(e);e.maxPoise=20;order(r,[a,b,e]);plan(r,a,'iron_palm',e.id);plan(r,b,'strike',e.id);G.resolve(r);
 assert.equal(e.poise,20);assert.equal(e.broken,true);assert.ok(r.battleLog.some(l=>l.text.includes('崩し +20')&&l.text.includes('付与 25')));
});

test('v4.3.3 boss active healing scales by max HP and phase, is predictable and sealable, ordinary healing unchanged',()=>{
 let amounts=[];
 for(const n of [2,6]){
  const r=fight(setup(['binder',...Array(n-1).fill('warden')]),'boss','devourer',24),e=r.enemies[0];
  e.affix=null;e.affixes=[];e.hp=Math.floor(e.maxHp*.7);r.turn=2;G.assignIntents(r);
  assert.equal(e.intent.label,'魂喰らいの再生');assert.equal(e.intent.healing,70+Math.ceil(e.maxHp*.05));
  amounts.push(e.intent.healing);
  e.hp=Math.floor(e.maxHp*.3);r.turn=3;G.assignIntents(r);
  const before=e.hp,amount=85+Math.ceil(e.maxHp*.07);assert.equal(e.intent.healing,amount);assert.equal(e.intent.bossHealRate,.07);
  const view=G.view(r,r.players[0]).enemies[0].intent;
  assert.equal(view.healing,amount);assert.equal(view.baseHealing,85);assert.equal(view.bonusHealing,Math.ceil(e.maxHp*.07));
  r.liveResolution=true;order(r,[e,...r.players]);for(const p of r.players)plan(r,p,'strike',e.id);G.resolve(r);G.resolve(r);
  assert.equal(e.hp,before+amount);
 }
 assert.ok(amounts[1]>amounts[0]*2);
 const s=fight(setup(['binder','warden']),'boss','devourer',24),e=s.enemies[0],[a,b]=s.players;
 e.hp=Math.floor(e.maxHp*.3);rSeal();function rSeal(){s.turn=3;G.assignIntents(s);e.affix=null;e.affixes=[];s.liveResolution=true;order(s,[a,e,b]);plan(s,a,'bd_seal',e.id);plan(s,b,'strike',e.id);G.resolve(s);G.resolve(s);const hp=e.hp;G.resolve(s);assert.equal(e.hp,hp);assert.ok(s.battleLog.some(l=>l.text.includes('術式封印で阻止')));}
 const normal=fight(setup(['monk','warden']),'battle','cleric',24),foe=normal.enemies[0];
 normal.turn=1;for(let i=1;i<=6&&foe.intent.kind!=='heal';i++){normal.turn=i;G.assignIntents(normal);}
 assert.equal(foe.intent.kind,'heal');assert.equal(foe.intent.healing,16+5*6);assert.equal(foe.intent.bossHealRate,0);
});

test('v4.3.4 monk is an armor-scaling brawler; skill preview, target damage and execution agree',()=>{
 const r=setup(['monk','warden']),[a,b]=r.players;
 assert.equal(a.maxHp,119);assert.equal(G.attackPower(a),20);assert.equal(G.view(r,a).players[0].fullStats.defense,6);
 const read=()=>G.previews(a,r,'iron_palm')[0];assert.equal(read().metrics.armorBonus,3);assert.equal(read().metrics.damage,22);
 const normal=G.previews(a,r,'strike')[0].metrics.damage;
 const item={id:'armor-build',template:'v41a1',slot:'armor',stats:{armor:20},rarity:0,tier:1,affixes:[],refine:0,refinePaid:0};G.dropGear(r,a,item);
 assert.equal(read().metrics.armorBonus,13);assert.equal(read().metrics.damage,32);assert.match(read().text,/防御力由来の基礎威力 \+13/);
 assert.equal(G.previews(a,r,'strike')[0].metrics.damage,normal);
 item.stats.armor=200;assert.equal(read().metrics.armorBonus,18);assert.equal(read().metrics.damage,37);
 fight(r);const e=r.enemies[0];quiet(e);e.shield=0;e.affix=null;e.affixes=[];e.poise=0;r.liveResolution=true;order(r,[a,b,e]);plan(r,a,'iron_palm',e.id);plan(r,b,'strike',e.id);
 const result=G.view(r,a).targetPreviews.iron_palm[e.id][0],hp=e.hp;firstAction(r);assert.equal(hp-e.hp,result.normal);assert.equal(e.poise,result.break);
 assert.ok(R.SKILLS.u_monk.effects.some(o=>o.type==='intercept'&&o.value===40));assert.ok(R.SKILLS.u_monk.effects.some(o=>o.type==='hit'&&o.armorScale>0));
 assert.equal(R.SKILLS.v4_monk_1.effects[0].points,12);
});

test('v4.3.4 initial monk breath protects allies and exposes active interception status',()=>{
 const r=fight(setup(['monk','duelist'])),[a,b]=r.players,e=r.enemies[0];quiet(e);e.intent={kind:'single',label:'heavy hit',targets:[b.id],damage:60};r.liveResolution=true;
 order(r,[a,e,b]);plan(r,a,'breath');plan(r,b,'strike',e.id);firstAction(r);
 const status=G.view(r,b).players.find(p=>p.id===a.id).statuses.find(v=>v.key==='intercept');
 assert.equal(status.value,35);assert.equal(a.barriers[0].amount,30);assert.equal(r.resolution.context.interceptor,a.id);
 const before=b.hp,expected=G.defenseResult(b,39).damage,own=a.hp;
 G.resolve(r);assert.equal(before-b.hp,expected);assert.equal(a.hp,own);assert.equal(a.barriers[0].amount,15);assert.ok(r.battleLog.some(l=>l.text.includes('21 肩代わり')));
});

test('v4.3.4 competing intercept actions use strongest rate regardless of action order',()=>{
 for(const reversed of [false,true]){
  const r=fight(setup(['monk','sentinel','duelist'])),[a,b,c]=r.players,e=r.enemies[0];quiet(e);e.intent={kind:'single',label:'heavy hit',targets:[c.id],damage:40};r.liveResolution=true;order(r,[...(reversed?[a,b]:[b,a]),e,c]);
  plan(r,a,'breath');plan(r,b,'intercept');plan(r,c,'strike',e.id);G.resolve(r);G.resolve(r);G.resolve(r);
  assert.equal(r.resolution.context.interceptor,b.id);assert.equal(r.resolution.context.interceptRate,.5);
  const before=c.hp,expected=G.defenseResult(c,20).damage;G.resolve(r);assert.equal(before-c.hp,expected);
 }
});

test('v4.4 pyroclast earns heat per distinct enemy, checks cost and spends once',()=>{
 const {r,a,es}=randomFixture('pyroclast','pc_ring',4);assert.equal(a.heat,1);
 const lines=firstAction(r);assert.equal(es.filter(e=>e.hp<e.maxHp).length,4);assert.equal(a.heat,4);assert.equal(a.charge,1);
 const r2=fight(setup(['pyroclast','warden'])),[p,b]=r2.players,e=r2.enemies[0];quiet(e);
 p.heat=2;assert.throws(()=>plan(r2,p,'pc_detonate'),/爆熱不足/);
 p.heat=3;plan(r2,p,'pc_detonate');order(r2,[p,b,e]);r2.liveResolution=true;
 const hp=e.hp;firstAction(r2);assert.equal(p.heat,0);assert.ok(e.hp<hp);assert.equal(p.charge,1);assert.equal(p.energy,p.maxEnergy-R.SKILLS.pc_detonate.cost);
});
test('v4.4 volleyer keeps all hits on selected enemy with accurate preview and stops on kill',()=>{
 for(const lethal of [false,true]){
  const r=fight(setup(['volleyer','warden'])),[a,b]=r.players,template=r.enemies[0];
  const es=r.enemies=[{...template,id:'f1',name:'敵1',effects:{},affixes:[],shield:0},{...template,id:'f2',name:'敵2',effects:{},affixes:[],shield:0}];es.forEach(quiet);
  if(lethal)es[1].hp=1;
  a.aim=1;assert.throws(()=>plan(r,a,'vl_focus',es[1].id),/焦点不足/);
  order(r,[a,b,...es]);r.liveResolution=true;plan(r,a,'vl_rapid',es[1].id);
  const forecast=G.view(r,a).targetPreviews.vl_rapid[es[1].id][0],hp=es[1].hp,lines=firstAction(r);assert.equal(forecast.randomKind,'targetHits');
  assert.equal(hitLines(lines).length,lethal?1:3);assert.equal(es[0].hp,es[0].maxHp);assert.equal(a.aim,2);assert.equal(a.charge,1);
  assert.ok(hp-es[1].hp>=forecast.soloNormal.damage&&hp-es[1].hp<=(forecast.soloCrit||forecast.soloNormal).damage);
 }
});
test('v4.4 wardweaver counts successful protective targets and patches only real barriers within cap',()=>{
 const {r,a,b,es}=randomFixture('wardweaver','ww_party',1);
 b.shield=Math.floor(b.maxHp*.55);const lines=firstAction(r);
 assert.equal(a.crystal,2);assert.ok(a.barriers.length);assert.equal(b.barriers.length,0);
 assert.equal(b.shield,Math.floor(b.maxHp*.55));assert.ok(lines.some(l=>l.text.includes('晶核')));
 for(const exists of [false,true]){
  const rr=fight(setup(['wardweaver','warden'])),[p,q]=rr.players,e=rr.enemies[0];quiet(e);
  q.barriers=exists?[{amount:20,turns:1}]:[];q.shield=0;order(rr,[p,q,e]);rr.liveResolution=true;plan(rr,p,'ww_patch',q.id);
  firstAction(rr);assert.equal(q.barriers.length,exists?1:0);
  if(exists){assert.equal(q.barriers[0].turns,2);assert.ok(q.barriers[0].amount>20);assert.ok(q.barriers[0].amount<=Math.floor(q.maxHp*.55));}
 }
});
test('v4.4 hexplague reduces active boss healing and regenerating affixes, without stacking weaker cuts',()=>{
 const r=fight(setup(['hexplague','warden']),'boss','devourer',24),[a,b]=r.players,e=r.enemies[0];e.affix=null;e.affixes=[];e.hp=Math.floor(e.maxHp*.7);r.turn=2;G.assignIntents(r);assert.equal(e.intent.kind,'heal');
 G.applyStatus(r,e,'healblock',3,3,a.id);G.applyStatus(r,e,'healblock',5,1,a.id);assert.equal(e.effects.healblock.tier,3);assert.equal(e.effects.healblock.turns,3);
 const hp=e.hp,f=G.view(r,a).enemies[0].healForecast[0];assert.equal(f.rate,30);assert.equal(f.allowed,Math.floor(e.intent.healing*.7+1e-9));
 r.liveResolution=true;order(r,[e,a,b]);plan(r,a,'strike',e.id);plan(r,b,'strike',e.id);firstAction(r);assert.equal(e.hp,hp+f.actual);
 const rr=fight(setup(['hexplague','warden'])),[p,q]=rr.players,t=rr.enemies[0];quiet(t);rr.enemies=[t];t.hp=5000;t.affix=null;t.affixes=[{id:'regenerate',tier:2}];G.applyStatus(rr,t,'healblock',3,7,p.id);
 plan(rr,p,'guard');plan(rr,q,'guard');order(rr,[p,q,t]);G.resolve(rr);assert.equal(t.hp,5072);
});

test('v4.5 expanded content, seeded chapter variants, floor gated encounters and event route options',()=>{
 assert.equal(R.BOSSES.length,18);assert.equal(R.BOSS_POOLS.length,9);assert.equal(R.ENCOUNTERS.length,30);assert.equal(R.ELITES.length,16);assert.equal(Object.keys(R.ENEMIES).length,52);
 const seen=new Set();for(let seed=1;seed<=40;seed++){
  const r=setup(['duelist','warden'],'story',seed),events=r.map.flatMap(f=>f.nodes.filter(n=>n.kind==='event').map(n=>n.event));
  assert.equal(new Set(events).size,events.length);
  for(const f of r.map){
   if(f.floor%4===0){const k=f.nodes[0].types[0];assert.ok(R.BOSS_POOLS[f.act-1].includes(k));seen.add(k);}
   if(f.floor%4===2)assert.ok(f.nodes.some(n=>n.kind==='event'));
   for(const n of f.nodes){if(n.kind==='event')assert.ok((R.EVENTS[n.event].minFloor||1)<=f.floor);
    if(['battle','elite'].includes(n.kind)){const data=(n.kind==='battle'?R.ENCOUNTERS:R.ELITES).find(c=>c.name===n.name);assert.ok(data&&(data.minFloor||1)<=f.floor);}
   }
  }
 }
 assert.equal(seen.size,18);
});
test('v4.5 all enemy patterns including both boss phases generate valid telegraphs',()=>{
 const kinds=['single','multi','area','heal','barrier','rebuild','purify','buff'];for(const [type,info] of Object.entries(R.ENEMIES)){
  const boss=R.BOSSES.includes(type),r=fight(setup(['monk','warden','duelist','binder','ranger','wardweaver']),boss?'boss':'battle',type,36),e=r.enemies[0];r.enemies=[e];
  const seen=new Set();for(const phase of boss?[1,2]:[1]){e.hp=phase===1?e.maxHp:Math.floor(e.maxHp*.45);
   for(let turn=1;turn<=12;turn++){r.turn=turn;G.assignIntents(r);G.initiative(r);const v=G.view(r,r.players[0]).enemies[0],i=v.intent;
    assert.ok(kinds.includes(i.kind),type+' '+i.kind);assert.ok(Number.isFinite(v.previewDamage));assert.ok(i.label);seen.add(i.label);assert.ok(i.targets.every(id=>r.players.some(p=>p.id===id)));
    for(const st of [...v.intentStatuses,...v.intentBuffs])assert.ok(st.tier>=1&&st.tier<=7&&st.turns>=1, type);
    if(i.kind==='buff')assert.ok(v.intentBuffs.length>0);if(i.kind==='heal')assert.ok(i.healing>0);
    if(i.hits>1)assert.equal(v.intentHits.reduce((n,x)=>n+x,0),v.previewDamage);
   }
  }
  assert.ok(seen.size>=2,type);
 }
});
test('v4.5 enemy heal-block tier progresses I to VII and applies exactly as forecast; shield prevents status',()=>{
 for(const [floor,tier] of [[1,1],[5,1],[6,2],[11,3],[16,4],[21,5],[26,6],[31,7],[36,7],[80,7]]){
  const r=fight(setup(['monk','warden']),'boss','eclipsesovereign',floor),[a,b]=r.players,e=r.enemies[0];
  e.affix=null;e.affixes=[];e.effects={};r.turn=1;G.assignIntents(r);const v=G.view(r,a).enemies[0];
  assert.equal(R.ENEMY_TIER(floor),tier);assert.equal(v.intentStatuses.find(x=>x.key==='healblock').tier,tier);
  e.intent.targets=[a.id];e.intent.damage=2;e.intent.baseDamage=2;a.hp=a.maxHp;order(r,[e,a,b]);r.liveResolution=true;plan(r,a,'strike',e.id);plan(r,b,'strike',e.id);firstAction(r);
  assert.equal(a.effects.healblock.tier,tier);
  a.hp=1;const actual=G.heal(r,a,100);assert.equal(actual,Math.floor(100*(1-tier*.1)+1e-9));
 }
 const r=fight(setup(['monk','warden']),'boss','eclipsesovereign',36),[a,b]=r.players,e=r.enemies[0];r.turn=1;G.assignIntents(r);e.intent.targets=[a.id];e.intent.damage=2;e.intent.baseDamage=2;a.shield=20;order(r,[e,a,b]);r.liveResolution=true;plan(r,a,'strike',e.id);plan(r,b,'strike',e.id);firstAction(r);assert.ok(!a.effects.healblock);
});
test('v4.5 enemy buffs tier VII, power and defense scaling, seal prevents buff and dispel removes highest priority',()=>{
 const r=fight(setup(['binder','warden']),'boss','ashregent',36),[a,b]=r.players,e=r.enemies[0];e.affix=null;e.affixes=[];r.turn=3;G.assignIntents(r);assert.equal(e.intent.kind,'buff');assert.equal(G.view(r,a).enemies[0].intentBuffs[0].tier,7);
 r.liveResolution=true;order(r,[e,a,b]);plan(r,a,'strike',e.id);plan(r,b,'strike',e.id);firstAction(r);assert.equal(e.effects.power.tier,7);
 r.turn=4;G.assignIntents(r);assert.equal(G.view(r,a).enemies[0].previewDamage,e.intent.damage+28);
 const rr=fight(setup(['binder','warden']),'boss','crystalwyrm',20),[p,q]=rr.players,t=rr.enemies[0];t.affix=null;t.affixes=[];rr.turn=2;G.assignIntents(rr);
 assert.equal(t.intent.kind,'buff');order(rr,[p,t,q]);rr.liveResolution=true;plan(rr,p,'bd_seal',t.id);plan(rr,q,'strike',t.id);firstAction(rr);G.resolve(rr);assert.ok(!t.effects.fortify);
 const d=fight(setup(['binder','warden']),'boss','crystalwyrm',36),[u,w]=d.players,x=d.enemies[0];quiet(x);x.affix=null;x.affixes=[];x.shield=0;
 G.applyStatus(d,x,'fortify',3,7);G.applyStatus(d,x,'power',3,7);G.applyStatus(d,x,'haste',3,7);
 const reduced=G.attackFormula(u,x,100,'strike').normal,full=G.attackFormula(u,{...x,effects:{}},100,'strike').normal;assert.equal(reduced,Math.floor(full*.72));assert.ok(G.effectDetails(x).some(v=>v.key==='fortify'&&v.good&&v.description.includes('28%')));
 order(d,[u,w,x]);d.liveResolution=true;plan(d,u,'bd_cut',x.id);const forecast=G.view(d,u).targetPreviews.bd_cut[x.id][0],hp=x.hp;firstAction(d);assert.ok(!x.effects.fortify&&x.effects.power&&x.effects.haste);assert.equal(hp-x.hp,forecast.normal);
});
test('v4.5 enemy multi-hit damage forecast matches actual mitigation, single drain and status application',()=>{
 const r=fight(setup(['monk','warden']),'battle','sawbeast',36),[a,b]=r.players,e=r.enemies[0];quiet(e);e.affix=null;e.affixes=[];r.enemies=[e];e.intent={kind:'single',label:'三重攻撃',targets:[a.id],damage:60,baseDamage:60,hits:3,drain:8,stripShield:.25,statuses:[{key:'bleed',turns:1,shift:0}]};a.shield=16;a.barriers=[];
 order(r,[e,a,b]);r.liveResolution=true;plan(r,a,'strike',e.id);plan(r,b,'strike',e.id);a.energy=70;
 const v=G.view(r,a),forecast=v.incoming[e.id],hp=a.hp;assert.deepEqual(v.enemies[0].intentHits,[20,20,20]);firstAction(r);assert.equal(hp-a.hp,forecast.damage);assert.equal(a.energy,62);assert.equal(a.effects.bleed.tier,7);assert.equal(r.battleLog.filter(l=>l.text.includes('Tier 7')&&l.text.includes(a.name)).length,1);
});
test('v4.5 all 56 events and choices execute in multiple seeds; resource costs validate, paid event refine is refundable',()=>{
 for(const [id,event] of Object.entries(R.EVENTS))for(const opt of event.choices)for(const seed of [42,123]){
  const r=setup(['monk','warden'],'story',seed),a=r.players[0];a.shards=100;a.insight=100;a.ore=100;G.dropGear(r,a,P.generate(r,G.rng,{slot:'weapon'}));
  G.enter(r,{id,kind:'event',name:event.name,event:id});G.choose(r,a,r.seq,opt.id);G.resolve(r);
  assert.ok(Number.isFinite(a.hp)&&a.hp>=1&&a.hp<=a.maxHp&&a.ore>=0&&a.insight>=0&&a.shards>=0,id+' '+opt.id);
 }
 const r=setup(['monk','warden']),a=r.players[0];a.ore=3;a.insight=3;G.enter(r,{id:'silver_forge',kind:'event',name:'銀火',event:'silver_forge'});
 assert.throws(()=>G.choose(r,a,r.seq,'temper'),/鍛晶/);assert.throws(()=>G.choose(r,a,r.seq,'smelt'),/技晶/);
 a.ore=10;const atk=a.atkBonus;G.choose(r,a,r.seq,'temper');G.resolve(r);assert.equal(a.ore,9);assert.equal(a.atkBonus,atk+4);
 const s=setup(['warden','monk']),p=s.players[0];p.ore=10;G.enter(s,{id:'old_guardian',kind:'event',name:'老いた守り手',event:'old_guardian'});assert.throws(()=>G.choose(s,p,s.seq,'repair_gear'),/精錬/);
 const item=P.generate(s,G.rng,{slot:'weapon'});G.dropGear(s,p,item);G.choose(s,p,s.seq,'repair_gear');G.resolve(s);assert.equal(item.refine,1);assert.equal(item.refinePaid,4);assert.equal(p.ore,9);
 G.buildAction(s,p,s.seq,{action:'unequip',slot:'weapon'});G.buildAction(s,p,s.seq,{action:'salvage',itemId:item.id});assert.ok(p.ore>=12);
});

test('blood limit preserves cleanse and shields; recovery below half and after opt-out',()=>{
 const r=fight(setup(['berserker','warden'])),[a,b]=r.players,e=r.enemies[0];
 a.bloodLimit=true;a.hp=80;quiet(e);G.applyStatus(r,a,'poison',2,2,e.id);
 plan(r,b,'purge',a.id);plan(r,a,'guard');order(r,[b,a,e]);G.resolve(r);
 assert.equal(a.hp,82);assert.ok(!a.effects.poison);
 a.hp=100;assert.equal(G.heal(r,a,50,b),0);assert.equal(a.hp,100);
 a.hp=40;assert.equal(G.heal(r,a,100,b),42);
 a.bloodLimit=false;assert.ok(G.heal(r,a,100,b)>0);assert.equal(a.hp,a.maxHp);
 G.acquire(r,a,'iron');a.talents.fortitude=8;
 assert.equal(G.defenseResult(a,50).reduction,0);
 assert.equal(G.view(r,a).players[0].fullStats.defense,0);
 a.hp=40;assert.match(G.previews(a,r,'rage_cut')[0].text,/HP消費 2/);
});
test('energy regeneration stacks and caps, legendary gear has three distinct options',()=>{
 const r=fight(setup()),a=r.players[0],e=r.enemies[0];quiet(e);
 G.acquire(r,a,'pulseglass');G.acquire(r,a,'pulseglass');
 const item=P.generate(r,G.rng,{min:4,slot:'armor'});assert.equal(new Set(item.affixes).size,3);
 a.inventory.push({...item,stats:{regen:9}});a.equipment.armor=item.id;
 const regen=G.view(r,a).players[0].fullStats.regen;assert.equal(regen,R.E_REGEN+10);
 plan(r,a,'strike',e.id);a.energy=1;G.resolve(r);assert.equal(a.energy,1+regen);
});
test('deep boss heavy strike has one announced target and a late initiative slot',()=>{
 const r=fight(setup(),'boss','finale',36);r.turn=5;
 const e=r.enemies[0];e.hp=Math.floor(e.maxHp*.4);e.affixes=[];e.affix=null;
 G.assignIntents(r);G.initiative(r);
 const v=G.view(r,r.players[0]);const i=e.intent,p=r.players.find(x=>x.id===i.targets[0]);
 assert.equal(i.label,'終淵・破命撃');assert.equal(i.targets.length,1);
 assert.equal(i.damage,Math.ceil(p.maxHp*(.50+16*.0125+(.12+4*.0575))));
 assert.equal(v.enemies[0].previewDamage,i.damage);
 assert.equal(v.initiative.find(x=>x.id===e.id&&x.actionIndex===0).priority,-1);
});

test('v4.7.1 break score waits for paid break, protects targeted score from party scores, previews and actual poise agree',()=>{
 const r=fight(setup(['scoreweaver','monk','scoreweaver'])),[a,b,c]=r.players,e=r.enemies[0];r.enemies=[e];quiet(e);e.shield=0;
 function prepare(){quiet(e);e.shield=0;r.initiative=[a,c,b,e].map((u,i)=>({id:u.id,name:u.name,enemy:!!u.type,min:1,max:100,roll:90-i*10}));}
 assert.equal(G.acquireSkill(r,a,'sw_solo'),true);prepare();a.skillRanks.sw_solo=4;
 assert.equal(G.previews(a,r,'sw_solo')[0].metrics.break,6);
 assert.match(G.previews(a,r,'sw_solo')[0].text,/崩し \+?\d|崩し\+6/);
 plan(r,a,'sw_solo',b.id);plan(r,c,'sw_chorus');plan(r,b,'breath');G.resolve(r);
 assert.equal(b.effects.score.variant,'break');assert.equal(b.effects.score.breakBonus,6);assert.ok(G.effectDetails(b).some(x=>x.name==='崩奏譜'));
 prepare();const predicted=G.view(r,b).targetPreviews.iron_palm?.[e.id]?.[0]?.break??G.previews(b,r,'iron_palm')[0].metrics.break;
 assert.equal(predicted,G.breakValue({...b,effects:{}},R.SKILLS.iron_palm.effects[0].points)+6);
 const old=e.poise;plan(r,b,'iron_palm',e.id);plan(r,a,'guard');plan(r,c,'guard');G.resolve(r);assert.equal(e.poise-old,predicted);assert.ok(!b.effects.score);assert.ok(r.battleLog.some(x=>x.text.includes('崩奏譜発動')));
});
test('v4.7.1 burst score waits through support skills and improves paid attacks, does not buff strike',()=>{
 const r=fight(setup(['scoreweaver','monk'])),[a,b]=r.players,e=r.enemies[0];r.enemies=[e];quiet(e);e.shield=0;
 assert.equal(G.acquireSkill(r,a,'sw_fortissimo'),true);plan(r,a,'sw_fortissimo');plan(r,b,'breath');order(r,[a,b,e]);G.resolve(r);
 assert.equal(b.effects.score.variant,'burst');assert.equal(b.effects.score.bonus,32);assert.ok(!a.effects.score);
 const raw=30,plain={...b,effects:{}};assert.equal(G.attackFormula(b,e,raw,'strike').normal,G.attackFormula(plain,e,raw,'strike').normal);
 assert.ok(G.attackFormula(b,e,raw,'iron_palm').normal>G.attackFormula(plain,e,raw,'iron_palm').normal);
 quiet(e);order(r,[a,b,e]);plan(r,b,'iron_palm',e.id);plan(r,a,'guard');G.resolve(r);assert.ok(!b.effects.score);assert.ok(r.battleLog.some(x=>x.text.includes('強奏譜発動')));
});
test('v4.7.1 primary and supplemental enemy damage curves scale with floor and party size, telegraphs match stored damage',()=>{
 const f=R.enemyDamageMultiplier;for(const role of ['normal','elite','boss']){assert.equal(f(4,role),1);assert.ok(f(12,role)>1);assert.ok(f(36,role)>f(24,role));assert.ok(f(36,role,false,2)<f(36,role,false,6));assert.ok(f(36,role,true)<f(36,role));assert.ok(f(1000,role)<2.1);}
 assert.ok(f(36,'boss')>1.374);assert.ok(f(36,'elite')>1.272);assert.ok(f(36,'normal')>1.153);
 const r=fight(setup(['monk','warden','duelist','scoreweaver','binder','ranger']),'boss','weaver',36),e=r.enemies[0];
 e.affix=null;e.affixes=[];e.affixTier=0;e.effects={};e.hp=e.maxHp;r.turn=1;r.floor=4;G.assignIntents(r);
 const base=e.intent.damage;assert.ok(base>0);r.floor=36;G.assignIntents(r);assert.equal(e.intent.damage,Math.round(base*f(36,'boss')));assert.equal(e.intent.baseDamage,e.intent.damage);assert.equal(G.view(r,r.players[0]).enemies[0].previewDamage,e.intent.damage);
 let extra=null;for(let t=1;t<50&&!extra;t++){r.turn=t;G.assignIntents(r);extra=e.extraIntents[0];}
 assert.ok(extra);const baseExtra=Math.max(3,Math.round((12+(r.act-1)*2)*.7));assert.equal(extra.damage,Math.round(baseExtra*f(36,'boss',true)));assert.equal(extra.baseDamage,extra.damage);
});
test('v4.7.1 overlapping skill alternatives retain distinct effects at high rank',()=>{
 assert.notDeepEqual(R.SKILLS.rally.effects,R.SKILLS.v4_sentinel_0.effects);
 assert.ok(R.SKILLS.bd_shatter.effects.every(o=>o.type!=='seal'));assert.ok(R.SKILLS.bd_seal.effects.some(o=>o.type==='seal'));
 const r=setup(['chrono','warden']),p=r.players[0];p.skillRanks.l_reset=p.skillRanks.v3_chrono_2=10;
 assert.equal(G.previews(p,r,'l_reset')[0].metrics.cooldown,3);assert.equal(G.previews(p,r,'v3_chrono_2')[0].metrics.cooldown,4);
 assert.ok(R.SKILLS.ww_flash.effects[0].value>R.SKILLS.ww_single.effects[0].value);
});

test('v4.8 targeted healer 1–3 selects exact allies and uses per-target preview values; rejects malformed targets',()=>{
 for(const count of [1,2,3]){
  const r=fight(setup(['lifebinder','sentinel','berserker','duelist','ranger'])),[a,...allies]=r.players,e=r.enemies[0];quiet(e);r.enemies=[e];order(r,[a,...allies,e]);r.liveResolution=true;
  for(const p of allies)p.hp=20;const selected=allies.slice(0,count),ids=selected.map(p=>p.id),k='lb_treat';a.energy=a.maxEnergy;
  for(const targets of [[],[ids[0],ids[0]],['missing'],allies.map(p=>p.id)])assert.throws(()=>G.planning(r,a,r.seq,{skill:k,targets}));
  allies[3].hp=0;assert.throws(()=>G.planning(r,a,r.seq,{skill:k,targets:[allies[3].id]}));allies[3].hp=20;
  const heal=G.previews(a,r,k)[0].metrics['heal'+count];G.planning(r,a,r.seq,{skill:k,targets:ids});assert.deepEqual(G.view(r,allies[0]).players[0].plan.targets,ids);
  firstAction(r);for(const p of allies)assert.equal(p.hp,selected.includes(p)?Math.min(p.maxHp,20+heal):20);
  assert.equal(a.energy,a.maxEnergy-R.SKILLS[k].cost);
 }
});
test('v4.8 healing allocation is not redistributed if selected ally dies earlier',()=>{
 const r=fight(setup(['lifebinder','sentinel','duelist','ranger'])),[a,b,c,d]=r.players,e=r.enemies[0];quiet(e);r.enemies=[e];order(r,[a,b,c,d,e]);r.liveResolution=true;
 b.hp=c.hp=d.hp=20;a.energy=a.maxEnergy;const n=G.previews(a,r,'lb_treat')[0].metrics.heal2;
 G.planning(r,a,r.seq,{skill:'lb_treat',targets:[b.id,c.id]});c.hp=0;firstAction(r);
 assert.equal(b.hp,20+n);assert.equal(c.hp,0);assert.equal(d.hp,20);
});
test('v4.8 bloodguard preview equals real drain, caps donor HP and shield, and protects party',()=>{
 const r=fight(setup(['bloodguard','duelist','warden','ranger'])),[a,b,c,d]=r.players,e=r.enemies[0];quiet(e);r.enemies=[e];order(r,[a,e,b,c,d]);r.liveResolution=true;
 const k='bg_siphon',op=R.SKILLS[k].effects[0];a.energy=a.maxEnergy;a.shield=0;a.barriers=[];b.hp=Math.ceil(b.maxHp*.4)+2;c.hp=c.maxHp;d.hp=d.maxHp;
 assert.throws(()=>G.planning(r,a,r.seq,{skill:k,targets:[a.id]}));assert.throws(()=>G.planning(r,a,r.seq,{skill:k,targets:[b.id,c.id,d.id]}));
 const old=[b.hp,c.hp,d.hp],f=R.drainForecast(a,[b,c],op,1);assert.equal(f.donors[0].amount,2);G.planning(r,a,r.seq,{skill:k,targets:[b.id,c.id]});
 e.intent={kind:'single',label:'strike',targets:[d.id],damage:30};firstAction(r);assert.equal(b.hp,old[0]-2);assert.equal(c.hp,old[1]-f.donors[1].amount);assert.equal(d.hp,old[2]);assert.equal(a.barriers.reduce((n,b)=>n+b.amount,0),f.shield);assert.ok(a.barriers.every(b=>b.turns===2));
 G.resolve(r);assert.ok(d.hp>old[2]-30);assert.ok(r.battleLog.some(l=>l.text.includes('肩代わり')));
 const f2=R.drainForecast({...a,shield:Math.floor(a.maxHp*.55),barriers:[]},[b,c],op,15);assert.equal(f2.total,0);assert.equal(f2.shield,0);
});
test('v4.8 void sacrifice ignores shields, cannot be lethal, consumes and gains void, and blocks invalid plan',()=>{
 const r=fight(setup(['voidmage','warden'])),[a,b]=r.players,e=r.enemies[0];quiet(e);r.enemies=[e];r.liveResolution=true;order(r,[a,b,e]);
 const k='vm_bolt',s=R.SKILLS[k],price=R.hpPrice(a,s);a.energy=a.maxEnergy;a.hp=price;assert.throws(()=>G.planning(r,a,r.seq,{skill:k,target:e.id}),/代償HP/);
 a.hp=a.maxHp;a.shield=20;const before=a.hp;assert.equal(a.void,1);G.planning(r,a,r.seq,{skill:k,target:e.id});firstAction(r);assert.equal(a.hp,before-price);assert.equal(a.shield,20);assert.equal(a.void,2);
 const rr=fight(setup(['voidmage','warden'])),[p,q]=rr.players,t=rr.enemies[0];quiet(t);order(rr,[p,q,t]);rr.liveResolution=true;p.energy=p.maxEnergy;G.planning(rr,p,rr.seq,{skill:k,target:t.id});p.hp=R.hpPrice(p,s);const eh=t.hp;firstAction(rr);assert.equal(t.hp,eh);assert.equal(p.void,1);assert.equal(p.hp,R.hpPrice(p,s));assert.equal(p.energy,p.maxEnergy);
 const r3=fight(setup(['voidmage','warden'])),[m,h]=r3.players,enemy=r3.enemies[0];quiet(enemy);order(r3,[m,h,enemy]);r3.liveResolution=true;m.void=2;m.energy=m.maxEnergy;G.planning(r3,m,r3.seq,{skill:'vm_burst',target:enemy.id});firstAction(r3);assert.equal(m.void,0);
});
test('v4.8 soul harvesting awards one normal and one extra on BREAK; ultimate forecast includes remaining souls',()=>{
 let r=fight(setup(['soulreaper','warden'])),[a,b]=r.players,e=r.enemies[0];quiet(e);r.enemies=[e];order(r,[a,b,e]);r.liveResolution=true;e.maxPoise=5;e.poise=0;a.energy=a.maxEnergy;
 G.planning(r,a,r.seq,{skill:'sr_reap',target:e.id});firstAction(r);assert.equal(e.broken,true);assert.equal(a.souls,3);
 r=setup(['soulreaper','warden']);[a,b]=r.players;G.grantXp(r,a,600);fight(r);e=r.enemies[0];quiet(e);r.enemies=[e];order(r,[a,b,e]);r.liveResolution=true;a.charge=10;a.energy=a.maxEnergy;a.souls=5;
 const k='u_soulreaper',points=G.previews(a,r,k)[2].metrics.break;G.planning(r,a,r.seq,{skill:k});firstAction(r);assert.equal(e.poise,points);assert.equal(a.souls,0);assert.equal(a.charge,0);
});
test('v4.8 composition recommendations use selected partner classes, exclude self, cover 24 roles',()=>{
 assert.equal(Object.keys(R.CLASS_ROLES).length,24);const me={id:'me',classId:'bloodguard'},a={id:'ally',classId:'berserker'};
 let result=R.compositionAdvice([me,a],me.id);assert.equal(result.counts.tank,0);assert.equal(result.counts.dps,1);assert.equal(result.candidates[0].classId,'lifebinder');
 a.classId='lifebinder';result=R.compositionAdvice([me,a],me.id);assert.equal(result.counts.healer,1);assert.ok(result.candidates.find(x=>x.classId==='bloodguard').pairs.some(x=>x.playerId==='ally'&&x.text.includes('吸収')));
 assert.ok(result.candidates.every(c=>c.pairs.every(x=>x.playerId!=='me')));assert.notEqual(result.candidates[0].classId,'lifebinder');
});

test('v4.8.1 taunt is a non-cleansable tactical effect through self and party purification plus extra attacks',()=>{
 for(const party of [false,true]){
  const r=fight(setup(['bloodguard','duelist','warden']),'boss','gate',8),[a,b,c]=r.players,e=r.enemies[0];quiet(e);r.enemies=[e];e.affixes=[];e.affix=null;
  G.applyStatus(r,e,'vulnerable',3,3);G.applyStatus(r,e,'sap',3,2);e.intent={kind:'purify',label:'浄化',party,targets:[],damage:0};e.extraIntents=[{kind:'single',label:'追撃',targets:[b.id],damage:30}];
  r.initiative=[{id:a.id,name:a.name,roll:100,enemy:false}, {id:e.id,name:e.name,roll:90,enemy:true,actionIndex:0}, {id:e.id,name:e.name,roll:80,enemy:true,actionIndex:1},{id:b.id,name:b.name,roll:30,enemy:false},{id:c.id,name:c.name,roll:20,enemy:false}];
  r.liveResolution=true;plan(r,a,'bg_taunt',e.id);plan(r,b,'strike',e.id);plan(r,c,'guard');
  const oldHp=a.hp,bHp=b.hp;firstAction(r);assert.equal(e.effects.taunt.owner,a.id);assert.equal(G.effectDetails(e).find(s=>s.key==='taunt').category,'tactic');
  G.resolve(r);assert.ok(!e.effects.vulnerable&&!e.effects.sap);assert.equal(e.effects.taunt.owner,a.id);
  assert.deepEqual(G.view(r,a).enemies[0].actions[1].intent.targets,[a.id]);
  G.resolve(r);assert.ok(a.hp<oldHp);assert.equal(b.hp,bHp);
  while(r.phase==='resolving')G.resolve(r);assert.equal(e.effects.taunt.turns,1);
  e.intent={kind:'single',label:'test',targets:[b.id],damage:1};e.extraIntents=[];assert.deepEqual(G.view(r,a).enemies[0].intent.targets,[a.id]);
  a.hp=0;assert.deepEqual(G.view(r,b).enemies[0].intent.targets,[b.id]);a.hp=oldHp;
  e.intent={kind:'area',label:'area',targets:[a.id,b.id,c.id],damage:1};assert.deepEqual(G.view(r,a).enemies[0].intent.targets,[a.id,b.id,c.id]);
  order(r,[a,b,c,e]);plan(r,a,'guard');plan(r,b,'guard');plan(r,c,'guard');r.liveResolution=false;G.resolve(r);assert.ok(!e.effects.taunt);
 }
});

test('v4.8.1 elite reward guarantees rare gear per member, 2–3 unique relic choices, and actual training reward',()=>{
 for(const seed of [42,123,2026]){
  const r=fight(setup(['bloodguard','lifebinder','voidmage'],'story',seed),'elite','elite_knight',6),q=R.ELITE_REWARD;
  r.enemies.forEach(e=>e.hp=0);G.resolve(r);assert.equal(r.phase,'reward');
  for(const p of r.players){assert.equal(p.ore,q.ore);assert.equal(p.insight,q.insight);assert.equal(p.shards,q.shards);assert.ok(p.inventory.some(i=>i.rarity>=q.gearMin));assert.ok(p.inventory.length>=1&&p.inventory.length<=2);
   const totalXP=p.xp+Array.from({length:p.level-1},(_,i)=>R.xpNeed(i+1)).reduce((a,b)=>a+b,0);assert.equal(totalXP,q.xp+6*3);
   const opts=G.options(r,p),rel=opts.filter(o=>o.category==='relic');assert.ok(rel.length>=2&&rel.length<=3);assert.equal(new Set(rel.map(x=>x.id)).size,rel.length);assert.ok(opts.some(o=>o.id.startsWith('learn:')));assert.ok(opts.some(o=>o.id.startsWith('rank:')));assert.ok(opts.some(o=>o.id==='training'));assert.ok(opts.some(o=>o.id==='gear'&&o.eliteCache));}
  const [a,b,c]=r.players,before=b.inventory.length,seq=r.seq;
  G.choose(r,a,seq,'training');G.choose(r,b,seq,'gear');c.hp=1;const cMax=c.maxHp;G.choose(r,c,seq,'heal');
  assert.equal(a.ore,q.ore+q.trainingOre);assert.equal(a.insight,q.insight+q.trainingInsight);assert.ok(b.inventory.length>before&&b.inventory[before].rarity>=q.gearMin);assert.equal(c.hp,1+Math.ceil(cMax*q.heal));assert.throws(()=>G.choose(r,a,seq,'training'));
 }
 const normal=fight(setup(['bloodguard','lifebinder']),'battle','brute',6);normal.enemies.forEach(e=>e.hp=0);G.resolve(normal);assert.equal(normal.players[0].ore,4);assert.equal(normal.players[0].insight,5);assert.ok(!G.options(normal,normal.players[0]).some(o=>o.id==='training'));
});

test('v4.8.1 event floor rewards are shared, scale by floor, and do not repeat on stale choices',()=>{
 for(const floor of [2,14,26,90]){
  const r=setup(['monk','warden'],floor>36?'endless':'story'),[a,b]=r.players;r.floor=floor;r.act=Math.ceil(floor/4);G.ensureMap(r);G.enter(r,{id:'fountain',kind:'event',event:'fountain',name:R.EVENTS.fountain.name});
  a.hp=a.maxHp;b.hp=b.maxHp;a.energy=40;const q=R.eventClearReward(floor),seq=r.seq;
  G.choose(r,a,seq,'prepare');G.choose(r,b,seq,'take');
  for(const p of [a,b]){assert.equal(p.ore,q.ore);assert.equal(p.insight,q.insight);assert.equal(p.xp+Array.from({length:p.level-1},(_,i)=>R.xpNeed(i+1)).reduce((a,b)=>a+b,0),q.xp);}
  assert.equal(a.energy,60);assert.equal(a.prepared,8);assert.equal(b.shards,2);assert.throws(()=>G.choose(r,a,seq,'prepare'));
 }
 assert.deepEqual(R.eventClearReward(2),{ore:3,insight:3,xp:36});assert.deepEqual(R.eventClearReward(14),{ore:4,insight:4,xp:60});assert.deepEqual(R.eventClearReward(26),{ore:5,insight:5,xp:84});
 const r=setup(['monk','warden']);r.floor=2;r.phase='route';const view=G.view(r,r.players[0]);assert.match(view.options.find(o=>o.kind==='elite').reward,/希少以上/);assert.match(view.options.find(o=>o.kind==='event').reward,/鍛晶\+3/);
});
