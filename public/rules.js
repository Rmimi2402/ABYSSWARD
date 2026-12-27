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
 return v46(v45(v44(v43(v42(v41(v4(rebalance(expand(base)))))))));
});
