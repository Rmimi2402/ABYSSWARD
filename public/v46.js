'use strict';
((root,factory)=>{if(typeof module==='object'&&module.exports)module.exports=factory;else root.ExpandAbyssward46=factory;})(globalThis,R=>{
 const S={...R.SKILLS},T={...R.TALENTS};
 const magicOwners=new Set(['arcanist','warden','spellblade','oracle','soulweaver','chrono','scoreweaver','binder','pyroclast','wardweaver','hexplague','prismguard']);
 const nonMagic=new Set(['l_focus','sw_rest','pg_taunt','pg_anchor','pg_brace','pg_riposte','pc_stoke','pc_furnace','ww_reserve']);
 const late={
  nova:6,execute:6,last_fury:7,flame_wave:5,v3_monk_0:7,gn_charge:8,pc_supernova:8,vl_overdraw:10,pg_return:5,pg_lance:5,ww_layer:0,v3_warden_2:0,v3_alchemist_2:0,hx_fester:5
 };
 const owners=Object.fromEntries(Object.entries(R.CLASSES).flatMap(([id,c])=>[...c.skills,c.ultimate].map(k=>[k,id])));
 for(const [k,s] of Object.entries(S)){
  const magic=k==='revive'||magicOwners.has(s.owner||owners[k])&&!nonMagic.has(k);
  const attack=s.effects.some(o=>o.type==='hit')||k==='gn_flare';
  S[k]={...s,magic,attack};
  if(Object.hasOwn(late,k)){const bonus=late[k];S[k]={...S[k],priority:-1,effects:s.effects.map(o=>o.type==='hit'?{...o,value:o.value+bonus}:o),description:s.description+' 最遅発動（ダイスに関係なく通常行動の後）。'};}
 }
 // Two specialized paths for breaker and energy-focused builds. Keep all point refunds compatible.
 T.spirit={...T.spirit,description:'3段階ごと最大E+5、6段階ごと開始E+4。',six:{startEnergy:4}};
 T.devotion={...T.devotion,description:'1段階ごと即時・持続与回復+3%、盾+2。',each:{heal:3,hot:3,shield:2}};
 T.breaker={name:'粉砕',description:'2段階ごと崩し+1、3段階ごとBREAK特効+3%。',each:{},two:{break:1},step:{breakDamage:3}};
 T.efficiency={name:'節律',description:'2段階ごと最大E+2、3段階ごと高消費行動E返却+1。',each:{},two:{energy:2},step:{paidRefund:1}};
 T.resolve={name:'不屈',description:'1段階ごと継続ダメージ軽減+1、3段階ごと直接被ダメ軽減+1%。',each:{bleedGuard:1},step:{directResist:1}};
 // Fixed move-specific priorities, roughly one fast/slow move per enemy where possible.
 // Fast attacks are lighter or setup; slow attacks are telegraphed finishers.
 const ENEMY_FAST=['影爪','宵蝕の詠唱','晶鎧の硬化','虚空の咬撃','葬鐘二重斬','忘却の霧','ノクタリスの覚醒','喰霧','毒棘','逆光浄化','鏡刃','灰の咆哮','反響障壁','翅刃','刻命の針','漆黒の陣','蛇王の脱皮','糸雨','黒鐘の障壁','霜冠の氷鎧','喰魂の飢え','刻律超過','虚空の鱗','灯王の戴冠','魔力吸収','構造補強','浄化の紋章','鉤爪','星核再編','鏡面洗浄','戦鼓の号令','裂傷の牙','腐霧の烙印','反照浄化','空蝕の羽','鉄戒','凶星の号令','異物の排除','不動の晶殻','無影歩','灰冠の戴冠','脱皮','聖骸の加護','鳴動加速','晶鱗硬化','虚命洗浄','天球回転','暴潮','王冠の再誕','終淵・戦律強化'];
 const ENEMY_LATE=['骨砕き','連なる裂傷','宵蝕波','晶槍','死神の一閃','虚空の息吹','鉄葬の重撃','断罪の槌','忘却の命糸','虚無の宣告','終焉の光','冥霧の封脈','地面粉砕','尾撃','歪められた光','鏡刃三連','火牙の裂傷','刻槍連撃','夜翅粉','命喰いの呪針','鉄槌','黒鎧の四連','呑み込み','操糸の締縛','三重葬鐘','終葬の波','絶氷の刑','白夜の氷雨','喰魂嵐','生者の残響','時刻断罪','時の終端','天壊竜炎','星界崩落','世界の終端','永劫の終焉','魔力の徴発','石化障壁','無言の断罪','盾蝕三連','魔力崩壊','鏡砕き','戦槌','鉄鋸三連','死雫の雨','鏡面障壁','追撃の翼','断罪槌','凶星四断','禁忌の縫合','晶拳連撃','暗殺四連','灰冠崩壊','戴冠の処刑','鋼糸三重','繭后の毒針','聖骸の断罪','再聖化','葬送の大鐘','凶鐘の処刑','龍晶の穿孔','裂晶四連','禁断の再生','絶命四針','天罰','星軌の断罪','大渦','深淵の毒牙','終蝕の宣告','終界四断','終淵・魔力枯渇','終淵・断命の一撃'];
 const enemyPriority=i=>ENEMY_FAST.includes(i.label)?1:ENEMY_LATE.includes(i.label)?-1:0;
 const CONTROL={stun:'気絶',silence:'沈黙',paralysis:'麻痺'};
 const skillBlock=(p,k)=>p.effects?.stun&&k!=='guard'?'気絶：行動不能':p.effects?.silence&&S[k]?.magic?'沈黙：魔法系スキル使用不可':p.effects?.paralysis&&S[k]?.attack?'麻痺：攻撃系スキル使用不可':'';
 const relicRank=(p,k)=>p.relics?.includes(k)?Math.max(1,Math.min(3,p.relicRanks?.[k]||1)):0;
 const relicValue=(p,k,v)=>{const n=relicRank(p,k);return n?v+(n-1)*Math.ceil(v/2):0;};
 const relicSpecial=(p,k)=>{
  const v=n=>relicValue(p,k,n),n=relicRank(p,k);
  return ({keen:'攻撃力 +'+v(5),heart:'最大HP +'+v(16)+'（獲得・強化時に増加分回復）',reservoir:'最大E +'+v(10)+' / 戦闘開始E +'+v(5)+'（獲得時E+1）',blood:'HPダメージを与えた行動後HP +'+v(1)+'（合計上限3）',brace:'通常盾付与 +'+v(4),spark:'生の崩し補正 +'+v(1),medic:'即時・持続回復 +'+v(15)+'%',ward:'戦闘開始盾 +'+v(12),lucky:'脆弱特効 +'+v(15)+'%',overclock:'敵撃破時E +'+v(3)+'（1T1回）',laststand:'HP40%以下で攻撃 +'+v(9),vigor:'勝利時HP +'+v(3),phoenix:'探索中 '+n+'回まで致死時HP30%で復活（残り '+Math.max(0,n-(p.phoenixUsed||0))+'回）',crucible:'消費E45以上の攻撃 +'+v(5),iron:'直接攻撃固定軽減 '+v(3)+'（防御参照技にも加算）',rupture:'BREAK特効 +'+v(20)+'%',clarity:'戦闘開始時HP '+v(2)+'%回復',sustain:'精神集中時、最低Eの他の味方 E +'+v(3)})[k]||'';
 };
 const relicText=(p,k)=>R.RELICS[k].stats?Object.entries(R.RELICS[k].stats).map(([key,v])=>R.STAT_LABELS[key]+' +'+relicValue(p,k,v)).join(' / '):relicSpecial(p,k);
 return {...R,SKILLS:S,TALENTS:T,CONTROL,ENEMY_FAST,ENEMY_LATE,enemyPriority,skillBlock,relicRank,relicValue,relicText,RELIC_RANK_MAX:3,OVERBREAK_RATE:.6,OVERBREAK_DAMAGE:.15,OVERBREAK_ENERGY:5};
});
