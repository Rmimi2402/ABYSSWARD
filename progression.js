'use strict';
const R=require('./public/rules');
const SCALE_KEYS=new Set(['atk','hp','armor','shield','afterHeal','turnHeal','lifesteal','lowAtk','highCost','startShield']);
const FIXED_KEYS=new Set(['regen','break','energy','startEnergy','startCharge','lifesteal','turnHeal','afterHeal','shards','bleedGuard','paidRefund']);
const add=(out,stats,mult=1)=>{for(const [k,v] of Object.entries(stats||{}))out[k]=(out[k]||0)+v*mult;return out;};
// All positive attributes can grow via refinement; rare discrete bonuses use slower milestones.
// Generation scaling is intentionally unchanged; these rules apply only to refinement.
const MILESTONE_3=new Set(['regen','break','paidRefund','startCharge','lifesteal','turnHeal','afterHeal','shards']);
const MILESTONE_2=new Set(['energy','startEnergy','crit','directResist','pierce','bleedGuard']);
function effective(item){
 const result={...item.stats},rank=item.refine||0;
 for(const [k,v] of Object.entries(item.stats)){
  if(v<=0)continue;
  if(MILESTONE_3.has(k))result[k]=v+Math.floor(rank/3);
  else if(MILESTONE_2.has(k))result[k]=v+Math.floor(rank/2)*Math.max(1,Math.floor(v*.10));
  else result[k]=v+rank*Math.max(1,Math.ceil(v*.11));
 }
 return result;
}
function equipped(p){return Object.values(p.equipment||{}).filter(Boolean).map(id=>p.inventory.find(x=>x.id===id)).filter(Boolean);}
function stats(p){
 const out={};add(out,R.CLASSES[p.classId].passiveStats);
 for(const k of new Set(p.relics||[]))for(const [key,v] of Object.entries(R.RELICS[k]?.stats||{}))add(out,{[key]:R.relicValue(p,k,v)});
 for(const item of equipped(p))add(out,effective(item));
 for(const [k,rank] of Object.entries(p.talents||{})){
  const t=R.TALENTS[k];if(!t)continue;add(out,t.each,rank);if(t.two)add(out,t.two,Math.floor(rank/2));if(t.step)add(out,t.step,Math.floor(rank/3));if(t.six)add(out,t.six,Math.floor(rank/6));
 }
 return out;
}
function stat(p,k){return stats(p)[k]||0;}
function itemName(item){const t=R.GEAR[item.template],r=R.RARITIES[item.rarity];return (item.refine?'+'+item.refine+' ':'')+r.name+'・'+t.name;}
function statText(s){return Object.entries(s).map(([k,v])=>R.STAT_LABELS[k]+' +'+v).join(' / ');}
function generate(r,rng,{min=0,boost=0,slot=null}={}){
 const pool=Object.values(R.GEAR).filter(x=>!slot||x.slot===slot),t=pool[Math.floor(rng(r)*pool.length)];
 const tier=Math.max(1,Math.ceil(r.floor/4)+(rng(r)<.13?1:0)),roll=rng(r)+Math.min(.04,Math.max(0,(tier-1)*.003))+boost;
 const rank=Math.min(4,Math.max(min,roll>=.997?4:roll>=.96?3:roll>=.82?2:roll>=.45?1:0));
 const rarity=R.RARITIES[rank],out={},affixes=[];
 const scale=(k,v)=>FIXED_KEYS.has(k)?v:Math.max(1,Math.round(v*rarity.mult*(SCALE_KEYS.has(k)?1+.34*(tier-1):1+.055*(tier-1))*(.88+rng(r)*.24)));
 for(const [k,v] of Object.entries(t.stats))out[k]=scale(k,v);
 const available=[...R.AFFIXES];for(let i=0;i<rarity.affixes;i++){
  const affix=available.splice(Math.floor(rng(r)*available.length),1)[0];affixes.push(affix.name);
  for(const [k,v]of Object.entries(affix.stats))out[k]=(out[k]||0)+scale(k,v);
 }
 return {id:'g'+(++r.gearSeq),template:t.id,slot:t.slot,tier,rarity:rank,stats:out,affixes,refine:0,refinePaid:0};
}
function slotsFor(item){return item.slot==='accessory'?['accessory1','accessory2']:[item.slot];}
function value(item){return 1+item.rarity+Math.floor(item.tier/4);}
function salvageOre(item){return 1+(item.refinePaid||0);}
module.exports={effective,equipped,stats,stat,itemName,statText,generate,slotsFor,value,salvageOre};
