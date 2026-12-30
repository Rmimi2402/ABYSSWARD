'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const G=require('../engine'),R=require('../public/rules'),P=require('../progression');
function setup(classes=['monk','warden'],floor=24,type='clockgod',kind='boss'){
 const r=G.room('test46',G.player('A',classes[0]));
 for(const c of classes.slice(1)){const p=G.player('B',c);p.ready=true;r.players.push(p);}
 G.start(r,{seed:46});r.floor=floor;r.act=Math.ceil(floor/4);
 G.enter(r,{id:'test',kind,name:'検証戦',types:[type]});
 for(const p of r.players){p.energy=p.maxEnergy;p.hp=p.maxHp;}
 return r;
}
const setOrder=(r,arr)=>r.initiative=arr.map(([u,index,roll])=>({id:u.id,actionId:u.id+':'+index,actionIndex:index,name:u.name,enemy:!!u.type,min:1,max:100,roll}));
const hit=(target,damage=8,priority=0,label='攻撃')=>({kind:'single',label,targets:[target.id],damage,baseDamage:damage,priority});
const quiet=e=>{e.hp=e.maxHp=100000;e.shield=0;e.affix=null;e.affixes=[];e.affixTier=0;e.intent={kind:'barrier',label:'待機',targets:[],shield:0,damage:0,priority:0};e.extraIntents=[];};
const plan=(r,p,k,target=null)=>G.planning(r,p,r.seq,{skill:k,target});
test('boss and elite multi actions are rolled before their independent dice; no normal enemy extras',()=>{
 for(const [kind,type,floor,allowed] of [['boss','clockgod',28,[1,2,3]],['elite','elite_knight',20,[1,2]],['battle','brute',36,[1]],['boss','clockgod',4,[1]]]){
  const r=setup(['monk','warden'],floor,type,kind),e=r.enemies[0];const counts=new Set(),priorities=new Set();let distinctRolls=false;
  for(let i=1;i<=150;i++){
   r.turn=i%12+1;G.assignIntents(r);const before=JSON.stringify([e.intent,e.extraIntents]);G.initiative(r);
   assert.equal(JSON.stringify([e.intent,e.extraIntents]),before);
   const v=G.view(r,r.players[0]),moves=v.enemies[0].actions,rolls=v.initiative.filter(x=>x.id===e.id);
   counts.add(moves.length);assert.equal(moves.length,rolls.length);assert.equal(new Set(rolls.map(x=>x.actionId)).size,rolls.length);
   assert.ok(rolls.every(x=>x.roll>=x.min&&x.roll<=x.max));if(rolls.length>1&&new Set(rolls.map(x=>x.roll)).size>1)distinctRolls=true;
   for(const a of moves){priorities.add(a.intent.priority);assert.ok(rolls.some(x=>x.actionId===a.actionId));}
   assert.ok(moves.slice(1).every(a=>a.intent.kind==='single'&&a.intent.supplemental&&a.intentStatuses.length===0));
  }
  assert.deepEqual([...counts].sort(),allowed);if(allowed.length>1)assert.ok(distinctRolls);
 }
});
test('one BREAK skip, second and third enemy actions still occur, priority and active action identity',()=>{
 const r=setup(['monk','warden']),[a,b]=r.players,e=r.enemies[0];quiet(e);r.liveResolution=true;
 e.broken=true;e.breakSkip=true;e.breakUntil=r.turn+1;e.intent=hit(a,12,-1,'最遅');e.extraIntents=[hit(a,12,1,'最速'),hit(a,12,0,'通常')];
 setOrder(r,[[e,0,99],[a,0,70],[e,1,1],[e,2,85],[b,0,60]]);
 plan(r,a,'focus');plan(r,b,'guard');
 const view=G.view(r,a);assert.equal(Object.keys(view.incoming[e.id].actions).length,2);assert.ok(view.incoming[e.id].damage>0);
 G.resolve(r);assert.deepEqual(r.initiative.map(u=>u.actionId),[e.id+':1',e.id+':2',a.id+':0',b.id+':0',e.id+':0']);
 const hp=a.hp;G.resolve(r);assert.equal(a.hp,hp);assert.equal(r.resolution.active.actionId,e.id+':1');assert.equal(e.breakSkip,false);
 G.resolve(r);assert.ok(a.hp<hp);assert.equal(r.resolution.active.actionId,e.id+':2');
 while(r.phase==='resolving')G.resolve(r);
 assert.ok(r.battleLog.some(l=>l.text.includes('最遅')));
});
test('slow player skill is actually last even against low dice; fast enemies act ahead of normal',()=>{
 const r=setup(['duelist','warden']),[a,b]=r.players,e=r.enemies[0];quiet(e);r.liveResolution=true;
 e.intent=hit(b,1,1,'先制');setOrder(r,[[a,0,99],[b,0,50],[e,0,1]]);
 plan(r,a,'execute',e.id);plan(r,b,'strike',e.id);G.resolve(r);
 assert.deepEqual(r.initiative.map(u=>u.id),[e.id,b.id,a.id]);assert.equal(R.SKILLS.execute.priority,-1);
});
test('overflow and subsequent break hits trigger OVERBREAK once, exactly +10 party E and +40% damage',()=>{
 const r=setup(['monk','arcanist']),[a,b]=r.players,e=r.enemies[0];quiet(e);r.liveResolution=true;e.maxPoise=10;e.poise=9;
 a.talents.breaker=0;a.energy=100;b.energy=50;setOrder(r,[[a,0,80],[b,0,60],[e,0,1]]);
 plan(r,a,'iron_palm',e.id);plan(r,b,'shatter',e.id);G.resolve(r);G.resolve(r);
 assert.equal(e.broken,true);assert.ok(e.overbreak>=1);
 const before=b.energy;const breakDamage=G.attackFormula(b,e,100,'strike').normal;
 G.resolve(r);
 assert.equal(e.overbroken,true);assert.equal(e.overbreak,8);assert.equal(b.energy,before-R.SKILLS.shatter.cost+10);
 const over=G.attackFormula(b,e,100,'strike').normal;assert.ok(over>breakDamage);assert.equal(over,140);
 assert.equal(r.battleLog.filter(l=>l.text.includes('OVERBREAK！')).length,1);
 while(r.phase==='resolving')G.resolve(r);
 quiet(e);setOrder(r,[[a,0,80],[b,0,60],[e,0,1]]);a.energy=100;plan(r,a,'iron_palm',e.id);plan(r,b,'guard');G.resolve(r);while(r.phase==='resolving')G.resolve(r);
 assert.equal(e.broken,true);assert.equal(e.breakUntil,r.turn);
 quiet(e);plan(r,a,'guard');plan(r,b,'guard');G.resolve(r);while(r.phase==='resolving')G.resolve(r);
 assert.equal(e.broken,false);assert.equal(e.overbreak,0);assert.equal(e.overbroken,false);assert.equal(r.battleLog.filter(l=>l.text.includes('OVERBREAK！')).length,1);
});
test('control effects restrict selection, mid-turn fallback, expiry after own action, immunity, and cleansing',()=>{
 const r=setup(['arcanist','warden']),[a,b]=r.players,e=r.enemies[0];quiet(e);r.liveResolution=true;
 assert.equal(R.SKILLS.nova.magic,true);assert.equal(R.SKILLS.nova.attack,true);assert.equal(R.SKILLS.focus.attack,false);assert.equal(R.SKILLS.firstaid.magic,false);
 G.applyStatus(r,a,'silence',1,7,e.id);assert.throws(()=>plan(r,a,'hex',e.id),/沈黙/);plan(r,a,'strike',e.id);assert.ok(G.view(r,a).players[0].statuses.some(s=>s.name==='沈黙'));
 G.applyStatus(r,a,'stun',1,7,e.id);assert.ok(!a.effects.stun);plan(r,b,'guard');setOrder(r,[[a,0,99],[b,0,50],[e,0,10]]);G.resolve(r);G.resolve(r);assert.ok(!a.effects.silence);
 while(r.phase==='resolving')G.resolve(r);assert.equal(r.turn,2);G.applyStatus(r,a,'paralysis',1,7,e.id);assert.ok(!a.effects.paralysis);
 // Refresh later to test control applied after action selection.
 r.turn=3;a.energy=70;plan(r,a,'hex',e.id);plan(r,b,'guard');e.intent=hit(a,20,1);e.intent.statuses=[{key:'paralysis',turns:1}];setOrder(r,[[a,0,90],[b,0,50],[e,0,1]]);
 G.resolve(r);G.resolve(r);assert.ok(a.effects.paralysis);const before=a.energy;G.resolve(r);assert.equal(a.energy,before+4);assert.ok(!a.effects.paralysis);assert.ok(r.battleLog.some(x=>x.text.includes('防御に変更')));
 while(r.phase==='resolving')G.resolve(r);
 r.turn=5;a.energy=100;G.applyStatus(r,a,'stun',1,1,e.id);assert.throws(()=>plan(r,a,'focus'),/気絶/);plan(r,a,'guard');plan(r,b,'guard');quiet(e);setOrder(r,[[a,0,90],[b,0,50],[e,0,1]]);
 const charge=a.charge;G.resolve(r);G.resolve(r);assert.equal(a.energy,100);assert.equal(a.charge,charge);assert.ok(!a.effects.stun);assert.match(r.resolution.active.skill,/行動不能/);
 while(r.phase==='resolving')G.resolve(r);
 r.turn=7;G.applyStatus(r,a,'stun',1,1,e.id);plan(r,a,'guard');b.energy=100;plan(r,b,'purge',a.id);setOrder(r,[[b,0,90],[a,0,50],[e,0,1]]);G.resolve(r);G.resolve(r);assert.ok(!a.effects.stun);
});
test('control preview variety and shield blocks enemy control',()=>{
 const types=['seer','brute','viper','elite_witch','elite_knight','elite_hydra','clockgod','crystalwyrm','frostqueen'];
 const seen=new Set();for(const type of types){const kind=type.startsWith('elite')?'elite':['clockgod','crystalwyrm','frostqueen'].includes(type)?'boss':'battle';const r=setup(['monk','warden'],28,type,kind);for(let t=1;t<=24;t++){r.turn=t;G.assignIntents(r);G.initiative(r);for(const e of G.view(r,r.players[0]).enemies)for(const a of e.actions)for(const st of a.intentStatuses)if(R.CONTROL[st.key])seen.add(st.key);}}
 assert.deepEqual([...seen].sort(),['paralysis','silence','stun']);
 const r=setup(),[a,b]=r.players,e=r.enemies[0];quiet(e);r.liveResolution=true;a.shield=50;e.intent=hit(a,8,1);e.intent.statuses=[{key:'stun',turns:1}];setOrder(r,[[e,0,100],[a,0,90],[b,0,50]]);plan(r,a,'guard');plan(r,b,'guard');G.resolve(r);G.resolve(r);assert.ok(!a.effects.stun);
});
test('relic duplicates build R2/R3, all relics improve, capped ones cannot appear, duplicates preferentially roll',()=>{
 const r=setup(),a=r.players[0],base=a.maxHp;
 for(const k of ['heart','keen','spark'])for(let rank=1;rank<=3;rank++){assert.ok(G.acquire(r,a,k));assert.equal(R.relicRank(a,k),rank);}
 assert.equal(a.maxHp,base+32);assert.equal(R.relicValue(a,'keen',5),11);assert.equal(R.relicValue(a,'spark',1),3);
 assert.equal(G.acquire(r,a,'heart'),false);assert.equal(a.relics.filter(k=>k==='heart').length,1);
 for(const k of Object.keys(R.RELICS)){const p={relics:[k],relicRanks:{[k]:1}};const a=R.relicText(p,k);p.relicRanks[k]=2;const b=R.relicText(p,k);p.relicRanks[k]=3;const c=R.relicText(p,k);assert.ok(a&&a!==b&&b!==c,k);}
 const q=G.player('Q');for(const rarity of ['common','rare','legendary'])G.acquire(r,q,Object.keys(R.RELICS).find(k=>R.RELICS[k].rarity===rarity));
 let duplicates=0;for(let i=0;i<2000;i++){const k=G.relicRoll(r,q);if(q.relics.includes(k))duplicates++;assert.ok(k);}
 assert.ok(duplicates>500&&duplicates<900,duplicates);
 for(let i=0;i<1000;i++)assert.notEqual(G.relicRoll(r,a),'heart');
 const statKey=Object.keys(R.RELICS).find(k=>R.RELICS[k].stats);const v=Object.entries(R.RELICS[statKey].stats)[0],before=P.stat(q,v[0]);if(!q.relics.includes(statKey)){G.acquire(r,q,statKey);G.acquire(r,q,statKey);assert.equal(P.stat(q,v[0])-before,v[1]+Math.ceil(v[1]/2));}
});
test('new talent milestones, exact reset, host-only wait skip and phase sequence checks',()=>{
 const r=setup();const [a,b]=r.players;r.phase='prepare';r.deadline=Date.now()+120000;a.talentPoints=24;
 for(let i=0;i<6;i++){G.buildAction(r,a,r.seq,{action:'talent',key:'breaker'});G.buildAction(r,a,r.seq,{action:'talent',key:'efficiency'});G.buildAction(r,a,r.seq,{action:'talent',key:'resolve'});}
 assert.equal(P.stat(a,'break'),3);assert.equal(P.stat(a,'breakDamage'),6);assert.equal(P.stat(a,'energy'),6);assert.equal(P.stat(a,'paidRefund'),2);assert.equal(P.stat(a,'bleedGuard'),6);assert.equal(P.stat(a,'directResist'),2);
 G.buildAction(r,a,r.seq,{action:'resetTalents'});assert.equal(a.talentPoints,24);
 const seq=r.seq;assert.throws(()=>G.skipWait(r,b,seq),/ホスト/);assert.throws(()=>G.skipWait(r,a,seq-1));G.skipWait(r,a,seq);assert.equal(r.phase,'route');assert.throws(()=>G.skipWait(r,a,seq));
});
test('host can skip AFK battle waiting, preserves shared plans and guards unplanned players',()=>{
 const r=setup(['arcanist','warden']),[a,b]=r.players,e=r.enemies[0];quiet(e);r.liveResolution=true;
 setOrder(r,[[a,0,90],[b,0,80],[e,0,1]]);
 plan(r,a,'hex',e.id);assert.equal(r.plans[b.id],undefined);
 const seq=r.seq;assert.throws(()=>G.skipWait(r,b,seq));const before=e.hp;
 G.skipWait(r,a,seq);assert.equal(r.phase,'resolving');assert.throws(()=>G.skipWait(r,a,r.seq));assert.throws(()=>G.skipWait(r,a,seq));
 G.resolve(r);assert.ok(e.hp<before);G.resolve(r);assert.equal(r.resolution.active.skill,'防御');assert.ok(b.shield>0);
});
test('enemy priority tables have no duplicates and accurate move types, all three priorities appear',()=>{
 assert.equal(new Set([...R.ENEMY_FAST,...R.ENEMY_LATE]).size,R.ENEMY_FAST.length+R.ENEMY_LATE.length);
 const r=setup(['monk','warden'],32,'eclipsesovereign');const all=new Set();
 for(let t=1;t<=18;t++){r.turn=t;G.assignIntents(r);all.add(r.enemies[0].intent.priority);}
 assert.deepEqual([...all].sort(),[-1,0,1]);
});
