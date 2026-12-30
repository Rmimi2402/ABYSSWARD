'use strict';
const crypto=require('node:crypto');
const R=require('./public/rules'),P=require('./progression');
const {CLASSES,SKILLS,COMMON,RELICS,ENEMIES,ENCOUNTERS,ELITES,BOSSES,EVENTS,CAMP,FORGE,CACHE,DIFFICULTY,FLOORS,MODES,GEAR,RARITIES,TALENTS,LEARNABLE,MAX_LEVEL,MAX_LOADOUT,MAX_TALENT,MAX_BAG,SKILL_RANK_MAX,ULT_CHARGE,AFFIX_ENEMIES}=R;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const alive=r=>r.players.filter(p=>p.hp>0);
const enemies=r=>r.enemies.filter(e=>e.hp>0);
const has=(p,k)=>R.relicRank(p,k)>0;
const rv=R.relicValue;
const pct=(p,n)=>Math.ceil(p.maxHp*n);
const emberMax=r=>r.emberMax||3;
const statOf=(p,k)=>P.stat(p,k);
const rankOf=(p,k)=>p.skillRanks?.[k]||1;
function rng(r){r.rngState=(r.rngState+0x6D2B79F5)>>>0;let t=r.rngState;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;}
function shuffle(r,a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng(r)*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const random=(r,a)=>a[Math.floor(rng(r)*a.length)];
function log(r,text,kind='info',channel=null){const battle=['combat','resolving'].includes(r.phase)&&!['reward','info'].includes(kind);const entry={text,kind,seq:++r.logSeq,channel:channel||(battle?'battle':'explore'),turn:r.turn,floor:r.floor};const list=entry.channel==='battle'?r.battleLog:r.log;list.unshift(entry);if(list.length>200)list.length=200;}
const isHealer=p=>R.HEALERS.includes(p.classId);
const rankBonus=(p,k)=>Math.floor((rankOf(p,k)-1)*1.5);
const tierNum=(u,name)=>u.effects?.[name]?.tier||1;
const effectDefs={bleed:['出血','最大HP%の貫通ダメージ（毎T）'],poison:['毒','最大HP%の貫通ダメージ＋回復量低下'],burn:['炎印','最大HP%の貫通ダメージ（敵は上限あり）'],weaken:['衰弱','与ダメージ低下'],vulnerable:['脆弱','被ダメージ上昇'],sap:['減衰','与ダメージ低下'],slow:['鈍足','次ターンの素早さダイス低下'],haste:['加速','次ターンの素早さダイス上昇'],power:['鼓舞','攻撃力上昇'],healblock:['治癒阻害','受ける即時・持続回復、敵の再生量低下'],fortify:['堅護','受ける直接攻撃のダメージ低下']};
const tactics={deflect:'反鏡軽減',score:'共鳴譜',taunt:'挑発',seal:'術式封印',suppress:'特性抑制'};
const goodEffect=k=>['power','haste','fortify','deflect','score'].includes(k);
// Aggro is a tactical binding, neither an ordinary debuff nor an enemy buff.
const isTacticalBinding=k=>k==='taunt';
function removeEffect(u,k){if(u.effects)delete u.effects[k];u[k]=0;}
function applyTactic(r,t,op,owner){
 t.effects??={};const key=op.type,old=t.effects[key],turns=op.duration||op.value;
 if(key==='score'&&t.id===owner)return;
 const info={turns,owner,...(['deflect','score'].includes(key)?{value:op.value}:{}),...(key==='score'?{bonus:op.bonus??15,variant:op.variant||'general',breakBonus:op.breakBonus||0}:{})};
 if(old&&key==='score'){
  // Preserve a targeted break score against automatic party scores.
  const different=(old.variant||'general')!==info.variant;
  if(different&&op.target==='party'&&old.variant==='break')return;
  if(!different&&(old.value+old.bonus+(old.breakBonus||0)*3)>(info.value+info.bonus+info.breakBonus*3)){old.turns=Math.max(old.turns,turns);}
  else{info.turns=different?turns:Math.max(turns,old.turns);t.effects[key]=info;}
 }
 else if(old&&key==='deflect'&&old.value>info.value){old.turns=Math.max(old.turns,turns);}
 else{info.turns=Math.max(turns,old?.turns||0);t.effects[key]=info;}
 t[key]=t.effects[key].turns;log(r,t.name+' '+(key==='score'?scoreName(t.effects[key]):tactics[key])+' / '+t.effects[key].turns+'T','action','battle');
}
function gainResource(r,p,key,n){const meta=CLASSES[p.classId].resource;if(!meta||meta.key!==key)return; // The legacy field stores numeric value, not a status.
 const before=p[key]||0;p[key]=clamp(before+n,0,meta.max);const delta=p[key]-before;if(delta)log(r,p.name+' '+meta.name+' '+(delta>0?'+':'')+delta+'（'+p[key]+'/'+meta.max+'）','action','battle');
}
function resetClassResources(p,start=false){for(const key of R.RESOURCE_KEYS)p[key]=0;const meta=CLASSES[p.classId].resource;if(start&&meta)p[meta.key]=meta.start||0;}
function missingResource(p,sk){const need=R.resourceForSkill(sk);return need&&(p[need.key]||0)<need.cost?need:null;}
function scoreFor(p,k){
 const s=SKILLS[k],score=p._scoreUse||p.effects?.score;
 if(!score||!s||s.cost<=0||s.ultimate)return null;
 if(score.variant==='break'&&!s.effects.some(o=>o.type==='hit'&&o.points>0))return null;
 if(score.variant==='burst'&&!s.effects.some(o=>o.type==='hit'))return null;
 return score;
}
const scoreName=v=>v.variant==='break'?'崩奏譜':v.variant==='burst'?'強奏譜':'共鳴譜';
const scoreTrigger=v=>v.variant==='break'?'次のE消費・崩し攻撃':v.variant==='burst'?'次のE消費・攻撃':'次のE消費技';
const scoreText=v=>scoreTrigger(v)+'（非奥義）：与ダメージ+'+v.bonus+'%、E'+v.value+'返却、奥義+1'+(v.breakBonus?'、各敵の初回崩し+'+v.breakBonus:'')+'。';
const tierClamp=n=>clamp(Math.floor(n||1),1,R.MAX_TIER);
function applyStatus(r,u,key,turns,tier=1,owner=null){u.effects??={};
 if(R.CONTROL[key]){
  if((u.controlUntil||-1)>=r.turn||Object.keys(R.CONTROL).some(k=>u.effects[k]))return;
  u.effects[key]={turns:1,tier:1,owner};u[key]=1;u.controlUntil=r.turn+1;
  log(r,u.name+' '+R.CONTROL[key]+'（次の行動1回）','danger','battle');return;
 }tier=tierClamp(tier);const old=u.effects[key];if(key==='healblock'){if(!old||tier>old.tier)u.effects[key]={tier,turns,owner};else if(tier===old.tier)old.turns=Math.max(old.turns,turns);}else if(!old||tier>=old.tier){u.effects[key]={tier,turns:Math.max(turns,old?.turns||0),owner};}else old.turns=Math.max(old.turns,turns);u[key]=u.effects[key].turns;log(r,u.name+' '+effectDefs[key][0]+' Tier '+u.effects[key].tier+' / '+u.effects[key].turns+'T','action','battle');}
function cleanse(u,full=true){u.effects??={};for(const k of Object.keys(u.effects))if(!goodEffect(k)&&!isTacticalBinding(k)&&(full||k==='bleed')){delete u.effects[k];u[k]=0;}}
function effectTurns(u){for(const [k,v] of Object.entries(u.effects||{})){if(R.CONTROL[k])continue;if(--v.turns<=0){delete u.effects[k];u[k]=0;}else u[k]=v.turns;}}
function tierRate(key,tier){return ({bleed:.020,poison:.015,burn:.015,weaken:.10,vulnerable:.10,sap:.10,slow:5,haste:5,power:4,healblock:.10,fortify:.04}[key]||0)*tier;}
function dotAmount(u,key,tier){return Math.max(1,Math.floor(Math.min(u.maxHp*tierRate(key,tier),u.boss||u.type?10+tier*6+Math.sqrt(u.maxHp)*.4:Infinity)));}
function effectDetails(u){const result=[];for(const [k,v] of Object.entries(u.effects||{})){if(R.CONTROL[k]){result.push({key:k,name:R.CONTROL[k],turns:null,good:false,description:({stun:'次の行動を1回失う。E・奥義は消費しない。',silence:'次の行動は魔法系スキル不可。防御・集中などは可能。',paralysis:'次の行動は攻撃系スキル不可。回復・防御・準備は可能。'})[k]+' 浄化で解除可能。'});continue;}if(tactics[k]){const description=({deflect:'直接被ダメージを'+v.value+'%軽減（装備等と合計最大40%）',score:scoreText(v)+'その後消滅。共鳴譜系は重複不可。崩奏譜は全体譜で上書きされない。',taunt:'戦術効果（弱体解除・有益効果解除の対象外）。単体・複数攻撃の1人分だけ生存中の挑発者へ変更。全体攻撃は変更しない。残りTが尽きると消失。',seal:'次の障壁・回復・再構築・浄化・強化の行動1回を阻止。攻撃は阻止しない。',suppress:'凶暴・再生・呪いの効果を一時停止。既存障壁・体勢耐性は維持。'})[k];result.push({key:k,name:k==='score'?scoreName(v):tactics[k],turns:v.turns,good:goodEffect(k),...(isTacticalBinding(k)?{category:'tactic'}:{}),description,owner:v.owner});continue;}
 const [name,baseDescription]=effectDefs[k]||[k,k];const description=k==='poison'&&u.type?'最大HP%の貫通ダメージ（敵は上限あり）':baseDescription;const rate=tierRate(k,v.tier);result.push({key:k,name,tier:v.tier,turns:v.turns,good:goodEffect(k),description:description+'：'+(['bleed','poison','burn'].includes(k)?dotAmount(u,k,v.tier)+'基礎ダメージ/ターン'+(k==='poison'?(u.type?'・敵の毒は回復阻害なし':'・受回復 -'+Math.min(60,7*v.tier)+'%'):''):Math.round(rate*(['slow','haste','power'].includes(k)?1:100))+(['slow','haste','power'].includes(k)?'':'%'))});}
 if(u.shield>0)result.push({key:'shield',name:u.type?'障壁':'即時盾',value:u.shield,turns:u.type?null:1,good:true,description:u.type?'HPへの直接ダメージを吸収。破壊まで持続。':'今ターン終了まで直接ダメージを吸収。'});
 for(const v of u.barriers||[])if(v.amount>0)result.push({key:'barrier',name:'持続盾',value:v.amount,turns:v.turns,good:true,description:'残り'+v.turns+'ターン直接ダメージを吸収。破壊で消失。'});
 for(const v of u.hots||[])result.push({key:'hot',name:'持続回復',value:v.amount,turns:v.turns,good:true,description:'ターン終了時HP'+v.amount+'回復（毒により減少）。'});
 if(u.type&&u.maxPoise)result.push({key:'poise',name:'体勢耐性',value:u.maxPoise,good:true,description:'BREAK発生に必要な崩し量。蓄積 '+u.poise+'/'+u.maxPoise+'。耐性が高いほど崩しにくい。'});
 if(u.broken)result.push({key:'break',name:'BREAK',turns:Math.max(1,(u.breakUntil||0)-(u.currentTurn||0)+1),description:'体勢崩壊：被ダメージ+'+(u.overbroken?40:25)+'%。追崩し '+(u.overbreak||0)+'/'+overbreakTarget(u)+'。敵行動阻止'+(u.breakSkip?'未消費':'消費済み'),good:false});
 return result;}
function speedRange(u){const mods=u.type?{}:P.stats(u),base=u.type?u.speed:CLASSES[u.classId].speed,delta=(u.haste?tierRate('haste',tierNum(u,'haste')):0)-(u.slow?tierRate('slow',tierNum(u,'slow')):0);const min=Math.max(1,Math.floor(base[0]+(mods.speedMin||0)+delta));return [min,Math.max(min,Math.floor(base[1]+(mods.speedMax||0)+delta))];}
function enemyIntent(e,index=0){return index?e?.extraIntents?.[index-1]:e?.intent;}
function actionKey(id,index=0){return id+':'+index;}
function initiative(r){
 const units=[...alive(r).map(u=>({u,index:0})),...enemies(r).flatMap(u=>Array.from({length:1+(u.extraIntents?.length||0)},(_,index)=>({u,index})))];
 r.initiative=units.map(({u,index})=>{const [min,max]=speedRange(u),intent=u.type?enemyIntent(u,index):null;return {id:u.id,actionId:actionKey(u.id,index),actionIndex:index,name:u.name,enemy:!!u.type,priority:intent?.priority||0,skill:intent?.label,min,max,roll:min+Math.floor(rng(r)*(max-min+1)),tie:rng(r)};}).sort((a,b)=>b.roll-a.roll||b.tie-a.tie).map(({tie,...u})=>u);
 log(r,'素早さ順：'+r.initiative.map(u=>u.name+(u.enemy?' #'+(u.actionIndex+1):'')+' '+u.roll).join(' → '),'turn','battle');
}

const stat=()=>({damage:0,healing:0,blocked:0,breaks:0,downs:0,kills:0,crits:0,gear:0});
function resetPlayer(p){
 const c=CLASSES[p.classId];Object.assign(p,{bloodLimit:false,hp:c.hp,maxHp:c.hp,hpBonus:0,atkBonus:0,energy:R.E_START,maxEnergy:R.E_BASE,shield:0,barriers:[],hots:[],effects:{},wounds:0,bleed:0,weaken:0,cooldowns:{},relics:[],relicRanks:{},controlUntil:0,shards:0,ore:0,insight:0,skillSpend:{},supplyFloor:0,supplyUsed:0,prepared:0,phoenixUsed:0,stats:stat(),ready:false,level:1,xp:0,talentPoints:0,talents:{},skillRanks:{},learned:[],loadout:R.starter(p),inventory:[],equipment:{weapon:null,armor:null,accessory1:null,accessory2:null},charge:0,power:0,echo:0,ammo:0,_echoStamp:null});
 resetClassResources(p);return p;
}
function player(name,classId='sentinel'){return resetPlayer({id:crypto.randomUUID(),token:crypto.randomBytes(24).toString('hex'),name,classId:CLASSES[classId]?classId:'sentinel'});}
function room(id,p,practice=false){
 return {id,host:p.id,players:[p],practice,phase:'lobby',resolution:null,liveResolution:false,seq:0,deadline:0,seconds:120,prepSeconds:180,stepSeconds:R.DEFAULT_STEP_SECONDS,runId:0,disbandVotes:{},initiative:[],battleLog:[],difficulty:'abyss',mode:'story',limit:36,cleared:0,bossKills:0,gearSeq:0,emberMax:3,floor:0,act:1,turn:0,embers:2,map:[],path:[],node:null,enemies:[],plans:{},locked:{},choices:{},offers:{},log:[],logSeq:0,chat:[],last:Date.now(),seed:0,rngState:0,result:null,started:0,ended:0};
}
function recompute(p){
 const mods=P.stats(p);
 p.maxHp=Math.max(45,Math.floor(CLASSES[p.classId].hp+p.hpBonus+(p.level-1)*(p.classId==='berserker'?9:5)+(mods.hp||0)-p.wounds*8));
 p.maxEnergy=clamp(R.E_BASE+rv(p,'reservoir',10)+(mods.energy||0),R.E_BASE,160);
 p.hp=Math.min(p.hp,p.maxHp);p.energy=Math.min(p.energy,p.maxEnergy);
}
function ratioRecompute(p,oldHp,oldMax){recompute(p);p.hp=oldHp?Math.max(1,Math.min(p.maxHp,Math.floor(oldHp*p.maxHp/oldMax))):0;}
function grantXp(r,p,n){
 if(p.level>=MAX_LEVEL)return;
 const amount=Math.max(0,Math.floor(n*(1+Math.min(100,statOf(p,'xp'))/100)));
 p.xp+=amount;let gained=0;
 while(p.level<MAX_LEVEL&&p.xp>=R.xpNeed(p.level)){p.xp-=R.xpNeed(p.level);p.level++;p.talentPoints++;gained++;}
 if(p.level>=MAX_LEVEL)p.xp=0;
 if(gained){const old=p.maxHp;recompute(p);heal(r,p,p.maxHp-old+gained*2,null,true);log(r,p.name+' が Lv'+p.level+' に成長！ 才能+'+gained,'reward');if(p.level>=4&&p.level-gained<4)log(r,p.name+' が固有奥義《'+SKILLS[CLASSES[p.classId].ultimate].name+'》を解放！','reward');}
}
function acquireSkill(r,p,k){
 if(!R.learnableFor(p).includes(k)||p.learned.includes(k))return false;p.learned.push(k);
 if(p.loadout.length<MAX_LOADOUT)p.loadout.push(k);log(r,p.name+' が《'+SKILLS[k].name+'》を習得！','reward');return true;
}
function trainSkill(r,p,k,paid=0){
 if(!trainable(p).includes(k)||rankOf(p,k)>=SKILL_RANK_MAX)return false;
 const next=rankOf(p,k)+1;p.skillRanks[k]=next;(p.skillSpend[k]??={})[next]=paid;log(r,p.name+'《'+SKILLS[k].name+'》ランク'+p.skillRanks[k]+'！','reward');return true;
}
function trainable(p){return R.knownSkills(p).filter(k=>!COMMON.includes(k));}
function randomSkill(r,p){const k=random(r,R.learnableFor(p).filter(k=>!p.learned.includes(k)));if(k)acquireSkill(r,p,k);else randomRank(r,p);}
function randomRank(r,p){const k=random(r,trainable(p).filter(k=>rankOf(p,k)<SKILL_RANK_MAX));if(k)trainSkill(r,p,k);else{p.talentPoints++;log(r,p.name+' 才能ポイント+1','reward');}}
function dropGear(r,p,item){
 if(p.inventory.length>=MAX_BAG){p.shards+=P.value(item);log(r,p.name+'：所持枠満杯のため '+P.itemName(item)+' を残響片'+P.value(item)+'に変換','reward');return false;}
 p.inventory.push(item);p.stats.gear++;log(r,p.name+' が《'+P.itemName(item)+'》を入手！','reward');
 const slot=P.slotsFor(item).find(k=>!p.equipment[k]);
 if(slot){const hp=p.hp,max=p.maxHp;p.equipment[slot]=item.id;ratioRecompute(p,hp,max);log(r,p.name+' が空き枠に '+P.itemName(item)+' を自動装備','reward');}
 return true;
}
function loot(r,p,min=0,boost=0){return dropGear(r,p,P.generate(r,rng,{min,boost}));}
function buildAllowed(r,p,seq){if(!['prepare','route','reward','camp','forge','cache','event','merchant','academy','checkpoint'].includes(r.phase)||seq!==r.seq||Date.now()>=r.deadline||p.hp<=0)throw Error('戦闘外の選択フェーズでのみ変更できます');}
function buildAction(r,p,seq,b){
 buildAllowed(r,p,seq);const item=p.inventory.find(i=>i.id===b.itemId),hp=p.hp,max=p.maxHp;
 switch(b.action){
 case 'equip':{
  if(!item||!P.slotsFor(item).includes(b.slot))throw Error('装備またはスロットが不正です');
  for(const k of Object.keys(p.equipment))if(p.equipment[k]===item.id)p.equipment[k]=null;
  p.equipment[b.slot]=item.id;ratioRecompute(p,hp,max);log(r,p.name+' が '+P.itemName(item)+' を装備','reward');break;
 }
 case 'unequip':if(!Object.hasOwn(p.equipment,b.slot)||!p.equipment[b.slot])throw Error('装備されていません');p.equipment[b.slot]=null;ratioRecompute(p,hp,max);break;
 case 'salvage':if(!item||Object.values(p.equipment).includes(item.id))throw Error('装備中または存在しないアイテムです');p.inventory=p.inventory.filter(i=>i!==item);p.shards+=P.value(item);p.ore+=P.salvageOre(item);log(r,p.name+' が '+P.itemName(item)+' を分解（残響片+'+P.value(item)+' / 鍛晶+'+P.salvageOre(item)+'、支払分返却 '+(item.refinePaid||0)+'）','reward');break;
 case 'exchange':{
  if(!['ore','insight'].includes(b.key))throw Error('交換先が不正です');
  if(p.supplyFloor!==r.floor){p.supplyFloor=r.floor;p.supplyUsed=0;}
  if(p.supplyUsed>=R.SUPPLY_LIMIT||p.shards<R.SUPPLY_COST)throw Error('残響片不足、またはこの階層の交換上限です');
  p.shards-=R.SUPPLY_COST;p[b.key]+=R.SUPPLY_AMOUNT;p.supplyUsed++;log(r,p.name+' 補給：残響片-'+R.SUPPLY_COST+' / '+(b.key==='ore'?'鍛晶':'技晶')+'+'+R.SUPPLY_AMOUNT,'reward');break;
 }
 case 'talent':{
  if(!Object.hasOwn(TALENTS,b.key)||p.talentPoints<1||(p.talents[b.key]||0)>=MAX_TALENT)throw Error('才能ポイント不足、または上限です');
  p.talentPoints--;p.talents[b.key]=(p.talents[b.key]||0)+1;ratioRecompute(p,hp,max);log(r,p.name+' の才能《'+TALENTS[b.key].name+'》Lv'+p.talents[b.key],'reward');break;
 }
 case 'refundTalent':if(!Object.hasOwn(TALENTS,b.key)||!(p.talents[b.key]>0))throw Error('才能が未習得です');p.talents[b.key]--;p.talentPoints++;ratioRecompute(p,hp,max);break;
 case 'resetTalents':p.talentPoints+=Object.values(p.talents).reduce((n,v)=>n+v,0);p.talents={};ratioRecompute(p,hp,max);break;
 case 'loadout':if(!R.knownSkills(p).includes(b.key)||R.fixed(b.key))throw Error('未習得、または固定枠のスキルです');if(p.loadout.includes(b.key)){p.loadout=p.loadout.filter(k=>k!==b.key);}else{if(p.loadout.length>=MAX_LOADOUT)throw Error('職業スキル枠は5つまでです');p.loadout.push(b.key);}break;
 case 'train':{
  const cost=R.trainCost(rankOf(p,b.key));if(!trainable(p).includes(b.key)||rankOf(p,b.key)>=SKILL_RANK_MAX||p.insight<cost)throw Error('強化不可、または技晶不足です');
  p.insight-=cost;trainSkill(r,p,b.key,cost);break;
 }
 case 'untrain':{
  const k=b.key,rank=rankOf(p,k);if(!trainable(p).includes(k)||rank<=1)throw Error('これ以上ランクを下げられません');
  const refund=p.skillSpend[k]?.[rank]||0;p.insight+=refund;if(p.skillSpend[k])delete p.skillSpend[k][rank];p.skillRanks[k]=rank-1;
  log(r,p.name+'《'+SKILLS[k].name+'》ランク'+(rank-1)+' / 技晶返却 +'+refund,'reward');break;
 }
 case 'refineItem':{
  if(!item||item.refine>=10)throw Error('精錬対象が不正、または上限です');const cost=R.refineCost(item.refine);
  if(p.ore<cost)throw Error('鍛晶が不足しています');p.ore-=cost;item.refinePaid=(item.refinePaid||0)+cost;item.refine++;ratioRecompute(p,hp,max);log(r,p.name+' の '+P.itemName(item)+' を精錬（鍛晶-'+cost+'）','reward');break;
 }
 default:throw Error('操作が不正です');
 }
 if(r.phase==='prepare')delete r.choices[p.id];
}
function refineGear(r,p,paid=0){const item=P.equipped(p).filter(i=>i.refine<10).sort((a,b)=>a.refine-b.refine||b.rarity-a.rarity)[0];if(!item)return false;
 const hp=p.hp,max=p.maxHp;item.refine++;item.refinePaid=(item.refinePaid||0)+paid;ratioRecompute(p,hp,max);log(r,p.name+' の '+P.itemName(item)+' を精錬！','reward');return true;
}
function healingValue(actor,n,k,hot=false){const mods=P.stats(actor),bonus=rankBonus(actor,k),role=isHealer(actor)?1:hot?.25:.5;const value=Math.max(1,Math.floor((n+bonus)*(1+Math.min(hot?60:125,(mods[hot?'hot':'heal']||0)+rv(actor,'medic',15))/100)*(1+Math.min(1.30,(actor.level-1)*.035))*role));return hot?Math.max(1,Math.round(value*R.HOT_MULTIPLIER)):value;}
function fixedDefense(p){
 return p.classId==='berserker'?0:statOf(p,'armor')+rv(p,'iron',3);
}
function skillInjury(p,fraction){
 return Math.min(Math.max(0,p.hp-1),Math.ceil((p.classId==='berserker'?p.hp:p.maxHp)*fraction));
}
function energyRegen(p){
 return R.E_REGEN+Math.min(10,statOf(p,'regen'));
}
function focusShield(actor,n=5){const level=Math.min(14,Math.floor(Math.max(0,actor.level-1)/4)),defense=Math.min(6,Math.floor(fixedDefense(actor)/6));return {level,defense,amount:n+level+defense};}
function shieldValue(actor,n,k,op={}){if(k==='focus'||op.focusScaling)return focusShield(actor,n).amount;if(op.fixed)return Math.max(1,Math.floor(n)+(COMMON.includes(k)?0:rankOf(actor,k)-1));const boost=rv(actor,'brace',4)+Math.min(24,Math.floor(statOf(actor,'shield')*.55));return Math.max(1,Math.floor(n+(k==='guard'?Math.floor(boost*.25):boost)+rankBonus(actor,k)+Math.min(14,Math.floor((actor.level-1)*.35))));}
function heal(r,p,n,actor=null,quiet=false,opts={}){
 if(p.hp<=0)return 0;
 if(actor&&!opts.fixed)n=healingValue(actor,n,actor._skill||'strike');
 if(['combat','resolving'].includes(r.phase)){const cut=Math.max(Math.min(.6,(p.effects?.poison?.tier||0)*.07),Math.min(.70,(p.effects?.healblock?.tier||0)*.10));n*=1-cut;}
 const limiting=p.classId==='berserker'&&p.bloodLimit&&['combat','resolving'].includes(r.phase);
 const ceiling=limiting?Math.floor(p.maxHp/2):p.maxHp;
 const amount=Math.min(Math.max(0,ceiling-p.hp),Math.max(0,Math.floor(n+1e-9)));p.hp+=amount;
 if(actor)actor.stats.healing+=amount;if(amount&&!quiet)log(r,(actor?actor.name+' → ':'')+p.name+' HP +'+amount+'（'+p.hp+'/'+p.maxHp+'）','heal');return amount;
}
function shield(r,p,n,actor=null,duration=1,op={}){if(p.hp<=0)return 0;const base=actor?shieldValue(actor,n,actor._skill||'strike',op):Math.max(1,Math.floor(n));const value=Math.max(0,Math.min(base,Math.floor(p.maxHp*.55)-p.shield-(p.barriers||[]).reduce((n,b)=>n+b.amount,0)));if(!value){log(r,p.name+' 盾の上限到達（最大HP55%）','guard');return 0;}if(duration>1){p.barriers??=[];p.barriers.push({amount:value,turns:duration});}else p.shield+=value;log(r,p.name+' '+(duration>1?'持続盾':'即時盾')+' +'+value+(duration>1?' / '+duration+'T':''),'guard');return value;}
function persistentBarrier(p){return (p.barriers||[]).filter(b=>b.amount>0&&b.turns>0).sort((a,b)=>a.turns-b.turns)[0];}
function reinforceBarrier(r,p,n,actor){const barrier=persistentBarrier(p);if(!barrier){log(r,p.name+' 補強できる持続盾なし','guard','battle');return 0;}const value=Math.max(0,Math.min(shieldValue(actor,n,actor._skill||'strike'),Math.floor(p.maxHp*.55)-p.shield-(p.barriers||[]).reduce((sum,b)=>sum+b.amount,0)));barrier.amount+=value;log(r,p.name+' 持続盾補強 +'+value+'（残り'+barrier.turns+'T・共通上限55%）','guard','battle');return value;}
function extendBarrier(r,p,n,maxTurns){const barrier=persistentBarrier(p);if(!barrier){log(r,p.name+' 延長できる持続盾なし','guard','battle');return;}const before=barrier.turns;barrier.turns=Math.max(before,Math.min(maxTurns,before+n));log(r,p.name+' 持続盾延長 +'+(barrier.turns-before)+'T（残り'+barrier.turns+'T）','guard','battle');}
function hot(r,p,n,actor,duration){if(!p.hp)return;p.hots??=[];const amount=healingValue(actor,n,actor._skill||'strike',true);const prev=p.hots.find(x=>x.owner===actor.id);if(prev){prev.amount=Math.max(prev.amount,amount);prev.turns=Math.max(prev.turns,duration);}else p.hots.push({amount,turns:duration,owner:actor.id});log(r,p.name+' 持続回復 '+amount+'/T × '+duration+'T','heal');}

function energize(p,n){p.energy=Math.min(p.maxEnergy,p.energy+n);}
function repair(r,p){if(p.wounds>0){p.wounds--;recompute(p);log(r,p.name+' の傷痕が1つ消えた','heal');}}
function hpUp(r,p,n){p.hpBonus+=n;recompute(p);heal(r,p,n,null,true);log(r,p.name+' 最大HP +'+n,'reward');}
function wound(p){p.wounds=Math.min(4,p.wounds+1);recompute(p);}
function injury(r,p,n){
 if(p.hp<=0)return;const loss=Math.min(Math.max(0,p.hp-1),n);p.hp-=loss;if(loss)log(r,p.name+' HP -'+loss,'danger');
}
function defenseResult(p,n,{piercing=false}={}){const raw=Math.max(1,Math.floor(n*(p.vulnerable?1+tierRate('vulnerable',tierNum(p,'vulnerable')):1)));let reduction=piercing?Math.min(raw-1,statOf(p,'bleedGuard')):(p.classId==='berserker'?0:Math.min(raw-1,rv(p,'iron',3)+Math.min(statOf(p,'armor'),Math.floor(raw*.42))));if(!piercing){const resist=Math.min(40,Math.min(12,statOf(p,'directResist'))+(p.effects?.deflect?.value||0));reduction+=Math.floor((raw-reduction)*resist/100);}const blocked=piercing?0:Math.min(raw-reduction,(p.shield||0)+(p.barriers||[]).reduce((a,b)=>a+b.amount,0));return {raw,reduction,blocked,damage:Math.max(0,raw-reduction-blocked)};}
function hurt(r,p,n,{piercing=false,source='敵',attacker=null}={}){
 if(p.hp<=0||n<=0)return 0;
 const prev=defenseResult(p,n,{piercing}),blocked=prev.blocked;
 if(blocked){let left=blocked,t=Math.min(p.shield,left);p.shield-=t;left-=t;for(const b of p.barriers||[]){const used=Math.min(b.amount,left);b.amount-=used;left-=used;}p.barriers=(p.barriers||[]).filter(b=>b.amount>0);p.stats.blocked+=blocked;}
 const dealt=Math.min(p.hp,prev.damage);p.hp-=dealt;
 log(r,source+' → '+p.name+'：'+dealt+' ダメージ（元 '+prev.raw+' / 防御 '+prev.reduction+' / 盾 '+blocked+' / HP '+p.hp+'/'+p.maxHp+'）','danger','battle');
 if(p.hp>0&&!piercing&&attacker&&p.classId==='prismguard'){const stamp=r.turn+':'+attacker;if(p._echoStamp!==stamp){p._echoStamp=stamp;gainResource(r,p,'echo',1);}}
 if(p.hp===0){
  resetClassResources(p);p.effects={};p.stun=p.silence=p.paralysis=0;p.bleed=p.weaken=p.slow=p.poison=p.burn=p.vulnerable=p.power=p.haste=0;p.barriers=[];p.hots=[];p.shield=0;
  if(R.relicRank(p,'phoenix')>(p.phoenixUsed||0)){p.phoenixUsed=(p.phoenixUsed||0)+1;p.hp=pct(p,.3);log(r,p.name+' の《蘇る灯芯》が発動！','guard','battle');}
  else if(r.practice&&r.players.length===1&&r.embers>0){r.embers--;p.stats.downs++;wound(p);p.hp=pct(p,.35);log(r,'練習モード：灯火で自動蘇生！','guard','battle');}
  else{p.stats.downs++;wound(p);log(r,p.name+' が戦闘不能（傷痕+1）','danger','battle');}
 }
 return dealt;
}

function acquire(r,p,key){
 if(!Object.hasOwn(RELICS,key))return false;
 const rank=R.relicRank(p,key);if(rank>=R.RELIC_RANK_MAX)return false;
 const oldMax=p.maxHp,oldHeart=rv(p,'heart',16);p.relicRanks??={};
 if(!rank)p.relics.push(key);p.relicRanks[key]=rank+1;
 if(key==='heart')hpUp(r,p,rv(p,'heart',16)-oldHeart);else {recompute(p);if(p.maxHp>oldMax)heal(r,p,p.maxHp-oldMax,null,true);}
 if(key==='reservoir')energize(p,1);
 log(r,p.name+' が《'+RELICS[key].name+'》'+(rank?'を強化 R'+rank+' → R'+(rank+1):'を獲得 R1')+'！','reward');return true;
}
function relicRoll(r,p,quality=0,excluded=new Set()){
 const all=Object.keys(RELICS).filter(k=>R.relicRank(p,k)<R.RELIC_RANK_MAX&&!excluded.has(k));if(!all.length)return null;
 const roll=rng(r),rare=quality===true||quality===1?.35:.12,legend=quality===true||quality===1?.025:.008;
 const rarity=roll<legend?'legendary':roll<legend+rare?'rare':'common';
 let pool=all.filter(k=>RELICS[k].rarity===rarity);if(!pool.length)pool=all.filter(k=>RELICS[k].rarity==='common');if(!pool.length)return null;
 const owned=pool.filter(k=>R.relicRank(p,k)>0),fresh=pool.filter(k=>!R.relicRank(p,k));
 return random(r,owned.length&&(!fresh.length||rng(r)<.35)?owned:fresh.length?fresh:pool)||null;
}
function randomRelic(r,p,rare=false){const key=relicRoll(r,p,rare);if(key)acquire(r,p,key);else{p.shards+=3;log(r,p.name+' 残響片 +3（遺物抽選なし）','reward');}}

function makeNode(r,f,kind){
 const id=kind+'-'+f+'-'+Math.floor(rng(r)*1e8).toString(36);
 if(kind==='battle'||kind==='elite'){const c=random(r,(kind==='battle'?ENCOUNTERS:ELITES).filter(x=>(x.minFloor||1)<=f));return {id,kind,name:c.name,description:c.description,types:[...c.types]};}
 if(kind==='boss'){const type=random(r,R.BOSS_POOLS[Math.floor((f-1)/4)%R.BOSS_POOLS.length]);return {id,kind,name:ENEMIES[type].name,description:ENEMIES[type].description,types:[type]};}
 if(kind==='event'){const available=Object.keys(EVENTS).filter(k=>(EVENTS[k].minFloor||1)<=f);r.eventSeen??=[];let pool=available.filter(k=>!r.eventSeen.includes(k));if(!pool.length){r.eventSeen=[];pool=available;}const event=random(r,pool);r.eventSeen.push(event);return {id,kind,event,name:EVENTS[event].name,description:EVENTS[event].description};}
 const meta={camp:['安息の焚火','回復と傷痕の治療。'],forge:['残響の鍛冶場','鍛晶で能力を強化・残響片で共有灯火を補充。'],cache:['失われた宝庫','遺物・装備・残響片・回復の選択。'],merchant:['漂泊の闇商人','個別のランダム装備を残響片で購入。'],academy:['古術の学舎','スキル習得・ランク強化・才能を選ぶ。']}[kind];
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
  if(f%4===2&&!kinds.includes('event'))kinds.push('event');
  const nodes=kinds.map(k=>makeNode(r,f,k));
  if(f%4===3&&!nodes.some(n=>n.kind==='merchant'))nodes.push({id:'merchant-'+f+'-guaranteed',kind:'merchant',name:'漂泊の闇商人',description:'章末の定期商人。残響片で装備を購入できる。'});
  if(nodes.length===2&&nodes[0].name===nodes[1].name){const c=random(r,ENCOUNTERS.filter(x=>x.name!==nodes[0].name&&(x.minFloor||1)<=f));Object.assign(nodes[1],{name:c.name,description:c.description,types:[...c.types]});}
  result.push({floor:f,act:Math.ceil(f/4),nodes});
 }return result;
}
function currentFloor(r){return r.map.find(x=>x.floor===r.floor);}
function ensureMap(r){if(r.limit!==null)return;const last=r.map.at(-1)?.floor||0;if(last<r.floor+4)r.map.push(...makeMap(r,last+1,last+8));r.map=r.map.filter(n=>n.floor>=Math.max(1,r.floor-12));r.path=r.path.filter(n=>n.floor>=Math.max(1,r.floor-16));}
function completeFloor(r){r.cleared=Math.max(r.cleared,r.floor);}

