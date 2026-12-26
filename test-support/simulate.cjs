'use strict';
const G=require('../engine'),R=require('../public/rules'),P=require('../progression');
const {SKILLS:S,CLASSES:C}=R;
function simulate(seed,classes,{mode='story',difficulty='abyss',stop=0,smart=true}={}){
 const r=G.room('123456',G.player('A',classes[0]),classes.length===1);
 for(const [i,c] of classes.slice(1).entries()){const p=G.player('P'+(i+1),c);p.ready=true;r.players.push(p);}
 G.start(r,{seed,difficulty,mode,seconds:600});let steps=0,turns=0,bossTurns=[],used=new Set();
 const priority={sentinel:['crush','bulwark','rally','intercept'],duelist:['rend','flurry','execute','riposte'],arcanist:['shatter','nova','storm','hex'],warden:['mend','sanctuary','purge','judgment'],alchemist:['elixir','panacea','bomb','acid'],monk:['iron_palm','shockwave','mountain','breath'],ranger:['needle','volley','mark_shot','piercing_arrow'],spellblade:['flame_wave','frost_edge','mana_blade','ember_slash'],oracle:['moon_bless','foretell','chant','moon_lance'],berserker:['rage_cut','blood_axe','last_fury','warcry'],chrono:['time_cut','delay','accelerate','rewind'],soulweaver:['soul_drain','chain','dark_tide','soul_pact'],prismguard:['pg_taunt','pg_return','pg_guard','pg_cover'],scoreweaver:['sw_chorus','sw_motif','sw_beat','sw_rest'],gunner:['gn_reload','gn_pierce','gn_shot','gn_blast'],binder:['bd_cut','bd_seal','bd_dampen','bd_prison']};
 const estimate=()=>r.players.reduce((n,p)=>n+p.hp/p.maxHp,0)/r.players.length;
 function scoreGear(p,i){const st=P.effective(i),healer=R.HEALERS.includes(p.classId);return Object.entries(st).reduce((a,[k,v])=>a+v*( {atk:healer?1:3,hp:1,armor:4,heal:healer?2.2:.1,hot:healer?2.5:.1,shield:p.classId==='sentinel'?3:1,break:5,energy:1.5,startEnergy:2,crit:1,boss:1,damage:2,speedMin:1.5,speedMax:1,turnHeal:1,afterHeal:1}[k]||1),0);}
 function build(p){
  if(!smart){p.loadout=[];return;}
  const known=R.knownSkills(p),role=p.classId,h=R.HEALERS.includes(role);
  const preferred=priority[role].slice(0,3);if(h){preferred[2]=p.learned.find(k=>S[k].effects.some(o=>o.type==='heal'&&o.target==='party'))||preferred[2];}
  const learned=p.learned.filter(k=>S[k].effects.some(o=>o.type==='hit'&&(o.attackScale??1)>=.85&&o.value>=25||o.type==='hot'&&o.target==='party'));const chosen=[...new Set([...preferred.slice(0,2),...learned,...priority[role],...p.learned])].filter(k=>known.includes(k)&&!R.fixed(k)).slice(0,5);p.loadout=['prismguard','scoreweaver','gunner','binder'].includes(role)?[...new Set([...priority[role],...learned,...p.learned])].slice(0,5):chosen;
  for(const slot of ['weapon','armor','accessory1','accessory2']){
   const avail=p.inventory.filter(i=>P.slotsFor(i).includes(slot)&&!Object.entries(p.equipment).some(([s,id])=>s!==slot&&id===i.id)).sort((a,b)=>scoreGear(p,b)-scoreGear(p,a));
   if(avail[0]&&p.equipment[slot]!==avail[0].id)G.buildAction(r,p,r.seq,{action:'equip',itemId:avail[0].id,slot});
  }
  for(const i of [...p.inventory])if(!Object.values(p.equipment).includes(i.id))G.buildAction(r,p,r.seq,{action:'salvage',itemId:i.id});
  while(p.talentPoints){const keys=h?['devotion','vitality','spirit','fortitude','agility','might','precision']:['might','vitality','fortitude','spirit','agility','precision','devotion'];const k=keys.find(k=>(p.talents[k]||0)<R.MAX_TALENT);if(!k)break;G.buildAction(r,p,r.seq,{action:'talent',key:k});}
  const k=role==='gunner'?'gn_pierce':role==='scoreweaver'?'sw_chorus':role==='prismguard'?'pg_return':h?priority[role][0]:role==='monk'?'iron_palm':role==='sentinel'?'bulwark':role==='duelist'?'flurry':role==='ranger'?'piercing_arrow':priority[role].find(k=>S[k].effects.some(o=>o.type==='hit'&&(o.attackScale??1)>=.9))||priority[role][0];while(p.insight>=R.trainCost(p.skillRanks[k]||1)&&(p.skillRanks[k]||1)<R.SKILL_RANK_MAX)G.buildAction(r,p,r.seq,{action:'train',key:k});
  for(const i of P.equipped(p).sort((a,b)=>a.refine-b.refine)){if(i.tier>=Math.max(1,Math.ceil(r.floor/4)-1)&&i.refine<3&&p.ore>=R.refineCost(i.refine))G.buildAction(r,p,r.seq,{action:'refineItem',itemId:i.id});}
 }
 while(r.phase!=='result'&&steps++<1500){
  if(r.phase==='prepare'){r.players.forEach(build);G.resolve(r);continue;}
  if(r.phase==='combat'){
   const es=G.enemies(r),ps=G.alive(r),weaker=[...es].sort((a,b)=>a.hp+a.shield-b.hp-b.shield)[0],danger=Object.fromEntries(ps.map(p=>[p.id,es.filter(e=>e.intent.targets.includes(p.id)).reduce((n,e)=>n+e.intent.damage*(e.sap?.8:1),0)]));
   const projected=Object.fromEntries(ps.map(p=>[p.id,Math.max(0,p.hp-(danger[p.id]||0)+(p.shield||0)+(p.barriers||[]).reduce((n,b)=>n+b.amount,0))]));
   const weak=[...ps].sort((a,b)=>projected[a.id]/a.maxHp-projected[b.id]/b.maxHp)[0];
   for(const p of ps){
    const access=k=>G.skillList(p).includes(k)&&p.energy>=S[k].cost&&(p.ammo||0)>=(S[k].ammoCost||0)&&!(p.cooldowns[k]>0)&&(!S[k].ultimate||p.charge>=R.ULT_CHARGE);
    let k='strike',target=weaker.id;
    if(smart){
     const fallen=r.players.find(q=>q.hp===0);
     if(fallen&&r.embers&&access('revive')){k='revive';target=fallen.id;}
     else if(R.HEALERS.includes(p.classId)&&access(C[p.classId].ultimate)&&ps.filter(q=>q.hp<q.maxHp*.78).length>=2){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='warden'&&ps.filter(q=>q.maxHp-q.hp>20&&!q.hots?.length).length>=2&&access('sanctuary')){k='sanctuary';target=null;}
     else if(p.classId==='alchemist'&&ps.filter(q=>q.maxHp-q.hp>20&&!q.hots?.length).length>=2&&access('panacea')){k='panacea';target=null;}
     else if(R.HEALERS.includes(p.classId)&&weak.hp<weak.maxHp*.80&&access(p.classId==='warden'?'mend':'elixir')){k=p.classId==='warden'?'mend':'elixir';target=weak.id;}
     
     else if(p.classId==='sentinel'&&access(C[p.classId].ultimate)&&ps.filter(q=>danger[q.id]>20).length>=2){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='sentinel'&&access('bulwark')&&danger[weak.id]>weak.hp*.4&&(weak.barriers||[]).reduce((n,b)=>n+b.amount,0)<20){k='bulwark';target=weak.id;}
     else if(p.classId==='sentinel'&&access('rally')&&ps.filter(q=>danger[q.id]>=20).length>=2){k='rally';target=null;}
     else if(p.classId==='gunner'&&access(C[p.classId].ultimate)){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='gunner'&&(p.ammo<1||p.energy<26)&&access('gn_reload')){k='gn_reload';target=null;}
     else if(p.classId==='prismguard'&&access(C[p.classId].ultimate)&&(p.echo>=2||es.some(e=>e.intent.targets.includes(p.id)))){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='prismguard'&&access('pg_taunt')&&p.hp>p.maxHp*.45&&es.some(e=>!e.effects.taunt&&['single','multi'].includes(e.intent.kind)&&e.intent.targets.includes(weak.id)&&weak!==p)){k='pg_taunt';target=es.find(e=>!e.effects.taunt&&['single','multi'].includes(e.intent.kind)&&e.intent.targets.includes(weak.id)).id;}
     else if(p.classId==='prismguard'&&access('pg_guard')&&danger[p.id]>=25&&p.hp<p.maxHp*.7){k='pg_guard';target=null;}
     else if(p.classId==='prismguard'&&access('pg_return')&&p.echo>=2){k='pg_return';target=weaker.id;}
     else if(p.classId==='scoreweaver'&&access(C[p.classId].ultimate)&&ps.length>=3){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='scoreweaver'&&access('sw_chorus')&&ps.filter(q=>q!==p&&!q.effects.score&&q.energy>=18).length>=3){k='sw_chorus';target=null;}
     else if(p.classId==='scoreweaver'&&access('sw_motif')&&ps.some(q=>q!==p&&q.energy>=25&&!q.effects.score&&['gunner','duelist','berserker','ranger','arcanist'].includes(q.classId))){k='sw_motif';target=ps.find(q=>q!==p&&q.energy>=25&&!q.effects.score&&['gunner','duelist','berserker','ranger','arcanist'].includes(q.classId)).id;}
     else if(p.classId==='binder'&&access('bd_seal')&&es.some(e=>['barrier','heal','rebuild','purify'].includes(e.intent.kind)&&!e.effects.seal&&!e.breakSkip)){k='bd_seal';target=es.find(e=>['barrier','heal','rebuild','purify'].includes(e.intent.kind)&&!e.effects.seal&&!e.breakSkip).id;}
     else if(p.classId==='binder'&&access('bd_dampen')&&es.some(e=>e.affixes?.some(a=>['frenzy','regenerate','cursed'].includes(a.id))&&!e.effects.suppress)){k='bd_dampen';target=es.find(e=>e.affixes?.some(a=>['frenzy','regenerate','cursed'].includes(a.id))&&!e.effects.suppress).id;}
     else if(p.energy<28&&access('focus')&&weaker.hp>ps.length*G.attackPower(p)*.6){k=p.loadout.find(k=>access(k)&&S[k].target==='self'&&S[k].effects.some(o=>o.type==='energy'&&o.value>S[k].cost+18))||'focus';target=null;}
     else if(access(C[p.classId].ultimate)&&!R.HEALERS.includes(p.classId)){k=C[p.classId].ultimate;target=S[k].target==='enemy'?weaker.id:null;}
     else{const ks=G.skillList(p).filter(k=>access(k)&&S[k].effects.some(o=>o.type==='hit')&&k!=='feint').sort((a,b)=>scoreSkill(b)-scoreSkill(a));if(ks[0]){k=ks[0];target=S[k].target==='enemy'?weaker.id:null;}else if(!access('strike')&&access('focus')){k='focus';target=null;}}
    }
    function scoreSkill(k){return S[k].effects.reduce((n,o)=>n+(o.type==='hit'?(G.attackPower(p)*(o.attackScale??1)+o.value+(o.echoScale||0)*(p.echo||0)+((weaker.broken?0:Math.min(o.points||0,weaker.maxPoise-weaker.poise)/(o.target==='randomHits'?o.count:1))*(p.classId==='monk'?4:3)))*(o.target==='allEnemies'?es.length:o.target==='randomDistinct'?Math.min(es.length,o.count):o.target==='randomHits'?o.count:1):o.type==='vulnerable'&&!weaker.vulnerable?15:0),0)-S[k].cost*.45;}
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
   if(r.phase==='forge')choice=p.ore>=3?'armor':'ore';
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
