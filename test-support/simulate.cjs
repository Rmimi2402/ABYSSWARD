'use strict';
const G=require('../engine'),R=require('../public/rules'),P=require('../progression');
const {SKILLS:S,CLASSES:C}=R;
function simulate(seed,classes,{mode='story',difficulty='abyss',stop=0,smart=true,eventBias=false,eliteBias=false}={}){
 const r=G.room('123456',G.player('A',classes[0]),classes.length===1);
 for(const [i,c] of classes.slice(1).entries()){const p=G.player('P'+(i+1),c);p.ready=true;r.players.push(p);}
 G.start(r,{seed,difficulty,mode,seconds:600});let steps=0,turns=0,bossTurns=[],used=new Set(),encounters=new Set(),eventVisits=new Set(),eliteVisits=0,enemyTierSeen=new Set();
 const priority={sentinel:['crush','bulwark','rally','intercept'],duelist:['rend','flurry','execute','riposte'],arcanist:['shatter','nova','storm','hex'],warden:['mend','sanctuary','purge','judgment'],alchemist:['elixir','panacea','bomb','acid'],monk:['iron_palm','shockwave','mountain','breath'],ranger:['needle','volley','mark_shot','piercing_arrow'],spellblade:['flame_wave','frost_edge','mana_blade','ember_slash'],oracle:['moon_bless','foretell','chant','moon_lance'],berserker:['rage_cut','blood_axe','last_fury','warcry'],chrono:['time_cut','delay','accelerate','rewind'],soulweaver:['soul_drain','chain','dark_tide','soul_pact'],prismguard:['pg_taunt','pg_return','pg_guard','pg_cover'],scoreweaver:['sw_chorus','sw_motif','sw_beat','sw_rest'],gunner:['gn_reload','gn_pierce','gn_shot','gn_blast'],binder:['bd_cut','bd_seal','bd_dampen','bd_prison'],pyroclast:['pc_ring','pc_lance','pc_detonate','pc_stoke'],volleyer:['vl_rapid','vl_scatter','vl_focus','vl_draw'],wardweaver:['ww_single','ww_party','ww_patch','ww_fortress'],hexplague:['hx_mark','hx_wave','hx_strike','hx_rot'],voidmage:['vm_bolt','vm_burst','vm_rain','vm_meditate'],lifebinder:['lb_treat','lb_emergency','lb_clean','lb_rest'],bloodguard:['bg_siphon','bg_cover','bg_taunt','bg_bash'],soulreaper:['sr_reap','sr_crack','sr_decay','sr_field']};
 const estimate=()=>r.players.reduce((n,p)=>n+p.hp/p.maxHp,0)/r.players.length;
 function scoreGear(p,i){const st=P.effective(i),healer=R.HEALERS.includes(p.classId);return Object.entries(st).reduce((a,[k,v])=>a+v*( {atk:healer?1:3,hp:1,armor:4,heal:healer?2.2:.1,hot:healer?2.5:.1,shield:['sentinel','wardweaver'].includes(p.classId)?3:1,break:5,energy:1.5,startEnergy:2,crit:1,boss:1,damage:2,speedMin:1.5,speedMax:1,turnHeal:1,afterHeal:1}[k]||1),0);}
 function build(p){
  if(!smart){p.loadout=[];return;}
  const known=R.knownSkills(p),role=p.classId,h=R.HEALERS.includes(role);
  const preferred=priority[role].slice(0,3);if(h){preferred[2]=p.learned.find(k=>S[k].effects.some(o=>o.type==='heal'&&o.target==='party'))||preferred[2];}
  const emergency=h?p.learned.find(k=>S[k].priority===1&&S[k].effects.some(o=>o.type==='heal'&&o.target==='party'))||p.learned.find(k=>S[k].priority===1&&S[k].effects.some(o=>o.type==='heal'&&o.target==='ally')):null;const learned=p.learned.filter(k=>S[k].effects.some(o=>o.type==='hit'&&(o.attackScale??1)>=.85&&o.value>=25||o.type==='hot'&&o.target==='party'));const chosen=[...new Set([...preferred.slice(0,2),...learned,...priority[role],...p.learned])].filter(k=>known.includes(k)&&!R.fixed(k)).slice(0,5);p.loadout=['warden','alchemist','oracle','chrono','prismguard','scoreweaver','gunner','binder','pyroclast','volleyer','wardweaver','hexplague','voidmage','lifebinder','bloodguard','soulreaper'].includes(role)?[...new Set([...priority[role],...(emergency?[emergency]:[]),...learned,...p.learned])].slice(0,5):chosen;
  for(const slot of ['weapon','armor','accessory1','accessory2']){
   const avail=p.inventory.filter(i=>P.slotsFor(i).includes(slot)&&!Object.entries(p.equipment).some(([s,id])=>s!==slot&&id===i.id)).sort((a,b)=>scoreGear(p,b)-scoreGear(p,a));
   if(avail[0]&&p.equipment[slot]!==avail[0].id)G.buildAction(r,p,r.seq,{action:'equip',itemId:avail[0].id,slot});
  }
  for(const i of [...p.inventory])if(!Object.values(p.equipment).includes(i.id))G.buildAction(r,p,r.seq,{action:'salvage',itemId:i.id});
  while(p.talentPoints){const keys=role==='bloodguard'?['vitality','fortitude','resolve','spirit','breaker','efficiency','agility','might','devotion','precision']:role==='soulreaper'?['breaker','vitality','fortitude','efficiency','spirit','might','agility','resolve','precision','devotion']:(h||role==='wardweaver')?['devotion','vitality','spirit','fortitude','efficiency','agility','might','precision','resolve','breaker']:['might','vitality','fortitude','breaker','efficiency','spirit','agility','precision','devotion','resolve'];const k=keys.find(k=>(p.talents[k]||0)<R.MAX_TALENT);if(!k)break;G.buildAction(r,p,r.seq,{action:'talent',key:k});}
  const k=role==='voidmage'?'vm_bolt':role==='bloodguard'?'bg_siphon':role==='soulreaper'?'sr_reap':role==='pyroclast'?'pc_ring':role==='volleyer'?'vl_rapid':role==='wardweaver'?'ww_party':role==='hexplague'?'hx_strike':role==='gunner'?'gn_pierce':role==='scoreweaver'?'sw_chorus':role==='prismguard'?'pg_return':h?priority[role][0]:role==='monk'?'iron_palm':role==='sentinel'?'bulwark':role==='duelist'?'flurry':role==='ranger'?'piercing_arrow':priority[role].find(k=>S[k].effects.some(o=>o.type==='hit'&&(o.attackScale??1)>=.9))||priority[role][0];while(p.insight>=R.trainCost(p.skillRanks[k]||1)&&(p.skillRanks[k]||1)<R.SKILL_RANK_MAX)G.buildAction(r,p,r.seq,{action:'train',key:k});
  for(const i of P.equipped(p).sort((a,b)=>a.refine-b.refine)){if(i.tier>=Math.max(1,Math.ceil(r.floor/4)-1)&&i.refine<(r.floor>=36?5:3)&&p.ore>=R.refineCost(i.refine))G.buildAction(r,p,r.seq,{action:'refineItem',itemId:i.id});}
 }
 while(r.phase!=='result'&&steps++<1500){
  if(r.phase==='prepare'){r.players.forEach(build);G.resolve(r);continue;}
  if(r.phase==='combat'){
   const es=G.enemies(r),ps=G.alive(r);for(const e of es){encounters.add(e.type);for(const v of Object.values(e.effects||{}))if(v.tier&&r.enemies.some(x=>x.id===v.owner))enemyTierSeen.add(v.tier);}for(const p of ps)for(const v of Object.values(p.effects||{}))if(v.tier&&r.enemies.some(e=>e.id===v.owner))enemyTierSeen.add(v.tier);const weaker=[...es].sort((a,b)=>a.hp+a.shield-b.hp-b.shield)[0],danger=Object.fromEntries(ps.map(p=>[p.id,es.reduce((n,e)=>n+[e.intent,...(e.extraIntents||[])].filter(i=>i.targets.includes(p.id)).reduce((a,i)=>a+i.damage*(e.sap?.8:1),0),0)]));
   const statusThreat=q=>Object.entries(q.effects||{}).reduce((n,[key,v])=>n+(R.CONTROL[key]?12:['bleed','poison','burn'].includes(key)?v.tier*2.1: key==='healblock'?v.tier*(q.hp<q.maxHp*.85?2:1):['vulnerable','weaken'].includes(key)?v.tier:0),0);const afflicted=[...ps].sort((a,b)=>statusThreat(b)-statusThreat(a))[0],needy=[...ps].sort((a,b)=>a.energy/a.maxEnergy-b.energy/b.maxEnergy)[0];
   const projected=Object.fromEntries(ps.map(p=>[p.id,Math.max(0,p.hp-(danger[p.id]||0)+(p.shield||0)+(p.barriers||[]).reduce((n,b)=>n+b.amount,0))]));
   const weak=[...ps].sort((a,b)=>projected[a.id]/a.maxHp-projected[b.id]/b.maxHp)[0];let revivalPlanned=false;
   for(const p of ps){
    const access=k=>G.skillList(p).includes(k)&&!R.skillBlock(p,k)&&p.energy>=S[k].cost&&p.hp>R.hpPrice(p,S[k])&&(!R.resourceForSkill(S[k])||(p[R.resourceForSkill(S[k]).key]||0)>=R.resourceForSkill(S[k]).cost)&&!(p.cooldowns[k]>0)&&(!S[k].ultimate||p.charge>=R.ULT_CHARGE);
    let k='strike',target=weaker.id,targets=[];
    if(smart){
     const fallen=r.players.find(q=>q.hp===0);
     if(fallen&&r.embers&&!revivalPlanned&&access('revive')){k='revive';target=fallen.id;revivalPlanned=true;}
     else if(p.classId==='lifebinder'){
      const injured=ps.filter(q=>!(q.classId==='berserker'&&q.bloodLimit&&q.hp>=q.maxHp*.5)).sort((a,b)=>projected[a.id]/a.maxHp-projected[b.id]/b.maxHp);
      const needs=injured.filter(q=>q.hp<q.maxHp*.83||projected[q.id]<q.maxHp*.50),aff=injured.filter(q=>statusThreat(q)>=7).sort((a,b)=>statusThreat(b)-statusThreat(a));
      if(access('u_lifebinder')&&(needs.length>=2||aff.length>=2)){k='u_lifebinder';targets=[...new Set([...aff,...needs])].slice(0,3).map(q=>q.id);}
      else if(aff.length&&access('lb_clean')){k='lb_clean';targets=aff.slice(0,3).map(q=>q.id);}
      else if(needs.length&&needs.some(q=>projected[q.id]<q.maxHp*.43)&&access('lb_emergency')){k='lb_emergency';targets=needs.slice(0,2).map(q=>q.id);}
      else if(needs.some(q=>q.hp<q.maxHp*.90)&&access('lb_treat')){k='lb_treat';targets=needs.filter(q=>q.hp<q.maxHp*.94).slice(0,3).map(q=>q.id);}
      else if(p.energy<65&&access('lb_rest')){k='lb_rest';target=null;}
     }
     else if(R.HEALERS.includes(p.classId)&&access(C[p.classId].ultimate)&&(ps.filter(q=>q.hp<q.maxHp*.78).length>=2||ps.filter(q=>statusThreat(q)>=7).length>=2)){k=C[p.classId].ultimate;target=null;}
     else if(R.HEALERS.includes(p.classId)&&ps.filter(q=>projected[q.id]<q.maxHp*.42&&q.hp<q.maxHp*.88).length>=2&&p.loadout.some(k=>access(k)&&S[k].priority===1&&S[k].effects.some(o=>o.type==='heal'&&o.target==='party'))){k=p.loadout.find(k=>access(k)&&S[k].priority===1&&S[k].effects.some(o=>o.type==='heal'&&o.target==='party'));target=null;}
     else if(R.HEALERS.includes(p.classId)&&projected[weak.id]<weak.maxHp*.22&&weak.hp<weak.maxHp*.85&&p.loadout.some(k=>access(k)&&S[k].priority===1&&S[k].effects.some(o=>o.type==='heal'&&o.target==='ally'&&o.value>=40))){k=p.loadout.find(k=>access(k)&&S[k].priority===1&&S[k].effects.some(o=>o.type==='heal'&&o.target==='ally'&&o.value>=40));target=weak.id;}
     else if(p.classId==='warden'&&statusThreat(afflicted)>=7&&access('purge')){k='purge';target=afflicted.id;}
     else if(p.classId==='alchemist'&&ps.filter(q=>statusThreat(q)>=6).length>=2&&access('panacea')){k='panacea';target=null;}
     else if(p.classId==='alchemist'&&Object.entries(afflicted.effects||{}).some(([key,v])=>(R.CONTROL[key]||['bleed','poison','burn'].includes(key)&&v.tier>=3))&&access('elixir')){k='elixir';target=afflicted.id;}
     else if(p.classId==='warden'&&ps.filter(q=>q.maxHp-q.hp>20&&!q.hots?.length).length>=2&&access('sanctuary')){k='sanctuary';target=null;}
     else if(p.classId==='alchemist'&&ps.filter(q=>q.maxHp-q.hp>20&&!q.hots?.length).length>=2&&access('panacea')){k='panacea';target=null;}
     else if(R.HEALERS.includes(p.classId)&&(weak.hp<weak.maxHp*.80||(ps.length===2&&weak.hp<weak.maxHp&&projected[weak.id]<weak.maxHp*.60))&&access(p.classId==='warden'?'mend':'elixir')){k=p.classId==='warden'?'mend':'elixir';target=weak.id;}
     
     else if(p.classId==='bloodguard'&&access('u_bloodguard')&&p.hp>p.maxHp*.65&&ps.some(q=>q!==p&&danger[q.id]>q.hp*.30)){k='u_bloodguard';target=null;}
     else if(p.classId==='bloodguard'&&access('bg_siphon')&&p.hp>p.maxHp*.65&&ps.some(q=>q!==p&&danger[q.id]>q.hp*.28)&&ps.some(q=>q!==p&&q.hp>q.maxHp*.65)){
      k='bg_siphon';targets=ps.filter(q=>q!==p&&q.hp>q.maxHp*.65).sort((a,b)=>b.hp/b.maxHp-a.hp/a.maxHp).slice(0,2).map(q=>q.id);target=null;}
     else if(p.classId==='bloodguard'&&access('bg_cover')&&p.hp>p.maxHp*.6&&ps.some(q=>q!==p&&danger[q.id]>q.hp*.28)){k='bg_cover';target=null;}
     else if(p.classId==='bloodguard'&&access('bg_taunt')&&weak!==p&&p.hp>p.maxHp*.55&&es.some(e=>e.intent.targets.includes(weak.id)&&e.intent.kind!=='area'&&!e.effects.taunt)){k='bg_taunt';target=es.find(e=>e.intent.targets.includes(weak.id)&&e.intent.kind!=='area'&&!e.effects.taunt).id;}
     else if(p.classId==='voidmage'&&access('u_voidmage')&&p.void>=2&&p.hp>p.maxHp*.30){k='u_voidmage';target=weaker.id;}
     else if(p.classId==='voidmage'&&access('vm_burst')){k='vm_burst';target=weaker.id;}
     else if(p.classId==='voidmage'&&access('vm_meditate')&&(p.energy<40||p.hp<p.maxHp*.32)){k='vm_meditate';target=null;}
     else if(p.classId==='voidmage'&&p.hp>p.maxHp*.3&&access('vm_rain')&&es.length>=3){k='vm_rain';target=null;}
     else if(p.classId==='voidmage'&&p.hp>p.maxHp*.3&&access('vm_bolt')){k='vm_bolt';target=weaker.id;}
     else if(p.classId==='soulreaper'&&access('u_soulreaper')&&p.souls>=2){k='u_soulreaper';target=null;}
     else if(p.classId==='soulreaper'&&access('sr_crack')&&(!weaker.overbroken)){k='sr_crack';target=weaker.id;}
     else if(p.classId==='soulreaper'&&access('sr_decay')&&!weaker.effects.sap){k='sr_decay';target=weaker.id;}
     else if(p.classId==='soulreaper'&&access('sr_reap')){k='sr_reap';target=weaker.id;}
     else if(p.classId==='sentinel'&&access(C[p.classId].ultimate)&&ps.filter(q=>danger[q.id]>20).length>=2){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='sentinel'&&access('bulwark')&&danger[weak.id]>weak.hp*.4&&(weak.barriers||[]).reduce((n,b)=>n+b.amount,0)<20){k='bulwark';target=weak.id;}
     else if(p.classId==='sentinel'&&access('rally')&&ps.filter(q=>danger[q.id]>=20).length>=2){k='rally';target=null;}
     else if(p.classId==='monk'&&p.hp>p.maxHp*.55&&weak!==p&&danger[weak.id]>weak.hp*.40&&access('breath')&&Object.entries(danger).reduce((total,[id,dmg])=>total+(id===p.id?dmg:dmg*.35),0)<p.hp*1.15+30){k='breath';target=null;}
     else if(p.classId==='monk'&&access('mountain')&&ps.filter(q=>danger[q.id]>=18).length>=2&&ps.some(q=>projected[q.id]<q.maxHp*.75)){k='mountain';target=null;}
     else if(p.classId==='gunner'&&access(C[p.classId].ultimate)){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='gunner'&&(p.ammo<1||p.energy<26)&&access('gn_reload')){k='gn_reload';target=null;}
     else if(p.classId==='prismguard'&&access(C[p.classId].ultimate)&&(p.echo>=2||es.some(e=>e.intent.targets.includes(p.id)))){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='prismguard'&&access('pg_taunt')&&p.hp>p.maxHp*.45&&es.some(e=>!e.effects.taunt&&['single','multi'].includes(e.intent.kind)&&e.intent.targets.includes(weak.id)&&weak!==p)){k='pg_taunt';target=es.find(e=>!e.effects.taunt&&['single','multi'].includes(e.intent.kind)&&e.intent.targets.includes(weak.id)).id;}
     else if(p.classId==='prismguard'&&access('pg_guard')&&danger[p.id]>=25&&p.hp<p.maxHp*.7){k='pg_guard';target=null;}
     else if(p.classId==='prismguard'&&access('pg_return')&&p.echo>=2){k='pg_return';target=weaker.id;}
     else if(p.classId==='scoreweaver'&&access(C[p.classId].ultimate)&&ps.length>=3){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='scoreweaver'&&access('sw_chorus')&&ps.filter(q=>q!==p&&!q.effects.score&&q.energy>=18).length>=3){k='sw_chorus';target=null;}
     else if(p.classId==='scoreweaver'&&access('sw_motif')&&ps.some(q=>q!==p&&q.energy>=25&&!q.effects.score&&['gunner','duelist','berserker','ranger','arcanist'].includes(q.classId))){k='sw_motif';target=ps.find(q=>q!==p&&q.energy>=25&&!q.effects.score&&['gunner','duelist','berserker','ranger','arcanist'].includes(q.classId)).id;}
     else if(p.classId==='oracle'&&access(C[p.classId].ultimate)&&ps.filter(q=>q.energy<q.maxEnergy*.75||danger[q.id]>=20).length>=2){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='oracle'&&access('chant')&&ps.filter(q=>q.energy<q.maxEnergy*.55).length>=3){k='chant';target=null;}
     else if(p.classId==='oracle'&&access('moon_bless')&&needy!==p&&needy.energy<needy.maxEnergy*.35){k='moon_bless';target=needy.id;}
     else if(p.classId==='oracle'&&access('foretell')&&ps.filter(q=>danger[q.id]>=22).length>=2&&es.some(e=>!e.effects.sap)){k='foretell';target=null;}
     else if(p.classId==='chrono'&&access(C[p.classId].ultimate)&&ps.filter(q=>q.energy<q.maxEnergy*.7||Object.values(q.cooldowns).some(v=>v>1)).length>=2){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='chrono'&&access('rewind')&&ps.filter(q=>Object.values(q.cooldowns).some(v=>v>1)).length>=2){k='rewind';target=null;}
     else if(p.classId==='chrono'&&access('accelerate')&&ps.some(q=>q!==p&&Object.values(q.cooldowns).some(v=>v>1))){k='accelerate';target=ps.find(q=>q!==p&&Object.values(q.cooldowns).some(v=>v>1)).id;}
     else if(p.classId==='binder'&&access('bd_cut')&&es.some(e=>e.effects?.fortify||e.effects?.power||e.effects?.haste)){k='bd_cut';target=es.find(e=>e.effects?.fortify||e.effects?.power||e.effects?.haste).id;}
     else if(p.classId==='binder'&&access('bd_seal')&&es.some(e=>['barrier','heal','rebuild','purify','buff'].includes(e.intent.kind)&&!e.effects.seal&&!e.breakSkip)){k='bd_seal';target=es.find(e=>['barrier','heal','rebuild','purify','buff'].includes(e.intent.kind)&&!e.effects.seal&&!e.breakSkip).id;}
     else if(p.classId==='binder'&&access('bd_dampen')&&es.some(e=>e.affixes?.some(a=>['frenzy','regenerate','cursed'].includes(a.id))&&!e.effects.suppress)){k='bd_dampen';target=es.find(e=>e.affixes?.some(a=>['frenzy','regenerate','cursed'].includes(a.id))&&!e.effects.suppress).id;}
     else if(p.classId==='pyroclast'&&access(C[p.classId].ultimate)){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='pyroclast'&&access('pc_detonate')){k='pc_detonate';target=null;}
     else if(p.classId==='pyroclast'&&p.energy<35&&access('pc_stoke')){k='pc_stoke';target=null;}
     else if(p.classId==='pyroclast'&&es.length>=2&&access('pc_ring')){k='pc_ring';target=null;}
     else if(p.classId==='pyroclast'&&es.length===1&&access('pc_lance')){k='pc_lance';target=weaker.id;}
     else if(p.classId==='volleyer'&&access(C[p.classId].ultimate)){k=C[p.classId].ultimate;target=weaker.id;}
     else if(p.classId==='volleyer'&&access('vl_focus')){k='vl_focus';target=weaker.id;}
     else if(p.classId==='volleyer'&&p.energy<35&&access('vl_draw')){k='vl_draw';target=null;}
     else if(p.classId==='volleyer'&&es.length>=3&&access('vl_scatter')){k='vl_scatter';target=null;}
     else if(p.classId==='volleyer'&&access('vl_rapid')){k='vl_rapid';target=weaker.id;}
     else if(p.classId==='wardweaver'&&access(C[p.classId].ultimate)&&ps.filter(q=>danger[q.id]>=15).length>=2){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='wardweaver'&&access('ww_fortress')&&ps.filter(q=>danger[q.id]>=30).length>=2){k='ww_fortress';target=null;}
     else if(p.classId==='wardweaver'&&access('ww_party')&&ps.filter(q=>danger[q.id]>=14).length>=2){k='ww_party';target=null;}
     else if(p.classId==='wardweaver'&&access('ww_single')&&danger[weak.id]>=14&&(weak.barriers||[]).reduce((n,b)=>n+b.amount,0)<20){k='ww_single';target=weak.id;}
     else if(p.classId==='wardweaver'&&access('ww_patch')&&danger[weak.id]>=20&&weak.barriers?.length&&(weak.barriers||[]).reduce((n,b)=>n+b.amount,0)<Math.floor(weak.maxHp*.35)){k='ww_patch';target=weak.id;}
     else if(p.classId==='hexplague'&&access(C[p.classId].ultimate)){k=C[p.classId].ultimate;target=null;}
     else if(p.classId==='hexplague'&&access('hx_mark')&&es.some(e=>(e.effects?.healblock?.turns||0)<2&&(e.boss||e.affixes?.some(a=>a.id==='regenerate')))){k='hx_mark';target=es.find(e=>(e.effects?.healblock?.turns||0)<2&&(e.boss||e.affixes?.some(a=>a.id==='regenerate'))).id;}
     else if(p.classId==='hexplague'&&access('hx_wave')&&es.filter(e=>!e.effects?.healblock).length>=2){k='hx_wave';target=null;}
     else if(p.classId==='hexplague'&&access('hx_strike')&&weaker.effects?.healblock){k='hx_strike';target=weaker.id;}
     else if(p.hp>0&&projected[p.id]===0&&p.hp<p.maxHp*.35&&danger[p.id]>0&&access('guard')&&G.defenseResult({...p,shield:0,barriers:[]},danger[p.id]).damage < p.hp+(p.shield||0)+(p.barriers||[]).reduce((n,b)=>n+b.amount,0)+G.previews(p,r,'guard').find(o=>o.type==='shield').metrics.shield){k='guard';target=null;}
     else if(p.energy<28&&access('focus')&&weaker.hp>ps.length*G.attackPower(p)*.6){k=p.loadout.find(k=>access(k)&&S[k].target==='self'&&S[k].effects.some(o=>o.type==='energy'&&o.value>S[k].cost+18))||'focus';target=null;}
     else if(access(C[p.classId].ultimate)&&!R.HEALERS.includes(p.classId)){k=C[p.classId].ultimate;target=S[k].target==='enemy'?weaker.id:null;}
     else{const ks=G.skillList(p).filter(k=>access(k)&&(!S[k].hpCost||p.hp>p.maxHp*.3)&&S[k].effects.some(o=>o.type==='hit')&&k!=='feint').sort((a,b)=>scoreSkill(b)-scoreSkill(a));if(ks[0]){k=ks[0];target=S[k].target==='enemy'?weaker.id:null;}else if(!access('strike')&&access('focus')){k='focus';target=null;}}
    }
    function scoreSkill(k){return S[k].effects.reduce((n,o)=>n+(o.type==='hit'?(G.attackPower(p)*(o.attackScale??1)+o.value+Math.min(o.armorCap||0,Math.floor((P.stat(p,'armor')+(p.relics.includes('iron')?3:0))*(o.armorScale||0)))+(o.echoScale||0)*(p.echo||0)+((weaker.broken?(weaker.overbroken?0:Math.min(o.points||0,Math.max(8,Math.ceil(weaker.maxPoise*.6))-(weaker.overbreak||0)))*.8:Math.min(o.points||0,weaker.maxPoise-weaker.poise)/(['randomHits','targetHits'].includes(o.target)?o.count:1))*(p.classId==='monk'?4:3)))*(o.target==='allEnemies'?es.length:o.target==='randomDistinct'?Math.min(es.length,o.count):['randomHits','targetHits'].includes(o.target)?o.count:1):o.type==='vulnerable'&&!weaker.vulnerable?15:0),0)-S[k].cost*.45;}
    try{G.planning(r,p,r.seq,{skill:k,target,...(S[k].target==='selected'?{targets}: {})});used.add(k);}catch{G.planning(r,p,r.seq,access('strike')?{skill:'strike',target:weaker.id}:{skill:'guard'});}
   }
   const boss=r.node.kind==='boss',t=r.turn;G.resolve(r);turns++;if(boss&&r.phase!=='combat')bossTurns.push([r.floor,t]);continue;
  }
  if(r.phase==='reward'&&r.node.kind==='elite')eliteVisits++;
  for(const p of r.players){
   const opts=G.options(r,p);let choice=opts[0]?.id;
   if(r.phase==='route'){let k=(eliteBias&&r.floor%4===2?['elite','event','battle','cache','academy','merchant','boss']:eventBias&&r.floor%4===2?['event','cache','academy','merchant','battle','elite','boss']:['camp','forge','cache','academy','merchant','event','battle','elite','boss']).find(k=>opts.some(o=>o.kind===k));choice=opts.find(o=>o.kind===k)?.id;}
   if(r.phase==='checkpoint')choice=stop&&r.floor>=stop?'retreat':'continue';
   if(r.phase==='reward'){choice=p.hp/p.maxHp<.75?'heal':opts.find(o=>o.id.startsWith('learn:'))?.id||opts.find(o=>R.RELICS[o.id])?.id||opts.find(o=>o.id==='gear')?.id||opts[0].id;}
   if(r.phase==='camp')choice=p.wounds&&p.hp>p.maxHp*.6?'repair':'rest';
   if(r.phase==='forge')choice=p.ore>=3?'armor':'ore';
   if(r.phase==='cache')choice=p.hp/p.maxHp<.75?'heal':'gear';
   if(r.phase==='merchant')choice='skip';
   if(r.phase==='academy')choice=p.hp/p.maxHp<.7?'heal':opts.find(o=>o.id.startsWith('learn:'))?.id||'talent';
   if(r.phase==='event'){eventVisits.add(r.node.event);const affordable=opts.filter(o=>(o.cost||0)<=p.shards&&(o.oreCost||0)<=p.ore&&(o.insightCost||0)<=p.insight&&!o.requiresRefinable);choice=(eventBias&&p.hp>p.maxHp*.75?affordable.find(o=>o.actions?.some(a=>['talent','atk','hp','gear','learn','relic','insight','ore','randomOutcome','chance'].includes(a.type))):null)?.id||affordable.find(o=>!o.cost&&!o.oreCost&&!o.insightCost&&['rest','pass','heal','repair','leave'].includes(o.id))?.id||affordable.at(-1)?.id;}
   r.choices[p.id]=choice;
  }
  G.resolve(r);
 }
 return {encounters:[...encounters],events:[...eventVisits],eliteVisits,enemyTierSeen:[...enemyTierSeen].sort(),win:r.result?.win,floor:r.floor,reason:r.result?.reason,turns,bossTurns,downs:r.players.reduce((n,p)=>n+p.stats.downs,0),used:[...used],players:r.players.map(p=>({class:p.classId,hp:p.hp,max:p.maxHp,lv:p.level,atk:G.attackPower(p),dmg:p.stats.damage,heal:p.stats.healing}))};
}
module.exports={simulate};if(require.main===module){for(const c of [['sentinel','duelist','arcanist','warden'],['sentinel','duelist','arcanist','warden','ranger','alchemist'],['monk','warden']])for(const smart of [true,false])console.log(JSON.stringify(simulate(42,c,{smart,mode:'story'})));}
