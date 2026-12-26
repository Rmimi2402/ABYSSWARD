'use strict';
((root,factory)=>{if(typeof module==='object'&&module.exports)module.exports=factory;else root.ReworkAbyssward=factory;})(globalThis,R=>{
 const S=R.SKILLS,C=R.CLASSES,E=R.ENEMIES;
 const op=(type,value,target='self',extra={})=>({type,value,target,...extra});
 const hit=(points,scale=.25,target='enemy',value=0)=>op('hit',value,target,{points,attackScale:scale});
 const add=(id,idx,name,cost,cd,target,effects,priority=false)=>{
  const k='v4_'+id+'_'+idx;S[k]={name,cost,cd,target,tag:'固有習得',description:effects.map(o=>({hit:'攻撃・体勢崩し',energy:'E回復',shield:'盾',power:'鼓舞',haste:'加速',sap:'減衰',slow:'鈍足',vulnerable:'脆弱'}[o.type]||o.type)).join('・'),effects,learnable:true,owner:id,priority:priority?1:0};
 };
 S.focus.effects=[op('shield',5,'self',{fixed:true}),op('energy',18)];
 S.guard.effects=[op('shield',16,'self',{basic:true}),op('energy',4)];
 // A breaker spends damage for large, reliable poise pressure.
 S.iron_palm.effects=[hit(7,.27)];S.iron_palm.cost=28;S.iron_palm.tag='崩し特化';
 S.shockwave.effects=[hit(4,.25,'allEnemies')];S.shockwave.cost=43;
 S.l_spark.effects=[hit(8,.22)];S.v3_monk_0.effects=[hit(10,.18)];S.v3_monk_2.effects=[hit(6,.25,'allEnemies')];
 S.crush.effects=[hit(5,.50)];S.shatter.effects=[hit(5,.54)];S.v3_arcanist_0.effects=[hit(7,.48)];
 // Fast actions are evaluated before every ordinary initiative roll.
 for(const k of ['intercept','riposte','purge','accelerate','v3_chrono_2','v3_sentinel_1'])S[k].priority=1;
 add('monk',0,'震脈の構え',15,2,'self',[op('energy',31),op('shield',9,'self',{fixed:true})],true);
 add('monk',1,'穿心点穴',39,2,'enemy',[hit(12,.12)],true);
 add('oracle',0,'月泉の循環',14,2,'ally',[op('energy',36,'ally')],true);
 add('oracle',1,'星辰還流',35,3,'party',[op('energy',22,'party')]);
 add('chrono',0,'時の貯蔵',12,3,'self',[op('energy',34),op('haste',2,'self',{tier:2})],true);
 add('chrono',1,'瞬刻の介入',28,2,'ally',[op('energy',20,'ally'),op('cooldown',1,'ally')],true);
 add('spellblade',0,'魔力回収刃',8,2,'enemy',[hit(0,.65),op('energy',24)]);
 add('spellblade',1,'霊障の切断',32,2,'enemy',[op('strip',32,'enemy'),hit(3,.65)],true);
 add('ranger',0,'疾風の先制矢',25,2,'enemy',[hit(1,1,'enemy',13)],true);
 add('duelist',0,'先影の一閃',30,2,'enemy',[hit(1,1,'enemy',19)],true);
 add('sentinel',0,'瞬盾の号令',35,2,'party',[op('shield',19,'party')],true);
 add('arcanist',0,'星環の断絶',39,2,'enemy',[hit(8,.38),op('slow',2,'enemy',{tier:2})]);
 add('warden',0,'黎明の祓い',37,2,'party',[op('cleanse',2,'party'),op('heal',13,'party')],true);
 add('alchemist',0,'瞬間調合',31,2,'ally',[op('heal',32,'ally'),op('cleanse',2,'ally')],true);
 add('soulweaver',0,'枯魂の契約',35,2,'enemy',[op('sap',3,'enemy',{tier:3}),hit(2,.75)]);
 add('berserker',0,'血戦の始動',26,2,'self',[op('power',3,'self',{tier:3})],true);
 // Ultimates are free slots, with lower cost and meaningful unique effects.
 for(const c of Object.values(C)){const s=S[c.ultimate];s.cost=28;s.cd=1;for(const o of s.effects){
  if(o.type==='hit'){o.value=Math.round(o.value*1.25)+12;o.points=Math.max(2,(o.points||0)+1);}
  if(o.type==='heal'||o.type==='hot')o.value=Math.round(o.value*1.32);
  if(o.type==='shield')o.value=Math.round(o.value*1.20);
  if(o.type==='energy')o.value+=12;
  if(o.type==='power'||o.type==='vulnerable'||o.type==='sap'||o.type==='burn')o.tier=Math.max(2,o.tier||1);
 }}
 S.u_sentinel.effects.push(op('intercept',65));S.u_sentinel.priority=1;
 S.u_monk.effects=[op('shield',23),hit(8,.4,'allEnemies')];
 S.u_chrono.effects.push(op('haste',3,'party',{tier:3}));S.u_chrono.priority=1;
 for(const k of ['u_warden','u_alchemist','u_oracle'])S[k].priority=1;
 // New encounter families. Raw attack strength matches comparable v3 monsters.
 const p=(kind,label,base,extra={})=>({kind,label,base,...extra});
 const enemy=(id,name,mark,description,poise,weight,patterns)=>{E[id]={name,mark,description,poise,weight,patterns};};
 enemy('siphon','吸魔の残骸','渦','Eを吸い取る魔物。',4,.92,[p('single','魔力吸収',14,{drain:12}),p('dual','魔力の鎖',18,{drain:8}),p('single','枯渇の針',19)]);
 enemy('reconstructor','再構の晶像','晶','自身の体勢を立て直す。',5,1.12,[p('single','晶片の殴打',17),p('rebuild','再構築',0),p('barrier','石化障壁',14)]);
 enemy('silencer','沈黙の魔導士','封','弱体解除と鈍足の妨害。',4,.95,[p('area','鈍足の霧',10,{status:'slow'}),p('purify','浄化の紋章',0),p('single','束縛の一矢',18,{status:'vulnerable'})]);
 enemy('shield_eater','殻喰い獣','牙','持続盾を削り取る。',5,1.05,[p('single','殻喰い',20,{stripShield:.25}),p('dual','双裂き',18),p('single','鉤爪',23,{bleed:2})]);
 enemy('elite_siphon','精鋭・星喰の異形','星','味方全体のEに干渉する。',7,1.48,[p('area','星光の収奪',15,{drain:7}),p('single','魔力崩壊',31,{drain:15}),p('rebuild','星核再編',0),p('dual','残光撃',29)]);
 enemy('elite_crystal','精鋭・鏡殻の巨像','鏡','体勢再構築と障壁破壊。',8,1.52,[p('single','鏡砕き',31,{stripShield:.25}),p('barrier','反射結晶',20),p('area','砕鏡波',16,{status:'slow'}),p('purify','鏡面洗浄',0)]);
 R.ENCOUNTERS.push(...[
 ['drain_hall','吸魔の回廊',['siphon','stalker']],['rebuild_hall','結晶形成室',['reconstructor','brute']],['silent_hall','無音の礼拝堂',['silencer','seer']],['shell_nest','殻喰いの巣',['shield_eater','warder']],['mirror_path','反転する通路',['silencer','reconstructor']],['magic_crypt','枯魔墓廟',['siphon','shield_eater']]
 ].map(([id,name,types])=>({id,name,types,description:types.map(k=>E[k].description).join(' ')})));
 R.ELITES.push({id:'star_hunger',name:'星喰の深潭',types:['elite_siphon','siphon'],description:'E吸収に警戒。'},{id:'mirror_giant',name:'砕鏡の要塞',types:['elite_crystal','reconstructor'],description:'体勢回復と盾削りに警戒。'});
 // Richer decision events; rewards use existing engine actions plus new resources.
 const a=(type,value)=>({type,value}),ch=(id,name,description,actions,cost)=>({id,name,description,actions,...(cost?{cost}:{})});
 const chance=(prob,yes,no)=>({type:'chance',prob,yes,no});
 const evt=(id,name,description,choices)=>R.EVENTS[id]={name,description,choices};
 const rest=()=>ch('rest','安全を選ぶ','HP18%回復。',[a('heal',.18)]);
 evt('crystal_rain','鍛晶の雨','空から降る結晶が石畳を覆う。',[ch('harvest','結晶を採る','鍛晶6獲得。',[a('ore',6)]),ch('rush','危険な中心部へ','65%で鍛晶12、失敗でHP15%減少。',[chance(.65,[a('ore',12)],[a('injury',.15)])]),rest()]);
 evt('memory_smith','忘れられた鍛冶師','古い槌が炉の横に残されている。',[ch('gift','槌を受け取る','鍛晶5・技晶3。',[a('ore',5),a('insight',3)]),ch('sacrifice','命火を預ける','HP12%減少、最大HP+10。',[a('injury',.12),a('hp',10)]),rest()]);
 evt('echo_archive','技の残響庫','空中に過去の技巧が刻まれている。',[ch('read','読み解く','技晶7。',[a('insight',7)]),ch('learn','手を伸ばす','50%で専用技を習得、失敗で技晶2。',[chance(.5,[a('learn',1)],[a('insight',2)])]),rest()]);
 evt('mana_pool','月泉の貯蔵槽','澄んだ魔力が湧き出している。',[ch('charge','魔力を蓄える','E+35。',[a('energy',35)]),ch('bottle','結晶に封じる','残響片4。',[a('shards',4)]),rest()]);
 evt('broken_seal','破砕された境界','二つの封印が相反する力を放つ。',[ch('break','封印を砕く','70%で攻撃+5、失敗HP20%減少。',[chance(.7,[a('atk',5)],[a('injury',.2)])]),ch('repair','封印を修繕','技晶4、才能1。',[a('insight',4),a('talent',1)]),rest()]);
 evt('wandering_tutor','幻影の師範','静かに武器を構えた幻影がいる。',[ch('train','模擬戦','HP10%減少、ランダム技1ランク強化。',[a('injury',.1),a('rank',1)]),ch('listen','教えを聞く','技晶5、経験値60。',[a('insight',5),a('xp',60)]),rest()]);
 evt('ancient_market','星屑の露店','遺物ではない珍品を商う露店。',[ch('buy','鍛晶を買う','残響片3で鍛晶8。',[a('ore',8)],3),ch('book','技晶を買う','残響片3で技晶8。',[a('insight',8)],3),rest()]);
 evt('silver_bridge','銀の跳ね橋','橋の下には崩れた財宝が見える。',[ch('descend','下へ降りる','60%で装備1個＋残響片4、失敗HP18%減少。',[chance(.6,[a('gear',0),a('shards',4)],[a('injury',.18)])]),ch('cross','橋を渡る','E+18、経験値40。',[a('energy',18),a('xp',40)]),rest()]);
 evt('star_clock','止まった星時計','時計の針には時の残滓がある。',[ch('wind','針を巻く','技晶6、次の戦闘準備E+8。',[a('insight',6),a('prepare',1)]),ch('reverse','逆回転させる','55%で遺物抽選、失敗HP12%減少。',[chance(.55,[a('relic',1)],[a('injury',.12)])]),rest()]);
 evt('hollow_chapel','空虚の聖堂','古びた薬と灯火の火種。',[ch('light','火種を集める','残響片3で共有灯火+1。',[a('kindle',3)],3),ch('herbs','薬を調合する','HP32%回復、傷痕1除去。',[a('heal',.32),a('repair',1)]),rest()]);
 evt('runic_obelisk','刻印の石柱','刻印が旅人に問いかける。',[ch('strength','力の刻印','攻撃+3、技晶2。',[a('atk',3),a('insight',2)]),ch('life','生命の刻印','最大HP+8、鍛晶2。',[a('hp',8),a('ore',2)]),rest()]);
 evt('vein_mine','星鉱の採掘跡','鉱脈が闇の中で輝く。',[ch('mine','鉱脈を掘る','鍛晶7。',[a('ore',7)]),ch('risk','深部を掘る','50%で鍛晶14＋技晶4、失敗HP20%減少。',[chance(.5,[a('ore',14),a('insight',4)],[a('injury',.2)])]),rest()]);
 R.FORGE.forEach(o=>{
  if(o.id==='temper'){o.description='鍛晶3：攻撃力+5（探索中永続）';o.oreCost=3;delete o.cost;}
  if(o.id==='armor'){o.description='鍛晶3：最大HP+12、同量回復';o.oreCost=3;delete o.cost;}
  if(o.id==='refine'){o.description='装備・成長画面から対象を選んで鍛晶で精錬できます。';o.oreCost=0;}
 });
 // Remove legacy automatic refine choice in favour of target-specific refinement at any preparation.
 R.FORGE=R.FORGE.filter(o=>o.id!=='refine');R.FORGE.push({id:'ore',name:'鍛晶を受け取る',description:'鍛晶6獲得。'});
 const fixed=k=>R.COMMON.includes(k)||!!S[k]?.ultimate;
 const starter=p=>C[p.classId].skills.slice(0,4);
 const skillList=p=>[...R.COMMON,...(p.loadout||starter(p)).filter(k=>!fixed(k)&&R.knownSkills(p).includes(k)).slice(0,5),...(p.level>=4?[C[p.classId].ultimate]:[])];
 return {...R,LEARNABLE:Object.keys(S).filter(k=>S[k].learnable),MAX_LOADOUT:5,ULT_CHARGE:6,MAX_TIER:7,starter,skillList,fixed,trainCost:r=>4+2*r+Math.floor(r*r/4),refineCost:r=>3+2*r};
});