function setPhase(r,phase,seconds=r.seconds){
 r.resolution=null;r.phase=phase;r.seq++;r.deadline=Date.now()+seconds*1000;r.choices={};r.plans={};r.locked={};
}
function start(r,{difficulty='abyss',mode='story',seconds=120,prepSeconds=180,stepSeconds=R.DEFAULT_STEP_SECONDS,seed}={}){
 if(r.phase!=='lobby')throw Error('既に開始しています');
 if(!r.practice&&r.players.length<2||r.players.length>6)throw Error('2人以上必要です');
 if(!r.players.every(p=>p.id===r.host||p.ready))throw Error('全員の準備が必要です');
 if(!Object.hasOwn(DIFFICULTY,difficulty))throw Error('難易度が不正です');if(!Object.hasOwn(MODES,mode))throw Error('遠征モードが不正です');
 seconds=Number(seconds);r.seconds=Number.isFinite(seconds)?clamp(Math.floor(seconds),30,600):120;r.prepSeconds=Number.isFinite(+prepSeconds)?clamp(Math.floor(+prepSeconds),60,900):180;
 r.runId=r.seq+1;r.stepSeconds=Number.isFinite(+stepSeconds)?clamp(Math.floor(+stepSeconds),2,5):R.DEFAULT_STEP_SECONDS;r.disbandVotes={};r.difficulty=difficulty;r.mode=mode;r.limit=MODES[mode].limit;r.cleared=0;r.bossKills=0;r.gearSeq=0;r.emberMax=Math.min(5,3+Math.floor(Math.max(0,r.players.length-2)/2));r.seed=Number.isSafeInteger(seed)?seed>>>0:crypto.randomInt(0,2**32-1);r.rngState=r.seed;
 r.players.forEach(resetPlayer);r.players.forEach(recompute);if(r.practice&&r.players.length===1)r.players[0].atkBonus+=5;r.embers=Math.min(r.emberMax,2+Math.floor(r.players.length/3));r.floor=1;r.act=1;r.turn=0;r.path=[];r.enemies=[];r.node=null;r.log=[];r.battleLog=[];r.initiative=[];r.logSeq=0;r.offers={};r.result=null;r.started=Date.now();r.ended=0;
 r.eventSeen=[];r.map=makeMap(r);log(r,'遠征開始：'+MODES[r.mode].name+'。終淵の灯を取り戻せ。','reward');setPhase(r,'prepare',r.prepSeconds);
}
function finish(r,win,reason,{abandoned=false}={}){
 r.resolution=null;r.phase='result';r.seq++;r.deadline=0;r.plans={};r.locked={};r.choices={};r.ended=Date.now();r.disbandVotes={};r.result={win,reason,cleared:r.cleared,bossKills:r.bossKills,mode:r.mode,abandoned};
 log(r,abandoned?'遠征解散：'+reason:win?'遠征成功：'+reason:'遠征失敗：'+reason,win?'reward':'danger');
}
function voteDisband(r,p,runId,vote){
 if(['lobby','result'].includes(r.phase)||runId!==r.runId||typeof vote!=='boolean'||!r.players.some(q=>q.id===p.id))throw Error('現在の遠征に対する解散投票ではありません');
 r.disbandVotes??={};
 if(vote&&!r.disbandVotes[p.id]){r.disbandVotes[p.id]=true;log(r,p.name+' が途中解散に賛成','info','explore');}
 if(!vote&&r.disbandVotes[p.id]){delete r.disbandVotes[p.id];log(r,p.name+' が解散賛成を取り消した','info','explore');}
 if(r.players.filter(q=>r.disbandVotes[q.id]).length>r.players.length/2)finish(r,false,'過半数の賛成で遠征隊を解散',{abandoned:true});
}
function advance(r,skipCheckpoint=false){
 completeFloor(r);if(r.limit!==null&&r.floor>=r.limit)return finish(r,true,'全封印の解除に成功');
 if(r.mode==='endless'&&r.floor%4===0&&!skipCheckpoint){setPhase(r,'checkpoint');return;}
 r.floor++;r.act=Math.ceil(r.floor/4);r.node=null;r.enemies=[];r.turn=0;r.offers={};ensureMap(r);setPhase(r,'prepare',r.prepSeconds);
}
function attackPower(p){const mods=P.stats(p);return CLASSES[p.classId].atk+p.atkBonus+(p.level-1)*3+(mods.atk||0)+rv(p,'keen',5)+(p.hp<=p.maxHp*.4?rv(p,'laststand',9):0)+(p.hp<=p.maxHp*.5?(mods.lowAtk||0):0)+(p.power?tierRate('power',tierNum(p,'power')):0);}

