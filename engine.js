'use strict';
const crypto=require('node:crypto');
const R=require('./public/rules'),P=require('./progression');
const {CLASSES,SKILLS,COMMON,RELICS,ENEMIES,ENCOUNTERS,ELITES,BOSSES,EVENTS,CAMP,FORGE,CACHE,DIFFICULTY,FLOORS,MODES,GEAR,RARITIES,TALENTS,LEARNABLE,MAX_LEVEL,MAX_LOADOUT,MAX_TALENT,MAX_BAG,SKILL_RANK_MAX,ULT_CHARGE,AFFIX_ENEMIES}=R;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const alive=r=>r.players.filter(p=>p.hp>0);
const enemies=r=>r.enemies.filter(e=>e.hp>0);
const has=(p,k)=>p.relics.includes(k);
const pct=(p,n)=>Math.ceil(p.maxHp*n);
const emberMax=r=>r.emberMax||3;
const statOf=(p,k)=>P.stat(p,k);
const rankOf=(p,k)=>p.skillRanks?.[k]||1;
function rng(r){r.rngState=(r.rngState+0x6D2B79F5)>>>0;let t=r.rngState;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;}
function shuffle(r,a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng(r)*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const random=(r,a)=>a[Math.floor(rng(r)*a.length)];
function log(r,text,kind='info'){r.log.unshift({text,kind,seq:++r.logSeq});r.log=r.log.slice(0,140);}
const stat=()=>({damage:0,healing:0,blocked:0,breaks:0,downs:0,kills:0,crits:0,gear:0});
function resetPlayer(p){
 const c=CLASSES[p.classId];Object.assign(p,{hp:c.hp,maxHp:c.hp,hpBonus:0,atkBonus:0,energy:3,maxEnergy:5,shield:0,wounds:0,bleed:0,weaken:0,cooldowns:{},relics:[],shards:0,prepared:0,phoenixUsed:false,stats:stat(),ready:false,level:1,xp:0,talentPoints:0,talents:{},skillRanks:{},learned:[],loadout:[],inventory:[],equipment:{weapon:null,armor:null,accessory1:null,accessory2:null},charge:0,power:0});
 return p;
}
function player(name,classId='sentinel'){return resetPlayer({id:crypto.randomUUID(),token:crypto.randomBytes(24).toString('hex'),name,classId:CLASSES[classId]?classId:'sentinel'});}
function room(id,p,practice=false){
 return {id,host:p.id,players:[p],practice,phase:'lobby',seq:0,deadline:0,seconds:45,difficulty:'abyss',mode:'story',limit:36,cleared:0,bossKills:0,gearSeq:0,emberMax:3,floor:0,act:1,turn:0,embers:2,map:[],path:[],node:null,enemies:[],plans:{},locked:{},choices:{},offers:{},log:[],logSeq:0,chat:[],last:Date.now(),seed:0,rngState:0,result:null,started:0,ended:0};
}
function recompute(p){
 const mods=P.stats(p);
 p.maxHp=Math.max(45,Math.floor(CLASSES[p.classId].hp+p.hpBonus+(p.level-1)*3+(mods.hp||0)-p.wounds*8));
 p.maxEnergy=clamp(5+(has(p,'reservoir')?1:0)+(mods.energy||0),5,12);
 p.hp=Math.min(p.hp,p.maxHp);p.energy=Math.min(p.energy,p.maxEnergy);
}
function ratioRecompute(p,oldHp,oldMax){recompute(p);p.hp=oldHp?Math.max(1,Math.min(p.maxHp,Math.floor(oldHp*p.maxHp/oldMax))):0;}
function grantXp(r,p,n){
 if(p.level>=MAX_LEVEL)return;
 const amount=Math.max(0,Math.floor(n*(1+Math.min(100,statOf(p,'xp'))/100)));
 p.xp+=amount;let gained=0;
 while(p.level<MAX_LEVEL&&p.xp>=R.xpNeed(p.level)){p.xp-=R.xpNeed(p.level);p.level++;p.talentPoints++;gained++;}
 if(p.level>=MAX_LEVEL)p.xp=0;
 if(gained){const old=p.maxHp;recompute(p);heal(r,p,p.maxHp-old+gained*5,null,true);log(r,p.name+' が Lv'+p.level+' に成長！ 才能+'+gained,'reward');if(p.level>=4&&p.level-gained<4)log(r,p.name+' が固有奥義《'+SKILLS[CLASSES[p.classId].ultimate].name+'》を解放！','reward');}
}
function acquireSkill(r,p,k){
 if(!LEARNABLE.includes(k)||p.learned.includes(k))return false;p.learned.push(k);
 if(p.loadout.length<MAX_LOADOUT)p.loadout.push(k);log(r,p.name+' が《'+SKILLS[k].name+'》を習得！','reward');return true;
}
function trainSkill(r,p,k){
 if(!trainable(p).includes(k)||rankOf(p,k)>=SKILL_RANK_MAX)return false;
 p.skillRanks[k]=rankOf(p,k)+1;log(r,p.name+'《'+SKILLS[k].name+'》ランク'+p.skillRanks[k]+'！','reward');return true;
}
function trainable(p){return [...CLASSES[p.classId].skills,...(p.level>=4?[CLASSES[p.classId].ultimate]:[]),...p.learned];}
function randomSkill(r,p){const k=random(r,LEARNABLE.filter(k=>!p.learned.includes(k)));if(k)acquireSkill(r,p,k);else randomRank(r,p);}
function randomRank(r,p){const k=random(r,trainable(p).filter(k=>rankOf(p,k)<SKILL_RANK_MAX));if(k)trainSkill(r,p,k);else{p.talentPoints++;log(r,p.name+' 才能ポイント+1','reward');}}
function dropGear(r,p,item){
 if(p.inventory.length>=MAX_BAG){p.shards+=P.value(item);log(r,p.name+'：所持枠満杯のため '+P.itemName(item)+' を残響片'+P.value(item)+'に変換','reward');return false;}
 p.inventory.push(item);p.stats.gear++;log(r,p.name+' が《'+P.itemName(item)+'》を入手！','reward');
 const slot=P.slotsFor(item).find(k=>!p.equipment[k]);
 if(slot){const hp=p.hp,max=p.maxHp;p.equipment[slot]=item.id;ratioRecompute(p,hp,max);log(r,p.name+' が空き枠に '+P.itemName(item)+' を自動装備','reward');}
 return true;
}
function loot(r,p,min=0,boost=0){return dropGear(r,p,P.generate(r,rng,{min,boost}));}
function buildAllowed(r,p,seq){if(!['route','reward','camp','forge','cache','event','merchant','academy','checkpoint'].includes(r.phase)||seq!==r.seq||Date.now()>=r.deadline||p.hp<=0)throw Error('戦闘外の選択フェーズでのみ変更できます');}
function buildAction(r,p,seq,b){
 buildAllowed(r,p,seq);const item=p.inventory.find(i=>i.id===b.itemId),hp=p.hp,max=p.maxHp;
 switch(b.action){
 case 'equip':{
  if(!item||!P.slotsFor(item).includes(b.slot))throw Error('装備またはスロットが不正です');
  for(const k of Object.keys(p.equipment))if(p.equipment[k]===item.id)p.equipment[k]=null;
  p.equipment[b.slot]=item.id;ratioRecompute(p,hp,max);log(r,p.name+' が '+P.itemName(item)+' を装備','reward');break;
 }
 case 'unequip':if(!Object.hasOwn(p.equipment,b.slot)||!p.equipment[b.slot])throw Error('装備されていません');p.equipment[b.slot]=null;ratioRecompute(p,hp,max);break;
 case 'salvage':if(!item||Object.values(p.equipment).includes(item.id))throw Error('装備中または存在しないアイテムです');p.inventory=p.inventory.filter(i=>i!==item);p.shards+=P.value(item);log(r,p.name+' が '+P.itemName(item)+' を分解（残響片+'+P.value(item)+'）','reward');break;
 case 'talent':{
  if(!Object.hasOwn(TALENTS,b.key)||p.talentPoints<1||(p.talents[b.key]||0)>=MAX_TALENT)throw Error('才能ポイント不足、または上限です');
  p.talentPoints--;p.talents[b.key]=(p.talents[b.key]||0)+1;ratioRecompute(p,hp,max);log(r,p.name+' の才能《'+TALENTS[b.key].name+'》Lv'+p.talents[b.key],'reward');break;
 }
 case 'loadout':if(!p.learned.includes(b.key))throw Error('未習得スキルです');if(p.loadout.includes(b.key))p.loadout=p.loadout.filter(k=>k!==b.key);else{if(p.loadout.length>=MAX_LOADOUT)throw Error('習得スキル枠は4つまでです');p.loadout.push(b.key);}break;
 case 'train':{
  const cost=3+rankOf(p,b.key)*2;if(!trainable(p).includes(b.key)||rankOf(p,b.key)>=SKILL_RANK_MAX||p.shards<cost)throw Error('強化不可、または残響片不足です');
  p.shards-=cost;trainSkill(r,p,b.key);break;
 }
 default:throw Error('操作が不正です');
 }
}
function refineGear(r,p){const item=P.equipped(p).filter(i=>i.refine<10).sort((a,b)=>a.refine-b.refine||b.rarity-a.rarity)[0];if(!item)return false;
 const hp=p.hp,max=p.maxHp;item.refine++;ratioRecompute(p,hp,max);log(r,p.name+' の '+P.itemName(item)+' を精錬！','reward');return true;
}
function heal(r,p,n,actor=null,quiet=false){
 if(p.hp<=0)return 0;
 if(actor){n=(n+(actor._rankBoost||0))*(1+Math.min(150,statOf(actor,'heal')+(has(actor,'medic')?25:0))/100)*(1+Math.min(.40,(actor.level-1)*.012));}
 const amount=Math.min(p.maxHp-p.hp,Math.max(0,Math.floor(n)));p.hp+=amount;
 if(actor)actor.stats.healing+=amount;if(amount&&!quiet)log(r,(actor?actor.name+' → ':'')+p.name+' HP +'+amount,'heal');return amount;
}
function shield(r,p,n,actor=null){if(p.hp<=0)return;const value=Math.max(1,Math.floor(n+(actor?(has(actor,'brace')?5:0)+statOf(actor,'shield')+(actor._rankBoost||0)+Math.floor((actor.level-1)*.55):0)));p.shield+=value;log(r,p.name+' シールド +'+value,'guard');}
function energize(p,n){p.energy=Math.min(p.maxEnergy,p.energy+n);}
function repair(r,p){if(p.wounds>0){p.wounds--;recompute(p);log(r,p.name+' の傷痕が1つ消えた','heal');}}
function hpUp(r,p,n){p.hpBonus+=n;recompute(p);heal(r,p,n,null,true);log(r,p.name+' 最大HP +'+n,'reward');}
function wound(p){p.wounds=Math.min(4,p.wounds+1);recompute(p);}
function injury(r,p,n){
 if(p.hp<=0)return;const loss=Math.min(Math.max(0,p.hp-1),n);p.hp-=loss;if(loss)log(r,p.name+' HP -'+loss,'danger');
}
function hurt(r,p,n,{piercing=false}={}){
 if(p.hp<=0)return 0;
 let damage=Math.max(1,Math.floor(n)-(piercing?Math.min(5,statOf(p,'bleedGuard')):(has(p,'iron')?3:0)+Math.min(statOf(p,'armor'),Math.floor(n*.42))));
 if(!piercing&&p.shield){const blocked=Math.min(p.shield,damage);p.shield-=blocked;damage-=blocked;p.stats.blocked+=blocked;if(blocked)log(r,p.name+' が '+blocked+' を防いだ','guard');}
 const dealt=Math.min(p.hp,damage);p.hp-=dealt;if(dealt)log(r,p.name+' に '+dealt+' ダメージ','danger');
 if(p.hp===0){
  if(has(p,'phoenix')&&!p.phoenixUsed){p.phoenixUsed=true;p.hp=pct(p,.3);p.bleed=0;p.weaken=0;log(r,p.name+' の《蘇る灯芯》が発動！','reward');}
  else if(r.practice&&r.players.length===1&&r.embers>0){r.embers--;p.stats.downs++;wound(p);p.hp=pct(p,.35);p.bleed=p.weaken=0;log(r,'練習モード：灯火で自動蘇生！','reward');}
  else{p.stats.downs++;wound(p);p.shield=0;p.bleed=p.weaken=0;log(r,p.name+' が戦闘不能（傷痕+1、最大HP-8・上限4）','danger');}
 }
 return dealt;
}
function acquire(r,p,key){
 if(!Object.hasOwn(RELICS,key)||has(p,key))return false;
 const oldMax=p.maxHp;p.relics.push(key);if(key==='heart')hpUp(r,p,16);else {recompute(p);if(p.maxHp>oldMax)heal(r,p,p.maxHp-oldMax,null,true);}
 if(key==='reservoir')energize(p,1);
 log(r,p.name+' が《'+RELICS[key].name+'》を獲得！','reward');return true;
}
function randomRelic(r,p,rare=false){
 const all=Object.keys(RELICS).filter(k=>!has(p,k));const pool=rare?all.filter(k=>RELICS[k].rarity!=='common'):all;
 const key=random(r,pool.length?pool:all);
 if(key)acquire(r,p,key);else{p.shards+=3;log(r,p.name+' 残響片 +3（遺物習得済）','reward');}
}
function makeNode(r,f,kind){
 const id=kind+'-'+f+'-'+Math.floor(rng(r)*1e8).toString(36);
 if(kind==='battle'||kind==='elite'){const c=random(r,kind==='battle'?ENCOUNTERS:ELITES);return {id,kind,name:c.name,description:c.description,types:[...c.types]};}
 if(kind==='boss'){const type=BOSSES[Math.floor((f-1)/4)%BOSSES.length];return {id,kind,name:ENEMIES[type].name,description:ENEMIES[type].description,types:[type]};}
 if(kind==='event'){const event=random(r,Object.keys(EVENTS));return {id,kind,event,name:EVENTS[event].name,description:EVENTS[event].description};}
 const meta={camp:['安息の焚火','回復と傷痕の治療。'],forge:['残響の鍛冶場','残響片で装備・共有灯火を強化。'],cache:['失われた宝庫','遺物・装備・残響片・回復の選択。'],merchant:['漂泊の闇商人','個別のランダム装備を残響片で購入。'],academy:['古術の学舎','スキル習得・ランク強化・才能を選ぶ。']}[kind];
 return {id,kind,name:meta[0],description:meta[1]};
}
function makeMap(r,from=1,to=r.limit||8){
 const result=[];
 for(let f=from;f<=to;f++){
  let kinds;if(f%4===0)kinds=['boss'];
  else if(f%4===1)kinds=['battle','battle'];
  else if(f%4===2)kinds=shuffle(r,['battle','elite',random(r,['event','cache','merchant','academy'])]);
  else kinds=shuffle(r,['camp',random(r,['forge','merchant','academy']),random(r,['elite','event','cache','academy','merchant'])]);
  if(f%4===3)kinds=[...new Set(kinds)];while(kinds.length<3&&f%4===3)kinds.push(!kinds.includes('forge')?'forge':'event');
  const nodes=kinds.map(k=>makeNode(r,f,k));
  if(nodes.length===2&&nodes[0].name===nodes[1].name){const c=random(r,ENCOUNTERS.filter(x=>x.name!==nodes[0].name));Object.assign(nodes[1],{name:c.name,description:c.description,types:[...c.types]});}
  result.push({floor:f,act:Math.ceil(f/4),nodes});
 }return result;
}
function currentFloor(r){return r.map.find(x=>x.floor===r.floor);}
function ensureMap(r){if(r.limit!==null)return;const last=r.map.at(-1)?.floor||0;if(last<r.floor+4)r.map.push(...makeMap(r,last+1,last+8));r.map=r.map.filter(n=>n.floor>=Math.max(1,r.floor-12));r.path=r.path.filter(n=>n.floor>=Math.max(1,r.floor-16));}
function completeFloor(r){r.cleared=Math.max(r.cleared,r.floor);}

function setPhase(r,phase,seconds=r.seconds){
 r.phase=phase;r.seq++;r.deadline=Date.now()+seconds*1000;r.choices={};r.plans={};r.locked={};
}
function start(r,{difficulty='abyss',mode='story',seconds=45,seed}={}){
 if(r.phase!=='lobby')throw Error('既に開始しています');
 if(!r.practice&&r.players.length<2||r.players.length>6)throw Error('2人以上必要です');
 if(!r.players.every(p=>p.id===r.host||p.ready))throw Error('全員の準備が必要です');
 if(!Object.hasOwn(DIFFICULTY,difficulty))throw Error('難易度が不正です');if(!Object.hasOwn(MODES,mode))throw Error('遠征モードが不正です');
 seconds=Number(seconds);r.seconds=Number.isFinite(seconds)?clamp(Math.floor(seconds),20,120):45;
 r.difficulty=difficulty;r.mode=mode;r.limit=MODES[mode].limit;r.cleared=0;r.bossKills=0;r.gearSeq=0;r.emberMax=Math.min(5,3+Math.floor(Math.max(0,r.players.length-2)/2));r.seed=Number.isSafeInteger(seed)?seed>>>0:crypto.randomInt(0,2**32-1);r.rngState=r.seed;
 r.players.forEach(resetPlayer);r.players.forEach(recompute);if(r.practice&&r.players.length===1)r.players[0].atkBonus+=5;r.embers=Math.min(r.emberMax,2+Math.floor(r.players.length/3));r.floor=1;r.act=1;r.turn=0;r.path=[];r.enemies=[];r.node=null;r.log=[];r.logSeq=0;r.offers={};r.result=null;r.started=Date.now();r.ended=0;
 r.map=makeMap(r);log(r,'遠征開始：'+MODES[r.mode].name+'。終淵の灯を取り戻せ。','reward');setPhase(r,'route');
}
function finish(r,win,reason){
 r.phase='result';r.seq++;r.deadline=0;r.plans={};r.locked={};r.choices={};r.ended=Date.now();r.result={win,reason,cleared:r.cleared,bossKills:r.bossKills,mode:r.mode};
 log(r,win?'遠征成功：'+reason:'遠征失敗：'+reason,win?'reward':'danger');
}
function advance(r,skipCheckpoint=false){
 completeFloor(r);if(r.limit!==null&&r.floor>=r.limit)return finish(r,true,'全封印の解除に成功');
 if(r.mode==='endless'&&r.floor%4===0&&!skipCheckpoint){setPhase(r,'checkpoint');return;}
 r.floor++;r.act=Math.ceil(r.floor/4);r.node=null;r.enemies=[];r.turn=0;r.offers={};ensureMap(r);setPhase(r,'route');
}
function attackPower(p){const mods=P.stats(p);return CLASSES[p.classId].atk+p.atkBonus+(p.level-1)*2+(mods.atk||0)+(has(p,'keen')?5:0)+(has(p,'laststand')&&p.hp<=p.maxHp*.4?9:0)+(p.hp<=p.maxHp*.5?(mods.lowAtk||0):0)+(p.power?5:0);}

function enemySetup(r,node){
 const n=r.players.length,act=r.act,hard=DIFFICULTY[r.difficulty],practice=r.practice&&n===1;
 const boss=node.kind==='boss',elite=node.kind==='elite';
 let types=[...node.types];if(n===1)types=types.slice(0,1);else if(n===2)types=types.slice(0,2);
 if(n>=3&&!boss&&types.length===2)types.push(random(r,['stalker','brute','seer']));
 if(n>=4&&!boss&&types.length<Math.min(n,4)&&rng(r)<.8)types.push(random(r,['stalker','brute','wraith','phantom']));if(n>=5&&!boss&&types.length<5)types.push(random(r,['stalker','brute','warder','viper']));
 const factor=hard.hp*(practice?.79:1)*(n>=3?(boss?1+(n-2)*.13:1+(n-2)*.085):1);
 const depth=act-1;const total=Math.round(n*(boss?(104+depth*39+Math.pow(depth,1.43)*6):elite?(72+depth*26+Math.pow(depth,1.35)*4):(48+depth*20+Math.pow(depth,1.3)*3))*factor);
 const weight=types.reduce((s,k)=>s+ENEMIES[k].weight,0);
 r.enemies=types.map((type,i)=>{
  const info=ENEMIES[type],maxHp=Math.max(18,Math.round(total*info.weight/weight));
  const poise=Math.max(2,info.poise+(n===1?(boss?-2:-1):Math.max(0,n-2)*(boss?2:1))+Math.floor((act-1)/3)),same=types.filter(k=>k===type).length>1;
  const num=types.slice(0,i+1).filter(k=>k===type).length;
  const affix=(act>=3&&((!boss&&rng(r)<.24)||(boss&&act>9)))?random(r,AFFIX_ENEMIES):null;
  return {id:'e'+(i+1),type,name:info.name+(same?' '+num:''),hp:maxHp,maxHp,poise:0,maxPoise:poise+(affix?.id==='tenacious'?3:0),shield:affix?.id==='armored'?Math.ceil(maxHp*.13):0,vulnerable:0,sap:0,burn:0,burnOwner:null,broken:false,boss:boss&&i===0,elite:elite&&i===0,phase:1,intent:null,affix:affix?.id||null};
 });
}
const weakest=r=>[...alive(r)].sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
function assignIntents(r){
 const ps=alive(r);if(!ps.length)return;
 const d=DIFFICULTY[r.difficulty].damage*(r.practice&&r.players.length===1?.79:1)*(1+Math.max(0,r.players.length-2)*.045);
 for(const e of enemies(r)){
  const old=e.phase;e.phase=e.boss&&e.hp<=e.maxHp*.5?2:1;
  if(e.phase>old)log(r,e.name+' が第二形態へ移行！','danger');
  const turn=r.turn,act=r.act,offset=Number(e.id.slice(1))-1,cycle=turn+offset;
  const enrage=Math.max(0,turn-(e.boss?9:8))*4;
  const bossBonus=e.boss&&e.phase===2?5:0;
  const power=(base)=>Math.max(1,Math.round((base+(act-1)*3+Math.floor(Math.pow(act-1,1.2))+bossBonus+enrage)*d*(e.affix==='frenzy'?1.15:1)));
  const target=(low=false)=>low?weakest(r):random(r,ps);
  const single=(label,base,extra={})=>({kind:'single',label,targets:[target(extra.low).id],damage:power(base),...extra});
  const dual=(label,base,extra={})=>{
   if(ps.length<3)return single(label,base,extra);
   const first=target(extra.low),second=random(r,ps.filter(p=>p!==first));
   return {kind:'multi',label,targets:[first.id,second.id],damage:power(Math.round(base*.80)),...extra};
  };
  const triple=(label,base,extra={})=>{
   if(ps.length<4)return dual(label,base,extra);
   const first=target(extra.low),rest=shuffle(r,ps.filter(p=>p!==first)).slice(0,2);
   return {kind:'multi',label,targets:[first.id,...rest.map(p=>p.id)],damage:power(Math.round(base*.74)),...extra};
  };
  const area=(label,base,extra={})=>({kind:'area',label,targets:ps.map(p=>p.id),damage:power(base),...extra});
  const barrier=(label,n)=>({kind:'barrier',label,targets:[],damage:0,shield:n+(act-1)*5});
  if(ENEMIES[e.type].patterns){
   const patterns=e.phase===2&&ENEMIES[e.type].phase2?ENEMIES[e.type].phase2:ENEMIES[e.type].patterns;
   const m=patterns[(cycle-1)%patterns.length],extra={bleed:m.bleed||0,weaken:m.weaken||0,low:!!m.low};
   if(m.kind==='heal')e.intent={kind:'heal',label:m.label,targets:[],damage:0,healing:m.base+(act-1)*6};
   else if(m.kind==='barrier')e.intent=barrier(m.label,m.base);
   else e.intent=({single,dual,triple,area}[m.kind])(m.label,m.base,extra);
   continue;
  }
  switch(e.type){
   case 'brute':e.intent=cycle%3===0?single('骨砕き',25):single('鉈の一撃',15);break;
   case 'stalker':e.intent=cycle%3===0?single('連なる裂傷',17,{bleed:2,low:true}):single('影爪',12,{low:true});break;
   case 'seer':e.intent=cycle%3===0?single('蝕印',13,{weaken:2,low:true}):area('宵蝕波',10);break;
   case 'warder':e.intent=cycle%3===0?barrier('結晶障壁',15):single('晶槍',14);break;
   case 'reaper':e.intent=cycle%3===0?area('葬鐘の波',17,{bleed:2}):single('死神の一閃',cycle%3===1?25:31,{low:cycle%3===2});break;
   case 'drake':e.intent=cycle%3===0?single('虚空の咬撃',32):area('虚空の息吹',15,{weaken:cycle%3===2?2:0});break;
   case 'gate':e.intent=turn%3===1?dual('鉄葬の重撃',32):turn%3===2?area('崩壊波',18):e.phase===2?area('破滅の震撃',25):single('断罪の槌',39);break;
   case 'weaver':e.intent=turn%3===1?area('忘却の霧',17,{weaken:2}):turn%3===2?dual('魂を縫う糸',35,{bleed:2,low:true}):e.phase===2?area('断絶の糸',24,{bleed:2}):barrier('繭の結界',24);break;
   case 'core':e.intent=turn%4===1?dual('終淵の槍',37,{low:true}):turn%4===2?area('境界震動',21,{weaken:2}):turn%4===3?single('虚無の宣告',43,{bleed:2}):area('終焉の光',e.phase===2?31:25,{bleed:e.phase===2?2:0});break;
  }
 }
}
function beginCombat(r){
 enemySetup(r,r.node);r.turn=1;
 for(const p of r.players){
  p.shield=0;p.bleed=p.weaken=p.power=0;p.cooldowns={};p.charge=Math.min(ULT_CHARGE,statOf(p,'startCharge'));p.energy=Math.min(p.maxEnergy,3+(has(p,'reservoir')?1:0)+p.prepared+statOf(p,'startEnergy'));p.prepared=0;
  if(has(p,'ward'))shield(r,p,12);if(statOf(p,'startShield'))shield(r,p,statOf(p,'startShield'));
  if(has(p,'clarity'))heal(r,p,pct(p,.08));
 }
 log(r,r.node.name+' — 戦闘開始！','danger');setPhase(r,'combat');assignIntents(r);
}
function enter(r,node){r.node=node;r.path.push({floor:r.floor,id:node.id,kind:node.kind,name:node.name});log(r,'第'+r.floor+'層：'+node.name,'info');
 if(['battle','elite','boss'].includes(node.kind))beginCombat(r);else{
  if(node.kind==='merchant')r.offers=Object.fromEntries(r.players.map(p=>[p.id,merchantChoices(r,p)]));
  if(node.kind==='academy')r.offers=Object.fromEntries(r.players.map(p=>[p.id,academyChoices(r,p)]));
  setPhase(r,node.kind);
 }
}
function skillList(p){return R.skillList(p);}
function validatePlan(r,p,plan){
 if(r.phase!=='combat'||p.hp<=0)throw Error('戦闘行動を選べません');
 if(!plan||typeof plan!=='object'||!skillList(p).includes(plan.skill))throw Error('スキルが不正です');
 const s=SKILLS[plan.skill];if(s.ultimate&&p.charge<ULT_CHARGE)throw Error('奥義ゲージ不足');if(p.energy<s.cost)throw Error('エネルギー不足');if(p.cooldowns[plan.skill]>0)throw Error('クールダウン中');
 const target=typeof plan.target==='string'?plan.target:null;
 if(s.target==='enemy'&&!enemies(r).some(e=>e.id===target))throw Error('敵の対象を選んでください');
 if(s.target==='ally'&&!alive(r).some(t=>t.id===target))throw Error('味方の対象を選んでください');
 if(s.target==='down'&&(!r.embers||!r.players.some(t=>t.id===target&&t.hp===0)))throw Error('蘇生対象または灯火がありません');
 return {skill:plan.skill,target:['enemy','ally','down'].includes(s.target)?target:null};
}
function planning(r,p,seq,plan){
 if(seq!==r.seq||Date.now()>=r.deadline||r.locked[p.id])throw Error('現在は行動を変更できません');
 r.plans[p.id]=validatePlan(r,p,plan);
}
function lock(r,p,seq,value){
 if(seq!==r.seq||r.phase!=='combat'||p.hp<=0||Date.now()>=r.deadline)throw Error('現在は確定できません');
 if(value===false){delete r.locked[p.id];return;}
 if(!r.plans[p.id])throw Error('先に行動を選択してください');
 r.locked[p.id]=true;
 if(alive(r).every(x=>r.locked[x.id]))resolve(r);
}
function damageEnemy(r,p,e,raw,breaks,skill,extra={}){
 if(!e||e.hp<=0)return false;
 const mods=P.stats(p);
 let amount=raw+(p._rankBoost||0)+(SKILLS[skill].cost>=3?(has(p,'crucible')?10:0)+(mods.highCost||0):0);
 if(extra.lowBonus&&p.hp<=p.maxHp*.5)amount+=extra.lowBonus;
 if(extra.execute&&e.hp/e.maxHp<=.35)amount+=extra.execute;
 amount*=1+Math.min(70,mods.damage||0)/100;
 if(p.weaken)amount*=.75;if(e.vulnerable)amount*=1.25;if(e.broken)amount*=1.25;
 if(e.vulnerable)amount*=1+Math.min(80,(has(p,'lucky')?20:0)+(mods.vulnDamage||0))/100;
 if(e.broken)amount*=1+Math.min(80,(has(p,'rupture')?30:0)+(mods.breakDamage||0))/100;
 if(e.boss)amount*=1+Math.min(80,mods.boss||0)/100;
 const critRate=Math.min(75,(mods.crit||0)+(extra.crit||0));let critical=false;
 if(critRate>0&&rng(r)*100<critRate){amount*=1.5;p.stats.crits++;critical=true;}

 amount=Math.max(1,Math.floor(amount));const blocked=Math.min(amount,e.shield);e.shield-=blocked;amount-=blocked;
 const dealt=Math.min(e.hp,amount);e.hp-=dealt;p.stats.damage+=dealt;
 log(r,p.name+' → '+e.name+' '+dealt+' ダメージ'+(critical?'（会心）':'')+(blocked?'（障壁 '+blocked+'）':''),'attack');
 if(e.hp===0){p.stats.kills++;if(has(p,'overclock'))energize(p,1);log(r,e.name+' を撃破！','attack');}
 else if(breaks&&!e.broken){
  const points=breaks+Math.min(5,(has(p,'spark')?1:0)+(mods.break||0));e.poise=Math.min(e.maxPoise,e.poise+points);
  if(e.poise>=e.maxPoise){e.broken=true;p.stats.breaks++;log(r,e.name+' の体勢崩壊！ 今ターンの行動を阻止','reward');}
 }
 return dealt>0;
}
function doAction(r,p,plan,context){
 if(p.hp<=0)return;
 let {skill,target}=plan;let s=SKILLS[skill];
 if(!s||p.energy<s.cost||p.cooldowns[skill]>0||(s.ultimate&&p.charge<ULT_CHARGE)){skill='guard';s=SKILLS.guard;target=null;}
 let e=enemies(r).find(x=>x.id===target)||[...enemies(r)].sort((a,b)=>a.hp-b.hp)[0];
 let ally=alive(r).find(x=>x.id===target)||weakest(r);
 const down=r.players.find(x=>x.id===target&&x.hp===0);
 if(skill==='revive'&&(!down||r.embers===0)){skill='guard';s=SKILLS.guard;}
 if(s.target==='enemy'&&!e)return;if(s.target==='ally'&&!ally)return;
 if(s.target==='allEnemies'&&!enemies(r).length)return;
 p.energy-=s.cost;if(s.cd)p.cooldowns[skill]=s.cd+1;if(s.ultimate)p.charge=0;else p.charge=Math.min(ULT_CHARGE,p.charge+1);p._rankBoost=(rankOf(p,skill)-1)*3;
 log(r,p.name+'：'+s.name,'action');
 const attack=attackPower(p),hit=(x,extra=0,points=1)=>damageEnemy(r,p,x,attack+extra,points,skill);
 let didDamage=false;
 if(s.effects)didDamage=applySkillEffects(r,p,s.effects,{e,ally,skill,attack});else switch(skill){
  case 'strike':didDamage=hit(e);break;
  case 'feint':didDamage=hit(e,-5,2);break;
  case 'firstaid':heal(r,p,22,p);break;
  case 'guard':shield(r,p,25,p);energize(p,1);break;
  case 'focus':shield(r,p,10,p);energize(p,2);if(has(p,'sustain')){const t=[...alive(r)].filter(x=>x!==p).sort((a,b)=>a.energy-b.energy)[0]||p;energize(t,1);log(r,t.name+' エネルギー +1','guard');}break;
  case 'revive':r.embers--;down.hp=pct(down,.35);down.bleed=down.weaken=0;shield(r,down,15,p);log(r,p.name+' が '+down.name+' を蘇生！','heal');break;
  case 'bulwark':shield(r,ally,30,p);shield(r,p,12,p);break;
  case 'rally':alive(r).forEach(x=>shield(r,x,17,p));break;
  case 'crush':didDamage=hit(e,7,3);break;
  case 'intercept':shield(r,p,36,p);context.interceptor??=p.id;break;
  case 'rend':e.vulnerable=Math.max(e.vulnerable,2);didDamage=hit(e,6,1);break;
  case 'flurry':didDamage=hit(e,24,2);break;
  case 'riposte':shield(r,p,16,p);didDamage=hit(e,-3,1);break;
  case 'execute':didDamage=hit(e,28+(e.hp/e.maxHp<=.35?22:0),2);break;
  case 'hex':e.vulnerable=Math.max(e.vulnerable,2);didDamage=hit(e,-4,1);break;
  case 'storm':for(const t of enemies(r))didDamage=hit(t,5,1)||didDamage;break;
  case 'shatter':didDamage=hit(e,1,3);break;
  case 'nova':for(const t of enemies(r))didDamage=hit(t,19,2)||didDamage;break;
  case 'mend':heal(r,ally,30,p);break;
  case 'sanctuary':alive(r).forEach(t=>{heal(r,t,16,p);shield(r,t,8,p);});break;
  case 'purge':ally.bleed=ally.weaken=0;heal(r,ally,10,p);shield(r,ally,12,p);break;
  case 'judgment':didDamage=hit(e,10,1);if(weakest(r))heal(r,weakest(r),14,p);break;
 }
 delete p._rankBoost;if(didDamage){const life=(has(p,'blood')?6:0)+statOf(p,'lifesteal');if(life)heal(r,p,life,p);}
}
function applySkillEffects(r,p,effects,ctx){
 let damage=false;const targetList=k=>k==='party'?alive(r):k==='allEnemies'?enemies(r):k==='self'?[p]:k==='ally'?[ctx.ally||weakest(r)].filter(Boolean):k==='weakest'?[weakest(r)].filter(Boolean):[ctx.e].filter(Boolean);
 for(const op of effects){
  if(op.type==='injury'){injury(r,p,pct(p,op.value));continue;}
  for(const t of targetList(op.target||'enemy')){
   if(t.hp<=0)continue;
   switch(op.type){
    case 'hit':damage=damageEnemy(r,p,t,ctx.attack+op.value,op.points,ctx.skill,op)||damage;break;
    case 'heal':heal(r,t,op.value,p);break;
    case 'shield':shield(r,t,op.value,p);break;
    case 'energy':{const before=t.energy;energize(t,op.value);if(t.energy>before)log(r,t.name+' E +'+(t.energy-before),'heal');break;}
    case 'power':t.power=Math.max(t.power||0,op.value);log(r,t.name+' 鼓舞 '+op.value+'T','reward');break;
    case 'vulnerable':t.vulnerable=Math.max(t.vulnerable,op.value);break;
    case 'sap':t.sap=Math.max(t.sap||0,op.value);log(r,t.name+' 減衰 '+op.value+'T','guard');break;
    case 'burn':t.burn=Math.max(t.burn||0,op.value);t.burnOwner=p.id;log(r,t.name+' 炎印 '+op.value+'T','attack');break;
    case 'strip':t.shield=Math.max(0,t.shield-op.value);break;
    case 'cleanse':t.bleed=0;if(op.value>=2)t.weaken=0;break;
    case 'cooldown':for(const k of Object.keys(t.cooldowns)){if(t===p&&k===ctx.skill)continue;t.cooldowns[k]=Math.max(0,t.cooldowns[k]-op.value);if(!t.cooldowns[k])delete t.cooldowns[k];}break;
   }
  }
 }
 return damage;
}
function enemyAction(r,e,context){
 if(e.hp<=0)return;
 if(e.broken){log(r,e.name+' は体勢崩壊で行動できない','guard');return;}
 const i=e.intent;log(r,e.name+'：'+i.label,'danger');
 if(i.kind==='barrier'){for(const t of enemies(r)){t.shield=Math.min(Math.ceil(t.maxHp*.65),t.shield+i.shield);log(r,t.name+' 障壁 +'+i.shield,'danger');}return;}
 if(i.kind==='heal'){for(const t of enemies(r)){const h=Math.min(t.maxHp-t.hp,i.healing);t.hp+=h;if(h)log(r,t.name+' HP +'+h,'danger');}return;}
 let ts=i.targets;
 if(i.kind==='single'&&context.interceptor&&alive(r).some(p=>p.id===context.interceptor)){
  ts=[context.interceptor];log(r,r.players.find(p=>p.id===context.interceptor).name+' が攻撃を引き受けた','guard');
 }
 for(const id of ts){const p=alive(r).find(x=>x.id===id);if(!p)continue;
  const received=hurt(r,p,i.damage*(e.sap?.8:1));
  if(p.hp>0&&received>0){
   if(i.bleed||e.affix==='cursed'){p.bleed=Math.max(p.bleed,i.bleed||1);log(r,p.name+' に出血 '+(i.bleed||1),'danger');}
   if(i.weaken){p.weaken=Math.max(p.weaken,i.weaken+1);log(r,p.name+' に衰弱 '+i.weaken,'danger');}
  }
 }
}
function skillOffer(r,p){
 const k=random(r,LEARNABLE.filter(k=>!p.learned.includes(k)));return k?{id:'learn:'+k,name:'習得：'+SKILLS[k].name,description:SKILLS[k].description,category:'skill'}:null;
}
function rankOffer(r,p){const k=random(r,trainable(p).filter(k=>rankOf(p,k)<SKILL_RANK_MAX));return k?{id:'rank:'+k,name:'強化：'+SKILLS[k].name,description:'ランク'+rankOf(p,k)+' → '+(rankOf(p,k)+1)+'（ダメージ・回復・盾+3/ランク）',category:'skill'}:null;}
function rewardChoices(r,p,rare=false){
 let pool=shuffle(r,Object.keys(RELICS).filter(k=>!has(p,k)));let result=[];
 if(rare){const idx=pool.findIndex(k=>RELICS[k].rarity!=='common');if(idx>=0)result.push(...pool.splice(idx,1));}
 result.push(...pool.slice(0,3-result.length));
 return [...result.map(k=>({id:k,name:RELICS[k].name,description:RELICS[k].description,rarity:RELICS[k].rarity,category:'relic'})),skillOffer(r,p),rankOffer(r,p),{id:'gear',name:'追加の装備箱',description:'希少度が抽選された追加装備1個。',category:'gear'},{id:'heal',name:'生命の残光',description:'最大HPの28%回復。'},{id:'shards',name:'残響片',description:'残響片+3。'}].filter(Boolean);
}
function academyChoices(r,p){const opts=[];const used=new Set();for(let i=0;i<3;i++){const choices=LEARNABLE.filter(k=>!p.learned.includes(k)&&!used.has(k));const k=random(r,choices);if(k){used.add(k);opts.push({id:'learn:'+k,name:'習得：'+SKILLS[k].name,description:SKILLS[k].description,category:'skill'});}}
 const rank=rankOffer(r,p);if(rank)opts.push(rank);opts.push({id:'talent',name:'才能の開花',description:'才能ポイント+1。'},{id:'heal',name:'精神の休息',description:'HP30%回復。'});return opts;
}
function merchantChoices(r,p){
 const opts=['weapon','armor','accessory'].map(slot=>{const gear=P.generate(r,rng,{min:1,boost:.08,slot});return {id:'buy:'+gear.id,name:P.itemName(gear),description:P.statText(P.effective(gear))+' / T'+gear.tier+(gear.affixes.length?' / '+gear.affixes.join('・'):''),rarity:RARITIES[gear.rarity].id,category:'gear',gear,cost:3+gear.rarity+Math.floor(gear.tier/3)};});
 opts.push({id:'heal',name:'簡易薬',description:'残響片1でHP35%回復。',cost:1},{id:'skip',name:'立ち去る',description:'無料。HP12%回復。'});return opts;
}
function resolveGrowth(r,p,id,opt){
 if(id.startsWith('learn:')){acquireSkill(r,p,id.slice(6));return true;}
 if(id.startsWith('rank:')){trainSkill(r,p,id.slice(5));return true;}
 if(id==='talent'){p.talentPoints++;return true;}
 if(id==='gear'){loot(r,p,r.node.kind==='boss'?2:0,.06);return true;}
 if(id.startsWith('buy:')&&opt.gear){if(p.shards>=opt.cost&&p.inventory.length<MAX_BAG){p.shards-=opt.cost;dropGear(r,p,opt.gear);}else log(r,p.name+' は購入不可（残響片不足または所持枠満杯）','info');return true;}
 return false;
}

function winCombat(r){
 const boss=r.node.kind==='boss',elite=r.node.kind==='elite';
 log(r,r.node.name+' を突破！','reward');
 for(const p of r.players){
  if(p.hp===0){p.hp=pct(p,.25);log(r,p.name+' が戦闘後に復帰（傷痕は残る）','heal');}
  p.shield=p.bleed=p.weaken=p.power=0;
  p.shards+=(boss?5:elite?4:2)+Math.min(4,statOf(p,'shards'));grantXp(r,p,(boss?120:elite?82:52)+r.floor*3);loot(r,p,boss?2:elite?1:0,boss?.12:elite?.06:0);if(boss)loot(r,p,1,.05);
  if(has(p,'vigor'))heal(r,p,18);if(statOf(p,'afterHeal'))heal(r,p,statOf(p,'afterHeal'));
  if(boss)heal(r,p,pct(p,.24));
 }
 if(boss){r.bossKills++;r.embers=Math.min(emberMax(r),r.embers+1);log(r,'封印解除：共有灯火+1（上限'+emberMax(r)+'）','reward');}
 completeFloor(r);if(r.limit!==null&&r.floor===r.limit)return finish(r,true,'全封印の解除に成功');
 r.offers=Object.fromEntries(r.players.map(p=>[p.id,rewardChoices(r,p,boss||elite)]));
 setPhase(r,'reward');
}
function resolveCombat(r){
 log(r,'── ターン '+r.turn+' ──','turn');
 const context={interceptor:null};
 const actions=alive(r).map(p=>({p,plan:r.plans[p.id]||{skill:'guard',target:null}})).sort((a,b)=>SKILLS[a.plan.skill].order-SKILLS[b.plan.skill].order);
 for(const {p,plan} of actions)doAction(r,p,plan,context);
 if(!enemies(r).length)return winCombat(r);
 for(const e of enemies(r))enemyAction(r,e,context);
 // A lethal bleed tick may trigger phoenix or the practice-mode rescue.
 for(const p of alive(r)){if(p.bleed){hurt(r,p,6,{piercing:true});p.bleed=Math.max(0,p.bleed-1);}p.weaken=Math.max(0,p.weaken-1);p.power=Math.max(0,p.power-1);}
 if(!alive(r).length)return finish(r,false,'探索隊全滅');
 for(const e of enemies(r)){
  if(e.burn){const dealt=Math.min(e.hp,8),owner=r.players.find(p=>p.id===e.burnOwner);e.hp-=dealt;e.burn--;if(owner){owner.stats.damage+=dealt;if(e.hp===0)owner.stats.kills++;}log(r,e.name+' 炎印 '+dealt+' ダメージ','attack');}
  if(e.hp>0&&e.affix==='regenerate'){const h=Math.min(e.maxHp-e.hp,Math.ceil(e.maxHp*.04));e.hp+=h;if(h)log(r,e.name+' 再生 HP+'+h,'danger');}
 }
 if(!enemies(r).length)return winCombat(r);
 if(r.turn>=(r.node.kind==='boss'?22:18))return finish(r,false,'終淵の侵食に耐えられなかった');
 for(const e of enemies(r)){if(e.broken){e.broken=false;e.poise=0;}e.vulnerable=Math.max(0,e.vulnerable-1);e.sap=Math.max(0,e.sap-1);}
 for(const p of r.players){p.shield=0;if(p.hp>0){energize(p,1);if(statOf(p,'turnHeal'))heal(r,p,statOf(p,'turnHeal'));}for(const k of Object.keys(p.cooldowns)){p.cooldowns[k]--;if(p.cooldowns[k]<=0)delete p.cooldowns[k];}}
 r.turn++;setPhase(r,'combat');assignIntents(r);
 if(r.turn===(r.node.kind==='boss'?10:9))log(r,'敵が狂化！ 以後、毎ターン攻撃力が上昇する','danger');
}
function options(r,p){
 switch(r.phase){
 case 'route':return currentFloor(r).nodes.map(n=>({id:n.id,name:n.name,description:n.description,kind:n.kind,types:n.types||[]}));
 case 'reward':case 'merchant':case 'academy':return r.offers[p.id]||[];
 case 'checkpoint':return [{id:'continue',name:'無窮へ進む',description:'次の4階層へ。難度と装備ランクが上昇。'},{id:'retreat',name:'灯火を持ち帰る',description:'現在の突破階層を記録して遠征成功。'}];
 case 'camp':return CAMP;
 case 'forge':return FORGE;
 case 'cache':return CACHE;
 case 'event':return EVENTS[r.node.event].choices;
 default:return [];
 }
}
function choose(r,p,seq,id){
 if(seq!==r.seq||Date.now()>=r.deadline||!options(r,p).some(x=>x.id===id))throw Error('今はその選択ができません');
 const opt=options(r,p).find(x=>x.id===id);
 if(opt.cost&&p.shards<opt.cost)throw Error('残響片が不足しています');
 if((id==='kindle'||id==='trade'||id==='light')&&r.embers>=emberMax(r))throw Error('灯火が満杯です');
 if(id==='trade'&&p.shards<2)throw Error('残響片が不足しています');
 if(id.startsWith('buy:')&&p.inventory.length>=MAX_BAG)throw Error('装備所持枠が満杯です');
 if(id==='refine'&&!P.equipped(p).some(i=>i.refine<10))throw Error('精錬可能な装備がありません');

 if(r.phase==='merchant'&&(id.startsWith('buy:')||id==='heal')){
  if(r.choices[p.id])throw Error('既に商人との取引を終了しています');
  if(id==='heal'){p.shards--;heal(r,p,pct(p,.35));}else resolveGrowth(r,p,id,opt);
  r.offers[p.id]=r.offers[p.id].filter(x=>x.id!==id);return;
 }
 r.choices[p.id]=id;if(r.players.every(x=>Object.hasOwn(r.choices,x.id)))resolve(r);
}
function prepare(r,p){p.prepared=Math.max(p.prepared,2);log(r,p.name+' が次の戦闘に備えた','reward');}
function kindle(r,p,cost){
 if(p.shards>=cost&&r.embers<emberMax(r)){p.shards-=cost;r.embers++;log(r,p.name+' が灯火を補充（共有 '+r.embers+'/'+emberMax(r)+'）','reward');}
 else {heal(r,p,pct(p,.18));log(r,p.name+' は灯火を補充できないため回復','info');}
}
function resolve(r){
 if(r.phase==='combat')return resolveCombat(r);
 if(r.phase==='checkpoint'){const cont=r.players.filter(p=>r.choices[p.id]==='continue').length;if(cont>r.players.length/2)return advance(r,true);return finish(r,true,'無窮遠征から帰還');}
 if(r.phase==='route'){
  const nodes=currentFloor(r).nodes,votes={};for(const p of r.players){const id=r.choices[p.id]||nodes[0].id;votes[id]=(votes[id]||0)+1;}
  const win=[...nodes].sort((a,b)=>(votes[b.id]||0)-(votes[a.id]||0))[0];return enter(r,win);
 }
 for(const p of r.players){
  const fallback={reward:'heal',camp:'rest',forge:'repair',cache:'heal',merchant:'skip',academy:'heal',event:EVENTS[r.node?.event]?.choices.at(-1)?.id}[r.phase];
  const id=r.choices[p.id]||fallback;const opt=options(r,p).find(x=>x.id===id);if(!opt)continue;
  log(r,p.name+'：'+opt.name,'action');
  switch(r.phase){
   case 'reward':if(id==='heal')heal(r,p,pct(p,.28));else if(id==='shards')p.shards+=3;else if(!resolveGrowth(r,p,id,opt))acquire(r,p,id);break;
   case 'academy':if(id==='heal')heal(r,p,pct(p,.30));else resolveGrowth(r,p,id,opt);break;
   case 'merchant':if(id==='heal'&&p.shards>=1){p.shards--;heal(r,p,pct(p,.35));}else if(id==='skip')heal(r,p,pct(p,.12));else resolveGrowth(r,p,id,opt);break;
   case 'camp':if(id==='rest')heal(r,p,pct(p,.42));else if(id==='repair'){repair(r,p);heal(r,p,pct(p,.22));}else{prepare(r,p);heal(r,p,pct(p,.15));}break;
   case 'forge':if(id==='temper'&&p.shards>=3){p.shards-=3;p.atkBonus+=5;}else if(id==='armor'&&p.shards>=3){p.shards-=3;hpUp(r,p,12);}else if(id==='kindle')kindle(r,p,4);else if(id==='refine'&&p.shards>=4&&refineGear(r,p))p.shards-=4;else heal(r,p,pct(p,.18));break;
   case 'cache':if(id==='relic')randomRelic(r,p);else if(id==='gear'){loot(r,p,2);loot(r,p,0);}else if(id==='shards')p.shards+=4;else heal(r,p,pct(p,.30));break;
   case 'event':{
    const k=r.node.event;
    if(opt.actions){if(opt.cost&&p.shards<opt.cost)heal(r,p,pct(p,.12));else {if(opt.cost&&!opt.actions.some(x=>x.type==='kindle'))p.shards-=opt.cost;eventEffects(r,p,opt.actions);}break;}
    if(k==='shrine'){if(id==='sacrifice'){injury(r,p,pct(p,.18));randomRelic(r,p);}else if(id==='study')p.shards+=3;else heal(r,p,pct(p,.18));}
    if(k==='door'){if(id==='gamble'){if(rng(r)<.65){randomRelic(r,p);log(r,'封印解除に成功！','reward');}else{injury(r,p,pct(p,.22));log(r,'封印が暴走した','danger');}}else if(id==='take')p.shards+=2;else heal(r,p,pct(p,.12));}
    if(k==='wanderer'){if(id==='trade')kindle(r,p,2);else if(id==='rest')heal(r,p,pct(p,.25));else{repair(r,p);heal(r,p,pct(p,.12));}}
    if(k==='fountain'){if(id==='rest')heal(r,p,pct(p,.32));else if(id==='prepare')prepare(r,p);else p.shards+=2;}break;
   }
  }
 }
 if(['camp','forge','cache','event','merchant','academy'].includes(r.phase))r.players.forEach(p=>grantXp(r,p,20+r.floor));
 if(['reward','camp','forge','cache','event','merchant','academy'].includes(r.phase))advance(r);
}
function eventEffects(r,p,actions){
 for(const a of actions){switch(a.type){
  case 'chance':{const ok=rng(r)<a.prob;log(r,p.name+' の試練：'+(ok?'成功！':'失敗…'),ok?'reward':'danger');eventEffects(r,p,ok?a.yes:a.no);break;}
  case 'gear':loot(r,p,a.value,.04);break;case 'relic':randomRelic(r,p,!!a.value);break;
  case 'heal':heal(r,p,pct(p,a.value));break;case 'injury':injury(r,p,pct(p,a.value));break;
  case 'shards':p.shards+=a.value;break;case 'xp':grantXp(r,p,a.value);break;case 'learn':randomSkill(r,p);break;case 'rank':randomRank(r,p);break;
  case 'talent':p.talentPoints+=a.value;break;case 'hp':hpUp(r,p,a.value);break;case 'atk':p.atkBonus+=a.value;break;
  case 'wound':wound(p);break;case 'repair':repair(r,p);break;case 'prepare':prepare(r,p);break;case 'kindle':kindle(r,p,a.value);break;
 }}
}
function rematch(r){
 if(r.phase!=='result')throw Error('遠征終了後に実行できます');
 r.players.forEach(resetPlayer);r.mode='story';r.limit=36;r.cleared=0;r.bossKills=0;r.gearSeq=0;r.emberMax=3;r.phase='lobby';r.seq++;r.deadline=0;r.floor=0;r.act=1;r.turn=0;r.embers=2;r.map=[];r.path=[];r.node=null;r.enemies=[];r.plans={};r.locked={};r.choices={};r.offers={};r.log=[];r.logSeq=0;r.result=null;r.started=0;r.ended=0;
}
function view(r,p){
 return {id:r.id,host:r.host,me:p.id,practice:r.practice,phase:r.phase,seq:r.seq,deadline:r.deadline,seconds:r.seconds,difficulty:r.difficulty,mode:r.mode,limit:r.limit,cleared:r.cleared,bossKills:r.bossKills,floor:r.floor,act:r.act,turn:r.turn,embers:r.embers,emberMax:emberMax(r),map:r.map,path:r.path,node:r.node,enemies:r.enemies,
  players:r.players.map(({token,inventory,lastChat,...x})=>({...x,attack:attackPower(r.players.find(z=>z.id===x.id)),mods:P.stats(x.id===p.id?p:r.players.find(z=>z.id===x.id)),gearSummary:P.equipped(r.players.find(z=>z.id===x.id)).map(i=>({id:i.id,name:P.itemName(i),rarity:i.rarity,slot:i.slot,stats:P.effective(i)})),inventory:x.id===p.id?inventory.map(i=>({...i,name:P.itemName(i),effective:P.effective(i),salvage:P.value(i)})):undefined,availableSkills:skillList(x),xpNeed:R.xpNeed(x.level),plan:r.plans[x.id]||null,locked:!!r.locked[x.id],choice:r.choices[x.id]||null})), 
  options:options(r,p),log:r.log,chat:r.chat,seed:r.seed,started:r.started,ended:r.ended,result:r.result};
}
module.exports={player,room,start,rematch,view,choose,planning,lock,resolve,enter,makeMap,acquire,hurt,heal,attackPower,alive,enemies,validatePlan,skillList,options,assignIntents,rng,finish,buildAction,grantXp,acquireSkill,trainSkill,dropGear,loot,eventEffects,ensureMap,advance,recompute};
