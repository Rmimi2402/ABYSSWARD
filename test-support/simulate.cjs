'use strict';
const G=require('../engine'),R=require('../public/rules'),P=require('../progression');
const {SKILLS:S,CLASSES:C}=R;
function simulate(seed,classes,{mode='story',difficulty='abyss',stop=0,smart=true}={}){
 const r=G.room('123456',G.player('A',classes[0]),classes.length===1);
 for(const [i,c] of classes.slice(1).entries()){const p=G.player('P'+(i+1),c);p.ready=true;r.players.push(p);}
 G.start(r,{seed,difficulty,mode,seconds:600});let steps=0,turns=0,bossTurns=[],used=new Set();
 const priority={sentinel:['crush','bulwark','rally','intercept'],duelist:['rend','flurry','execute','riposte'],arcanist:['shatter','nova','storm','hex'],warden:['mend','sanctuary','purge','judgment'],alchemist:['elixir','panacea','bomb','acid'],monk:['iron_palm','shockwave','mountain','breath'],ranger:['needle','volley','mark_shot','piercing_arrow'],spellblade:['flame_wave','frost_edge','mana_blade','ember_slash'],oracle:['moon_bless','foretell','chant','moon_lance'],berserker:['rage_cut','blood_axe','last_fury','warcry'],chrono:['time_cut','delay','accelerate','rewind'],soulweaver:['soul_drain','chain','dark_tide','soul_pact']};
 const estimate=()=>r.players.reduce((n,p)=>n+p.hp/p.maxHp,0)/r.players.length;
 function scoreGear(p,i){const st=P.effective(i),healer=R.HEALERS.includes(p.classId);return Object.entries(st).reduce((a,[k,v])=>a+v*( {atk:healer?1:3,hp:1,armor:4,heal:healer?2.2:.1,hot:healer?2.5:.1,shield:p.classId==='sentinel'?3:1,break:5,energy:1.5,startEnergy:2,crit:1,boss:1,damage:2,speedMin:1.5,speedMax:1,turnHeal:1,afterHeal:1}[k]||1),0);}
 function build(p){
  if(!smart){p.loadout=['strike'];return;}
  const known=R.knownSkills(p),role=p.classId,h=R.HEALERS.includes(role);
  const preferred=priority[role].slice(0,3);if(h){preferred[2]=p.learned.find(k=>S[k].effects.some(o=>o.type==='heal'&&o.target==='party'))||preferred[2];}
  const ult=C[role].ultimate;const other=p.level>=4&&r.floor%4===0?ult:h?'revive':preferred[2];
  const chosen=[...new Set(['strike','focus',...preferred.slice(0,2),other])].filter(k=>known.includes(k));for(const k of priority[role])if(chosen.length<5&&!chosen.includes(k))chosen.push(k);p.loadout=chosen;
  for(const slot of ['weapon','armor','accessory1','accessory2']){
   const avail=p.inventory.filter(i=>P.slotsFor(i).includes(slot)&&!Object.entries(p.equipment).some(([s,id])=>s!==slot&&id===i.id)).sort((a,b)=>scoreGear(p,b)-scoreGear(p,a));
   if(avail[0]&&p.equipment[slot]!==avail[0].id)G.buildAction(r,p,r.seq,{action:'equip',itemId:avail[0].id,slot});
  }
  for(const i of [...p.inventory])if(!Object.values(p.equipment).includes(i.id))G.buildAction(r,p,r.seq,{action:'salvage',itemId:i.id});
  while(p.talentPoints){const keys=h?['devotion','vitality','spirit','fortitude','agility','might','precision']:['might','vitality','fortitude','spirit','agility','precision','devotion'];const k=keys.find(k=>(p.talents[k]||0)<R.MAX_TALENT);if(!k)break;G.buildAction(r,p,r.seq,{action:'talent',key:k});}
  const k=priority[role][0];while(p.shards>=R.trainCost(p.skillRanks[k]||1)&&(p.skillRanks[k]||1)<R.SKILL_RANK_MAX)G.buildAction(r,p,r.seq,{action:'train',key:k});
 }
 while(r.phase!=='result'&&steps++<1500){
  if(r.phase==='prepare'){r.players.forEach(build);G.resolve(r);continue;}
  if(r.phase==='combat'){
   const es=G.enemies(r),ps=G.alive(r),weaker=[...es].sort((a,b)=>a.hp+a.shield-b.hp-b.shield)[0],danger=Object.fromEntries(ps.map(p=>[p.id,es.filter(e=>e.intent.targets.includes(p.id)).reduce((n,e)=>n+e.intent.damage*(e.sap?.8:1),0)]));
   const projected=Object.fromEntries(ps.map(p=>[p.id,Math.max(0,p.hp-(danger[p.id]||0)+(p.shield||0)+(p.barriers||[]).reduce((n,b)=>n+b.amount,0))]));
   const weak=[...ps].sort((a,b)=>projected[a.id]/a.maxHp-projected[b.id]/b.maxHp)[0];
   for(const p of ps){
    const access=k=>p.loadout.includes(k)&&p.energy>=S[k].cost&&!(p.cooldowns[k]>0)&&(!S[k].ultimate||p.charge>=R.ULT_CHARGE);
    let k='strike',target=weaker.id;
    if(smart){
     const fallen=r.players.find(q=>q.hp===0);
     if(fallen&&r.embers&&access('revive')){k='revive';target=fallen.id;}
     else if(p.classId==='warden'&&ps.filter(q=>q.maxHp-q.hp>20&&!q.hots?.length).length>=2&&access('sanctuary')){k='sanctuary';target=null;}
     else if(p.classId==='alchemist'&&ps.filter(q=>q.maxHp-q.hp>20&&!q.hots?.length).length>=2&&access('panacea')){k='panacea';target=null;}
     else if(R.HEALERS.includes(p.classId)&&weak.hp<weak.maxHp*.80&&access(p.classId==='warden'?'mend':'elixir')){k=p.classId==='warden'?'mend':'elixir';target=weak.id;}
     else if(R.HEALERS.includes(p.classId)&&p.loadout.some(k=>S[k].ultimate&&access(k))&&ps.filter(q=>q.hp<q.maxHp*.7).length>=2){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='sentinel'&&access('bulwark')&&danger[weak.id]>weak.hp*.4&&(weak.barriers||[]).reduce((n,b)=>n+b.amount,0)<20){k='bulwark';target=weak.id;}
     else if(p.classId==='sentinel'&&access('rally')&&ps.filter(q=>danger[q.id]>=20).length>=2){k='rally';target=null;}
     else if(p.energy<28&&access('focus')&&weaker.hp>ps.length*G.attackPower(p)*.6){k='focus';target=null;}
     else if(access(C[p.classId].ultimate)&&!R.HEALERS.includes(p.classId)){k=C[p.classId].ultimate;target=S[k].target==='enemy'?weaker.id:null;}
     else{const ks=p.loadout.filter(k=>access(k)&&S[k].effects.some(o=>o.type==='hit')&&k!=='strike').sort((a,b)=>scoreSkill(b)-scoreSkill(a));if(ks[0]){k=ks[0];target=S[k].target==='enemy'?weaker.id:null;}else if(!access('strike')&&access('focus')){k='focus';target=null;}}
    }
    function scoreSkill(k){return S[k].effects.reduce((n,o)=>n+(o.type==='hit'?(G.attackPower(p)+o.value+((weaker.broken?0:o.points||0)*3))*(o.target==='allEnemies'?es.length:1):o.type==='vulnerable'&&!weaker.vulnerable?15:0),0)-S[k].cost*.45;}
    try{G.planning(r,p,r.seq,{skill:k,target});used.add(k);}catch{if(access('strike'))G.planning(r,p,r.seq,{skill:'strike',target:weaker.id});}
   }
   const boss=r.node.kind==='boss',t=r.turn;G.resolve(r);turns++;if(boss&&r.phase!=='combat')bossTurns.push([r.floor,t]);continue;
  }
  for(const p of r.players){
   const opts=G.options(r,p);let choice=opts[0]?.id;
   if(r.phase==='route'){let k=['camp','forge','cache','academy','merchant','event','battle','elite','boss'].find(k=>opts.some(o=>o.kind===k));choice=opts.find(o=>o.kind===k)?.id;}
   if(r.phase==='checkpoint')choice=stop&&r.floor>=stop?'retreat':'continue';
   if(r.phase==='reward'){choice=p.hp/p.maxHp<.75?'heal':opts.find(o=>o.id.startsWith('learn:'))?.id||opts.find(o=>R.RELICS[o.id])?.id||opts.find(o=>o.id==='gear')?.id||opts[0].id;}
   if(r.phase==='camp')choice=p.wounds&&p.hp>p.maxHp*.6?'repair':'rest';
   if(r.phase==='forge')choice=p.shards>=3?'armor':'repair';
   if(r.phase==='cache')choice=p.hp/p.maxHp<.75?'heal':'gear';
   if(r.phase==='merchant')choice='skip';
   if(r.phase==='academy')choice=p.hp/p.maxHp<.7?'heal':opts.find(o=>o.id.startsWith('learn:'))?.id||'talent';
   if(r.phase==='event')choice=opts.find(o=>!o.cost&&['rest','pass','heal','repair','leave'].includes(o.id))?.id||opts.at(-1).id;
   r.choices[p.id]=choice;
  }
  G.resolve(r);
 }
 return {win:r.result?.win,floor:r.floor,reason:r.result?.reason,turns,bossTurns,downs:r.players.reduce((n,p)=>n+p.stats.downs,0),used:[...used],players:r.players.map(p=>({class:p.classId,hp:p.hp,max:p.maxHp,lv:p.level,atk:G.attackPower(p),dmg:p.stats.damage,heal:p.stats.healing}))};
}
module.exports={simulate};if(require.main===module){for(const c of [['sentinel','duelist','arcanist','warden'],['sentinel','duelist','arcanist','warden','ranger','alchemist'],['monk','warden']])for(const smart of [true,false])console.log(JSON.stringify(simulate(42,c,{smart,mode:'story'})));}