function enemySetup(r,node){
 const n=r.players.length,act=r.act,hard=DIFFICULTY[r.difficulty],practice=r.practice&&n===1;
 const boss=node.kind==='boss',elite=node.kind==='elite';
 let types=[...node.types];if(n===1)types=types.slice(0,1);else if(n===2)types=types.slice(0,2);
 if(n>=3&&!boss&&types.length===2)types.push(random(r,['stalker','brute','seer']));
 if(n>=4&&!boss&&types.length<Math.min(n,4)&&rng(r)<.8)types.push(random(r,['stalker','brute','wraith','phantom']));if(n>=5&&!boss&&types.length<5)types.push(random(r,['stalker','brute','warder','viper']));
 const smallBoss=boss&&n===2?1-Math.max(0,.12-(act-1)*.03):1;
 const factor=hard.hp*smallBoss*(practice?.79:1)*(boss&&n<=4?1-Math.min(.11,Math.max(0,act-3)*.022):1)*(n>=3?(boss?1+(n-2)*.13:1+(n-2)*.085):1);
 const depth=act-1;const total=Math.round((boss?1.12:1.08)*n*(boss?(140+depth*53+Math.pow(depth,1.55)*12):elite?(85+depth*35+Math.pow(depth,1.45)*8):(53+depth*24+Math.pow(depth,1.35)*5))*factor);
 const weight=types.reduce((s,k)=>s+ENEMIES[k].weight,0);
 r.enemies=types.map((type,i)=>{
  const info=ENEMIES[type],maxHp=Math.max(18,Math.round(total*info.weight/weight));
  const poise=Math.max(5,Math.ceil(info.poise*1.7)+(boss?n*3+Math.floor(depth*1.8):Math.max(0,n-2)*2+Math.floor(depth*.7))),same=types.filter(k=>k===type).length>1;
  const num=types.slice(0,i+1).filter(k=>k===type).length;
  const affix=((!boss&&rng(r)<Math.min(.65,.18+depth*.04))||(boss&&act>=3&&rng(r)<.55))?random(r,AFFIX_ENEMIES):null;const affixTier=affix?Math.min(7,1+Math.floor(depth/2)):0;
  const affixes=affix?[{id:affix.id,tier:affixTier}]:[];if(affix&&act>=2&&rng(r)<.13){const second=random(r,AFFIX_ENEMIES.filter(a=>a.id!==affix.id));affixes.push({id:second.id,tier:Math.max(1,affixTier-1)});}const t=id=>affixes.find(a=>a.id===id)?.tier||0;
  return {id:'e'+(i+1),type,name:info.name+(same?' '+num:''),hp:maxHp,maxHp,poise:0,maxPoise:poise+t('tenacious')*4,basePoise:poise,shield:Math.ceil(maxHp*.06*t('armored')),vulnerable:0,sap:0,burn:0,burnOwner:null,broken:false,boss:boss&&i===0,elite:elite&&i===0,phase:1,intent:null,affix:affix?.id||null,affixTier,affixes,effects:{},speed:boss?[20+Math.min(20,depth*2),65+Math.min(35,depth*3)]:[15+Math.min(30,depth*2),60+Math.min(30,depth*3)],breakUntil:0,breakSkip:false,overbreak:0,overbroken:false,currentTurn:1};
 });
}
const affixLevel=(e,id)=>Math.max(e.affix===id?e.affixTier||1:0,e.affixes?.find(a=>a.id===id)?.tier||0);
const activeAffixLevel=(e,id)=>e.effects?.suppress&&['frenzy','regenerate','cursed'].includes(id)?0:affixLevel(e,id);
function redirectedTargets(r,e){const original=[...(e.intent?.targets||[])];const owner=e.effects?.taunt?.owner;if(!owner||!['single','multi'].includes(e.intent?.kind)||!alive(r).some(p=>p.id===owner)||original.includes(owner)||!original.length)return original;original[0]=owner;return original;}
const supportIntent=e=>['barrier','heal','rebuild','purify','buff'].includes(e.intent?.kind);
const weakest=r=>[...alive(r)].sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
function actDamageFactor(r){return Math.min(1,.84+(r.act-1)*.025);}
function assignPrimaryIntents(r){
 const ps=alive(r);if(!ps.length)return;
 const d=DIFFICULTY[r.difficulty].damage*(r.practice&&r.players.length===1?.79:(actDamageFactor(r)))*(1+Math.max(0,r.players.length-2)*.025);
 for(const e of enemies(r)){
  const old=e.phase;e.phase=e.boss&&e.hp<=e.maxHp*.5?2:1;
  if(e.phase>old)log(r,e.name+' が第二形態へ移行！','danger');
  const turn=r.turn,act=r.act,offset=Number(e.id.slice(1))-1,cycle=turn+offset;
  const enrage=Math.max(0,turn-(e.boss?17:12))*2;
  const bossBonus=e.boss&&e.phase===2?5:0;
  const smallBoss=e.boss&&r.players.length===2?1-Math.max(0,.08-(act-1)*.02):1;
  const power=(base,unboosted=false,multiplier=1)=>Math.max(1,Math.round((base+(act-1)*2+Math.floor(Math.pow(act-1,1.15))+bossBonus+enrage)*d*smallBoss*multiplier*(unboosted?1:1+.08*Math.min(5,affixLevel(e,'frenzy')))));
  const damageFields=(base,multiplier=1)=>({damage:power(base,false,multiplier),baseDamage:power(base,true,multiplier)});
  const target=(extra={})=>{const metric={shield:p=>(p.shield||0)+(p.barriers||[]).reduce((n,b)=>n+b.amount,0),energy:p=>p.energy,hp:p=>p.hp,speed:p=>speedRange(p)[1]}[extra.aim];return metric?[...ps].sort((a,b)=>metric(b)-metric(a))[0]:extra.low?weakest(r):random(r,ps);};
  const single=(label,base,extra={},nativeSingle=true)=>{const heavy=nativeSingle&&R.HEAVY_SINGLE_TYPES.includes(e.type);return {kind:'single',label,targets:[target(extra).id],...damageFields(base,heavy?R.HEAVY_SINGLE_MULTIPLIER:1),...extra,heavy};};
  const dual=(label,base,extra={})=>{
   if(ps.length<3)return single(label,base,extra,false);
   const first=target(extra),second=random(r,ps.filter(p=>p!==first));
   return {kind:'multi',label,targets:[first.id,second.id],...damageFields(Math.round(base*.80)),...extra};
  };
  const triple=(label,base,extra={})=>{
   if(ps.length<5)return dual(label,base,extra);
   const first=target(extra),rest=shuffle(r,ps.filter(p=>p!==first)).slice(0,2);
   return {kind:'multi',label,targets:[first.id,...rest.map(p=>p.id)],...damageFields(Math.round(base*.74)),...extra};
  };
  const area=(label,base,extra={})=>({kind:'area',label,targets:ps.map(p=>p.id),...damageFields(base),...extra});
  const barrier=(label,n)=>({kind:'barrier',label,targets:[],damage:0,shield:n+(act-1)*5});
  // Boss mechanics rotate by chapter; never hide additional effects from the telegraph.
  if(e.boss&&turn%7===0&&act>=2){
   const mechanic=(act+Math.floor(turn/7)-1)%5;
   if(mechanic===0)e.intent=area('終淵・魔力枯渇',14,{drain:9});
   else if(mechanic===1)e.intent={kind:'rebuild',label:'体勢再構築',targets:[],damage:0};
   else if(mechanic===2)e.intent=dual('終淵・障壁剥離',25,{stripShield:.25});
   else if(mechanic===3)e.intent={kind:'buff',label:'終淵・戦律強化',targets:[],damage:0,buffs:[{key:'power',turns:2,shift:-1,scope:'self'}]};
   else e.intent=single('終淵・断命の一撃',27,{statuses:[{key:'healblock',turns:2,shift:0}],low:true});
   continue;
  }
  const info=ENEMIES[e.type],alt=info.extraPatterns||[];
  const patterns=e.phase===2&&info.phase2?info.phase2:info.patterns;
  // Original signatures retain their first cycle; additional moves enter the rotation afterwards.
  const moves=patterns?[...patterns,...alt]:null;
  const m=moves?moves[(cycle-1)%moves.length]:alt.length&&cycle%4===0?alt[Math.floor(cycle/4-1)%alt.length]:null;
  if(m){
   const {kind,label,base,...extra}=m;
   if(m.kind==='heal'){const bossHealRate=e.boss?(e.phase===2?R.BOSS_HEAL_RATE_PHASE2:R.BOSS_HEAL_RATE):0;const baseHealing=m.base+(act-1)*6,bonusHealing=Math.ceil(e.maxHp*bossHealRate);e.intent={kind:'heal',label:m.label,targets:[],damage:0,healing:baseHealing+bonusHealing,bossHealRate,baseHealing,bonusHealing};}
   else if(m.kind==='barrier')e.intent=barrier(m.label,m.base);
   else if(['rebuild','purify','buff'].includes(m.kind))e.intent={kind:m.kind,label:m.label,targets:[],damage:0,...extra};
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
// Primary telegraphs keep the original move rotation. Supplemental actions are weaker,
 // independently telegraphed, and cannot be support/heal repeats.
 const MULTI_BOSSES=new Set(['weaver','silkmother','core','saintofglass','bellmourner','frostqueen','crystalwyrm','clockgod','astralarchon','voiddragon','dreadleviathan','finale','eclipsesovereign']);
 function assignIntents(r){
  assignPrimaryIntents(r);const ps=alive(r);if(!ps.length)return;
  for(const e of enemies(r)){
   e.extraIntents=[];const i=e.intent;if(!i)continue;
   // Fast utility and light attacks; slow heavy strikes and wide casts. Fixed per move.
   i.priority=R.enemyPriority(i);
   const role=e.boss?'boss':e.elite?'elite':'normal';
   if(i.damage>0){
    const factor=R.enemyDamageMultiplier(r.floor,role,false,r.players.length);
    i.baseDamage=Math.round((i.baseDamage??i.damage)*factor);
    i.damage=Math.round(i.damage*factor);
   }
   if(e.boss && r.floor>=20 && r.turn%5===0){
    // Lock the forecast to one living target before initiative. Shields, mitigation and BREAK apply normally.
    const target=random(r,ps);
    const depth=Math.min(16,r.floor-20);
    const finaleBonus=r.mode==='story'&&r.floor===36&&r.players.length>=3?.23:0;
    const fraction=.50+depth*.0125+(e.phase===2?.12+finaleBonus:0);
    const baseDamage=Math.ceil(target.maxHp*fraction*DIFFICULTY[r.difficulty].damage);
    e.intent={kind:'single',label:'終淵・破命撃',targets:[target.id],priority:-1,heavy:true,
     baseDamage,damage:Math.round(baseDamage*(1+.08*Math.min(5,affixLevel(e,'frenzy'))))};
   }
   // Deliberate single-target control moves, from deeper floors. No control spam on areas.
   const controlKind=['seer','phantom','elite_witch','weaver','clockgod','eclipsesovereign'].includes(e.type)?'silence':['brute','elite_knight','gate','sawbeast','crystalwyrm'].includes(e.type)?'stun':['viper','elite_hydra','frostqueen','silkmother','drake','voiddragon'].includes(e.type)?'paralysis':null;
   if(controlKind&&e.intent===i&&r.floor>=5&&i.kind==='single'&&(r.turn+Number(e.id.slice(1)||1))%4===0)i.statuses=[...(i.statuses||[]),{key:controlKind,turns:1,shift:0}];
   if(!e.boss&&!e.elite)continue;
   // 1st chapter excluded; fixed turn plan selected using room RNG before initiative.
   const depth=Math.max(0,(r.floor||1)-4);
   const chance=e.boss&&MULTI_BOSSES.has(e.type)&&r.floor>=8?Math.min(.48,.18+depth*.009):e.elite&&r.floor>=6?Math.min(.28,.10+depth*.006):0;
   if(!chance||rng(r)>=chance)continue;
   const count=e.boss&&r.floor>=20&&rng(r)<Math.min(.36,.12+(r.floor-20)*.012)?3:2;
   for(let index=1;index<count;index++){
    const q=random(r,ps),base=Math.max(3,Math.round((12+(r.act-1)*2)*DIFFICULTY[r.difficulty].damage*(r.practice&&ps.length===1?.79:1)*.7));
    const damage=Math.max(1,Math.round(base*(index===2?.75:1)*R.enemyDamageMultiplier(r.floor,role,true,r.players.length)));
    const priority=index===2?-1:(r.turn%3===0?1:0);
    const label=index===2?'追撃・溜めの一撃':priority===1?'追撃・先制の一閃':'追撃・連なる一撃';
    e.extraIntents.push({kind:'single',label,targets:[q.id],damage,baseDamage:damage,priority,supplemental:true});
   }
  }
 }
function beginCombat(r){
 enemySetup(r,r.node);r.turn=1;
 for(const p of r.players){
  resetClassResources(p,true);p.controlUntil=0;p._echoStamp=null;p.shield=0;p.barriers=[];p.hots=[];p.effects={};p.stun=p.silence=p.paralysis=0;p.score=p.deflect=p.taunt=p.seal=p.suppress=0;p.bleed=p.weaken=p.power=p.slow=p.poison=p.burn=p.vulnerable=p.haste=0;p.cooldowns={};p.charge=Math.min(ULT_CHARGE,(p.charge||0)+Math.min(2,statOf(p,'startCharge')));p.energy=Math.min(p.maxEnergy,p.energy+rv(p,'reservoir',5)+p.prepared+Math.min(15,statOf(p,'startEnergy')));p.prepared=0;
  if(has(p,'ward'))shield(r,p,rv(p,'ward',12));if(statOf(p,'startShield'))shield(r,p,statOf(p,'startShield'));
  if(has(p,'clarity'))heal(r,p,pct(p,rv(p,'clarity',2)/100));
 }
 log(r,r.node.name+' — 戦闘開始！','danger');setPhase(r,'combat');assignIntents(r);initiative(r);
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
 const s=SKILLS[plan.skill];const blocked=R.skillBlock(p,plan.skill);if(blocked)throw Error(blocked);if(s.ultimate&&p.charge<ULT_CHARGE)throw Error('奥義ゲージ不足');if(p.energy<s.cost)throw Error('エネルギー不足');if(p.hp<=R.hpPrice(p,s))throw Error('代償HPが不足しています');const need=missingResource(p,s);if(need)throw Error(need.name+'不足');if(p.cooldowns[plan.skill]>0)throw Error('クールダウン中');
 const target=typeof plan.target==='string'?plan.target:null;
 if(s.target==='enemy'&&!enemies(r).some(e=>e.id===target))throw Error('敵の対象を選んでください');
 if(s.target==='ally'&&!alive(r).some(t=>t.id===target))throw Error('味方の対象を選んでください');if(s.target==='ally'&&s.effects.some(o=>o.type==='score')&&target===p.id)throw Error('共鳴譜は自分に付与できません');
 if(s.target==='down'&&(!r.embers||!r.players.some(t=>t.id===target&&t.hp===0)))throw Error('蘇生対象または灯火がありません');
 if(s.target==='selected'){
  const targets=plan.targets;
  if(!Array.isArray(targets)||targets.length<1||targets.length>s.maxTargets||targets.some(id=>typeof id!=='string')||new Set(targets).size!==targets.length)throw Error('生存する味方を1〜'+s.maxTargets+'人選択してください（重複不可）');
  if(targets.some(id=>!alive(r).some(t=>t.id===id&&(!s.otherOnly||t!==p))))throw Error('選択対象が不正です');
  return {skill:plan.skill,target:null,targets:[...targets]};
 }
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
function attackFormula(p,e,raw,k,extra={}){
 const mods=P.stats(p),r=rankOf(p,k)-1,hits=['randomHits','targetHits'].includes(extra.target)?extra.count:1,scale=Math.min(1,(extra.attackScale??1)*hits);const flat=2*r*scale+(SKILLS[k].cost>=45?rv(p,'crucible',5)+(mods.highCost||0):0);const armorBonus=extra.armorScale?Math.min(extra.armorCap??Infinity,Math.floor(Math.max(0,(mods.armor||0)+rv(p,'iron',3))*extra.armorScale))/hits:0;let amount=(raw+armorBonus)*(1+.03*r)+flat/hits;
 if(extra.echoScale)amount+=(p.echo||0)*extra.echoScale;if(extra.resourceScale)amount+=(p[extra.resourceKey]||0)*extra.resourceScale/hits;if(extra.healBlockScale)amount+=(e?.effects?.healblock?.tier||0)*extra.healBlockScale;if(extra.lowBonus&&p.hp<=p.maxHp*.5)amount+=extra.lowBonus;if(extra.execute&&e?.hp/e?.maxHp<=.35)amount+=extra.execute;
 amount*=1+Math.min(50,mods.damage||0)/100;const score=scoreFor(p,k);if(score)amount*=1+score.bonus/100;if(e&&(e.affixes?.length||e.affix))amount*=1+Math.min(25,mods.affixDamage||0)/100;
 if(p.classId==='alchemist')amount*=.68;
 if(p.weaken)amount*=1-Math.min(.7,tierRate('weaken',tierNum(p,'weaken')));
 if(e?.vulnerable)amount*=(1+tierRate('vulnerable',tierNum(e,'vulnerable')))*(1+Math.min(45,rv(p,'lucky',15)+(mods.vulnDamage||0))/100);
 if(e?.broken)amount*=(1.25+(e.overbroken?R.OVERBREAK_DAMAGE:0))*(1+Math.min(45,rv(p,'rupture',20)+(mods.breakDamage||0))/100);
 if(e?.boss)amount*=1+Math.min(45,mods.boss||0)/100;
 if(e?.effects?.fortify)amount*=1-tierRate('fortify',e.effects.fortify.tier);
 const critRate=Math.min(65,(mods.crit||0)+(extra.crit||0));return {normal:Math.max(1,Math.floor(amount)),crit:Math.max(1,Math.floor(amount*1.5)),critRate,armorBonus,pierce:Math.min(60,Math.min(25,mods.pierce||0)+(extra.pierce||0))};
}
function rawBreakBonus(p,mods=P.stats(p)){return Math.max(0,Math.floor((mods.break||0)+rv(p,'spark',1)));}
function effectiveBreakBonus(raw){return Math.min(raw,R.BREAK_SOFT_CAP)+Math.ceil(Math.max(0,raw-R.BREAK_SOFT_CAP)/2);}
function breakValue(p,points,k){return points>0?Math.floor(points+effectiveBreakBonus(rawBreakBonus(p))+(scoreFor(p,k)?.breakBonus||0)):0;}
function upgradedOp(p,k,o){const v={...o},r=rankOf(p,k);if(v.type==='energy')v.value+=['party','selected'].includes(v.target)?Math.ceil((r-1)*.7):r-1;if(v.type==='strip')v.value+=rankBonus(p,k);if(v.type==='intercept')v.value+=Math.min(10,Math.floor((r-1)*.7));if(v.type==='cooldown')v.value=Math.min(k==='v3_chrono_2'?4:3,v.value+(r>=10?1:0));if(['shield','hot'].includes(v.type)&&v.duration>1)v.duration+=Math.floor((r-1)/7);if(Object.hasOwn(effectDefs,v.type))v.tier=Math.min(R.MAX_TIER,(v.tier||1)+Math.floor((r-1)/3));if(v.type==='hit'&&v.points>0){v.points+=Math.floor((r-1)/(v.points>=3?2:4));if(v.resourceBreakKey)v.points+=(p[v.resourceBreakKey]||0)*(v.resourceBreakScale||1);}if(v.type==='deflect'){v.value=Math.min(38,v.value+Math.floor((r-1)/3));v.duration+=Math.floor((r-1)/7);}if(v.type==='score'){v.value+=Math.ceil((r-1)*.7);v.bonus=Math.min(v.variant==='burst'?40:30,v.bonus+Math.floor((r-1)/3));if(v.breakBonus)v.breakBonus+=Math.floor((r-1)/3);v.duration+=Math.floor((r-1)/7);}if(['taunt','seal','suppress'].includes(v.type)&&r>=10)v.value++;if(['ammo','echo'].includes(v.type)&&r>=10)v.value++;return v;}
function overbreakTarget(e){return Math.max(8,Math.ceil(e.maxPoise*R.OVERBREAK_RATE));}
function addOverbreak(r,p,e,amount){
 if(amount<=0||e.overbroken)return;
 const need=overbreakTarget(e);e.overbreak=Math.min(need,(e.overbreak||0)+amount);
 log(r,p.name+' → '+e.name+' 追崩し：+'+amount+'（'+e.overbreak+'/'+need+'）','attack','battle');
 if(e.overbreak>=need){e.overbroken=true;e.breakUntil++;for(const q of alive(r))energize(q,R.OVERBREAK_ENERGY);log(r,e.name+' OVERBREAK！ BREAKを1T延長・終了まで被ダメージ+40%・生存味方全員 E+'+R.OVERBREAK_ENERGY,'guard','battle');}
}
function damageEnemy(r,p,e,raw,points,k,extra={}){
 if(!e||e.hp<=0)return false;const f=attackFormula(p,e,raw,k,extra),critical=f.critRate>0&&rng(r)*100<f.critRate,amount=critical?f.crit:f.normal;if(critical)p.stats.crits++;
 const bypass=Math.floor(amount*f.pierce/100),blocked=Math.min(amount-bypass,e.shield);e.shield-=blocked;const dealt=Math.min(e.hp,amount-blocked);e.hp-=dealt;p.stats.damage+=dealt;
 log(r,p.name+' → '+e.name+'：'+(extra.hitLabel?'【'+extra.hitLabel+'】 ':'')+dealt+' ダメージ（元 '+amount+(critical?' / 会心':'')+' / 障壁 '+blocked+(f.pierce?' / 貫通 '+f.pierce+'%':'')+' / HP '+e.hp+'/'+e.maxHp+'）','attack','battle');
 if(e.hp===0){p.stats.kills++;if(has(p,'overclock')&&!p._killEnergy){energize(p,rv(p,'overclock',3));p._killEnergy=true;}log(r,e.name+' を撃破！','attack','battle');}
 else if(points>0){const val=breakValue(p,points,k);if(e.broken){addOverbreak(r,p,e,val);return dealt>0;}const old=e.poise;e.poise=Math.min(e.maxPoise,e.poise+val);log(r,p.name+' → '+e.name+' 崩し +'+(e.poise-old)+'（付与 '+val+' / '+e.poise+'/'+e.maxPoise+'）','attack','battle');if(e.poise>=e.maxPoise){e.broken=true;e.breakUntil=r.turn+1;e.breakSkip=true;e.currentTurn=r.turn;p.stats.breaks++;e.overbreak=0;e.overbroken=false;log(r,e.name+' BREAK！ 次の行動を阻止・次ターン終了まで被ダメージ+25%','guard','battle');addOverbreak(r,p,e,Math.max(0,old+val-e.maxPoise));}}
 return dealt>0;
}
function doAction(r,p,plan,context){
 if(p.hp<=0)return;let {skill,target}=plan,s=SKILLS[skill];
 const controls=Object.keys(R.CONTROL).filter(k=>p.effects?.[k]),stunned=controls.includes('stun'),blocked=R.skillBlock(p,skill);
 for(const k of controls)removeEffect(p,k);
 if(stunned){log(r,p.name+' は気絶で行動不能（E・奥義消費なし）','guard','battle');return '気絶：行動不能';}
 if(blocked){log(r,p.name+' '+blocked+' → 防御に変更','guard','battle');skill='guard';s=SKILLS.guard;target=null;}
 if(s&&p.hp<=R.hpPrice(p,s)){log(r,p.name+' 代償HP不足 → 防御に変更','guard','battle');skill='guard';s=SKILLS.guard;target=null;}
 if(!s||p.energy<s.cost||missingResource(p,s)||p.cooldowns[skill]>0||(s.ultimate&&p.charge<ULT_CHARGE)){skill='guard';s=SKILLS.guard;target=null;}
 let e=enemies(r).find(x=>x.id===target)||[...enemies(r)].sort((a,b)=>a.hp-b.hp)[0],ally=alive(r).find(x=>x.id===target)||weakest(r),down=r.players.find(x=>x.id===target&&x.hp===0);
 if(skill==='revive'&&(!down||r.embers===0)){skill='guard';s=SKILLS.guard;}
 if(s.target==='ally'&&s.effects.some(o=>o.type==='score')&&(!ally||ally===p)){ally=alive(r).find(t=>t!==p);if(!ally){skill='guard';s=SKILLS.guard;}}
 const selected=s.target==='selected'?(plan.targets||[]).map(id=>alive(r).find(t=>t.id===id&&(!s.otherOnly||t!==p))).filter(Boolean):[];
 if(s.target==='selected'&&!selected.length){log(r,p.name+' 選択した味方が全員戦闘不能 → 防御に変更','guard','battle');skill='guard';s=SKILLS.guard;}
 if(s.target==='enemy'&&!e||s.target==='ally'&&!ally)return;
 const score=scoreFor(p,skill);if(score){p._scoreUse={...score};removeEffect(p,'score');}const resource=R.resourceForSkill(s);if(resource)gainResource(r,p,resource.key,-resource.cost);p.energy-=s.cost;if(s.cd)p.cooldowns[skill]=s.cd+1;if(s.ultimate)p.charge=0;else p.charge=Math.min(ULT_CHARGE,p.charge+1);p._skill=skill;
 log(r,p.name+'：'+s.name+'（E -'+s.cost+' / 残り '+p.energy+'）','action','battle');
 const price=R.hpPrice(p,s);if(price){injury(r,p,price);log(r,p.name+' 禁術の代償 HP -'+price,'danger','battle');}
 let didDamage=applySkillEffects(r,p,s.effects||[],{e,ally,down,selected,selectedCount:plan.targets?.length||selected.length,skill,attack:attackPower(p),context});
 if(didDamage){const life=Math.min(3,rv(p,'blood',1)+statOf(p,'lifesteal'));if(life)heal(r,p,life,null,false); }
 if(score){const oldEnergy=p.energy,oldCharge=p.charge;energize(p,score.value);p.charge=Math.min(ULT_CHARGE,p.charge+1);log(r,p.name+' '+scoreName(score)+'発動：E+'+(p.energy-oldEnergy)+' / 奥義+'+(p.charge-oldCharge),'heal','battle');delete p._scoreUse;}if(s.cost>=30&&p.hp>0){const n=Math.min(5,statOf(p,'paidRefund')),old=p.energy;energize(p,n);if(p.energy>old)log(r,p.name+' 高消費E返却 +'+(p.energy-old),'heal','battle');}
 if(skill==='focus'&&has(p,'sustain'))energize([...alive(r)].filter(x=>x!==p).sort((a,b)=>a.energy-b.energy)[0]||p,rv(p,'sustain',3));
 delete p._skill;return s.name;
}
function dispelBuffs(t,n){const removed=[];for(const key of ['fortify','power','haste'])if(t.effects?.[key]&&removed.length<n){removeEffect(t,key);removed.push(key);}return removed;}
function applySkillEffects(r,p,effects,ctx){
 let damage=false;const hitTargets=new Set(),shieldTargets=new Set();const targetList=k=>k==='selected'?ctx.selected:k==='party'?alive(r):k==='allEnemies'?enemies(r):k==='self'?[p]:k==='ally'?[ctx.ally||weakest(r)].filter(Boolean):k==='weakest'?[weakest(r)].filter(Boolean):[ctx.e].filter(Boolean);
 for(const base of effects){const op=upgradedOp(p,ctx.skill,base);
  if(op.values)op.value=op.values[Math.min(op.values.length,Math.max(1,ctx.selectedCount||1))-1];
  if(op.type==='drainBarrier'){
   const f=R.drainForecast(p,ctx.selected,base,rankOf(p,ctx.skill));
   for(const d of f.donors)if(d.amount>0){const t=ctx.selected.find(q=>q.id===d.id);t.hp-=d.amount;log(r,p.name+' が '+t.name+' からHP '+d.amount+' を血契吸収（残り '+t.hp+'/'+t.maxHp+'）','guard','battle');}
   if(f.shield>0)shield(r,p,f.shield,null,op.duration);else log(r,p.name+' 血契：吸収可能なHP・盾容量なし','guard','battle');
   continue;
  }
  if(op.type==='resourceGain'){const n=op.by==='hit'?Math.min(op.value,hitTargets.size):op.by==='shield'?Math.min(op.value,shieldTargets.size):op.by==='broken'?Math.min(op.value,r.enemies.filter(e=>hitTargets.has(e.id)&&(e.broken||e.hp<=0)).length):op.value;gainResource(r,p,op.key,n);continue;}if(op.type==='resourceConsume'){gainResource(r,p,op.key,-(p[op.key]||0));continue;}
  if(op.type==='consumeEcho'){gainResource(r,p,'echo',-(p.echo||0));continue;}if(op.type==='ammo'||op.type==='echo'){gainResource(r,p,op.type,op.value);continue;}
  if(op.type==='injury'){injury(r,p,skillInjury(p,op.value));continue;}
  if(op.type==='intercept'){const active=alive(r).find(x=>x.id===ctx.context.interceptor),rate=op.value/100;if(active&&active!==p&&ctx.context.interceptRate>=rate){log(r,p.name+' の肩代わりは '+active.name+' の高い肩代わり効果を優先','guard','battle');continue;}if(active===p&&ctx.context.interceptRate>rate)continue;ctx.context.interceptor=p.id;ctx.context.interceptRate=rate;log(r,p.name+' が味方をかばう（'+op.value+'% / 今ターン）','guard','battle');continue;}
  if(op.type==='revive'){const d=ctx.down;if(d&&d.hp===0&&r.embers>0){r.embers--;d.hp=pct(d,op.value);shield(r,d,15,p);log(r,p.name+' が '+d.name+' を蘇生！','heal','battle');}continue;}
  if(op.type==='hit'&&op.target==='targetHits'){const t=ctx.e;if(!t?.hp)continue;log(r,p.name+'：指定連射 '+op.count+'回 → '+t.name,'action','battle');for(let i=0;i<op.count&&t.hp>0;i++){hitTargets.add(t.id);damage=damageEnemy(r,p,t,Math.floor(attackPower(p)*(op.attackScale??1))+op.value,i===0?op.points:0,ctx.skill,{...op,hitLabel:(i+1)+'/'+op.count+'撃'})||damage;}continue;}
  if(op.type==='hit'&&['randomDistinct','randomHits'].includes(op.target)){
   const distinct=op.target==='randomDistinct',hitSet=new Set(),pool=enemies(r).slice();
   const count=distinct?Math.min(op.count,pool.length):op.count;
   if(!pool.length)continue;
   log(r,p.name+'：'+(distinct?'分散攻撃 '+count+'体（重複なし）':'ランダム連撃 '+count+'回（重複あり）'),'action','battle');
   for(let i=0;i<count;i++){
    const live=distinct?pool:enemies(r);if(!live.length)break;
    const index=live.length===1||distinct&&live.length<=count-i?0:Math.floor(rng(r)*live.length);
    const t=distinct?live.splice(index,1)[0]:live[index];
    // Repeated hits may break a given target only once per action. Other hits retain full damage/crit.
    const points=hitSet.has(t.id)?0:op.points;hitSet.add(t.id);hitTargets.add(t.id);
    damage=damageEnemy(r,p,t,Math.floor(attackPower(p)*(op.attackScale??1))+op.value,points,ctx.skill,{...op,hitLabel:(i+1)+'/'+count+(distinct?'体':'撃')})||damage;
   }
   continue;
  }
  for(const t of targetList(op.target||'enemy')){
   if(t.hp<=0)continue;
   switch(op.type){
   case 'hit':hitTargets.add(t.id);damage=damageEnemy(r,p,t,Math.floor(attackPower(p)*(op.attackScale??1))+op.value,op.points,ctx.skill,op)||damage;break;
   case 'heal':heal(r,t,op.value,p);break;case 'hot':hot(r,t,op.value,p,op.duration);break;
   case 'shield':if(shield(r,t,op.value,p,op.duration||1,op)>0)shieldTargets.add(t.id);break;
   case 'reinforce':if(reinforceBarrier(r,t,op.value,p)>0)shieldTargets.add(t.id);break;case 'extendBarrier':extendBarrier(r,t,op.value,op.maxTurns);break;
   case 'energy':{const before=t.energy;energize(t,op.value);if(t.energy>before)log(r,t.name+' E +'+(t.energy-before),'heal','battle');break;}
   case 'power':case 'vulnerable':case 'sap':case 'burn':case 'poison':case 'bleed':case 'slow':case 'haste':case 'healblock':applyStatus(r,t,op.type,op.value,op.tier||1,p.id);break;
   case 'deflect':case 'score':case 'taunt':case 'seal':case 'suppress':applyTactic(r,t,op,p.id);break;
   case 'strip':t.shield=Math.max(0,t.shield-op.value);break;
   case 'cleanse':if(op.dots){for(const key of ['bleed','poison','burn'])removeEffect(t,key);}else cleanse(t,op.value>=2);break;case 'dispel':{const removed=dispelBuffs(t,op.value);log(r,t.name+(removed.length?' 有益効果解除：'+removed.map(k=>effectDefs[k][0]).join('、'):' 解除可能な有益効果なし'),'action','battle');break;}
   case 'cooldown':for(const k of Object.keys(t.cooldowns||{})){if(t===p&&k===ctx.skill)continue;t.cooldowns[k]=Math.max(0,t.cooldowns[k]-op.value);if(!t.cooldowns[k])delete t.cooldowns[k];}break;
   }
  }
 }return damage;
}
function enemyHealForecast(t,n){const tier=t.effects?.healblock?.tier||0,rate=Math.min(.70,tierRate('healblock',tier)),allowed=Math.max(0,Math.floor(n*(1-rate)+1e-9)),missing=Math.max(0,t.maxHp-t.hp),actual=Math.min(missing,allowed);return {id:t.id,name:t.name,raw:n,allowed,actual,blocked:n-allowed,rate:Math.round(rate*100),lost:Math.min(missing,n)-actual};}
function restoreEnemy(r,t,n,label=''){const f=enemyHealForecast(t,n);t.hp+=f.actual;if(f.actual||f.lost)log(r,t.name+(label?' '+label:'')+' HP +'+f.actual+(f.rate?'（治癒阻害 -'+f.blocked+' / '+f.rate+'%）':''),'danger','battle');return f.actual;}
function intentDamage(e){const raw=e.intent?.damage||0;if(!raw)return 0;const base=e.effects?.suppress?(e.intent?.baseDamage??Math.round(raw/(1+.08*Math.min(5,affixLevel(e,'frenzy'))))):raw;return Math.max(1,Math.floor((base+(e.effects?.power?tierRate('power',e.effects.power.tier)*(e.intent?.supplemental ? .5 : 1):0))*(e.sap?1-Math.min(.7,tierRate('sap',tierNum(e,'sap'))):1)*(e.weaken?1-Math.min(.7,tierRate('weaken',tierNum(e,'weaken'))):1)));}
function enemyEffectTier(r,shift=0){return clamp(R.ENEMY_TIER(r.floor||1)+shift,1,R.MAX_TIER);}
function intentBuffs(r,e){return (e.intent?.buffs||[]).map(b=>({...b,tier:enemyEffectTier(r,b.shift||0)}));}
function intentStatuses(r,e){
 const i=e.intent||{};if(i.supplemental||!['single','multi','area'].includes(i.kind))return [];
 const out=new Map();const add=(key,turns,shift=0,exact=null)=>{const tier=R.CONTROL[key]?1:exact??enemyEffectTier(r,shift),old=out.get(key);if(!old||tier>old.tier||tier===old.tier&&turns>old.turns)out.set(key,{key,tier,turns});};
 // Major targeted effects use the current floor tier, area effects default one tier lower to allow counterplay.
 const wide=i.kind==='area'?-1:0;
 if(i.bleed)add('bleed',i.bleed,wide);if(i.weaken)add('weaken',i.weaken,wide);if(i.status)add(i.status,2,wide);
 for(const v of i.statuses||[])add(v.key,v.turns,v.shift||0);
 if(activeAffixLevel(e,'cursed'))add('bleed',2,0,activeAffixLevel(e,'cursed'));
 // Innate side effects rotate, instead of every attack stacking another severe DoT indefinitely.
 const traitTurn=(r.turn+Number(e.id.slice(1)||1)-1)%3===1;
 if(r.act>=2&&traitTurn&&['viper','elite_hydra','devourer'].includes(e.type)&&i.kind!=='area')add('poison',2);
 if(r.act>=2&&traitTurn&&['frostqueen','clockgod','nightmoth'].includes(e.type))add('slow',2,wide);
 if(r.act>=2&&traitTurn&&['hound','voiddragon','finale'].includes(e.type)&&!i.bleed)add('burn',2,wide);
 if(r.act>=3&&traitTurn&&['phantom','elite_witch','weaver'].includes(e.type))add('vulnerable',1,wide);
 return [...out.values()];
}
function splitEnemyDamage(e){const damage=intentDamage(e),hits=Math.max(1,Math.min(4,e.intent?.hits||1,damage||1));return Array.from({length:hits},(_,i)=>Math.floor(damage/hits)+(i<damage%hits?1:0));}
function enemyAction(r,e,context,actionId=e.id){
 if(e.hp<=0)return;
 if(e.broken&&e.breakSkip){e.breakSkip=false;log(r,e.name+' はBREAKで行動不能','guard','battle');return;}
 const i=e.intent;if(e.effects?.seal&&supportIntent(e)){removeEffect(e,'seal');log(r,e.name+' の《'+i.label+'》は術式封印で阻止！','guard','battle');return;}log(r,e.name+'：'+i.label,'danger','battle');
 if(i.kind==='barrier'){for(const t of enemies(r)){const n=Math.min(Math.ceil(t.maxHp*.65)-t.shield,i.shield);if(n>0)t.shield+=n;log(r,t.name+' 障壁 +'+Math.max(0,n),'danger','battle');}return;}
 if(i.kind==='heal'){for(const t of enemies(r))restoreEnemy(r,t,i.healing);return;}
 if(i.kind==='rebuild'){const n=Math.min(e.poise,Math.ceil(e.maxPoise*.30));if(!e.broken)e.poise-=n;log(r,e.name+' 体勢再構築：崩し蓄積 -'+(e.broken?0:n),'guard','battle');return;}
 if(i.kind==='purify'){for(const t of i.party?enemies(r):[e]){cleanse(t,true);log(r,t.name+' が弱体効果を解除','guard','battle');}return;}
 if(i.kind==='buff'){for(const b of intentBuffs(r,e))for(const t of b.scope==='party'?enemies(r):[e])applyStatus(r,t,b.key,b.turns+1,b.tier,e.id);return;}
 const hits=splitEnemyDamage(e);
 const actualTargets=redirectedTargets(r,e);if(actualTargets.join(',')!==i.targets.join(','))log(r,e.name+' は挑発で攻撃先を変更','guard','battle');
 for(const id of actualTargets){const p=alive(r).find(x=>x.id===id);if(!p)continue;
  if(i.stripShield){let removed=0;const n=Math.floor(p.shield*i.stripShield);p.shield-=n;removed+=n;for(const b of p.barriers){const n=Math.floor(b.amount*i.stripShield);b.amount-=n;removed+=n;}p.barriers=p.barriers.filter(b=>b.amount>0);if(removed)log(r,p.name+' 盾剥離 -'+removed,'danger','battle');}
  let received=0;for(const [idx,base] of hits.entries()){if(!p.hp)break;let dmg=base;const protect=alive(r).find(x=>x.id===context.interceptor);
   if(protect&&protect!==p){const share=Math.floor(base*(context.interceptRate||.5));dmg-=share;log(r,protect.name+' が '+p.name+' の攻撃を '+share+' 肩代わり','guard','battle');hurt(r,protect,share,{source:e.name+'（身代わり）',attacker:actionId});}
   received+=hurt(r,p,dmg,{source:e.name+(hits.length>1?'【'+(idx+1)+'/'+hits.length+'撃】':''),attacker:actionId});
  }
  if(p.hp>0&&i.drain){const loss=Math.min(p.energy,i.drain);p.energy-=loss;log(r,p.name+' E -'+loss+'（吸魔）','danger','battle');}
  if(p.hp>0&&received>0)for(const a of intentStatuses(r,e))applyStatus(r,p,a.key,a.turns+(['bleed','poison','burn'].includes(a.key)?0:1),a.tier,e.id);
 }
}

function skillOffer(r,p){
 const k=random(r,R.learnableFor(p).filter(k=>!p.learned.includes(k)));return k?{id:'learn:'+k,name:'習得：'+SKILLS[k].name,description:SKILLS[k].description,category:'skill'}:null;
}
function rankOffer(r,p){const k=random(r,trainable(p).filter(k=>rankOf(p,k)<SKILL_RANK_MAX));return k?{id:'rank:'+k,name:'強化：'+SKILLS[k].name,description:'ランク'+rankOf(p,k)+' → '+(rankOf(p,k)+1)+'（基礎効果増加）',category:'skill'}:null;}
function rewardChoices(r,p,quality=false,elite=false){
 const q=R.ELITE_REWARD;
 const opts=[],count=elite?q.relicMin+Math.floor(rng(r)*(q.relicMax-q.relicMin+1)):rng(r)<.30?0:1+Math.floor(rng(r)*2),used=new Set();
 for(let i=0;i<count;i++){const k=relicRoll(r,p,quality,used);if(k){used.add(k);const rank=R.relicRank(p,k),next={...p,relics:rank?p.relics:[...p.relics,k],relicRanks:{...p.relicRanks,[k]:rank+1}};opts.push({id:k,name:RELICS[k].name+(rank?'（R'+rank+' → R'+(rank+1)+'）':'（R1）'),description:(rank?R.relicText(p,k)+' → ':'')+R.relicText(next,k),rarity:RELICS[k].rarity,category:'relic',relicRank:rank+1});}}
 if(elite){
  opts.push(...[skillOffer(r,p),rankOffer(r,p)].filter(Boolean));
  opts.push({id:'gear',name:'精鋭の戦利品箱',description:'希少以上の装備1個確定、50%で上質以上の装備をもう1個。',category:'gear',eliteCache:true},
   {id:'training',name:'鍛錬の戦果',description:'鍛晶+'+q.trainingOre+'、技晶+'+q.trainingInsight+'。'},
   {id:'heal',name:'精鋭の生命残光',description:'最大HPの'+Math.round(q.heal*100)+'%回復。'});
  return opts;
 }
 const extras=[skillOffer(r,p),rng(r)<.45?rankOffer(r,p):null,{id:'gear',name:'装備箱',description:'ランダム装備0〜2個。',category:'gear'},{id:'shards',name:'残響片',description:'残響片2〜5。'}].filter(Boolean);opts.push(...shuffle(r,extras).slice(0,1+Math.floor(rng(r)*extras.length)));
 opts.push({id:'heal',name:'生命の残光',description:'最大HPの14%回復。'});return opts;
}

function academyChoices(r,p){const opts=[];const used=new Set();for(let i=0,n=1+Math.floor(rng(r)*3);i<n;i++){const choices=R.learnableFor(p).filter(k=>!p.learned.includes(k)&&!used.has(k));const k=random(r,choices);if(k){used.add(k);opts.push({id:'learn:'+k,name:'習得：'+SKILLS[k].name,description:SKILLS[k].description,category:'skill'});}}
 const rank=rankOffer(r,p);if(rank)opts.push(rank);opts.push({id:'talent',name:'才能の開花',description:'才能ポイント+1。'},{id:'heal',name:'精神の休息',description:'HP30%回復。'});return opts;
}
function merchantChoices(r,p){
 const slots=shuffle(r,['weapon','armor','accessory']).slice(0,2+Math.floor(rng(r)*2));if(rng(r)<.35)slots.push(random(r,['weapon','armor','accessory']));const opts=slots.map(slot=>{const gear=P.generate(r,rng,{min:1,boost:.08,slot});return {id:'buy:'+gear.id,name:P.itemName(gear),description:({weapon:'武器',armor:'防具',accessory:'アクセサリー'}[gear.slot])+' / '+P.statText(P.effective(gear))+' / T'+gear.tier+(gear.affixes.length?' / '+gear.affixes.join('・'):''),rarity:RARITIES[gear.rarity].id,category:'gear',gear,cost:3+gear.rarity+Math.floor(gear.tier/3)};});
 opts.push({id:'heal',name:'簡易薬',description:'残響片1でHP35%回復。',cost:1},{id:'skip',name:'立ち去る',description:'無料。HP12%回復。'});return opts;
}
function resolveGrowth(r,p,id,opt){
 if(id.startsWith('learn:')){acquireSkill(r,p,id.slice(6));return true;}
 if(id.startsWith('rank:')){trainSkill(r,p,id.slice(5));return true;}
 if(id==='talent'){p.talentPoints++;return true;}
 if(id==='gear'){if(opt.eliteCache){loot(r,p,R.ELITE_REWARD.gearMin,.025);if(rng(r)<R.ELITE_REWARD.extraGearChance)loot(r,p,1,.025);}else for(let i=0,n=Math.floor(rng(r)*3);i<n;i++)loot(r,p,0);return true;}
 if(id.startsWith('buy:')&&opt.gear){if(p.shards>=opt.cost&&p.inventory.length<MAX_BAG){p.shards-=opt.cost;dropGear(r,p,opt.gear);}else log(r,p.name+' は購入不可（残響片不足または所持枠満杯）','info');return true;}
 return false;
}

function winCombat(r){
 const boss=r.node.kind==='boss',elite=r.node.kind==='elite';
 const roundRegen=!!r.resolution?.roundRegen;
 log(r,r.node.name+' を突破！','reward');
 for(const p of r.players){
  if(p.hp===0){p.hp=pct(p,.25);log(r,p.name+' が戦闘後に復帰（傷痕は残る）','heal','explore');}
  if(!roundRegen)energize(p,energyRegen(p));p.shield=p.bleed=p.weaken=p.power=p.slow=p.poison=p.burn=p.vulnerable=p.haste=0;p.effects={};p.stun=p.silence=p.paralysis=0;p.score=p.deflect=p.taunt=p.seal=p.suppress=0;p.barriers=[];p.hots=[];
  const q=R.ELITE_REWARD,ore=boss?9:elite?q.ore:4,insight=boss?10:elite?q.insight:5,shards=(boss?5:elite?q.shards:2)+Math.min(4,statOf(p,'shards')),xp=(boss?120:elite?q.xp:52)+r.floor*3;
  p.ore+=ore;p.insight+=insight;p.shards+=shards;
  log(r,p.name+' 鍛晶+'+ore+' / 技晶+'+insight+(elite?' / 残響片+'+shards+' / EXP+'+xp:''),'reward');grantXp(r,p,xp);
  if(elite){loot(r,p,q.gearMin,.025);if(rng(r)<q.extraGearChance)loot(r,p,1,.025);}
  else{const count=boss?1+Math.floor(rng(r)*3):Math.floor(rng(r)*3);for(let i=0;i<count;i++)loot(r,p,0,boss?.06:0);}
  if(has(p,'vigor'))heal(r,p,rv(p,'vigor',3),null,true);if(statOf(p,'afterHeal'))heal(r,p,Math.min(5,statOf(p,'afterHeal')),null,true);
  if(boss)heal(r,p,pct(p,.12),null,true);
 }
 if(boss){r.bossKills++;r.embers=Math.min(emberMax(r),r.embers+1);log(r,'封印解除：共有灯火+1（上限'+emberMax(r)+'）','reward');}
 completeFloor(r);if(r.limit!==null&&r.floor===r.limit)return finish(r,true,'全封印の解除に成功');
 r.offers=Object.fromEntries(r.players.map(p=>[p.id,rewardChoices(r,p,boss||elite,elite)]));
 setPhase(r,'reward');
}
const resolveDelay=(r,lines=0)=>1000*r.stepSeconds+Math.min(2000,Math.max(0,lines-3)*250);
function beginResolution(r){
 const order=(r.initiative.length?r.initiative:[...alive(r),...enemies(r)].map(x=>({id:x.id,name:x.name,enemy:!!x.type,roll:0}))).map(u=>({...u,priority:u.enemy?(u.actionIndex===undefined?u.priority||0:enemyIntent(r.enemies.find(e=>e.id===u.id),u.actionIndex)?.priority||0):SKILLS[r.plans[u.id]?.skill||'guard']?.priority||0})).sort((a,b)=>b.priority-a.priority||b.roll-a.roll);
 r.initiative=order;r.phase='resolving';r.seq++;r.resolution={order,index:0,context:{interceptor:null,interceptRate:0},active:null,lines:[],pending:null,total:order.length};r.deadline=Date.now()+resolveDelay(r);
 log(r,'── ターン '+r.turn+' ──','turn','battle');if(r.turn===(r.node.kind==='boss'?18:13))log(r,'敵が狂化！ ターンごとに攻撃威力が上昇します。','danger','battle');
 for(const p of r.players)p._killEnergy=false;
}
function stepResolution(r){
 const x=r.resolution;if(!x)return;
 if(x.pending){const next=x.pending;if(next==='win')return winCombat(r);if(next==='loss')return finish(r,false,'探索隊全滅');if(next==='timeout')return finish(r,false,'終淵の侵食に耐えられなかった');r.turn++;for(const e of enemies(r))e.currentTurn=r.turn;setPhase(r,'combat');assignIntents(r);initiative(r);return;}
 const before=r.logSeq;let active;
 if(!alive(r).length||!enemies(r).length){x.pending=alive(r).length?'win':'loss';active={name:'戦闘終了',skill:x.pending==='win'?'全敵撃破':'探索隊全滅'};}
 else if(x.index<x.order.length){
  const u=x.order[x.index++];const actor=u.enemy?r.enemies.find(e=>e.id===u.id):r.players.find(p=>p.id===u.id);
  const plan=r.plans[u.id]||{skill:'guard',target:null};active={id:u.id,actionId:u.actionId||actionKey(u.id,u.actionIndex||0),actionIndex:u.actionIndex||0,name:actor?.name||u.name,enemy:u.enemy,skill:u.enemy?enemyIntent(actor,u.actionIndex)?.label||'敵の行動':SKILLS[plan.skill]?.name||'防御'};
  if(!actor?.hp){active.skill='戦闘不能：行動なし';log(r,active.name+' は戦闘不能のため行動しない','guard','battle');}else if(u.enemy){const original=actor.intent;actor.intent=enemyIntent(actor,u.actionIndex)||original;try{
 if(actor.broken&&actor.breakSkip)active.skill='BREAK：行動不能';else if(actor.effects?.seal&&supportIntent(actor))active.skill='術式封印：'+(actor.intent?.label||'補助行動');enemyAction(r,actor,x.context,active.actionId);
 }finally{actor.intent=original;}}else active.skill=doAction(r,actor,plan,x.context)||active.skill;
  if(!alive(r).length)x.pending='loss';else if(!enemies(r).length)x.pending='win';
 }else{active={name:'ターン終了',skill:'継続効果・E回復・盾の期限処理'};x.pending=completeRound(r);}
 x.active=active;x.lines=r.battleLog.filter(e=>e.seq>before).reverse().map(e=>({text:e.text,kind:e.kind}));r.deadline=Date.now()+resolveDelay(r,x.lines.length);
}
function resolveCombat(r){beginResolution(r);if(!r.liveResolution){while(r.phase==='resolving')stepResolution(r);}}
function completeRound(r){
 for(const p of alive(r)){
  for(const k of ['bleed','poison','burn'])if(p.effects?.[k])hurt(r,p,dotAmount(p,k,p.effects[k].tier),{piercing:true,source:effectDefs[k][0]+' Tier '+p.effects[k].tier});
  if(p.hp>0){for(const h of p.hots||[]){const owner=r.players.find(x=>x.id===h.owner);heal(r,p,h.amount,owner||null,false,{fixed:true});h.turns--;}p.hots=(p.hots||[]).filter(h=>h.turns>0);if(statOf(p,'turnHeal'))heal(r,p,Math.min(2,statOf(p,'turnHeal')));const oldE=p.energy;energize(p,energyRegen(p));if(p.energy>oldE)log(r,p.name+' E +'+(p.energy-oldE)+'（ターン回復）','heal','battle');}
  effectTurns(p);p.shield=0;for(const b of p.barriers||[])b.turns--;p.barriers=(p.barriers||[]).filter(b=>b.turns>0&&b.amount>0);
  for(const k of Object.keys(p.cooldowns)){p.cooldowns[k]--;if(p.cooldowns[k]<=0)delete p.cooldowns[k];}
 }
 if(r.resolution)r.resolution.roundRegen=true;
 if(!alive(r).length)return 'loss';
 for(const e of enemies(r)){
  for(const k of ['burn','poison','bleed'])if(e.effects?.[k]&&e.hp>0){const v=e.effects[k],dealt=Math.min(e.hp,dotAmount(e,k,v.tier)),owner=r.players.find(p=>p.id===v.owner);e.hp-=dealt;if(owner){owner.stats.damage+=dealt;if(!e.hp)owner.stats.kills++;}log(r,e.name+' '+effectDefs[k][0]+' Tier '+v.tier+' '+dealt+' ダメージ','attack','battle');}
  if(e.hp>0&&activeAffixLevel(e,'regenerate')){const tier=activeAffixLevel(e,'regenerate');restoreEnemy(r,e,Math.ceil(e.maxHp*(e.boss?.004:.012)*tier),'再生 T'+tier);}
  if(e.broken&&r.turn>=e.breakUntil){e.broken=false;e.poise=0;e.breakSkip=false;e.overbreak=0;e.overbroken=false;log(r,e.name+' の体勢が回復','guard','battle');}effectTurns(e);
 }
 if(!enemies(r).length)return 'win';
 if(r.turn>=(r.node.kind==='boss'?30:23))return 'timeout';
 return 'continue';
}

function options(r,p){
 switch(r.phase){
 case 'prepare':return [{id:'ready',name:'準備完了',description:'装備・才能・スキルを調整してから全員で進む。'}];
 case 'route':return currentFloor(r).nodes.map(n=>{
  const q=R.ELITE_REWARD,e=R.eventClearReward(r.floor);
  const reward=n.kind==='elite'?'希少以上の装備1個確定＋50%で上質以上1個。鍛晶+'+q.ore+'・技晶+'+q.insight+'・残響片+'+q.shards+'・EXP '+(q.xp+r.floor*3)+'。高品質遺物候補2〜3個などから1つ選択。':n.kind==='event'?'選択結果に加え、全員に鍛晶+'+e.ore+'・技晶+'+e.insight+'・EXP '+e.xp+'。':null;
  return {id:n.id,name:n.name,description:n.description,kind:n.kind,types:n.types||[],reward};
 });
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
 if(r.phase==='prepare'&&seq===r.seq&&Date.now()<r.deadline&&id==='unready'){delete r.choices[p.id];return;}
 if(seq!==r.seq||Date.now()>=r.deadline||!options(r,p).some(x=>x.id===id))throw Error('今はその選択ができません');
 const opt=options(r,p).find(x=>x.id===id);
 if(opt.cost&&p.shards<opt.cost)throw Error('残響片が不足しています');if(opt.oreCost&&p.ore<opt.oreCost)throw Error('鍛晶が不足しています');if(opt.insightCost&&p.insight<opt.insightCost)throw Error('技晶が不足しています');if(opt.requiresRefinable&&!P.equipped(p).some(i=>i.refine<10))throw Error('精錬可能な装備がありません');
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
function prepare(r,p){p.prepared=Math.max(p.prepared,8);log(r,p.name+' が次の戦闘に備えた','reward');}
function kindle(r,p,cost){
 if(p.shards>=cost&&r.embers<emberMax(r)){p.shards-=cost;r.embers++;log(r,p.name+' が灯火を補充（共有 '+r.embers+'/'+emberMax(r)+'）','reward');}
 else {heal(r,p,pct(p,.18));log(r,p.name+' は灯火を補充できないため回復','info');}
}
function skipWait(r,p,seq){
 if(p.id!==r.host)throw Error('探索を開始したホストのみ待機をスキップできます');
 if(seq!==r.seq||!r.deadline||!['combat','prepare','route','reward','camp','forge','cache','event','merchant','academy','checkpoint'].includes(r.phase))throw Error('待機中のフェーズでのみ実行できます');
 log(r,p.name+' が待機をスキップ（未選択者は既定行動）','info');
 return resolve(r);
}
function resolve(r){
 if(r.phase==='combat')return resolveCombat(r);
 if(r.phase==='resolving')return stepResolution(r);
 if(r.phase==='prepare')return setPhase(r,'route');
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
   case 'reward':if(id==='heal')heal(r,p,pct(p,r.node.kind==='elite'?R.ELITE_REWARD.heal:.14));else if(id==='training'&&r.node.kind==='elite'){p.ore+=R.ELITE_REWARD.trainingOre;p.insight+=R.ELITE_REWARD.trainingInsight;log(r,p.name+' 鍛錬の戦果：鍛晶+'+R.ELITE_REWARD.trainingOre+' / 技晶+'+R.ELITE_REWARD.trainingInsight,'reward');}else if(id==='shards')p.shards+=2+Math.floor(rng(r)*4);else if(!resolveGrowth(r,p,id,opt))acquire(r,p,id);break;
   case 'academy':if(id==='heal')heal(r,p,pct(p,.30));else resolveGrowth(r,p,id,opt);break;
   case 'merchant':if(id==='heal'&&p.shards>=1){p.shards--;heal(r,p,pct(p,.35));}else if(id==='skip')heal(r,p,pct(p,.12));else resolveGrowth(r,p,id,opt);break;
   case 'camp':if(id==='rest')heal(r,p,pct(p,.42));else if(id==='repair'){repair(r,p);heal(r,p,pct(p,.22));}else{prepare(r,p);heal(r,p,pct(p,.15));}break;
   case 'forge':if(id==='temper'&&p.ore>=3){p.ore-=3;p.atkBonus+=5;}else if(id==='armor'&&p.ore>=3){p.ore-=3;hpUp(r,p,12);}else if(id==='ore')p.ore+=6;else if(id==='kindle')kindle(r,p,4);else if(id==='refine'&&p.shards>=4&&refineGear(r,p))p.shards-=4;else heal(r,p,pct(p,.18));break;
   case 'cache':if(id==='relic')randomRelic(r,p);else if(id==='gear'){for(let i=0,n=1+Math.floor(rng(r)*3);i<n;i++)loot(r,p,0,.025);}else if(id==='shards')p.shards+=4;else heal(r,p,pct(p,.30));break;
   case 'event':{
    const k=r.node.event;
    if(opt.actions){if((opt.cost||0)>p.shards||(opt.oreCost||0)>p.ore||(opt.insightCost||0)>p.insight||opt.requiresRefinable&&!P.equipped(p).some(i=>i.refine<10))heal(r,p,pct(p,.12));else {if(opt.cost&&!opt.actions.some(x=>x.type==='kindle'))p.shards-=opt.cost;p.ore-=opt.oreCost||0;p.insight-=opt.insightCost||0;eventEffects(r,p,opt.actions);}break;}
    if(k==='shrine'){if(id==='sacrifice'){injury(r,p,pct(p,.18));randomRelic(r,p);}else if(id==='study')p.shards+=3;else heal(r,p,pct(p,.18));}
    if(k==='door'){if(id==='gamble'){if(rng(r)<.65){randomRelic(r,p);log(r,'封印解除に成功！','reward');}else{injury(r,p,pct(p,.22));log(r,'封印が暴走した','danger');}}else if(id==='take')p.shards+=2;else heal(r,p,pct(p,.12));}
    if(k==='wanderer'){if(id==='trade')kindle(r,p,2);else if(id==='rest')heal(r,p,pct(p,.25));else{repair(r,p);heal(r,p,pct(p,.12));}}
    if(k==='fountain'){if(id==='rest')heal(r,p,pct(p,.32));else if(id==='prepare')prepare(r,p);else p.shards+=2;}break;
   }
  }
 }
 if(['camp','forge','cache','event','merchant','academy'].includes(r.phase)){
  const event=r.phase==='event',q=event?R.eventClearReward(r.floor):{ore:2,insight:2,xp:20+r.floor};
  for(const p of r.players){p.ore+=q.ore;p.insight+=q.insight;grantXp(r,p,q.xp);if(event)log(r,p.name+' イベント踏破：鍛晶+'+q.ore+' / 技晶+'+q.insight+' / EXP+'+q.xp,'reward');}
 }
 if(['reward','camp','forge','cache','event','merchant','academy'].includes(r.phase))advance(r);
}
function eventEffects(r,p,actions){
 for(const a of actions){switch(a.type){
  case 'chance':{const ok=rng(r)<a.prob;log(r,p.name+' の試練：'+(ok?'成功！':'失敗…'),ok?'reward':'danger');eventEffects(r,p,ok?a.yes:a.no);break;}
  case 'randomOutcome':{const i=Math.floor(rng(r)*a.outcomes.length);log(r,p.name+' の抽選結果 '+(i+1)+' / '+a.outcomes.length,'reward');eventEffects(r,p,a.outcomes[i]);break;}
  case 'refine':refineGear(r,p,a.value);break;case 'gear':loot(r,p,a.value,.04);break;case 'relic':randomRelic(r,p,!!a.value);break;
  case 'heal':heal(r,p,pct(p,a.value));break;case 'injury':injury(r,p,pct(p,a.value));break;
  case 'shards':p.shards+=a.value;break;case 'ore':p.ore+=a.value;break;case 'insight':p.insight+=a.value;break;case 'energy':energize(p,a.value);break;case 'xp':grantXp(r,p,a.value);break;case 'learn':randomSkill(r,p);break;case 'rank':randomRank(r,p);break;
  case 'talent':p.talentPoints+=a.value;break;case 'hp':hpUp(r,p,a.value);break;case 'atk':p.atkBonus+=a.value;break;
  case 'wound':wound(p);break;case 'repair':repair(r,p);break;case 'prepare':prepare(r,p);break;case 'kindle':kindle(r,p,a.value);break;
 }}
}
function rematch(r){
 if(r.phase!=='result')throw Error('遠征終了後に実行できます');
 r.players.forEach(resetPlayer);r.disbandVotes={};r.mode='story';r.limit=36;r.cleared=0;r.bossKills=0;r.gearSeq=0;r.emberMax=3;r.phase='lobby';r.seq++;r.deadline=0;r.floor=0;r.act=1;r.turn=0;r.embers=2;r.map=[];r.path=[];r.node=null;r.enemies=[];r.plans={};r.locked={};r.choices={};r.offers={};r.log=[];r.battleLog=[];r.initiative=[];r.logSeq=0;r.result=null;r.started=0;r.ended=0;
}
function targetLabel(t){return {self:'自分',ally:'味方1人',selected:'選択した味方',party:'味方全員',enemy:'敵1体',allEnemies:'敵全体',randomDistinct:'ランダム複数体',randomHits:'ランダム連撃',targetHits:'指定敵への連射',weakest:'最も負傷した味方',down:'戦闘不能者'}[t]||t;}
function previews(p,r,k,withDelta=true){const s=SKILLS[k];const baseActor={...p,skillRanks:{...p.skillRanks,[k]:1}};return (s.effects||[]).map(base=>{const o=upgradedOp(p,k,base);let text='',metrics={};
 switch(o.type){
 case 'hit':{const f=attackFormula(p,null,Math.floor(attackPower(p)*(o.attackScale??1))+o.value,k,o);metrics={damage:f.normal,crit:f.crit,break:breakValue(p,o.points,k)};text='ダメージ '+f.normal+'（会心 '+f.crit+' / '+f.critRate+'%）・崩し '+breakValue(p,o.points,k)+'（敵の状態・障壁前）';if(o.target==='randomDistinct'){text='最大'+o.count+'体・各1回（重複なし）｜'+text+' / 1体あたり';}if(o.target==='targetHits'){text='指定敵に'+o.count+'連射（撃破で終了）｜'+text+' / 1ヒット・崩しは初回のみ / 全通常命中の基礎合計 '+f.normal*o.count;}if(o.target==='randomHits'){text=o.count+'連撃（生存敵から毎回抽選・重複あり）｜'+text+' / 1ヒット・崩しは各敵の初回のみ';text+=' / 全弾通常命中の基礎合計 '+f.normal*o.count;}if(f.pierce){metrics.pierce=f.pierce;text+=' / 障壁貫通 '+f.pierce+'%';}if(o.armorScale){metrics.armorBonus=f.armorBonus;text+=' / 防御力由来の基礎威力 +'+f.armorBonus+'（上限'+o.armorCap+'、ダメージに計算済み）';}if(o.resourceBreakKey)text+=' / '+(CLASSES[p.classId].resource?.name||o.resourceBreakKey)+'残量に応じた崩し加算込み';if(o.resourceScale)text+=' / '+(CLASSES[p.classId].resource?.name||o.resourceKey)+' '+(p[o.resourceKey]||0)+'×'+o.resourceScale+'基礎加算（連射は分割・計算済み）';if(o.healBlockScale)text+=' / 対象の治癒阻害Tier×'+o.healBlockScale+'基礎加算';if(o.echoScale)text+=' / 反響'+(p.echo||0)+'×'+o.echoScale+'加算';if(o.execute)text+=' / 敵HP35%以下 基礎+'+o.execute;if(o.lowBonus)text+=' / 自身HP50%以下 基礎+'+o.lowBonus;break;}
 case 'heal':metrics={heal:healingValue(p,o.value,k)};text='即時HP '+metrics.heal;if(o.values){const a=o.values.map(n=>healingValue(p,n,k));metrics=Object.fromEntries(a.map((v,i)=>['heal'+(i+1),v]));text='1人あたり即時HP：'+a.map((n,i)=>(i+1)+'人選択 '+n).join(' / ');}break;
 case 'hot':metrics={hot:healingValue(p,o.value,k,true),duration:o.duration};text='持続HP '+metrics.hot+'/T × '+o.duration+'T';if(o.values){const a=o.values.map(n=>healingValue(p,n,k,true));metrics={duration:o.duration,...Object.fromEntries(a.map((v,i)=>['hot'+(i+1),v]))};text='1人あたり持続HP：'+a.map((n,i)=>(i+1)+'人選択 '+n+'/T').join(' / ')+' × '+o.duration+'T';}break;
 case 'drainBarrier':metrics={ratio:Math.round(R.drainRatio(o,rankOf(p,k))*100),duration:o.duration};text='選択味方から最大HP '+Math.round(o.value*100)+'%ずつ吸収（HP40%下限）→ 自身に実吸収の'+metrics.ratio+'%を持続盾 / '+o.duration+'T（盾55%上限、満杯時吸収なし）';break;case 'shield':metrics={shield:shieldValue(p,o.value,k,o),duration:o.duration||1};text=(o.duration>1?'持続盾 ':'即時盾 ')+metrics.shield+' / '+metrics.duration+'T';if(k==='focus'){const f=focusShield(p,o.value);text+='（基本'+o.value+' / Lv +'+f.level+' / 防御 +'+f.defense+'・上限25）';}break;
 case 'reinforce':metrics={shield:shieldValue(p,o.value,k,o)};text='最短残りTの持続盾を最大 +'+metrics.shield+'補強（盾なしは無効・上限55%）';break;case 'extendBarrier':metrics={duration:o.value};text='最短残りTの持続盾を '+o.value+'T延長（最大'+o.maxTurns+'T、既に長い盾は短縮しない）';break;
 case 'resourceGain':{const name=CLASSES[p.classId].resource?.name||o.key;metrics={resource:o.value};text=name+' '+(o.by?'最大 ':'')+'+'+o.value+(o.by==='hit'?'（異なる命中敵数）':o.by==='shield'?'（実付与・補強した味方数）':o.by==='broken'?'（命中したBREAK中・撃破済みの敵数）':'');break;}case 'resourceConsume':metrics={resource:p[o.key]||0};text=(CLASSES[p.classId].resource?.name||o.key)+' '+metrics.resource+' 全消費';break;
 case 'energy':metrics={energy:o.value};text='E +'+o.value;break;case 'injury':text='HP消費 '+skillInjury(p,o.value);break;case 'revive':text='HP '+Math.round(o.value*100)+'%で蘇生 / 灯火1';break;case 'intercept':metrics={intercept:o.value};text='各味方のダメージ '+o.value+'%肩代わり（行動後〜T終了・同時使用は最大割合を優先）';break;
 case 'cooldown':metrics={cooldown:o.value};text='CD -'+o.value+'T';break;case 'strip':metrics={strip:o.value};text='障壁 -'+o.value;break;case 'cleanse':text=o.dots?'出血・毒・炎印解除':o.value>=2?'全弱体解除':'出血解除';break;case 'dispel':metrics={dispel:o.value};text='敵の有益効果 '+o.value+'つ解除（堅護 → 鼓舞 → 加速）';break;
 case 'deflect':metrics={directResist:o.value,duration:o.duration};text='直接軽減 '+o.value+'% / '+o.duration+'T（合計最大40%）';break;
 case 'score':metrics={bonus:o.bonus,energy:o.value,duration:o.duration,...(o.breakBonus?{break:o.breakBonus}:{})};text=scoreName(o)+'：'+scoreText(o)+' / '+o.duration+'T（自分は対象外・譜は重複不可）';break;
 case 'taunt':metrics={duration:o.value};text='挑発 '+o.value+'T（単体・複数の1人分を自分へ・浄化解除不可）';break;
 case 'seal':metrics={duration:o.value};text='術式封印 '+o.value+'T（次の補助行動1回阻止）';break;
 case 'suppress':metrics={duration:o.value};text='特性抑制 '+o.value+'T（凶暴・再生・呪い停止）';break;
 case 'ammo':metrics={ammo:o.value};text='弾薬 +'+o.value+'（最大4）';break;
 case 'echo':metrics={echo:o.value};text='反響 +'+o.value+'（最大6）';break;
 case 'consumeEcho':metrics={echo:p.echo||0};text='反響 '+(p.echo||0)+' 全消費';break;
 default:{const tier=o.tier||1,rate=tierRate(o.type,tier);metrics={tier,duration:o.value};text=(effectDefs[o.type]?.[0]||o.type)+' Tier '+tier+' / '+o.value+'T'+(rate?'（'+(o.type==='power'||o.type==='slow'||o.type==='haste'?rate+'':Math.round(rate*100)+'%')+'）':'');break;}
 }return {text,target:targetLabel(o.target),type:o.type,metrics};}).map((v,i)=>i===0&&s.hpCost?{...v,text:v.text+' ｜代償HP '+R.hpPrice(p,s)+'（最大HP'+Math.round(s.hpCost*100)+'%・必須）'}:v).map((v,i)=>{if(!withDelta||rankOf(p,k)<=1)return v;const base=previews(baseActor,r,k,false)[i]?.metrics||{};const labels={damage:'ダメージ',crit:'会心',break:'崩し',heal:'回復',hot:'持続回復',shield:'盾',duration:'持続T',energy:'E',intercept:'肩代わり%',cooldown:'CD短縮',strip:'障壁解除',tier:'Tier',directResist:'軽減%',bonus:'与ダメ%',pierce:'貫通%',ammo:'弾薬',echo:'反響',armorBonus:'防御由来威力',heal1:'1人選択回復',heal2:'2人選択回復',heal3:'3人選択回復',hot1:'1人選択持続回復',hot2:'2人選択持続回復',hot3:'3人選択持続回復',ratio:'盾変換率%'};const diff=Object.entries(v.metrics).filter(([key,n])=>Number.isFinite(n)&&Number.isFinite(base[key])&&n>base[key]).map(([key,n])=>labels[key]+' (+'+(n-base[key])+')');return {...v,text:v.text+(diff.length?' ｜強化 '+diff.join(' / '):'')};});}
function fullStats(p){
 const m=P.stats(p),[speedMin,speedMax]=speedRange(p);
 return {attack:attackPower(p),maxHp:p.maxHp,maxEnergy:p.maxEnergy,defense:fixedDefense(p),shieldBonus:Math.min(24,Math.floor((m.shield||0)*.55))+rv(p,'brace',4),focusShield:focusShield(p).amount,healBonus:Math.min(125,(m.heal||0)+rv(p,'medic',15)),hotBonus:Math.min(60,(m.hot||0)+rv(p,'medic',15)),crit:Math.min(65,m.crit||0),breakRaw:rawBreakBonus(p,m),breakBonus:effectiveBreakBonus(rawBreakBonus(p,m)),speedMin,speedMax,regen:energyRegen(p),startEnergy:Math.min(p.maxEnergy,p.energy+rv(p,'reservoir',5)+p.prepared+Math.min(15,m.startEnergy||0)),startCharge:Math.min(2,m.startCharge||0),damageBonus:Math.min(50,m.damage||0),bossBonus:Math.min(45,m.boss||0),vulnerableBonus:Math.min(45,(m.vulnDamage||0)+rv(p,'lucky',15)),breakDamageBonus:Math.min(45,(m.breakDamage||0)+rv(p,'rupture',20)),highCostBonus:(m.highCost||0)+rv(p,'crucible',5),lifeSteal:Math.min(3,(m.lifesteal||0)+rv(p,'blood',1)),turnHeal:Math.min(2,m.turnHeal||0),afterHeal:Math.min(5,m.afterHeal||0)+rv(p,'vigor',3),startShield:(m.startShield||0)+rv(p,'ward',12),dotGuard:m.bleedGuard||0,xpBonus:Math.min(100,m.xp||0),shardBonus:Math.min(4,m.shards||0),directResist:Math.min(12,m.directResist||0),pierce:Math.min(25,m.pierce||0),affixDamage:Math.min(25,m.affixDamage||0),paidRefund:Math.min(5,m.paidRefund||0),roleHeal:isHealer(p)?100:50,roleHot:isHealer(p)?100:25,hotMultiplier:Math.round(R.HOT_MULTIPLIER*100),mods:m};
}
function randomSoloForecast(actor,target,k,op,critical=false){
 const e={...target},count=op.count;let total=0,hits=0;
 for(let i=0;i<count&&e.hp>0;i++){
  const f=attackFormula(actor,e,Math.floor(attackPower(actor)*(op.attackScale??1))+op.value,k,op);
  const amount=critical&&f.critRate>0?f.crit:f.normal,block=Math.min(amount-Math.floor(amount*f.pierce/100),e.shield);
  const dealt=Math.min(e.hp,amount-block);e.shield-=block;e.hp-=dealt;total+=dealt;hits++;
  if(i===0&&e.hp>0&&op.points>0){const value=breakValue(actor,op.points,k);if(e.broken)e.overbreak=(e.overbreak||0)+value;else{const total=e.poise+value;e.poise=Math.min(e.maxPoise,total);if(e.poise>=e.maxPoise){e.broken=true;e.overbreak=Math.max(0,total-e.maxPoise);}}if(e.broken&&e.overbreak>=overbreakTarget(e))e.overbroken=true;}
 }
 return {damage:total,hits};
}
function skillTargetPreview(p,e,k,singleEnemy=false){
 const actor={...p,effects:{...p.effects}},target={...e,effects:{...e.effects}},result=[];
 for(const base of SKILLS[k].effects||[]){const o=upgradedOp(actor,k,base);
  if(o.type==='injury'){actor.hp=Math.max(1,actor.hp-skillInjury(actor,o.value));continue;}
  if(o.type==='dispel'&&(o.target==='enemy'||o.target==='allEnemies')){dispelBuffs(target,o.value);continue;}
  if(o.type==='strip'&&(o.target==='enemy'||o.target==='allEnemies')){target.shield=Math.max(0,target.shield-o.value);continue;}
  if(o.type==='healblock'&&['enemy','allEnemies'].includes(o.target)){target.effects.healblock={tier:Math.max(target.effects.healblock?.tier||0,o.tier||1),turns:o.value};}
  if(o.type==='vulnerable'&&['enemy','allEnemies'].includes(o.target)){target.vulnerable=o.value;target.effects.vulnerable={tier:Math.max(target.effects.vulnerable?.tier||0,o.tier||1),turns:o.value};}
  if(o.type==='power'&&['self','party'].includes(o.target)){actor.power=o.value;actor.effects.power={tier:o.tier||1,turns:o.value};}
  if(o.type==='hit'&&['randomDistinct','randomHits','targetHits'].includes(o.target)){
   const f=attackFormula(actor,target,Math.floor(attackPower(actor)*(o.attackScale??1))+o.value,k,o);
   const block=Math.min(f.normal-Math.floor(f.normal*f.pierce/100),target.shield),critBlock=Math.min(f.crit-Math.floor(f.crit*f.pierce/100),target.shield);
   const resultLine={normal:Math.min(target.hp,Math.max(0,f.normal-block)),crit:Math.min(target.hp,Math.max(0,f.crit-critBlock)),critRate:f.critRate,raw:f.normal,block,break:breakValue(actor,o.points,k),randomKind:o.target,count:o.count};
   if(o.target==='targetHits'||(singleEnemy&&o.target==='randomHits')){resultLine.soloNormal=randomSoloForecast(actor,target,k,o);if(f.critRate>0)resultLine.soloCrit=randomSoloForecast(actor,target,k,o,true);}
   result.push(resultLine);continue;
  }
  if(o.type==='hit'){const f=attackFormula(actor,target,Math.floor(attackPower(actor)*(o.attackScale??1))+o.value,k,o),block=Math.min(f.normal-Math.floor(f.normal*f.pierce/100),target.shield),critBlock=Math.min(f.crit-Math.floor(f.crit*f.pierce/100),target.shield);result.push({normal:Math.max(0,f.normal-block),crit:Math.max(0,f.crit-critBlock),critRate:f.critRate,raw:f.normal,block,break:breakValue(actor,o.points,k)});target.shield-=block;target.hp=Math.max(0,target.hp-Math.max(0,f.normal-block));}
 }return result;
}
function incomingForecast(r){
 const out=Object.fromEntries(r.players.map(p=>[p.id,{}])),copies=Object.fromEntries(r.players.map(p=>[p.id,{...p,barriers:(p.barriers||[]).map(b=>({...b}))}]));
 const skipped=new Set(),sealed=new Set();
 const order=r.initiative.filter(x=>x.enemy).map(x=>{const e=r.enemies.find(e=>e.id===x.id);return e?{...e,intent:enemyIntent(e,x.actionIndex),actionId:x.actionId||actionKey(e.id,x.actionIndex||0),priority:enemyIntent(e,x.actionIndex)?.priority||0,roll:x.roll}:null;}).filter(Boolean).sort((a,b)=>b.priority-a.priority||b.roll-a.roll);
 for(const e of order){
  if(!e.hp||!e.intent)continue;
  if(e.breakSkip&&!skipped.has(e.id)){skipped.add(e.id);continue;}
  if(e.effects?.seal&&supportIntent(e)&&!sealed.has(e.id)){sealed.add(e.id);continue;}
  for(const id of redirectedTargets(r,e)){const q=copies[id];if(!q?.hp)continue;
   if(e.intent.stripShield){q.shield-=Math.floor(q.shield*e.intent.stripShield);for(const b of q.barriers)b.amount-=Math.floor(b.amount*e.intent.stripShield);}
   const total={raw:0,reduction:0,blocked:0,damage:0};for(const hit of splitEnemyDamage(e)){if(!q.hp||!hit)break;const f=defenseResult(q,hit);let left=f.blocked,t=Math.min(q.shield,left);q.shield-=t;left-=t;for(const b of q.barriers){const used=Math.min(b.amount,left);b.amount-=used;left-=used;}f.damage=Math.min(q.hp,f.damage);q.hp-=f.damage;for(const k of Object.keys(total))total[k]+=f[k];}
   const combined=out[id][e.id]??={raw:0,reduction:0,blocked:0,damage:0,actions:{}};combined.actions[e.actionId]=total;for(const k of Object.keys(total))combined[k]+=total[k];
  }
 }
 return out;
}
function intentView(r,e,i,index){
 if(!i)return null;const a={...e,intent:i};const targets=redirectedTargets(r,a);
 const id=actionKey(e.id,index),done=r.phase==='resolving'&&r.resolution?.order.slice(0,r.resolution.index).some(u=>(u.actionId||actionKey(u.id,u.actionIndex||0))===id);
 return {actionId:id,actionIndex:index,done:!!done,intent:{...i,targets,redirected:targets.join(',')!==i.targets.join(','),sealed:!!e.effects?.seal&&supportIntent(a)},previewDamage:intentDamage(a),healForecast:i.kind==='heal'?enemies(r).map(t=>enemyHealForecast(t,i.healing)):[],intentStatuses:intentStatuses(r,a),intentBuffs:intentBuffs(r,a),intentHits:splitEnemyDamage(a)};
}
function view(r,p){
 const summary=r.players.map(q=>{const {token,inventory,lastChat,_killEnergy,_skill,...x}=q;return {...x,attack:attackPower(q),mods:P.stats(q),fullStats:fullStats(q),resource:CLASSES[q.classId].resource?{...CLASSES[q.classId].resource,value:q[CLASSES[q.classId].resource.key]||0}:null,statuses:[...effectDetails(q),...(q.hp>0&&['combat','resolving'].includes(r.phase)&&q.controlUntil>=r.turn?[{key:'controlProtection',name:'制御耐性',turns:q.controlUntil-r.turn+1,good:true,description:'第'+q.controlUntil+'ターン終了まで気絶・沈黙・麻痺の再付与を受けない。'}]:[]),...(q.hp>0&&r.phase==='resolving'&&r.resolution?.context?.interceptor===q.id?[{key:'intercept',name:'肩代わり',value:Math.round(r.resolution.context.interceptRate*100),turns:1,good:true,description:'味方の直接攻撃ダメージの'+Math.round(r.resolution.context.interceptRate*100)+'%を今ターン肩代わり。複数の肩代わりは最大割合を優先。'}]:[])],speed:speedRange(q),gearSummary:P.equipped(q).map(i=>({id:i.id,name:P.itemName(i),rarity:i.rarity,slot:i.slot,stats:P.effective(i)})),inventory:q.id===p.id?inventory.map(i=>({...i,name:P.itemName(i),effective:P.effective(i),salvage:P.value(i),salvageOre:P.salvageOre(i),nextEffective:i.refine<10?P.effective({...i,refine:i.refine+1}):null})):undefined,availableSkills:skillList(q),knownSkills:R.knownSkills(q),xpNeed:R.xpNeed(q.level),plan:r.plans[q.id]||null,locked:!!r.locked[q.id],choice:r.choices[q.id]||null};});
 const es=r.enemies.map(e=>({...e,overbreakTarget:overbreakTarget(e),actions:[e.intent,...(e.extraIntents||[])].map((i,index)=>intentView(r,e,i,index)).filter(Boolean),intent:e.intent?{...e.intent,targets:redirectedTargets(r,e),redirected:redirectedTargets(r,e).join(',')!==e.intent.targets.join(','),sealed:!!e.effects?.seal&&supportIntent(e)}:null,statuses:effectDetails(e),speedRange:speedRange(e),previewDamage:intentDamage(e),healForecast:e.intent?.kind==='heal'?enemies(r).map(t=>enemyHealForecast(t,e.intent.healing)):[],intentStatuses:intentStatuses(r,e),intentBuffs:intentBuffs(r,e),intentHits:splitEnemyDamage(e),affixDescription:affixDetail(e),affixDetails:AFFIX_ENEMIES.filter(a=>affixLevel(e,a.id)>0).map(a=>({id:a.id,name:a.name,tier:affixLevel(e,a.id),description:affixDetail({affix:a.id,affixTier:affixLevel(e,a.id),boss:e.boss})+(e.effects?.suppress&&['frenzy','regenerate','cursed'].includes(a.id)?'（現在は特性抑制中）':'')}))}));
 const skills=[...new Set([...R.knownSkills(p),CLASSES[p.classId].ultimate,...options(r,p).filter(o=>o.id.startsWith('learn:')||o.id.startsWith('rank:')).map(o=>o.id.split(':')[1])])];const skillPreviews=Object.fromEntries(skills.map(k=>[k,previews(p,r,k)]));const nextPreviews=Object.fromEntries(skills.filter(k=>rankOf(p,k)<SKILL_RANK_MAX&&!COMMON.includes(k)).map(k=>[k,previews({...p,skillRanks:{...p.skillRanks,[k]:rankOf(p,k)+1}},r,k)]));
 const skillMilestones={};for(const k of Object.keys(nextPreviews)){const base=JSON.stringify(skillPreviews[k].map(o=>o.metrics)),rank=rankOf(p,k);if(JSON.stringify(nextPreviews[k].map(o=>o.metrics))!==base)continue;let cost=R.trainCost(rank);let next=null;for(let n=rank+2;n<=SKILL_RANK_MAX;n++){cost+=R.trainCost(n-1);const preview=previews({...p,skillRanks:{...p.skillRanks,[k]:n}},r,k);if(JSON.stringify(preview.map(o=>o.metrics))!==base){next={rank:n,cost};break;}}skillMilestones[k]=next;}
 const targetPreviews=Object.fromEntries(skills.filter(k=>SKILLS[k].effects?.some(o=>o.type==='hit')).map(k=>[k,Object.fromEntries(r.enemies.filter(e=>e.hp>0).map(e=>[e.id,skillTargetPreview(p,e,k,enemies(r).length===1)]))]));
 const incomingByPlayer=incomingForecast(r),incoming=incomingByPlayer[p.id]||{};
 return {id:r.id,host:r.host,me:p.id,practice:r.practice,phase:r.phase,seq:r.seq,deadline:r.deadline,seconds:r.seconds,prepSeconds:r.prepSeconds,stepSeconds:r.stepSeconds,runId:r.runId,disband:{votes:r.players.filter(q=>r.disbandVotes?.[q.id]).map(q=>q.id),required:Math.floor(r.players.length/2)+1},difficulty:r.difficulty,mode:r.mode,limit:r.limit,cleared:r.cleared,bossKills:r.bossKills,floor:r.floor,act:r.act,turn:r.turn,embers:r.embers,emberMax:emberMax(r),map:r.map,path:r.path,node:r.node,enemies:es,players:summary,skillPreviews,nextPreviews,skillMilestones,resolution:r.resolution?{index:r.resolution.index,total:r.resolution.total,active:r.resolution.active,lines:r.resolution.lines}:null,targetPreviews,incoming,incomingByPlayer,initiative:r.initiative,options:options(r,p).map(o=>{const k=o.id.startsWith('learn:')||o.id.startsWith('rank:')?o.id.split(':')[1]:null;if(!k)return o;const preview=o.id.startsWith('rank:')?previews({...p,skillRanks:{...p.skillRanks,[k]:rankOf(p,k)+1}},r,k):previews(p,r,k);return {...o,preview,energyCost:SKILLS[k].cost,cd:SKILLS[k].cd,priority:SKILLS[k].priority||0,ammoCost:SKILLS[k].ammoCost||0,resourceCost:R.resourceForSkill(SKILLS[k])?.cost||0,resourceName:R.resourceForSkill(SKILLS[k])?.name||'',learnCost:0};}),log:r.log,battleLog:r.battleLog,chat:r.chat,seed:r.seed,started:r.started,ended:r.ended,result:r.result};
}
function affixDetail(e){const n=e.affixTier||1;return ({armored:'開始障壁（直接ダメージを吸収） 最大HPの'+6*n+'%',frenzy:'攻撃威力 +'+8*Math.min(5,n)+'%',regenerate:'毎ターン最大HPの'+((e.boss?.4:1.2)*n).toFixed(1)+'%回復',tenacious:'体勢耐性 +'+4*n+'：BREAKに必要な崩し量が増える',cursed:'攻撃でHPダメージ時 出血T'+n+' / 2T'})[e.affix]||'';}

module.exports={player,room,start,rematch,voteDisband,skipWait,relicRoll,view,choose,planning,lock,resolve,enter,makeMap,acquire,hurt,heal,attackPower,alive,enemies,validatePlan,skillList,options,assignIntents,rng,finish,buildAction,grantXp,acquireSkill,trainSkill,dropGear,loot,eventEffects,ensureMap,advance,recompute,initiative,previews,applyStatus,effectDetails,defenseResult,breakValue,attackFormula};
