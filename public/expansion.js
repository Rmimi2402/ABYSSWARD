'use strict';
((root,factory)=>{if(typeof module==='object'&&module.exports)module.exports=factory;else root.ExpandAbyssward=factory;})(globalThis,(R)=>{
 const {CLASSES,SKILLS,RELICS,ENEMIES,ENCOUNTERS,ELITES,EVENTS}=R;
 const X=(type,value,extra={})=>({type,value,...extra});
 const hit=(value,points=1,target='enemy',extra={})=>X('hit',value,{points,target,...extra});
 const heal=(value,target='ally')=>X('heal',value,{target});
 const shield=(value,target='self')=>X('shield',value,{target});
 const energy=(value,target='self')=>X('energy',value,{target});
 const status=(type,value,target='enemy')=>X(type,value,{target});
 const skill=(name,cost,cd,target,order,tag,description,effects,extra={})=>({name,cost,cd,target,order,tag,description,effects,...extra});
 const add=(key,...args)=>SKILLS[key]=skill(...args);
 // Eight additional classes, four signature techniques each.
 Object.assign(CLASSES,{
  berserker:{name:'赫斧の狂戦士',role:'高火力 / 背水',hp:112,atk:21,color:'#e68a87',mark:'斧',description:'HPを代償に敵を叩き潰し、瀕死ほど攻撃が強くなる。',skills:['rage_cut','blood_axe','warcry','last_fury']},
  ranger:{name:'蒼風の狩人',role:'単体火力 / 会心',hp:86,atk:21,color:'#a9d7a3',mark:'弓',description:'敵を標的に刻み、精密射撃や連射で弱点を突く。',skills:['mark_shot','needle','volley','piercing_arrow']},
  spellblade:{name:'霜炎の魔剣士',role:'範囲火力 / 炎印',hp:100,atk:19,color:'#eaba80',mark:'炎',description:'魔力を込めた剣で焼印を刻み、敵の被害を継続させる。',skills:['ember_slash','frost_edge','flame_wave','mana_blade']},
  oracle:{name:'月詠の導師',role:'支援 / エネルギー',hp:91,atk:16,color:'#b6c5ff',mark:'月',description:'予兆を操り味方にエネルギーを配る、攻防の支援役。',skills:['moon_bless','foretell','chant','moon_lance']},
  alchemist:{name:'翠薬の錬金術師',role:'回復 / 弱体',hp:94,atk:17,color:'#b4db84',mark:'薬',description:'薬瓶で味方を癒し、腐蝕薬や爆薬で敵を弱体化する。',skills:['elixir','acid','bomb','panacea']},
  monk:{name:'鉄掌の修羅',role:'タンク / ブレイク',hp:109,atk:19,color:'#d9ad8b',mark:'拳',description:'身を盾に取りながら強烈な打撃で敵の体勢を崩す。',skills:['iron_palm','breath','mountain','shockwave']},
  soulweaver:{name:'冥契の魂術師',role:'吸収 / 呪縛',hp:87,atk:18,color:'#b69bd8',mark:'魂',description:'魂の鎖で敵の威力を下げ、攻撃しながら生命力を吸収する。',skills:['soul_drain','chain','soul_pact','dark_tide']},
  chrono:{name:'刻律の時術師',role:'支援 / 再使用',hp:85,atk:17,color:'#7fdae2',mark:'刻',description:'味方のクールダウンを短縮し、時間の歪みで敵を抑える。',skills:['accelerate','delay','time_cut','rewind']}
 });
 add('rage_cut','赫斧斬',2,0,'enemy',28,'攻撃','攻撃+15、崩し2。自身HPを最大HPの5%消費。',[X('injury',.05),hit(15,2)]);
 add('blood_axe','血潮の旋斧',3,1,'allEnemies',29,'範囲','全敵に攻撃+10、崩し1。自身8回復。',[hit(10,1,'allEnemies'),heal(8,'self')]);
 add('warcry','戦慄の雄叫び',2,1,'party',11,'支援','全員に鼓舞2T（攻撃+5）、シールド6。',[status('power',2,'party'),shield(6,'party')]);
 add('last_fury','血戦の咆哮',4,2,'enemy',35,'攻撃','攻撃+33、崩し3。自身HP50%以下ならさらに+15。',[hit(33,3,'enemy',{lowBonus:15})]);
 add('mark_shot','標的の矢',1,0,'enemy',19,'弱体','脆弱2T、攻撃+0、崩し1。',[status('vulnerable',2),hit(0,1)]);
 add('needle','貫穿射',2,0,'enemy',24,'崩し','攻撃+9、崩し3。',[hit(9,3)]);
 add('volley','雨箭',3,1,'allEnemies',30,'範囲','全敵に攻撃+6、崩し2。',[hit(6,2,'allEnemies')]);
 add('piercing_arrow','極光の一矢',4,2,'enemy',34,'攻撃','攻撃+36、崩し2。会心率+35%。',[hit(36,2,'enemy',{crit:35})]);
 add('ember_slash','灼痕剣',1,0,'enemy',23,'炎印','攻撃+3、崩し1、敵に炎印2T（各T8ダメージ）。',[hit(3,1),status('burn',2)]);
 add('frost_edge','凍牙剣',2,0,'enemy',20,'弱体','敵に減衰2T（威力-20%）、攻撃+7、崩し2。',[status('sap',2),hit(7,2)]);
 add('flame_wave','焔環',3,1,'allEnemies',29,'範囲','全敵に攻撃+9、崩し1、炎印2T。',[hit(9,1,'allEnemies'),status('burn',2,'allEnemies')]);
 add('mana_blade','魔力解放',4,2,'enemy',32,'攻撃','攻撃+31、崩し3、自身シールド18。',[shield(18),hit(31,3)]);
 add('moon_bless','月の祝福',2,1,'ally',12,'支援','味方1人にエネルギー2とシールド18。',[energy(2,'ally'),shield(18,'ally')]);
 add('foretell','月読の予言',2,1,'allEnemies',18,'妨害','全敵に減衰2T、全味方にシールド7。',[status('sap',2,'allEnemies'),shield(7,'party')]);
 add('chant','星月の詠唱',3,2,'party',11,'支援','味方全体にエネルギー1、鼓舞2T。',[energy(1,'party'),status('power',2,'party')]);
 add('moon_lance','月槍',2,0,'enemy',25,'攻守','攻撃+11、崩し2、最も負傷した味方HP10回復。',[hit(11,2),heal(10,'weakest')]);
 add('elixir','翠薬瓶',2,0,'ally',14,'回復','味方HP35回復、出血解除。',[heal(35),status('cleanse',1,'ally')]);
 add('acid','腐蝕の滴',1,0,'enemy',19,'弱体','敵の障壁を最大18除去、脆弱2T、攻撃-2。',[X('strip',18),status('vulnerable',2),hit(-2,1)]);
 add('bomb','爆裂薬',3,1,'allEnemies',28,'範囲','全敵に攻撃+9、崩し2、炎印1T。',[hit(9,2,'allEnemies'),status('burn',1,'allEnemies')]);
 add('panacea','万霊の薬',4,2,'party',13,'回復','全員のHP24回復、状態異常解除。',[heal(24,'party'),status('cleanse',2,'party')]);
 add('iron_palm','鉄掌打',2,0,'enemy',23,'崩し','攻撃+6、崩し4。',[hit(6,4)]);
 add('breath','不動の呼吸',1,0,'self',10,'防御','自身シールド33、HP8回復。',[shield(33),heal(8,'self')]);
 add('mountain','不動岳',3,1,'party',10,'防御','全員シールド18、自身さらに12。',[shield(18,'party'),shield(12)]);
 add('shockwave','震天衝',3,1,'allEnemies',24,'崩し','全敵に攻撃+6、崩し3。',[hit(6,3,'allEnemies')]);
 add('soul_drain','魂喰らい',2,0,'enemy',25,'吸収','攻撃+9、崩し1、自身HP18回復。',[hit(9,1),heal(18,'self')]);
 add('chain','冥鎖',1,0,'enemy',18,'妨害','減衰2T、攻撃-3、崩し2。',[status('sap',2),hit(-3,2)]);
 add('soul_pact','魂盟の印',2,1,'ally',12,'支援','味方HP16回復、シールド16、鼓舞2T。',[heal(16),shield(16,'ally'),status('power',2,'ally')]);
 add('dark_tide','冥府の潮',4,2,'allEnemies',30,'範囲','全敵に攻撃+16、崩し2、自身HP12回復。',[hit(16,2,'allEnemies'),heal(12,'self')]);
 add('accelerate','加速律',2,1,'ally',9,'支援','味方のクールダウンを1T短縮、エネルギー1。',[X('cooldown',1,{target:'ally'}),energy(1,'ally')]);
 add('delay','遅延領域',2,0,'enemy',18,'妨害','敵に減衰2T、攻撃+1、崩し3。',[status('sap',2),hit(1,3)]);
 add('time_cut','時断',3,1,'enemy',30,'攻撃','攻撃+20、崩し2、脆弱2Tを付与。',[status('vulnerable',2),hit(20,2)]);
 add('rewind','回帰の時計',3,2,'party',12,'支援','全員HP12回復、クールダウン1T短縮。',[heal(12,'party'),X('cooldown',1,{target:'party'})]);
 // One unique passive and one signature ultimate per class.
 const ult=(cls,key,passive,passiveStats,name,target,order,description,effects)=>{
  Object.assign(CLASSES[cls],{passive,passiveStats,ultimate:key});
  add(key,name,2,2,target,order,'固有奥義',description+'（Lv4解放・奥義ゲージ3）',effects,{ultimate:true});
 };
 ult('sentinel','u_sentinel','守護の誓約：シールド付与量+4',{shield:4},'天蓋の城塞','party',9,'全員にシールド42、状態異常解除。',[shield(42,'party'),status('cleanse',2,'party')]);
 ult('duelist','u_duelist','影の極意：脆弱の敵へのダメージ+12%',{vulnDamage:12},'無影極刃','enemy',36,'攻撃+62・崩し4。HP35%以下の敵にさらに+25。',[hit(62,4,'enemy',{execute:25})]);
 ult('arcanist','u_arcanist','星の理：崩し量+1',{break:1},'天墜星葬','allEnemies',28,'全敵に攻撃+32、崩し4、脆弱2T。',[status('vulnerable',2,'allEnemies'),hit(32,4,'allEnemies')]);
 ult('warden','u_warden','灯火の慈悲：与回復+15%',{heal:15},'黎明の聖歌','party',12,'全員HP40回復、シールド18、状態異常解除。',[heal(40,'party'),shield(18,'party'),status('cleanse',2,'party')]);
 ult('berserker','u_berserker','血戦本能：HP50%以下で攻撃+10',{lowAtk:10},'赤月・戦禍の轟斧','allEnemies',31,'全敵に攻撃+29、崩し3、自身30回復。',[hit(29,3,'allEnemies'),heal(30,'self')]);
 ult('ranger','u_ranger','狩人の眼：会心率+12%',{crit:12},'蒼天流星射','enemy',34,'攻撃+48、崩し5、会心率+50%。',[hit(48,5,'enemy',{crit:50})]);
 ult('spellblade','u_spellblade','魔剣共鳴：消費3以上の攻撃+8',{highCost:8},'氷炎双極陣','allEnemies',24,'全敵に攻撃+28、崩し3、炎印3T・減衰2T。',[status('sap',2,'allEnemies'),hit(28,3,'allEnemies'),status('burn',3,'allEnemies')]);
 ult('oracle','u_oracle','月の予兆：戦闘開始E+1',{startEnergy:1},'満月の神託','party',8,'全員E+2、シールド24、鼓舞3T。',[energy(2,'party'),shield(24,'party'),status('power',3,'party')]);
 ult('alchemist','u_alchemist','調合の才：回復量+10%・戦闘後HP+8',{heal:10,afterHeal:8},'賢者の霊薬','party',10,'全員HP32回復、異常解除、E+1。',[heal(32,'party'),status('cleanse',2,'party'),energy(1,'party')]);
 ult('monk','u_monk','鋼体：防御力+4',{armor:4},'金剛破界掌','allEnemies',21,'全敵に攻撃+22、崩し5、自身シールド35。',[shield(35),hit(22,5,'allEnemies')]);
 ult('soulweaver','u_soulweaver','魂吸収：ダメージ行動後にHP4回復',{lifesteal:4},'冥界連環','allEnemies',25,'全敵に攻撃+28、崩し3、減衰3T。自身HP22回復。',[status('sap',3,'allEnemies'),hit(28,3,'allEnemies'),heal(22,'self')]);
 ult('chrono','u_chrono','先刻の知恵：開始奥義ゲージ+1',{startCharge:1},'刻環・時の再創','party',7,'全員のクールダウンを2T短縮、E+2、HP15回復。',[X('cooldown',2,{target:'party'}),energy(2,'party'),heal(15,'party')]);
 // Discoverable general techniques: can equip four at once.
 const learn=(k,...args)=>add(k,...args,{learnable:true});
 learn('l_breach','破甲',2,0,'enemy',20,'崩し','敵障壁25除去、攻撃+5、崩し3。',[X('strip',25),hit(5,3)]);
 learn('l_sweep','掃撃',2,1,'allEnemies',29,'範囲','全敵に攻撃+0・崩し1。',[hit(0,1,'allEnemies')]);
 learn('l_vigor','活力の祈り',2,1,'ally',13,'回復','HP24回復、シールド14。',[heal(24),shield(14,'ally')]);
 learn('l_shield','守りの輪',2,1,'party',10,'防御','全員シールド12。',[shield(12,'party')]);
 learn('l_fury','激昂',1,1,'self',10,'支援','鼓舞3T、E+1、シールド8。',[status('power',3,'self'),energy(1),shield(8)]);
 learn('l_ember','炎印の矢',1,0,'enemy',23,'炎印','攻撃-1、崩し1、炎印3T。',[hit(-1,1),status('burn',3)]);
 learn('l_dim','薄闇',2,1,'allEnemies',18,'弱体','全敵へ減衰2T。',[status('sap',2,'allEnemies')]);
 learn('l_reflect','反撃の構え',2,0,'enemy',13,'攻守','自身シールド24、攻撃+4、崩し1。',[shield(24),hit(4,1)]);
 learn('l_mist','癒しの霧',3,1,'party',15,'回復','全員HP15回復。',[heal(15,'party')]);
 learn('l_quick','急所打ち',1,0,'enemy',21,'攻撃','攻撃+5、会心率+20%、崩し1。',[hit(5,1,'enemy',{crit:20})]);
 learn('l_spark','破砕閃',2,0,'enemy',22,'崩し','攻撃+0、崩し4。',[hit(0,4)]);
 learn('l_burst','断層撃',3,1,'enemy',33,'攻撃','攻撃+25、崩し3。',[hit(25,3)]);
 learn('l_clean','浄心',1,0,'ally',10,'浄化','状態異常解除、HP8回復。',[status('cleanse',2,'ally'),heal(8)]);
 learn('l_charge','魔力供給',1,1,'ally',10,'支援','味方にE+2、シールド6。',[energy(2,'ally'),shield(6,'ally')]);
 learn('l_fort','鉄の祈り',2,0,'ally',10,'防御','味方シールド34。',[shield(34,'ally')]);
 learn('l_moon','月影波',3,1,'allEnemies',29,'範囲','全敵に攻撃+9、脆弱1T。',[status('vulnerable',1,'allEnemies'),hit(9,1,'allEnemies')]);
 learn('l_leech','吸命撃',2,0,'enemy',25,'回復','攻撃+6、崩し1、自身HP15回復。',[hit(6,1),heal(15,'self')]);
 learn('l_overdrive','過励起',3,2,'party',10,'支援','全員鼓舞3T、E+1。',[status('power',3,'party'),energy(1,'party')]);
 learn('l_finisher','絶命閃',4,2,'enemy',36,'攻撃','攻撃+32、敵HP35%以下でさらに+20。',[hit(32,2,'enemy',{execute:20})]);
 learn('l_reset','再起動',2,1,'ally',9,'支援','味方のクールダウン1T短縮、HP8回復。',[X('cooldown',1,{target:'ally'}),heal(8)]);
 learn('l_aegis','蒼天盾',4,2,'party',10,'防御','全員シールド28。',[shield(28,'party')]);
 learn('l_burn','灰燼の雨',3,1,'allEnemies',28,'範囲','全敵に攻撃+5、炎印2T、崩し2。',[hit(5,2,'allEnemies'),status('burn',2,'allEnemies')]);
 learn('l_focus','静寂の構え',0,2,'self',10,'準備','自身HP12回復、E+2。',[heal(12,'self'),energy(2)]);
 learn('l_pulse','生命の波動',3,2,'party',14,'回復','全員HP20回復、自身シールド12。',[heal(20,'party'),shield(12)]);
 const LEARNABLE=Object.keys(SKILLS).filter(k=>SKILLS[k].learnable);
 // Relics with real aggregated stats, separate from the legacy triggered relics.
 const extraRelic=(key,name,rarity,description,stats)=>RELICS[key]={name,rarity,description,stats};
 [
 ['embercrest','炎王の紋','rare','攻撃力+7、ボス与ダメージ+8%。',{atk:7,boss:8}],
 ['glacier','凍原の記憶','common','防御力+5。',{armor:5}],
 ['sunglass','陽光の硝子','common','最大HP+18。',{hp:18}],
 ['clockwork','刻輪の歯車','rare','戦闘開始時E+1、奥義ゲージ+1。',{startEnergy:1,startCharge:1}],
 ['dragonheart','竜骸の核','rare','最大HP+24、攻撃力+4。',{hp:24,atk:4}],
 ['anchor','深海の錨','common','シールド付与量+7。',{shield:7}],
 ['ribbon','星灯のリボン','common','与回復+18%。',{heal:18}],
 ['scope','透星の眼鏡','rare','会心率+15%。',{crit:15}],
 ['silverleaf','銀葉の護符','common','戦闘勝利後HP+12。',{afterHeal:12}],
 ['tidegem','潮騒の宝石','rare','ターン開始時HP+4。',{turnHeal:4}],
 ['oldseal','古封の印章','rare','崩し量+1。',{break:1}],
 ['wardstone','結界石','common','戦闘開始時シールド+18。',{startShield:18}],
 ['echoid','記憶の断章','common','獲得経験値+20%。',{xp:20}],
 ['prospector','採掘者の宝珠','common','戦闘報酬の残響片+1。',{shards:1}],
 ['hollowcrown','虚王の冠','rare','ボスへのダメージ+18%。',{boss:18}],
 ['crescent','弦月の牙','rare','脆弱の敵へのダメージ+15%。',{vulnDamage:15}],
 ['brokenkey','砕けた鍵','rare','ブレイク中の敵へのダメージ+20%。',{breakDamage:20}],
 ['hunger','飢狼の牙','common','ダメージ行動後HP+4。',{lifesteal:4}],
 ['suncoin','日輪の貨幣','common','攻撃力+4、防御力+2。',{atk:4,armor:2}],
 ['soulglass','魂映の硝子','rare','最大E+1。',{energy:1}],
 ['bloodmoon','血月の羽','rare','HP50%以下で攻撃力+11。',{lowAtk:11}],
 ['cinder','魔炉の残炭','rare','消費3以上の攻撃+9。',{highCost:9}],
 ['plate','不落の鎧片','common','最大HP+12、防御力+4。',{hp:12,armor:4}],
 ['healerbell','癒音の鐘','common','与回復+10%、シールド付与+4。',{heal:10,shield:4}],
 ['starlight','星辰の残灯','rare','戦闘開始時奥義ゲージ+2。',{startCharge:2}],
 ['twinfang','双牙の符','common','会心率+8%、攻撃力+3。',{crit:8,atk:3}],
 ['farsong','遥かな歌','rare','与ダメージ+8%、与回復+8%。',{damage:8,heal:8}],
 ['carmine','深紅の標','common','出血被害-2。',{bleedGuard:2}],
 ['warmstone','温泉の石','common','戦闘勝利後HP+10、ターン開始HP+2。',{afterHeal:10,turnHeal:2}],
 ['darkcompass','終淵の羅針盤','rare','敵全体への攻撃を含む与ダメージ+10%。',{damage:10}],
 ['titan','巨神の骨','rare','最大HP+30、防御力+3。',{hp:30,armor:3}],
 ['celestial','天空の晶冠','rare','最大E+1、与回復+12%。',{energy:1,heal:12}],
 ['dawnheart','黎明の心核','legendary','最大HP+25、攻撃+8、会心率+10%。',{hp:25,atk:8,crit:10}],
 ['voidbrand','無窮の刻印','legendary','ボス与ダメージ+20%、崩し+1、開始E+1。',{boss:20,break:1,startEnergy:1}]
 ].forEach(x=>extraRelic(...x));
 const STAT_LABELS={atk:'攻撃',hp:'最大HP',armor:'防御',heal:'与回復%',shield:'盾付与',crit:'会心率%',break:'崩し',energy:'最大E',damage:'与ダメ%',boss:'対ボス%',vulnDamage:'脆弱特効%',breakDamage:'ブレイク特効%',startEnergy:'開始E',startShield:'開始盾',startCharge:'開始奥義',turnHeal:'毎T回復',afterHeal:'勝利回復',xp:'経験値%',shards:'報酬片',lowAtk:'背水攻撃',highCost:'高消費攻撃',lifesteal:'攻撃回復',bleedGuard:'出血軽減'};
 const GEAR={};
 const gear=(slot,rows)=>rows.forEach(([id,name,stats])=>GEAR[id]={id,name,slot,stats});
 gear('weapon',[
 ['w01','暁の直剣',{atk:6}],['w02','赫月の大斧',{atk:8,crit:3}],['w03','疾風の双剣',{atk:5,crit:8}],['w04','星紡の杖',{atk:4,break:1}],
 ['w05','祈灯の聖杖',{atk:3,heal:9}],['w06','翠風の長弓',{atk:6,crit:6}],['w07','霜炎の魔剣',{atk:5,damage:4}],['w08','鉄崩しの槌',{atk:5,break:1}],
 ['w09','冥魂の鎌',{atk:6,lifesteal:2}],['w10','時裂の細剣',{atk:4,startEnergy:1}],['w11','月詠の錫杖',{atk:4,shield:3}],['w12','銀閃の短剣',{atk:5,vulnDamage:5}],
 ['w13','断界の長槍',{atk:7,boss:5}],['w14','無明の拳甲',{atk:5,armor:2}],['w15','灰燼の魔導書',{atk:4,highCost:4}],['w16','黎明の戦旗',{atk:4,heal:5,shield:2}]
 ]);
 gear('armor',[
 ['a01','旅人の鎧',{hp:9,armor:3}],['a02','蒼鉄の重鎧',{hp:12,armor:5}],['a03','影縫いの軽衣',{hp:7,crit:4}],['a04','星紡の法衣',{hp:8,break:1}],
 ['a05','聖灯の祭服',{hp:7,heal:7}],['a06','紅蓮の胸当て',{hp:10,lowAtk:3}],['a07','白銀の外套',{hp:10,armor:4}],['a08','翠葉の革鎧',{hp:9,afterHeal:3}],
 ['a09','結晶の盾衣',{hp:9,shield:4}],['a10','時紡の衣',{hp:8,startEnergy:1}],['a11','虚空の鎖帷子',{hp:11,armor:5}],['a12','冥契の法衣',{hp:9,lifesteal:2}],
 ['a13','月光の衣',{hp:8,turnHeal:2}],['a14','竜鱗の鎧',{hp:14,armor:4}],['a15','粉砕者の肩鎧',{hp:10,break:1}],['a16','夜明けの守護装束',{hp:12,heal:4,shield:2}]
 ]);
 gear('accessory',[
 ['x01','残響の指輪',{atk:3}],['x02','月石の首飾り',{energy:1}],['x03','紅玉の耳飾り',{crit:8}],['x04','蒼星の腕輪',{break:1}],
 ['x05','生命のペンダント',{hp:11}],['x06','治癒師のロザリオ',{heal:9}],['x07','守衛の印章',{shield:4}],['x08','鉄骨の腕輪',{armor:3}],
 ['x09','魔力の水晶',{startEnergy:1}],['x10','時律の砂時計',{startCharge:1}],['x11','血晶の耳飾り',{lifesteal:2}],['x12','竜討ちの紋章',{boss:8}],
 ['x13','星裂の宝珠',{vulnDamage:7}],['x14','崩界のブローチ',{breakDamage:8}],['x15','常緑の枝輪',{afterHeal:5}],['x16','刻印の指輪',{xp:10}]
 ]);
 const RARITIES=[
  {id:'common',name:'一般',mult:1,color:'#afbbc6',affixes:0},{id:'uncommon',name:'上質',mult:1.15,color:'#8cdbac',affixes:1},
  {id:'rare',name:'希少',mult:1.35,color:'#83bfff',affixes:1},{id:'epic',name:'叙事',mult:1.60,color:'#c6a0ff',affixes:2},
  {id:'legendary',name:'伝説',mult:1.90,color:'#f4ca75',affixes:2}
 ];
 const AFFIXES=[
  {name:'鋭利',stats:{atk:3}},{name:'頑強',stats:{hp:7}},{name:'鋼鉄',stats:{armor:2}},
  {name:'治癒',stats:{heal:5}},{name:'結界',stats:{shield:3}},{name:'会心',stats:{crit:5}},
  {name:'崩壊',stats:{break:1}},{name:'息吹',stats:{afterHeal:3}},{name:'魔力',stats:{startEnergy:1}},
  {name:'討滅',stats:{boss:5}},{name:'追撃',stats:{vulnDamage:5}},{name:'吸命',stats:{lifesteal:1}}
 ];
 const TALENTS={
  might:{name:'武勇',description:'1段階ごと攻撃力+2。',each:{atk:2}},
  vitality:{name:'生命',description:'1段階ごと最大HP+6。',each:{hp:6}},
  fortitude:{name:'堅牢',description:'1段階ごと防御力+2。',each:{armor:2}},
  devotion:{name:'慈愛',description:'1段階ごと与回復+4%、シールド付与+1。',each:{heal:4,shield:1}},
  precision:{name:'精密',description:'1段階ごと会心率+3%。3段階ごと崩し+1。',each:{crit:3},step:{break:1}},
  spirit:{name:'精神',description:'3段階ごと最大E+1、6段階ごと戦闘開始E+1。',each:{},step:{energy:1},six:{startEnergy:1}}
 };
 // New enemy patterns are data-driven, with a second-phase alternate for bosses.
 const move=(kind,label,base,extra={})=>({kind,label,base,...extra});
 function foe(id,name,mark,description,poise,weight,patterns,phase2){ENEMIES[id]={name,mark,description,poise,weight,patterns,phase2};}
 foe('wraith','喰霧の亡霊','霧','衰弱を刻む影。',4,.85,[move('single','喰霧',15,{weaken:2,low:true}),move('area','疫霧',11)]);
 foe('golem','墓晶の巨兵','石','障壁を強化する。',6,1.3,[move('single','岩拳',23),move('barrier','岩殻',20),move('dual','地面粉砕',19)]);
 foe('viper','毒棘の獣','棘','出血を狙う。',4,.9,[move('single','毒棘',18,{bleed:2,low:true}),move('single','尾撃',24)]);
 foe('cleric','反転の祭司','祈','仲間の傷を癒す。',4,.85,[move('heal','逆光の治癒',16),move('area','歪められた光',12)]);
 foe('phantom','鏡刃の幻影','鏡','二人を狙う刃。',5,1,[move('dual','鏡刃',23),move('single','幻影穿ち',26,{low:true})]);
 foe('hound','灰焔の魔犬','焔','高威力の単体攻撃。',4,1,[move('single','火牙',26),move('area','灰の咆哮',13)]);
 foe('sentry','刻葬の番人','刻','障壁と重撃。',6,1.2,[move('barrier','反響障壁',22),move('single','葬槍',28)]);
 foe('nightmoth','夜翅の魔蛾','翅','範囲衰弱に注意。',4,.9,[move('area','夜翅粉',12,{weaken:2}),move('single','翅刃',21)]);
 foe('elite_witch','精鋭・薄明の魔女','魔','回復と範囲呪術。',7,1.55,[move('area','薄明の爆発',21,{weaken:2}),move('heal','不死の祈り',28),move('dual','刻命の針',30,{bleed:2})]);
 foe('elite_knight','精鋭・奈落の騎士','騎','高威力の重撃と障壁。',8,1.65,[move('single','鉄槌',41),move('dual','重刃',35),move('barrier','漆黒の陣',32)]);
 foe('elite_hydra','精鋭・灰晶の蛇王','蛇','複数人に出血を刻む。',7,1.55,[move('dual','双蛇撃',33,{bleed:2}),move('area','鱗嵐',21),move('single','呑み込み',39,{low:true})]);
 foe('elite_puppet','精鋭・無音の人形','人','体力を奪いながら攻撃。',7,1.45,[move('area','糸雨',18,{bleed:2}),move('heal','自己修復',32),move('dual','操糸',32,{weaken:2})]);
 // Story bosses 4–9, with separate phase patterns.
 foe('bellking','冥鐘王ベルカリオン','鐘','鐘の反響で盾を張り、多方向から襲う。',9,1,[move('dual','弔鐘の一撃',38),move('barrier','黒鐘の障壁',36),move('area','冥鐘共鳴',23)],[move('triple','三重葬鐘',43,{bleed:2}),move('area','終葬の波',28),move('dual','鐘裂',45)]);
 foe('frostqueen','霜冠女王フィルネア','霜','全体衰弱と強力な氷刃。',10,1,[move('area','凍結の吐息',23,{weaken:2}),move('dual','霜槍',41),move('barrier','永久凍土',35)],[move('triple','白夜の氷雨',46),move('area','零度領域',29,{weaken:2}),move('single','絶氷の刑',55,{low:true})]);
 foe('devourer','魂喰王モルヴァス','喰','弱った仲間を捕食し、自らを回復する。',10,1,[move('dual','喰魂',43,{bleed:2,low:true}),move('heal','魂喰らいの再生',40),move('area','亡魂の呻き',25)],[move('triple','饗宴の牙',48,{low:true,bleed:2}),move('area','喰魂嵐',30),move('heal','生者の残響',55)]);
 foe('clockgod','刻葬神アヴェリス','刻','時の狭間から激しい攻撃。',11,1,[move('triple','時空の裂け目',42),move('area','遅滞波',26,{weaken:2}),move('single','時刻断罪',53)],[move('area','時空崩壊',31,{weaken:2}),move('triple','九刻の断刃',49),move('single','時の終端',61,{low:true})]);
 foe('voiddragon','虚天竜ザルメシア','竜','三人への竜撃と大規模な破界波。',12,1,[move('triple','虚天の爪',46),move('area','星滅の息吹',28),move('dual','竜骸の牙',52,{bleed:2})],[move('area','天壊竜炎',34,{bleed:2}),move('triple','虚空三連撃',54),move('area','星界崩落',36,{weaken:2})]);
 foe('finale','無窮の灯王エクリオス','灯','終淵の奥で灯火そのものを侵食する。',13,1,[move('triple','無窮の槍',48,{low:true}),move('area','黄昏の審判',30,{weaken:2}),move('barrier','永劫の結界',50),move('dual','灯火の断罪',56,{bleed:2})],[move('triple','星葬の三槍',56,{bleed:2}),move('area','永劫の終焉',38,{weaken:2}),move('single','世界の終端',70,{low:true}),move('area','灯火消滅',40,{bleed:2})]);
 ENEMIES.core.description='第三の封印。段階的に攻撃が激化。';
 ENCOUNTERS.push(
 {id:'mist',name:'喰霧の礼拝堂',types:['wraith','cleric','brute'],description:'衰弱と敵回復に注意。'},
 {id:'stone',name:'墓晶の坑道',types:['golem','sentry'],description:'障壁を崩そう。'},
 {id:'thorn',name:'棘の庭園',types:['viper','nightmoth','stalker'],description:'出血と衰弱の連続攻撃。'},
 {id:'mirror',name:'鏡刃の広間',types:['phantom','seer'],description:'予告対象の防御が重要。'},
 {id:'cinder',name:'灰焔の巣窟',types:['hound','viper','brute'],description:'高威力の単体攻撃。'},
 {id:'time',name:'刻葬の回廊',types:['sentry','phantom','cleric'],description:'障壁と回復を阻止せよ。'},
 {id:'night',name:'夜翅の祭場',types:['nightmoth','wraith','seer'],description:'範囲衰弱を浄化しよう。'},
 {id:'ashes',name:'灰の聖堂',types:['golem','hound','cleric'],description:'巨兵と回復の組み合わせ。'}
 );
 ELITES.push({id:'witch',name:'薄明の魔女の間',types:['elite_witch','wraith'],description:'範囲呪術と回復。'},{id:'voidknight',name:'奈落騎士の謁見室',types:['elite_knight','sentry'],description:'障壁と重撃。'},{id:'hydra',name:'蛇王の墓所',types:['elite_hydra','viper'],description:'激しい複数人攻撃。'},{id:'puppet',name:'傀儡劇場',types:['elite_puppet','phantom'],description:'自己修復と呪糸。'});
 const BOSSES=[...R.BOSSES,'bellking','frostqueen','devourer','clockgod','voiddragon','finale'];
 const ACTS=[...R.ACTS,'冥鐘の城塞','霜冠の宮殿','喰魂の冥府','刻律の神殿','虚天の竜域','無窮の境界'];
 const AFFIX_ENEMIES=[{id:'armored',name:'装甲',description:'開始障壁が増加。'},{id:'frenzy',name:'凶暴',description:'攻撃威力+15%。'},{id:'regenerate',name:'再生',description:'ターン終了時に最大HPの4%回復。'},{id:'tenacious',name:'不屈',description:'体勢耐性+3。'},{id:'cursed',name:'呪い',description:'HPにダメージが通ると出血1T。'}];
 // Choice effects for sixteen new encounters; old four remain supported.
 const ev=(id,name,description,choices)=>EVENTS[id]={name,description,choices};
 const choice=(id,name,description,actions,cost=0)=>({id,name,description,actions,cost});
 const chance=(prob,yes,no)=>({type:'chance',prob,yes,no});
 const a=(type,value)=>({type,value});
 ev('blacksmith_ghost','亡霊の鍛冶師','亡霊が装備を差し出す。',[
  choice('buy_gear','契約する','残響片3で希少以上の装備1個。',[a('gear',2)],3),choice('relic','霊魂を解放','HP15%を代償に遺物を獲得。',[a('injury',.15),a('relic',0)]),choice('leave','立ち去る','HP12%回復。',[a('heal',.12)])]);
 ev('wishing_well','願いの古井戸','底には光る欠片が見える。',[
  choice('wish','願いを託す','70%で装備、失敗でHP18%減少。',[chance(.7,[a('gear',1)],[a('injury',.18)])]),choice('draw','水を汲む','HP25%回復。',[a('heal',.25)]),choice('take','結晶を拾う','残響片+2。',[a('shards',2)])]);
 ev('lost_library','忘却書架','失われた術式が並ぶ。',[
  choice('study','古術を解読','未習得の職業専用スキルを1つ学ぶ（全習得済みなら強化）。',[a('learn',1)]),choice('deep','禁書を読む','経験値100獲得、HP12%減少。',[a('xp',100),a('injury',.12)]),choice('pass','休息する','HP15%回復。',[a('heal',.15)])]);
 ev('mirror_trial','鏡像の試練','鏡の中の自分が挑戦を待つ。',[
  choice('fight','鏡像を倒す','55%で才能ポイント+2、失敗でHP20%減少。',[chance(.55,[a('talent',2)],[a('injury',.2)])]),choice('break','鏡を割る','残響片+4。',[a('shards',4)]),choice('pass','通り過ぎる','HP15%回復。',[a('heal',.15)])]);
 ev('astral_fruit','星果の樹','淡い星の実が成る。',[
  choice('eat','星果を食べる','最大HP+10、同量回復。',[a('hp',10)]),choice('burn','果実を燃やす','攻撃力+4。',[a('atk',4)]),choice('share','星の雫を飲む','HP28%回復。',[a('heal',.28)])]);
 ev('curse_coin','呪われた貨幣','貨幣が大きな代償を囁く。',[
  choice('risk','呪いを受け入れる','50%で伝説装備1個、失敗で傷痕+1とHP25%減少。',[chance(.5,[a('gear',4)],[a('wound',1),a('injury',.25)])]),choice('take','小銭だけ拾う','残響片+4。',[a('shards',4)]),choice('pass','祈りを捧げる','傷痕を1つ治す。',[a('repair',1)])]);
 ev('echo_chamber','残響の音楽堂','静かな共鳴が満ちている。',[
  choice('listen','残響を受け止める','経験値80獲得。',[a('xp',80)]),choice('train','旋律から学ぶ','既習得スキルをランダム1段階強化。',[a('rank',1)]),choice('rest','眠りにつく','HP22%回復。',[a('heal',.22)])]);
 ev('fallen_caravan','失われた隊商','置き去りの箱が積まれている。',[
  choice('box','装備箱を開く','装備1個を獲得。',[a('gear',0)]),choice('supplies','補給物資を回収','残響片+5。',[a('shards',5)]),choice('medicine','薬袋を使う','HP35%回復。',[a('heal',.35)])]);
 ev('blood_pact','血盟の祭壇','血と引き換えに力を得る。',[
  choice('pact','血盟を結ぶ','HP20%減少、攻撃力+8。',[a('injury',.2),a('atk',8)]),choice('life','生命を刻む','最大HP+14・同量回復。',[a('hp',14)]),choice('refuse','契約を拒む','HP16%回復。',[a('heal',.16)])]);
 ev('crystal_lab','晶石の実験場','不安定な晶石の力を試す。',[
  choice('refine','精錬する','60%で希少以上装備、失敗でHP15%減少。',[chance(.6,[a('gear',2)],[a('injury',.15)])]),choice('learn','実験記録を読む','職業専用スキル1つ（全習得済みなら強化）。',[a('learn',1)]),choice('pass','安全な晶石を回収','残響片+3。',[a('shards',3)])]);
 ev('broken_statue','砕けた英雄像','古の英雄の意志が残る。',[
  choice('vow','誓いを継ぐ','才能ポイント+1。',[a('talent',1)]),choice('relic','足元の象徴を拾う','ランダム遺物1個。',[a('relic',0)]),choice('restore','像を修復する','傷痕-1、HP15%回復。',[a('repair',1),a('heal',.15)])]);
 ev('astral_merchant','星界の旅商人','装備と知識を交換する。',[
  choice('gear','希少装備を買う','残響片4、希少以上の装備。',[a('gear',2)],4),choice('tome','技術書を買う','残響片2、職業専用スキルを学ぶ（全習得済みなら強化）。',[a('learn',1)],2),choice('leave','何も買わない','残響片+1。',[a('shards',1)])]);
 ev('soul_garden','魂花の庭','淡い魂の花が咲く。',[
  choice('collect','魂花を摘む','HP25%回復、傷痕-1。',[a('repair',1),a('heal',.25)]),choice('crush','魂花を砕く','残響片+5。',[a('shards',5)]),choice('offer','花を献じる','経験値70獲得。',[a('xp',70)])]);
 ev('rift','時空の裂孔','未来の装備がちらつく。',[
  choice('reach','腕を伸ばす','40%で伝説装備、失敗でHP25%減少。',[chance(.4,[a('gear',4)],[a('injury',.25)])]),choice('observe','裂孔を観測','経験値90獲得。',[a('xp',90)]),choice('leave','距離を置く','HP18%回復。',[a('heal',.18)])]);
 ev('old_training','古の鍛錬場','武芸の痕跡をたどる。',[
  choice('train','技を磨く','既習得スキルのランダム強化。',[a('rank',1)]),choice('body','身体を鍛える','最大HP+12、同量回復。',[a('hp',12)]),choice('mind','精神を研ぎ澄ます','次の戦闘開始E+8、HP15%回復。',[a('prepare',1),a('heal',.15)])]);
 ev('dawn_lantern','黎明の灯台','遠征隊の灯を照らす。',[
  choice('light','灯火を分ける','残響片3、共有灯火+1（上限3〜5・人数依存）。',[a('kindle',3)],3),choice('wish','光に願う','遺物抽選（希少35%、伝説2.5%）。',[a('relic',1)]),choice('rest','光の下で休む','HP30%回復。',[a('heal',.30)])]);
 const MODES={short:{name:'短編遠征',limit:12,description:'最初の3章・12階層。'},story:{name:'長編遠征',limit:36,description:'全9章・36階層。'},endless:{name:'無窮遠征',limit:null,description:'階層上限なし。4階層ごとにボスと帰還投票。'}};
 R.FORGE.push({id:'refine',name:'装備を精錬',description:'残響片4：精錬+1（最も強化回数が少ない装備、最大10）',cost:4});
 R.CACHE.push({id:'gear',name:'装備箱',description:'装備を1〜3個獲得（品質抽選）。'});
 const MAX_LEVEL=80,SKILL_RANK_MAX=5,MAX_LOADOUT=4,MAX_BAG=24,MAX_TALENT=12,ULT_CHARGE=3;
 function xpNeed(level){return 48+level*16;}
 function skillList(p){const c=CLASSES[p.classId];return [...COMMON(),...c.skills,...(p.level>=4?[c.ultimate]:[]),...(p.loadout||[]).filter(k=>(p.learned||[]).includes(k))];}
 function COMMON(){return R.COMMON;}
 return {...R,CLASSES,SKILLS,RELICS,ENEMIES,ENCOUNTERS,ELITES,EVENTS,BOSSES,ACTS,MODES,GEAR,RARITIES,AFFIXES,AFFIX_ENEMIES,TALENTS,STAT_LABELS,LEARNABLE,MAX_LEVEL,SKILL_RANK_MAX,MAX_LOADOUT,MAX_BAG,MAX_TALENT,ULT_CHARGE,xpNeed,skillList,FLOORS:36};
});
