'use strict';
((root,factory)=>{if(typeof module==='object'&&module.exports)module.exports=factory;else root.RebalanceAbyssward=factory;})(globalThis,R=>{
 const {CLASSES:C,SKILLS:S,RELICS:L,GEAR:G,TALENTS:T,STAT_LABELS:LABEL}=R;
 const op=(type,value,target='enemy',extra={})=>({type,value,target,...extra});
 const hit=(value,points=0,target='enemy',extra={})=>op('hit',value,target,{points,...extra});
 const sh=(v,t='self',duration=1)=>op('shield',v,t,{duration});
 const heal=(v,t='ally')=>op('heal',v,t);
 const hot=(v,t='ally',duration=3)=>op('hot',v,t,{duration});
 const status=(type,value,target='enemy',tier=1)=>op(type,value,target,{tier});
 const en=(v,t='self')=>op('energy',v,t);
 const set=(k,c,cd,e,d)=>Object.assign(S[k],{cost:c,cd,effects:e,description:d||S[k].description});
 // Base energy 100. Basic actions are deliberately weaker than role skills.
 for(const s of Object.values(S)){s.cost=s.ultimate?45:s.cost===0?0:Math.round(13+s.cost*10);if(s.effects)for(const o of s.effects){
  if(o.type==='hit')o.points=o.points>=3?2:o.points>=2?1:0;
  if(o.type==='energy')o.value*=6;
  if(o.type==='shield')o.value=Math.round(o.value*.85);
 }}
 const healer=new Set(['warden','alchemist']);
 for(const [id,c] of Object.entries(C))for(const k of [...c.skills,c.ultimate]){
  if(!healer.has(id)&&S[k].effects)S[k].effects=S[k].effects.flatMap(o=>o.type==='heal'?(id==='soulweaver'&&o.target==='self'?[{...o,value:Math.max(2,Math.floor(o.value*.20))}]:[]):[o]);
 }
 const desc={
 strike:'基本攻撃。崩しなし。',guard:'自分に即時シールド。',focus:'Eを回復。小さな即時盾。',feint:'低威力の妨害。崩し1。',firstaid:'自分のみ小さな応急処置。長い再使用。',revive:'共有灯火1で味方を最大HP35%で蘇生。',
 bulwark:'味方に3T持続盾、自分に即時盾。',rally:'味方全員に即時シールド。',crush:'専門職の体勢崩し。',intercept:'このターン以降の敵攻撃から味方それぞれのダメージの50%を引き受ける。自身に即時盾。',
 rend:'脆弱Iを付与する斬撃。',flurry:'単体への強撃。',riposte:'小さな即時盾と攻撃。',execute:'敵HP35%以下で強化。',
 hex:'脆弱Iを付与。',storm:'全体攻撃。',shatter:'高い体勢崩し。',nova:'消費の大きい全体攻撃。',
 mend:'単体即時回復。',sanctuary:'味方全員に3Tの持続回復。',purge:'対象の全弱体を解除し小回復。',judgment:'攻撃と脆弱I。回復なし。'
 };
 set('strike',0,0,[hit(0)],desc.strike);set('guard',0,0,[sh(16),en(4)],desc.guard);set('focus',0,0,[sh(5),en(18)],desc.focus);
 set('feint',22,1,[hit(-8,1)],desc.feint);set('firstaid',40,5,[heal(5,'self')],desc.firstaid);set('revive',55,2,[op('revive',.35,'down')],desc.revive);
 set('bulwark',28,1,[sh(26,'ally',3),sh(6)],desc.bulwark);set('rally',40,2,[sh(19,'party')],desc.rally);
 set('crush',32,0,[hit(5,3)],desc.crush);set('intercept',35,1,[sh(43),op('intercept',50,'self')],desc.intercept);
 set('rend',30,1,[status('vulnerable',2),hit(5)],desc.rend);set('flurry',45,1,[hit(25,1)],desc.flurry);set('riposte',26,1,[sh(13),hit(-2)],desc.riposte);set('execute',55,2,[hit(29,1,'enemy',{execute:22})],desc.execute);
 set('hex',24,1,[status('vulnerable',2),hit(-4)],desc.hex);set('storm',45,1,[hit(4,0,'allEnemies')],desc.storm);set('shatter',34,0,[hit(0,3)],desc.shatter);set('nova',55,2,[hit(16,1,'allEnemies')],desc.nova);
 set('mend',25,0,[heal(40)],desc.mend);set('sanctuary',36,2,[hot(14,'party',3)],desc.sanctuary);set('purge',26,1,[status('cleanse',2,'ally'),heal(15)],desc.purge);set('judgment',32,1,[hit(10,0),status('vulnerable',2)],desc.judgment);
 // Two dedicated healer archetypes; no attack-triggered healing except modest soulweaver identity.
 set('elixir',26,0,[heal(37),status('cleanse',1,'ally')],'単体即時回復、出血解除。');
 set('panacea',38,2,[hot(16,'party',3),status('cleanse',2,'party')],'全員に持続回復3T、弱体解除。');
 set('u_warden',45,2,[heal(46,'party'),hot(14,'party',3),status('cleanse',2,'party')],'全員即時・持続回復、弱体解除。');
 set('u_alchemist',45,2,[heal(38,'party'),hot(17,'party',3),status('cleanse',2,'party')],'全員即時・持続回復、弱体解除。');
 set('iron_palm',32,0,[hit(5,3)],'体勢崩しに特化した打撃。');set('shockwave',48,2,[hit(4,2,'allEnemies')],'全敵の体勢を崩す。');
 set('needle',31,1,[hit(9,1)],'貫通射撃。');set('foretell',34,2,[status('sap',2,'allEnemies'),sh(7,'party',2)],'全敵減衰I、全員持続盾2T。');
 set('moon_bless',29,1,[en(12,'ally'),sh(12,'ally',2)],'味方にE12、持続盾2T。');set('chant',42,2,[en(7,'party'),status('power',2,'party')],'全員E7、鼓舞。');
 set('moon_lance',32,1,[hit(11,0),status('slow',2)],'敵への攻撃・鈍足I。');
 set('rewind',44,3,[op('cooldown',1,'party'),en(4,'party')],'全員の再使用時間を1T短縮。E4。');
 set('u_oracle',45,2,[en(15,'party'),sh(22,'party',3),status('power',3,'party',2)],'全員E15・持続盾3T・鼓舞II。');
 set('u_chrono',45,2,[op('cooldown',2,'party'),en(10,'party')],'全員CDを2T短縮、E10。');
 set('soul_pact',34,2,[sh(14,'ally',2),status('power',2,'ally')],'味方持続盾・鼓舞。');set('soul_drain',32,1,[hit(12,0),heal(4,'self')],'魂吸収によるわずかな自己回復。');
 set('breath',26,2,[sh(30,'self',2)],'2T持続盾。');set('mountain',46,2,[sh(15,'party',2),sh(14)],'全体持続盾と自身即時盾。');
 // Convert previously generic learnables to role-exclusive discoveries and add four signature skills per class.
 const owners={sentinel:['l_aegis','l_fort'],duelist:['l_finisher','l_quick'],arcanist:['l_dim','l_moon'],warden:['l_clean','l_mist'],berserker:['l_fury','l_burst'],ranger:['l_breach','l_sweep'],spellblade:['l_ember','l_burn'],oracle:['l_charge','l_overdrive'],alchemist:['l_vigor','l_pulse'],monk:['l_spark','l_reflect'],soulweaver:['l_leech','l_focus'],chrono:['l_reset','l_shield']};
 for(const [id,keys] of Object.entries(owners))for(const k of keys){S[k].owner=id;S[k].description='職業専用の習得技。';if(!healer.has(id))S[k].effects=S[k].effects.filter(o=>o.type!=='heal');}
 set('l_leech',33,1,[hit(10),heal(4,'self')],'魂術師のみ。攻撃と少量自己回復。');
 set('l_spark',38,1,[hit(0,4)],'修羅専用の集中崩し。');set('l_aegis',49,2,[sh(26,'party',2)],'騎士専用の持続全体盾。');
 set('l_mist',43,2,[hot(12,'party',3)],'司祭の持続回復。');set('l_pulse',48,2,[heal(30,'party')],'錬金術師の即時全体回復。');
 set('l_vigor',34,1,[heal(43),hot(10,'ally',2)],'錬金術師の即時・持続回復。');
 set('l_clean',24,1,[status('cleanse',2,'ally'),heal(14)],'司祭の浄化・回復。');
 const add=(id,index,name,cost,cd,target,effects,desc)=>{const k='v3_'+id+'_'+index;S[k]={name,cost,cd,target,order:20,tag:'固有習得',description:desc,effects,learnable:true,owner:id};};
 const n=(id,rows)=>rows.forEach((a,i)=>add(id,i,...a));
 n('sentinel',[['断界の庇護',45,2,'party',[sh(28,'party',3)],'持続結界。'],['重盾陣',35,2,'self',[sh(54),op('intercept',65,'self')],'65%身代わり。'],['裂鎧の盾打',38,1,'enemy',[hit(8,3),status('vulnerable',2)],'体勢崩し・脆弱。'],['鉄壁再生陣',49,3,'party',[sh(36,'party')],'全体即時盾。']]);
 n('duelist',[['閃影七刃',49,2,'enemy',[hit(40,1)],'単体高火力。'],['幽刃',29,1,'enemy',[hit(11),status('bleed',3,'enemy',2)],'出血II。'],['疾影',32,2,'self',[status('haste',3,'self',2),en(6)],'加速II。'],['無音終刃',62,3,'enemy',[hit(45,1,'enemy',{execute:30})],'処刑技。']]);
 n('arcanist',[['星核崩壊',45,2,'enemy',[hit(15,4)],'高い崩し。'],['星蝕連鎖',48,2,'allEnemies',[status('vulnerable',3,'allEnemies',2),hit(4,0,'allEnemies')],'全敵脆弱II。'],['虚星の雨',58,3,'allEnemies',[hit(30,1,'allEnemies')],'範囲攻撃。'],['重力牢',35,2,'allEnemies',[status('slow',3,'allEnemies',2)],'全敵鈍足II。']]);
 n('warden',[['白灯の祈り',37,1,'ally',[heal(53)],'強い単体即時回復。'],['永灯',46,2,'ally',[hot(28,'ally',4)],'単体持続回復。'],['黎明の聖域',58,3,'party',[heal(25,'party'),hot(18,'party',3)],'全体即時・持続回復。'],['聖浄',42,2,'party',[status('cleanse',2,'party'),heal(16,'party')],'全体浄化。']]);
 n('berserker',[['血裂大斧',45,1,'enemy',[op('injury',.08,'self'),hit(42,1)],'HP代償の大火力。'],['滅戦',52,2,'allEnemies',[hit(27,1,'allEnemies')],'範囲火力。'],['狂気の咆哮',35,2,'self',[status('power',4,'self',3)],'鼓舞III。'],['背水断頭',60,3,'enemy',[hit(43,1,'enemy',{lowBonus:32})],'瀕死時強化。']]);
 n('ranger',[['風穿ち',38,1,'enemy',[hit(24,1,'enemy',{crit:20})],'会心射撃。'],['毒牙の矢',32,1,'enemy',[hit(8),status('poison',4,'enemy',2)],'毒II。'],['千矢の嵐',56,2,'allEnemies',[hit(27,0,'allEnemies')],'全体射撃。'],['狙撃態勢',27,2,'self',[status('haste',3,'self',2),status('power',3,'self',2)],'加速と鼓舞。']]);
 n('spellblade',[['灼界',43,1,'allEnemies',[hit(12,0,'allEnemies'),status('burn',4,'allEnemies',2)],'全敵炎印II。'],['氷牙断',37,1,'enemy',[hit(17,1),status('slow',3,'enemy',2)],'鈍足II。'],['双極障壁',43,2,'self',[sh(36,'self',3)],'持続盾。'],['炎界爆裂',61,3,'allEnemies',[hit(35,1,'allEnemies'),status('burn',3,'allEnemies',3)],'炎印III。']]);
 n('oracle',[['星詠の祝福',41,2,'party',[en(10,'party'),status('power',3,'party',2)],'全体E供給と鼓舞II。'],['月影護符',32,1,'ally',[sh(29,'ally',3)],'持続盾。'],['凶兆',36,2,'allEnemies',[status('sap',3,'allEnemies',2)],'全敵減衰II。'],['天球の導き',50,3,'party',[status('haste',3,'party',2),en(8,'party')],'全体加速II。']]);
 n('alchemist',[['再生の霊薬',39,1,'ally',[hot(24,'ally',4)],'単体持続回復。'],['解毒霧',36,2,'party',[status('cleanse',2,'party'),heal(14,'party')],'全体解毒・回復。'],['生命溶液',53,2,'party',[heal(37,'party')],'強い全体即時回復。'],['腐蝕爆弾',48,2,'allEnemies',[hit(9,0,'allEnemies'),status('poison',4,'allEnemies',2)],'全体毒II。']]);
 n('monk',[['地脈掌',41,1,'enemy',[hit(8,5)],'最大級の崩し。'],['金剛陣',43,2,'party',[sh(20,'party',3)],'持続結界。'],['破山撃',54,2,'allEnemies',[hit(15,3,'allEnemies')],'範囲崩し。'],['不動心',33,2,'self',[sh(48,'self',3)],'自身持続盾。']]);
 n('soulweaver',[['魂縛り',34,1,'enemy',[hit(9),status('sap',3,'enemy',2)],'減衰II。'],['冥毒',38,1,'enemy',[status('poison',4,'enemy',3),hit(6)],'毒III。'],['魂喰波',53,2,'allEnemies',[hit(22,0,'allEnemies'),heal(5,'self')],'範囲攻撃・少量吸収。'],['絶魂',52,3,'allEnemies',[status('vulnerable',3,'allEnemies',2),status('slow',2,'allEnemies',2)],'広域呪縛。']]);
 n('chrono',[['時相加速',38,2,'party',[status('haste',3,'party',2)],'全員加速II。'],['時間封鎖',43,2,'allEnemies',[status('slow',3,'allEnemies',3)],'全敵鈍足III。'],['再演',38,2,'ally',[op('cooldown',2,'ally'),en(5,'ally')],'味方CD-2、E5。'],['刻断',50,2,'enemy',[hit(30,1),status('sap',3,'enemy',2)],'強撃・減衰II。']]);
 // Transparent descriptions: numeric effects are rendered from server formula instead of stale text.
 const names={hit:'攻撃',heal:'即時回復',hot:'持続回復',shield:'シールド',energy:'E回復',vulnerable:'脆弱',sap:'減衰',burn:'炎印',bleed:'出血',poison:'毒',slow:'鈍足',haste:'加速',power:'鼓舞',cleanse:'浄化',strip:'障壁解除',cooldown:'CD短縮',injury:'HP消費',intercept:'身代わり',revive:'蘇生'};
 for(const s of Object.values(S))if(s.effects)s.description=[...new Set(s.effects.map(o=>names[o.type]||o.type))].join('・');
 // Passive and gear effects, reduced self heal and runaway scaling.
 for(const c of Object.values(C)){const p=c.passiveStats;for(const k of ['lifesteal','afterHeal','turnHeal','startCharge','break'])if(p[k])p[k]=Math.min(1,p[k]);if(p.startEnergy)p.startEnergy=5;}
 C.soulweaver.passive='魂吸収：攻撃行動後HP1回復（1T1回）';C.chrono.passive='先刻の知恵：開始奥義+1（上限2）';C.oracle.passive='月の予兆：戦闘開始E+5';C.arcanist.passive='星の叡智：崩し補正+1（崩し技のみ、上限2）';
 for(const l of Object.values(L))if(l.stats){const p=l.stats;for(const k of ['lifesteal','afterHeal','turnHeal','startCharge','break'])if(p[k])p[k]=k==='afterHeal'?Math.min(3,p[k]):Math.min(1,p[k]);if(p.startEnergy)p.startEnergy=5;if(p.energy)p.energy=5;if(p.atk)p.atk=Math.ceil(p.atk*.65);if(p.boss)p.boss=Math.ceil(p.boss*.5);if(p.damage)p.damage=Math.ceil(p.damage*.6);l.description=Object.entries(p).map(([k,v])=>(LABEL[k]||k)+' +'+v).join(' / ');}
 L.blood.description='攻撃行動後、HP1回復（1ターン1回、吸収上限3）。';L.vigor.description='戦闘勝利後HP3回復。';L.clarity.description='戦闘開始時HP2%回復。';L.reservoir.description='最大E+10、開始E+5。';L.overclock.description='敵撃破時E+3（1ターン1回）。';L.spark.description='崩し技の崩し+1（補正上限2）。';L.crucible.description='消費45以上の攻撃+5。';L.sustain.description='集中時、味方の最低E者にE+3。';
 for(const g of Object.values(G)){for(const k of ['lifesteal','turnHeal','afterHeal','startCharge','break'])if(g.stats[k])g.stats[k]=k==='afterHeal'?Math.min(2,g.stats[k]):1;if(g.stats.energy)g.stats.energy=5;if(g.stats.startEnergy)g.stats.startEnergy=5;}
 for(const a of R.AFFIXES){if(a.stats.startEnergy)a.stats.startEnergy=3;if(a.stats.lifesteal)a.stats.lifesteal=1;}
 const addGear=(slot,prefix,rows)=>rows.forEach(([name,stats],i)=>{const id=prefix+(17+i);G[id]={id,name,slot,stats};});
 addGear('weapon','w',[['疾雷刀',{atk:5,speedMin:3,speedMax:5}],['星穿の弩',{atk:6,crit:5}],['銀樹の錫杖',{atk:2,heal:13}],['守護の大剣',{atk:4,shield:6}],['鱗砕槌',{atk:5,break:1}],['宵の短刀',{atk:5,speedMax:10}],['毒晶の刃',{atk:5,damage:3}],['蒼華の槍',{atk:7,boss:4}],['霊鈴の杖',{atk:3,hot:10}],['紅涙の双剣',{atk:6,lowAtk:6}],['刻風の宝剣',{atk:4,speedMin:5}],['光壁の戦旗',{atk:3,shield:5,heal:4}]]);
 addGear('armor','a',[['疾風のマント',{hp:6,speedMin:4,speedMax:6}],['岩王の重鎧',{hp:16,armor:6}],['祈星の法衣',{hp:7,hot:12}],['黒鉄の胴鎧',{hp:10,armor:5}],['霧紡の羽衣',{hp:7,speedMax:8}],['聖樹の衣',{hp:8,heal:10}],['星壁の鎧',{hp:11,shield:5}],['冷晶の外套',{hp:9,bleedGuard:3}],['深淵の鎖衣',{hp:13,armor:3}],['紅焔の袴',{hp:8,lowAtk:5}],['刻守の装束',{hp:8,startEnergy:4}],['銀月の祭衣',{hp:8,heal:6,hot:6}]]);
 addGear('accessory','x',[['風迅の腕輪',{speedMin:5,speedMax:7}],['刻秒の時計',{speedMax:12}],['星守の護符',{shield:5}],['精霊の雫',{hot:10}],['白百合の環',{heal:12}],['鍛鉄の指環',{armor:4}],['破砕の石環',{break:1}],['月泉の宝石',{energy:8}],['王骸の紋章',{boss:7}],['金枝の髪飾り',{hp:13}],['風切の耳飾り',{crit:6,speedMin:3}],['夜明けの石',{startCharge:1,startEnergy:3}]]);
 C.alchemist.passive='調合の才：与回復+10%、戦闘後HP+1';C.spellblade.passive='魔剣共鳴：消費E45以上の攻撃+8';Object.assign(LABEL,{bleedGuard:'継続ダメージ軽減',hot:'持続回復%',speedMin:'素早さ下限',speedMax:'素早さ上限'});
 Object.assign(T.spirit,{description:'3段階ごと最大E+5、6段階ごと開始E+3。',step:{energy:5},six:{startEnergy:3}});
 Object.assign(T.precision,{description:'1段階会心+2%、6段階ごと崩し+1。',each:{crit:2},step:{},six:{break:1}});
 T.agility={name:'迅捷',description:'1段階ごと素早さ下限+1、上限+2。',each:{speedMin:1,speedMax:2}};
 T.devotion.each={heal:3,hot:3,shield:1};T.devotion.description='1段階ごと即時・持続与回復+3%、盾+1。';
 const speed={sentinel:[15,48],duelist:[38,82],arcanist:[25,65],warden:[32,75],berserker:[22,65],ranger:[42,85],spellblade:[28,70],oracle:[35,76],alchemist:[30,70],monk:[27,68],soulweaver:[28,67],chrono:[40,82]};
 for(const [id,c] of Object.entries(C))c.speed=speed[id];
 const COMMON=['strike','guard','focus','feint','firstaid','revive'];
 const MAX_LOADOUT=5,ULT_CHARGE=10,SKILL_RANK_MAX=15;
 const knownSkills=p=>[...COMMON,...C[p.classId].skills,...(p.level>=4?[C[p.classId].ultimate]:[]),...(p.learned||[]).filter(k=>S[k]?.owner===p.classId)];
 const starter=p=>['strike','guard','focus',...C[p.classId].skills.slice(0,2)];
 const skillList=p=>(p.loadout||starter(p)).filter(k=>knownSkills(p).includes(k));
 const learnableFor=p=>Object.keys(S).filter(k=>S[k].learnable&&S[k].owner===p.classId);
 const trainCost=rank=>9+5*rank+Math.floor(rank*rank/4);
 return {...R,COMMON,MAX_LOADOUT,ULT_CHARGE,SKILL_RANK_MAX,knownSkills,starter,skillList,learnableFor,trainCost,LEARNABLE:Object.keys(S).filter(k=>S[k].learnable),HEALERS:['warden','alchemist'],E_BASE:100,E_START:55,E_REGEN:11};
});
