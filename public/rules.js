'use strict';
((root,factory)=>{const rules=factory();if(typeof module==='object'&&module.exports)module.exports=rules;else root.Rules=rules;})(globalThis,()=>{
 const CLASSES={
  sentinel:{name:'守護騎士',role:'防御 / かばう',hp:115,atk:17,color:'#79bfe5',mark:'盾',description:'味方を守り、敵の強力な攻撃を受け止める。敵の体勢を崩すのも得意。',skills:['bulwark','rally','crush','intercept']},
  duelist:{name:'影刃士',role:'単体火力 / 崩し',hp:88,atk:22,color:'#f7ab86',mark:'刃',description:'敵の隙を突く連撃と、HPが減った敵への追撃に優れる。',skills:['rend','flurry','riposte','execute']},
  arcanist:{name:'星紡術師',role:'範囲火力 / 妨害',hp:81,atk:17,color:'#c6a8f5',mark:'星',description:'弱点を刻み、敵の体勢を破壊して危険な行動を阻止する。',skills:['hex','storm','shatter','nova']},
  warden:{name:'灯守の司祭',role:'回復 / 浄化',hp:96,atk:16,color:'#86d6aa',mark:'灯',description:'仲間を回復し、状態異常を解除。攻撃と回復を同時に行える。',skills:['mend','sanctuary','purge','judgment']}
 };
 const SKILLS={
  strike:{name:'通常攻撃',cost:0,cd:0,target:'enemy',order:30,tag:'攻撃',description:'自身の攻撃力分のダメージ。崩し+1。'},
  guard:{name:'防御',cost:0,cd:0,target:'self',order:10,tag:'防御',description:'自分にシールド25。エネルギー+1。'},
  focus:{name:'精神集中',cost:0,cd:0,target:'self',order:10,tag:'準備',description:'自分にシールド10。エネルギー+8。'},
  feint:{name:'牽制',cost:1,cd:0,target:'enemy',order:24,tag:'崩し',description:'攻撃力-5のダメージ。崩し+2。'},
  firstaid:{name:'応急処置',cost:2,cd:2,target:'self',order:15,tag:'回復',description:'自身のHPを22回復。'},
  revive:{name:'灯火の蘇生',cost:3,cd:0,target:'down',order:5,tag:'蘇生',description:'共有の灯火を1消費。戦闘不能の味方を最大HP35%で蘇生し、シールド15。'},
  bulwark:{name:'鉄壁の誓い',cost:2,cd:0,target:'ally',order:10,tag:'防御',description:'対象にシールド30、自分にもシールド12。自己指定なら合算。'},
  rally:{name:'守護結界',cost:3,cd:1,target:'party',order:10,tag:'防御',description:'味方全員にシールド17。'},
  crush:{name:'粉砕の一撃',cost:2,cd:0,target:'enemy',order:25,tag:'崩し',description:'攻撃力+7のダメージ。崩し+3。'},
  intercept:{name:'身代わりの盾',cost:2,cd:1,target:'self',order:10,tag:'防御',description:'このターン、単体攻撃をすべて引き受ける。自身にシールド36。範囲攻撃は対象外。'},
  rend:{name:'刻傷',cost:2,cd:0,target:'enemy',order:20,tag:'弱体',description:'敵に脆弱2ターンを付与し、攻撃力+6のダメージ。崩し+1。'},
  flurry:{name:'影刃連迅',cost:3,cd:1,target:'enemy',order:30,tag:'攻撃',description:'攻撃力+24のダメージ。崩し+2。'},
  riposte:{name:'返し刃',cost:1,cd:0,target:'enemy',order:12,tag:'攻守',description:'自分にシールド16。攻撃力-3のダメージ。崩し+1。'},
  execute:{name:'終刃',cost:4,cd:2,target:'enemy',order:35,tag:'攻撃',description:'攻撃力+28のダメージ。対象のHPが35%以下ならさらに+22。崩し+2。'},
  hex:{name:'星蝕の刻印',cost:1,cd:0,target:'enemy',order:20,tag:'弱体',description:'敵に脆弱2ターンを付与し、攻撃力-4のダメージ。崩し+1。'},
  storm:{name:'星片の雨',cost:3,cd:1,target:'allEnemies',order:30,tag:'範囲',description:'敵全体に攻撃力+5のダメージ。各敵の崩し+1。'},
  shatter:{name:'断星',cost:2,cd:0,target:'enemy',order:22,tag:'崩し',description:'攻撃力+1のダメージ。崩し+3。'},
  nova:{name:'墜星の詩',cost:4,cd:2,target:'allEnemies',order:30,tag:'範囲',description:'敵全体に攻撃力+19のダメージ。各敵の崩し+2。'},
  mend:{name:'灯火の治癒',cost:2,cd:0,target:'ally',order:15,tag:'回復',description:'対象のHPを30回復。'},
  sanctuary:{name:'聖域の灯',cost:3,cd:1,target:'party',order:15,tag:'回復',description:'味方全員のHPを16回復し、シールド8。'},
  purge:{name:'祓いの祈り',cost:1,cd:0,target:'ally',order:10,tag:'浄化',description:'対象の出血と衰弱を解除。HP10回復・シールド12。'},
  judgment:{name:'審火',cost:2,cd:0,target:'enemy',order:25,tag:'攻守',description:'攻撃力+10のダメージ。崩し+1。最もHP割合が低い味方を14回復。'}
 };
 const COMMON=['strike','guard','focus','feint','firstaid','revive'];
 const RELICS={
  keen:{name:'研磨された残響石',rarity:'common',description:'攻撃力+5。'},
  heart:{name:'星脈の心臓',rarity:'common',description:'最大HP+16。獲得時に同量回復。'},
  reservoir:{name:'月光の器',rarity:'rare',description:'最大エネルギー+1。戦闘開始時エネルギー+1。'},
  blood:{name:'血晶の指輪',rarity:'rare',description:'ダメージを与える行動ごとに自身のHPを6回復（1行動1回）。'},
  brace:{name:'蒼鉄の紋章',rarity:'common',description:'自分が付与するシールド量+4。'},
  spark:{name:'砕星の火花',rarity:'rare',description:'崩しを与える攻撃の崩し量+1。'},
  medic:{name:'白花の香炉',rarity:'common',description:'自身が与える即時・持続回復量+15%。'},
  ward:{name:'古王の外套',rarity:'common',description:'戦闘開始時、シールド12を得る。'},
  lucky:{name:'異端の羅針盤',rarity:'rare',description:'脆弱状態の敵へのダメージ+15%。'},
  overclock:{name:'残火の歯車',rarity:'rare',description:'自分が敵を倒すたびエネルギー+1。'},
  laststand:{name:'死線の刃',rarity:'common',description:'自身のHPが40%以下の時、攻撃力+9。'},
  vigor:{name:'新緑の護符',rarity:'common',description:'戦闘勝利後、自分のHPを18回復。'},
  phoenix:{name:'蘇る灯芯',rarity:'rare',description:'探索中1度だけ、戦闘不能になる代わりに最大HP30%まで復活。'},
  crucible:{name:'黒曜の坩堝',rarity:'rare',description:'消費エネルギー3以上の攻撃スキルのダメージ+10。'},
  iron:{name:'無音の鎖帷子',rarity:'common',description:'敵の直接攻撃ダメージを3軽減（最低1）。'},
  rupture:{name:'崩界の破片',rarity:'rare',description:'体勢崩壊中の敵へのダメージ+20%。'},
  clarity:{name:'浄化の雫',rarity:'common',description:'戦闘開始時、最大HPの8%回復。'},
  sustain:{name:'灯守の契約書',rarity:'rare',description:'精神集中を使うと、他の味方のうちエネルギー最低の1人に+1。ソロでは自分に+1。'}
 };
 const ENEMIES={
  brute:{name:'殻骸兵',mark:'骸',description:'重い単体攻撃。',poise:4,weight:1.15},
  stalker:{name:'裂爪の影獣',mark:'牙',description:'弱った味方を狙い、出血させる。',poise:3,weight:.85},
  seer:{name:'宵蝕の術師',mark:'眼',description:'全体攻撃と衰弱。',poise:3,weight:.9},
  warder:{name:'晶鎧の従者',mark:'晶',description:'敵全体に障壁を張る。',poise:4,weight:1.1},
  reaper:{name:'精鋭・葬鐘の狩人',mark:'鐘',description:'大ダメージと範囲攻撃。',poise:5,weight:1.4},
  drake:{name:'精鋭・虚空の竜骸',mark:'竜',description:'全体攻撃、強力な単体攻撃。',poise:5,weight:1.4},
  gate:{name:'鉄葬の門衛',mark:'門',description:'第一の封印。重撃と崩壊波。',poise:7,weight:1},
  weaver:{name:'忘却の織り手',mark:'織',description:'第二の封印。出血・衰弱と全体呪術。',poise:7,weight:1},
  core:{name:'終淵核ノクタリス',mark:'核',description:'最後の封印。段階的に攻撃が激化。',poise:8,weight:1}
 };
 const ENCOUNTERS=[
  {id:'crypt',name:'沈黙の墓廟',types:['brute','stalker'],description:'重撃を受け止め、影獣の出血に注意。'},
  {id:'glass',name:'硝子の祭堂',types:['seer','warder'],description:'術師を妨害し、障壁を張る従者を突破する。'},
  {id:'hunt',name:'暗がりの巣',types:['stalker','stalker','brute'],description:'瀕死の仲間が狙われる。'},
  {id:'moon',name:'月蝕の回廊',types:['brute','seer'],description:'前衛と術師の攻撃を同時に対処する。'},
 ];
 const ELITES=[{id:'bell',name:'葬鐘の間',types:['reaper','stalker'],description:'精鋭戦。高い危険と希少遺物の抽選確率アップ。'},{id:'dragon',name:'竜骸の聖堂',types:['drake','warder'],description:'精鋭戦。全体攻撃と障壁。'}];
 const BOSSES=['gate','weaver','core'];
 const ACTS=['灰の墓廟','鏡蝕の都','終淵の聖域'];
 const EVENTS={
  shrine:{name:'残響の祭壇',description:'祭壇は命を代償に力を与える。',choices:[
   {id:'sacrifice',name:'血を捧げる',description:'最大HPの18%を失い、未所持の遺物を1つ獲得。HPは最低1残る。'},
   {id:'study',name:'紋章を写す',description:'残響片+3。'},
   {id:'pass',name:'静かに祈る',description:'最大HPの18%回復。'}]},
  door:{name:'禁じられた封印扉',description:'素性不明の力が眠る。',choices:[
   {id:'gamble',name:'封印を解く',description:'65%で未所持の遺物。失敗で最大HPの22%を失う（最低1残る）。'},
   {id:'take',name:'欠片を持ち帰る',description:'残響片+2。'},
   {id:'pass',name:'立ち去る',description:'最大HPの12%回復。'}]},
  wanderer:{name:'焚火の巡礼者',description:'迷宮をさまよう巡礼者が灯を貸してくれる。',choices:[
   {id:'trade',name:'灯火を分けてもらう',description:'残響片2を消費し、共有灯火+1（上限3〜5・人数依存）。'},
   {id:'rest',name:'温かな食事',description:'最大HPの25%回復。'},
   {id:'repair',name:'古い傷を癒す',description:'傷痕を1つ除去し、最大HPの12%回復。'}]},
  fountain:{name:'月光の泉',description:'水面に過去の傷が映る。',choices:[
   {id:'rest',name:'泉を飲む',description:'最大HPの32%回復。'},
   {id:'prepare',name:'月の力を宿す',description:'次の戦闘開始時エネルギー+8。'},
   {id:'take',name:'結晶を採る',description:'残響片+2。'}]}
 };
 const CAMP=[
  {id:'rest',name:'休息',description:'最大HPの42%回復。'},
  {id:'repair',name:'手当て',description:'傷痕を1つ除去し、最大HPの22%回復。'},
  {id:'prepare',name:'戦闘準備',description:'最大HPの15%回復、次戦闘開始時エネルギー+8。'}
 ];
 const FORGE=[
  {id:'temper',name:'刃を鍛える',description:'残響片3：攻撃力+5（探索中永続）',cost:3},
  {id:'armor',name:'鎧を鍛える',description:'残響片3：最大HP+12、同量回復',cost:3},
  {id:'kindle',name:'灯火を補充',description:'残響片4：共有灯火+1（上限3〜5・人数依存）',cost:4},
  {id:'repair',name:'簡易整備',description:'無料：最大HPの18%回復。'}
 ];
 const CACHE=[
  {id:'relic',name:'遺物を取り出す',description:'未所持のランダム遺物を1つ獲得。'},
  {id:'shards',name:'残響片を拾う',description:'残響片+4。'},
  {id:'heal',name:'薬を使う',description:'最大HPの30%回復。'}
 ];
 const DIFFICULTY={abyss:{name:'深淵',description:'標準高難易度',hp:1,damage:1},nightmare:{name:'絶境',description:'敵HP+17% / 威力+20%',hp:1.17,damage:1.2}};
 const base={CLASSES,SKILLS,COMMON,RELICS,ENEMIES,ENCOUNTERS,ELITES,BOSSES,ACTS,EVENTS,CAMP,FORGE,CACHE,DIFFICULTY,FLOORS:12,MAX_EMBERS:3};
 const expand=typeof module==='object'&&module.exports?require('./expansion'):globalThis.ExpandAbyssward;
 const rebalance=typeof module==='object'&&module.exports?require('./rebalance'):globalThis.RebalanceAbyssward;
 const v4=typeof module==='object'&&module.exports?require('./v4'):globalThis.ReworkAbyssward;
 const v41=typeof module==='object'&&module.exports?require('./v41'):globalThis.ExpandAbyssward41;
 const v42=typeof module==='object'&&module.exports?require('./v42'):globalThis.ExpandAbyssward42;
 const v43=typeof module==='object'&&module.exports?require('./v43'):globalThis.ExpandAbyssward43;
 const v44=typeof module==="object"&&module.exports?require("./v44"):globalThis.ExpandAbyssward44;
 const v45=typeof module==="object"&&module.exports?require("./v45"):globalThis.ExpandAbyssward45;
 const v46=typeof module==="object"&&module.exports?require("./v46"):globalThis.ExpandAbyssward46;
 const rules=v46(v45(v44(v43(v42(v41(v4(rebalance(expand(base)))))))));
 rules.CLASSES.berserker.hp=165;
 rules.CLASSES.berserker.passive='血戦本能：HP50%以下で攻撃+10。防御力0固定。Lvごとに最大HP+9。背水維持ONで戦闘中の回復上限50%。自傷技は現在HP基準。';
 for(const [key,skill] of Object.entries(rules.SKILLS)){
  if(skill.effects.some(effect=>effect.type==='injury') && (skill.owner==='berserker'||rules.CLASSES.berserker.skills.includes(key))){
   skill.description=skill.description.replace('最大HP','現在HP');
  }
 }
 rules.CLASSES.alchemist.passive+=' 直接攻撃の最終威力×0.68。';
 rules.ULT_CHARGE=10;
 rules.HOT_MULTIPLIER=0.65;
 rules.OVERBREAK_ENERGY=10;
 rules.xpNeed=level=>36+level*8;
 rules.STAT_LABELS.regen='毎ターンE回復';
 rules.AFFIXES.push({name:'脈動',stats:{regen:2}});
 rules.RARITIES[4].affixes=3;
 rules.RELICS.pulseglass={name:'脈動の砂時計',rarity:'rare',description:'毎ターンE回復+2。',stats:{regen:2}};

 // v4.7.1: distinct tactical niches, not simply higher-cost copies.
 const tune=(id,description,props,effects)=>{
  const sk=rules.SKILLS[id];Object.assign(sk,{description,...props});
  if(effects)sk.effects=effects;
 };
 const op=(type,target,value,extra={})=>({type,target,value,...extra});
 const score=(target,value,bonus,duration,extra={})=>op('score',target,value,{bonus,duration,...extra});
 const edit=(id,type,props)=>Object.assign(rules.SKILLS[id].effects.find(o=>o.type===type),props);
 tune('sw_motif','単体E補助。次のE消費・非奥義技でE15返却、与ダメージ+15%、奥義+1。',{});
 tune('sw_chorus','全体E補助。長期戦で複数人の消費Eを支える。',{});
 tune('sw_solo','崩奏譜：指定した味方の次の有償崩し攻撃を強化。崩し+5（各敵の初回の崩しのみ）、E8返却、奥義+1。非攻撃・崩し0の技では消費しない。',{cost:28,tag:'崩し支援'},[score('ally',8,5,3,{variant:'break',breakBonus:5})]);
 tune('sw_overture','加速と軽いE補助。次ターンの行動順を整える。',{});
 tune('sw_fortissimo','強奏譜：味方全員の次の有償攻撃を強化。与ダメージ+32%、E4返却、奥義+1。非攻撃では消費しない。',{cost:43,tag:'火力支援'},[score('party',4,32,3,{variant:'burst'})]);
 tune('sw_cadence','状態異常の全解除と共鳴譜による立て直し。',{});
 tune('sw_refrain','再使用待ちのスキルを早め、味方1人にEを供給する。',{priority:1});
 tune('v4_sentinel_0','最速で全員に軽い即時盾と加速II。守護結界より守りは薄いが次ターンの先手を取りやすい。',{cost:33},[op('shield','party',11,{duration:1}),op('haste','party',2,{tier:2})]);
 tune('v3_duelist_2','攻撃の準備。最速で自身に加速II・鼓舞IIを付与し、Eも一部回収。',{cost:25},[op('haste','self',3,{tier:2}),op('power','self',3,{tier:2}),op('energy','self',10)]);
 tune('v3_duelist_3','障壁を貫通する処刑技。HP35%以下で追加威力。終刃と違い通常速度で発動。',{cost:57});edit('v3_duelist_3','hit',{pierce:35,execute:34});
 tune('storm','最速の分散攻撃。敵を最大3体選び、撃破や行動前の削りを狙う。',{cost:36,priority:1});
 tune('v42_arcanist','分散崩し。最大3体へ弱めのダメージと崩し4。',{cost:42});edit('v42_arcanist','hit',{value:1,points:4,attackScale:.65});
 tune('v3_arcanist_2','敵全体の障壁の一部を削ってから攻撃。墜星の詩より高コストだが障壁に強い。',{cost:60},[op('strip','allEnemies',18),...rules.SKILLS.v3_arcanist_2.effects]);
 tune('nova','最遅の大範囲火力。味方の弱体・崩しの後に攻撃する。',{});edit('nova','hit',{value:40});
 tune('v3_warden_0','最速の単体緊急回復。通常の灯火の治癒より高コストだが先行して救える。',{priority:1});edit('v3_warden_0','heal',{value:58});
 tune('v3_alchemist_2','最遅の全体回復。敵の攻撃後にまとめて回復する。総回復力は生命の波動より高い。',{});edit('v3_alchemist_2','heal',{value:45});
 tune('l_sweep','最速の低コスト全体攻撃。雨箭より軽く、敵の行動前の撃破に向く。',{cost:29,priority:1});
 tune('l_spark','最速の崩しと小さな自己盾。純粋な穿心点穴より低い崩しだが、攻撃を受ける前の備えになる。',{},[...rules.SKILLS.l_spark.effects,op('shield','self',10,{duration:1})]);
 tune('l_burn','最速の軽い範囲攻撃。障壁15%貫通・崩し・炎印で後続を支援。',{priority:1});
 tune('l_charge','最速の連続E供給。盾を付与しない代わりに単体へのE補給に特化。',{cost:24,cd:0},[op('energy','ally',28)]);
 tune('v3_oracle_0','全体E補給と持続盾。鼓舞は他の技に任せ、防御とEを同時に支える。',{cost:41},[op('energy','party',12),op('shield','party',12,{duration:2})]);
 tune('v3_berserker_2','より強い鼓舞IV。長期の火力準備向け、血戦の始動は安価で最速。',{priority:0});edit('v3_berserker_2','power',{value:4,tier:4});
 tune('v3_chrono_2','最速で単体のCDを3T短縮。重いスキルの再使用向け。E補給はなく高コスト。',{cost:43,cd:3},[op('cooldown','ally',3)]);
 tune('l_reset','最速で味方1人のCDを2T短縮。軽めの再使用補助。',{});
 tune('v3_soulweaver_2','敵全体を攻撃し、自身にまとまった吸命回復。冥府の潮と違い崩しは行わない。',{cost:49});edit('v3_soulweaver_2','hit',{value:14});edit('v3_soulweaver_2','heal',{value:24});
 tune('pg_lance','最遅の反響消費技。高コストだが障壁35%貫通で反響を通す。',{});edit('pg_lance','hit',{pierce:35});
 tune('gn_recover','弾薬よりE回収を優先する再装填。弾薬+1、E+31。',{cost:0,priority:1});edit('gn_recover','energy',{value:31});
 tune('bd_shatter','最速の障壁・有益効果解除。術式封印は付与せず、既に張られた防御を破る役割。',{cost:25},[op('dispel','enemy',2),op('strip','enemy',48)]);
 tune('pc_furnace','敵数に依存しない蓄熱特化。Eの純回収量は点火より少ないが熱を3得る。',{cost:25});edit('pc_furnace','resourceGain',{value:3});
 tune('vl_steady','最速で照準3を蓄え加速III。Eは回復しないため、火力準備とE補給を使い分ける。',{cost:18});edit('vl_steady','resourceGain',{value:3});edit('vl_steady','haste',{tier:3});
 tune('ww_flash','低コストの即時盾。持続しない分、今ターンの単発大技を受ける盾が厚い。',{cost:21});edit('ww_flash','shield',{value:32});
 tune('ww_layer','最遅の重い持続盾。ターン終了前に次のラウンドを守るための先行準備。',{cost:38});edit('ww_layer','shield',{value:48});
 tune('ww_extend','全員の既存持続盾の寿命を延ばす。盾を新規生成しない代わりに低コスト。',{cost:18,cd:1});
 tune('hx_dusk','最速で全敵を強く減速し治癒阻害。直接ダメージより行動順の妨害を優先。',{});edit('hx_dusk','slow',{tier:3,value:3});edit('hx_dusk','healblock',{value:3});
 // Shared floor curve. Initial four floors unchanged; endless bonus grows slowly and caps at +40%.
 rules.CLASSES.scoreweaver.description='共鳴譜・崩奏譜・強奏譜でE補助、崩し、火力を使い分ける。味方との連携が重要。';
 rules.CLASSES.scoreweaver.passive='星律：素早さ下限+2、上限+3。各種譜は非奥義の条件を満たすE消費技で発動。自身には付与不可・重複不可。';
 rules.enemyDamageMultiplier=(floor,role,supplemental=false,partySize=6)=>{
  const depth=Math.max(0,(floor||1)-4),rate=({boss:.020,elite:.017,normal:.013})[role]??.017;
  const bonus=Math.min(depth,32)*rate+Math.min(.4,Math.max(0,depth-32)*.008);
  return 1+bonus*(supplemental?.65:1)*(partySize<=2?.58:partySize<=4?.78:1);
 };
 const v48=typeof module==="object"&&module.exports?require("./v48"):globalThis.ExpandAbyssward48;
 v48(rules);
 // v4.8.1 — reward preview and execution share these values.
 rules.ELITE_REWARD={ore:8,insight:9,shards:5,xp:104,gearMin:2,extraGearChance:.5,relicMin:2,relicMax:3,heal:.20,trainingOre:4,trainingInsight:4};
 rules.eventClearReward=floor=>{const extra=Math.min(2,Math.floor(Math.max(0,floor-1)/12));return {ore:3+extra,insight:3+extra,xp:32+floor*2};};
 // Strengthen less attractive paths, preserving actual cost/risk. Event actions are shared by UI and engine.
 const eventOp=(type,value)=>({type,value});
 const ev=(id,choice,desc,actions)=>{const c=rules.EVENTS[id].choices.find(x=>x.id===choice);c.description=desc;c.actions=actions;};
 const a=eventOp;
 const trial=(prob,yes,no)=>({type:'chance',prob,yes,no});
 ev('shrine','study','残響片+3、技晶+3。',[a('shards',3),a('insight',3)]);
 rules.EVENTS.shrine.choices.find(x=>x.id==='sacrifice').description='最大HPの18%を失い、遺物抽選1回（重複強化あり）。HPは最低1残る。';
 ev('door','gamble','65%で遺物抽選1回。失敗で最大HP22%減少・技晶3。',[trial(.65,[a('relic',0)],[a('injury',.22),a('insight',3)])]);
 ev('door','take','残響片+2、鍛晶+3。',[a('shards',2),a('ore',3)]);
 ev('fountain','prepare','次の戦闘開始E+8、現在E+20、HP12%回復。',[a('prepare',1),a('energy',20),a('heal',.12)]);
 ev('wishing_well','wish','70%で希少以上の装備1個、失敗でHP18%減少・鍛晶3。',[trial(.70,[a('gear',2)],[a('injury',.18),a('ore',3)])]);
 ev('lost_library','deep','経験値130・技晶3、HP12%減少。',[a('xp',130),a('insight',3),a('injury',.12)]);
 ev('mirror_trial','fight','55%で才能+2・技晶3、失敗でHP20%減少・技晶2。',[trial(.55,[a('talent',2),a('insight',3)],[a('injury',.20),a('insight',2)])]);
 ev('echo_chamber','listen','経験値110、技晶3。',[a('xp',110),a('insight',3)]);
 ev('fallen_caravan','box','上質以上の装備1個、鍛晶2。',[a('gear',1),a('ore',2)]);
 ev('crystal_lab','refine','60%で希少以上装備・鍛晶3、失敗でHP15%減少・鍛晶2。',[trial(.6,[a('gear',2),a('ore',3)],[a('injury',.15),a('ore',2)])]);
 ev('rift','observe','経験値120、技晶3。',[a('xp',120),a('insight',3)]);
 ev('mana_pool','charge','E+50、技晶2。',[a('energy',50),a('insight',2)]);
 ev('ancient_market','buy','残響片3で鍛晶10。',[a('ore',10)]);
 ev('ancient_market','book','残響片3で技晶10。',[a('insight',10)]);
 ev('silver_bridge','cross','E+25、経験値65、技晶2。',[a('energy',25),a('xp',65),a('insight',2)]);
 ev('training_echo','spar','HP20%消失、技晶11、経験値55。',[a('injury',.2),a('insight',11),a('xp',55)]);
 ev('deep_cistern','retrieve','60%で高品質遺物抽選・鍛晶4、失敗でHP25%消失・鍛晶3。',[trial(.6,[a('relic',1),a('ore',4)],[a('injury',.25),a('ore',3)])]);
 ev('old_guardian','lesson','才能+1、最大HP+8、技晶3。',[a('talent',1),a('hp',8),a('insight',3)]);
 ev('twin_shadows','dark_path','HP18%消失、希少以上装備1個、技晶5。',[a('injury',.18),a('gear',2),a('insight',5)]);
 ev('riven_bridge','climb','50%で希少以上1個と上質以上1個、失敗でHP22%消失・上質以上装備1個。',[trial(.5,[a('gear',2),a('gear',1)],[a('injury',.22),a('gear',1)])]);
 ev('abyss_clock','advance','技晶9、経験値60。',[a('insight',9),a('xp',60)]);
 ev('frozen_coffer','break_ice','HP25%消失、遺物抽選1回・鍛晶7。',[a('injury',.25),a('relic',0),a('ore',7)]);
 ev('void_dealer','trade_ore','鍛晶6で技晶13。',[a('insight',13)]);
 ev('void_dealer','trade_insight','技晶6で鍛晶13。',[a('ore',13)]);
 ev('final_embers','honor','HP30%回復、技晶5。',[a('heal',.30),a('insight',5)]);
 ev('abyss_star','seize','HP25%消失、攻撃力+5、最大HP+14、技晶7。',[a('injury',.25),a('atk',5),a('hp',14),a('insight',7)]);
 ev('abyss_star','study','固有スキル習得（全習得済みなら強化）、鍛晶5、技晶3。',[a('learn',1),a('ore',5),a('insight',3)]);
 return rules;
});
