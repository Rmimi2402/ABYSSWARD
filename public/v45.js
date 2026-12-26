'use strict';
((root,factory)=>{if(typeof module==='object'&&module.exports)module.exports=factory;else root.ExpandAbyssward45=factory;})(globalThis,R=>{
 const {ENEMIES:E,EVENTS:V,SKILLS:S,CLASSES:C}=R;
 const move=(kind,label,base=0,extra={})=>({kind,label,base,...extra});
 const one=(label,n,extra={})=>move('single',label,n,extra),two=(label,n,extra={})=>move('dual',label,n,extra),three=(label,n,extra={})=>move('triple',label,n,extra),all=(label,n,extra={})=>move('area',label,n,extra);
 const heal=(label,n)=>move('heal',label,n),shield=(label,n)=>move('barrier',label,n),buff=(label,...buffs)=>move('buff',label,0,{buffs}),purify=(label,party=false)=>move('purify',label,0,{party}),rebuild=label=>move('rebuild',label);
 const st=(key,turns=2,shift=0)=>({key,turns,shift}),b=(key,turns=2,shift=0,scope='self')=>({key,turns,shift,scope});
 const inf=(key,turns=2,shift=0)=>({statuses:[st(key,turns,shift)]});
 const foe=(id,name,mark,description,poise,weight,patterns,phase2)=>{E[id]={name,mark,description,poise,weight,patterns,phase2};};
 // New enemies: buffs, target preferences, focused multi-hit, disarming barriers, healing suppression.
 foe('warhorn','戦鼓の黒骸','鼓','仲間に鼓舞・加速を付与する支援兵。',4,.85,[buff('戦鼓の号令',b('power',2,0,'party')),one('戦槌',16),buff('突撃の鼓動',b('haste',2,-1,'party')),two('鼓動連打',19,{hits:2})]);
 foe('sawbeast','鉄鋸の冥獣','鋸','盾の多い相手を狙う連撃と出血。',5,1.1,[one('鉄鋸三連',25,{hits:3,aim:'shield'}),one('裂傷の牙',17,{...inf('bleed'),low:true}),two('鋸刃の旋回',19,{hits:2})]);
 foe('miasma','腐霧の司霊','瘴','毒と治癒阻害、弱点を露出させる。',4,.9,[one('腐霧の烙印',15,{...inf('poison',2),low:true}),all('死雫の雨',10,{...inf('healblock',2,-1)}),two('朽ちる刃',20,{...inf('vulnerable',1,-1)})]);
 foe('warden_echo','鏡界の祈導者','鏡','敵を守護し、弱体を解除する。',5,1.05,[buff('反照の結界',b('fortify',2,0,'party')),one('鏡片の槍',21),purify('反照浄化',true),shield('鏡面障壁',16)]);
 foe('manathief','空蝕の盗翼','翼','Eが高い味方を狙い吸魔、鈍足を付与。',4,.9,[one('魔脈穿ち',19,{aim:'energy',drain:12}),two('空蝕の羽',17,{...inf('slow',2,-1)}),one('追撃の翼',23,{aim:'speed',hits:2})]);
 foe('judge','断罪の修道兵','裁','脆弱と単体重撃。自身の防御を固める。',6,1.15,[one('罪印',15,{...inf('vulnerable',1),aim:'hp'}),buff('鉄戒',b('fortify',2)),one('断罪槌',29,{low:true}),all('戒律の波',12)]);
 foe('elite_harbinger','精鋭・凶星の先駆者','凶','支援を伴う集中連撃。',8,1.6,[buff('凶星の号令',b('power',2,0,'party'),b('haste',2,-1,'party')),one('凶星四断',43,{hits:4,aim:'hp'}),two('滅星斬',32,{...inf('bleed')}),all('暗星爆',18)]);
 foe('elite_surgeon','精鋭・血肉の縫合師','縫','治癒阻害と敵全体の回復。',7,1.5,[one('血脈切断',29,{...inf('healblock',2),low:true}),heal('禁忌の縫合',35),all('腐肉の破片',19,{...inf('poison',2,-1)}),purify('異物の排除',true)]);
 foe('elite_bastion','精鋭・不動の晶壁','壁','障壁・防護・盾剥離を使う。',9,1.7,[buff('不動の晶殻',b('fortify',2)),two('殻砕き',33,{stripShield:.30}),shield('重晶の要塞',32),one('晶拳連撃',39,{hits:3,aim:'shield'})]);
 foe('elite_ghost','精鋭・千影の追跡者','影','素早い追撃と衰弱、弱った者を狙う。',7,1.45,[two('千影の手',30,{...inf('slow',2)}),buff('無影歩',b('haste',2)),one('暗殺四連',39,{hits:4,low:true}),all('衰影',17,{...inf('weaken',1,-1)})]);
 // One alternate major boss per chapter; five or more distinct attacks each, separate phase II.
 foe('ashregent','灰冠公アシュレイド','冠','燃える冠。鼓舞からの重撃と燃焼を扱う。',8,1,[one('灰冠の一撃',33,{...inf('burn')}),all('灰火の波',18),buff('灰冠の戴冠',b('power',2)),two('灼槍二連',34,{hits:2}),shield('灰殻',20)],[all('灰冠崩壊',22,{...inf('burn',1,-1)}),one('戴冠の処刑',45,{low:true}),buff('再燃',b('power',2),b('haste',2,-1)),two('煉獄三閃',39,{hits:3}),one('熾火の刺突',34,{...inf('bleed')})]);
 foe('silkmother','繭后ネリシア','繭','糸で速度を奪い、脆弱な者を狙う。',8,1,[two('縛糸',30,{...inf('slow')}),one('穿孔針',35,{...inf('vulnerable',2),low:true}),shield('白繭',26),all('繭糸の雨',19),one('鋼糸三重',36,{hits:3,aim:'shield'})],[one('繭后の毒針',40,{...inf('poison',2)}),all('断糸',23,{...inf('slow',1,-1)}),buff('繭后の変態',b('haste',2)),two('絶糸の連刃',37,{hits:3}),purify('脱皮')]);
 foe('saintofglass','硝子聖骸セレスタ','聖','防護・治癒に長け、強い光を放つ。',9,1,[all('砕光',19),buff('聖骸の加護',b('fortify',2)),one('硝子裁断',37,{...inf('bleed')}),heal('硝子の修復',44),two('降光の槍',34,{aim:'energy',drain:8})],[one('聖骸の断罪',42,{...inf('healblock',2)}),all('光の飛散',23),heal('再聖化',54),two('反射三連',40,{hits:3}),purify('聖骸浄化')]);
 foe('bellmourner','弔鐘姫ノーヴェラ','葬','鐘の音で鈍足、蓄積した力を解放。',9,1,[all('低唱の葬鐘',19,{...inf('slow',1,-1)}),one('弔鐘の鎖',38,{...inf('bleed')}),buff('鐘楼の共鳴',b('power',2)),two('双鐘の打撃',36,{hits:2}),rebuild('鐘楼再構築')],[all('葬送の大鐘',23),one('凶鐘の処刑',46,{low:true,...inf('vulnerable',1)}),buff('鳴動加速',b('haste',2)),three('三連鳴鐘',39,{hits:3}),all('終曲',22,{drain:10})]);
 foe('crystalwyrm','晶骸龍オルヴァイト','龍','大量の盾を剥がす。晶鱗で耐える。',9,1,[one('晶牙三連',39,{hits:3,aim:'shield'}),buff('晶鱗硬化',b('fortify',2)),all('晶息',20),two('剥殻の爪',33,{stripShield:.35}),shield('晶鱗の再生',31)],[two('砕晶双牙',40,{stripShield:.40}),one('龍晶の穿孔',48,{aim:'shield'}),buff('深晶鎧',b('fortify',2)),all('晶片の嵐',24,{...inf('bleed',1,-1)}),one('裂晶四連',44,{hits:4,low:true})]);
 foe('hollowdoctor','虚命医ヴェルサイン','医','治癒阻害、再生と毒を駆使する。',9,1,[one('虚命の注射',34,{...inf('healblock',2),low:true}),heal('不死手術',52),all('毒霧の拡散',19,{...inf('poison',2,-1)}),two('縫合針二連',36,{hits:2}),purify('虚命洗浄')],[one('生命否定',42,{...inf('healblock',2)}),all('腐食の手術',24,{...inf('poison',1,-1)}),heal('禁断の再生',69),one('絶命四針',46,{hits:4,aim:'hp'}),buff('自律機構',b('power',2))]);
 foe('astralarchon','星律審判者カルディオ','律','高速の魔力攻撃、Eを奪う。',9,1,[two('星律の徴収',35,{aim:'energy',drain:14}),buff('天球回転',b('haste',2)),one('流星三槍',40,{hits:3,aim:'energy'}),all('星律断絶',21,{...inf('weaken',1,-1)}),one('天罰',43,{...inf('slow',2)})],[all('星消滅',24,{drain:12}),one('星軌の断罪',48,{...inf('vulnerable',1),aim:'speed'}),buff('超越星律',b('haste',2),b('power',2,-1)),three('星環三撃',39,{hits:3}),one('天球崩壊',45,{...inf('weaken',2)})]);
 foe('dreadleviathan','奈落海帝リヴァルド','潮','毒潮・連撃・障壁剥離。深層のTier VII技を使用。',10,1,[one('黒潮の牙',43,{...inf('poison',2)}),two('海圧崩し',36,{stripShield:.30}),all('深海の奔流',22),buff('深海の装甲',b('fortify',2)),one('奈落四牙',47,{hits:4,aim:'hp'})],[one('深淵の毒牙',48,{...inf('poison',2),low:true}),all('大渦',25,{...inf('slow',1,-1)}),two('水圧裂断',42,{stripShield:.40}),buff('暴潮',b('power',2)),one('海帝の連牙',49,{hits:4})]);
 foe('eclipsesovereign','蝕界主ルクシオン','蝕','終局の封印。強化、治癒阻害、連撃を交互に使う。',11,1,[one('蝕界刻印',42,{...inf('healblock',2),low:true}),all('日蝕波動',23),buff('蝕界の君臨',b('power',2),b('haste',2,-1)),two('黒光三連',40,{hits:3}),one('終焉の爪',46,{...inf('vulnerable',1)}),shield('蝕界障壁',36)],[one('終蝕の宣告',49,{...inf('healblock',2)}),all('蝕界の崩落',26,{...inf('weaken',1,-1)}),buff('終焉の王冠',b('power',2),b('fortify',2,-1)),two('絶光三重',43,{hits:3,stripShield:.25}),purify('王冠の再誕'),one('終界四断',52,{hits:4,low:true,...inf('bleed',1)})]);
 const alternate=['ashregent','silkmother','saintofglass','bellmourner','crystalwyrm','hollowdoctor','astralarchon','dreadleviathan','eclipsesovereign'];
 const bossPools=R.BOSSES.map((k,i)=>[k,alternate[i]]);
 // Add distinctive actions to original enemies without removing their old signature moves.
 const extra={
  brute:[one('殻骸の鉄拳二連',21,{hits:2})],stalker:[one('追跡の裂爪',18,{hits:2,low:true})],seer:[buff('宵蝕の詠唱',b('power',2,0,'party'))],warder:[buff('晶鎧の硬化',b('fortify',2))],
  reaper:[two('葬鐘二重斬',29,{hits:2})],drake:[one('虚空の鱗裂き',30,{stripShield:.25,aim:'shield'})],
  wraith:[one('冥霧の封脈',19,{...inf('healblock',2)})],golem:[buff('墓晶硬化',b('fortify',2))],viper:[two('双毒牙',21,{...inf('poison',2)})],cleric:[buff('逆光の祝祷',b('power',2,0,'party')),purify('逆光浄化',true)],phantom:[one('鏡刃三連',30,{hits:3,aim:'speed'})],hound:[one('火牙の裂傷',26,{...inf('burn')})],sentry:[two('刻槍連撃',29,{hits:2})],nightmoth:[buff('夜翅の羽化',b('haste',2,0,'party'))],
  elite_witch:[one('命喰いの呪針',31,{...inf('healblock',2)})],elite_knight:[one('黒鎧の四連',41,{hits:4,aim:'shield'})],elite_hydra:[buff('蛇王の脱皮',b('fortify',2))],elite_puppet:[two('操糸の締縛',31,{drain:10,...inf('slow',2)})],
  siphon:[two('魔力の徴発',26,{aim:'energy',drain:14})],reconstructor:[buff('構造補強',b('fortify',2,0,'party'))],silencer:[one('無言の断罪',25,{...inf('weaken',2)})],shield_eater:[one('盾蝕三連',27,{hits:3,stripShield:.25,aim:'shield'})],elite_siphon:[all('深魔の収奪',21,{drain:12})],elite_crystal:[buff('霊晶の硬化',b('fortify',2,0,'party'))],
  gate:[one('鉄葬の二重処刑',38,{hits:2,aim:'shield'})],weaver:[one('忘却の命糸',35,{...inf('healblock',2)})],core:[buff('ノクタリスの覚醒',b('power',2))],
  bellking:[buff('冥鐘の共振',b('power',2)),one('王鐘三連',41,{hits:3})],frostqueen:[buff('霜冠の氷鎧',b('fortify',2)),one('氷柱の連刃',41,{hits:3,...inf('slow',2)})],devourer:[one('喰魂の毒牙',39,{...inf('poison',2)}),buff('喰魂の飢え',b('power',2))],clockgod:[one('刻針三連',44,{hits:3,aim:'energy'}),buff('刻律超過',b('haste',2))],voiddragon:[one('虚天の焔牙',46,{...inf('burn',2)}),buff('虚空の鱗',b('fortify',2))],finale:[one('終灯の呪刻',46,{...inf('healblock',2)}),buff('灯王の戴冠',b('power',2),b('haste',2,-1))]
 };
 for(const [k,arr] of Object.entries(extra)){E[k].extraPatterns=arr;}
 // 12 additional normal encounters and 8 elite combinations.
 const enc=(id,name,types,description,minFloor=1)=>({id,name,types,description,minFloor});
 const newEnc=[
  enc('warhall','黒骸の戦鼓堂',['warhorn','brute','sawbeast'],'戦鼓による敵の強化と連撃。'),
  enc('sawpit','鉄鋸の採掘坑',['sawbeast','stalker'],'高い盾を狙う連撃に注意。'),
  enc('plaguepath','瘴霧の裏路地',['miasma','cleric'],'毒・治癒阻害・敵回復。',5),
  enc('mirrorchoir','反照の礼拝堂',['warden_echo','warder','seer'],'守護と浄化を使う敵。',5),
  enc('wingbridge','空蝕の橋梁',['manathief','phantom'],'魔力を蓄えた味方が狙われる。',5),
  enc('court','無明の法廷',['judge','warhorn'],'脆弱と鼓舞。',9),
  enc('rotorchard','腐霧の果樹園',['miasma','viper','nightmoth'],'毒と弱体を浄化しよう。',9),
  enc('glassforge','硝子の鋳造所',['warden_echo','golem','sawbeast'],'障壁と連撃。',9),
  enc('windcell','盗翼の監獄',['manathief','siphon','stalker'],'Eの枯渇に注意。',13),
  enc('courtblack','断罪の黒礼拝堂',['judge','cleric','warden_echo'],'防護と回復、断罪攻撃。',13),
  enc('warcrypt','凶兆の戦陣',['warhorn','hound','judge'],'敵の強化と燃焼。',17),
  enc('deepmaw','深層の蝕み',['miasma','manathief','sawbeast'],'複合弱体と吸魔。',21)
 ];
 const newElite=[
  enc('harbinger','凶星の祭殿',['elite_harbinger','warhorn'],'鼓舞からの苛烈な連撃。',5),
  enc('surgeon','禁断の手術室',['elite_surgeon','miasma'],'治癒阻害と敵再生。',5),
  enc('bastion','不動の要塞',['elite_bastion','warden_echo'],'防護・障壁剥離。',9),
  enc('ghost','千影の回廊',['elite_ghost','manathief'],'追撃・吸魔。',9),
  enc('redwar','血戦の前線',['elite_harbinger','sawbeast'],'重い集中攻撃。',13),
  enc('mortuary','屍縫いの聖堂',['elite_surgeon','cleric'],'強力な敵回復。',13),
  enc('crystalthrone','重晶の王座',['elite_bastion','judge'],'防護の高い敵と断罪。',17),
  enc('nighttrial','黒翼の試練',['elite_ghost','warhorn','phantom'],'加速と攻撃。',21)
 ];
 // New events: visible odds and costs; safe choices remain last for timeout.
 const a=(type,value=1)=>({type,value}), choice=(id,name,description,actions,extra={})=>({id,name,description,actions,...extra}), chance=(prob,yes,no)=>({type:'chance',prob,yes,no}),roll=(...outcomes)=>({type:'randomOutcome',outcomes});
 const pass=(value=.15)=>choice('pass','立ち去る','HP'+Math.round(value*100)+'%回復。',[a('heal',value)]);
 const event=(id,name,description,choices,minFloor=1)=>V[id]={name,description,choices,minFloor};
 event('lost_caravan','破れた隊商','荷物には物資と、閉じ込められた何かが残る。',[choice('search','荷箱を開く','70%で装備1個と鍛晶3、失敗でHP18%消失。',[chance(.7,[a('gear',1),a('ore',3)],[a('injury',.18)])]),choice('salvage','壊れた道具を集める','鍛晶5。',[a('ore',5)]),pass()]);
 event('dust_library','灰塵の書庫','崩れた書架には未読の術式が眠る。',[choice('study','禁書を読む','固有スキル1つ習得、HP12%消失。',[a('learn'),a('injury',.12)]),choice('copy','写本を作る','技晶5、残響片2。',[a('insight',5),a('shards',2)]),pass()]);
 event('silver_forge','銀火の職人','職人は材料と技術を交換してくれる。',[choice('temper','銀火で鍛える','鍛晶4を消費し、攻撃力+4。',[a('atk',4)],{oreCost:4}),choice('smelt','技晶を溶かす','技晶4を消費し、鍛晶8。',[a('ore',8)],{insightCost:4}),choice('study','手仕事を学ぶ','才能ポイント+1。',[a('talent',1)]),pass()]);
 event('oracle_lake','鏡水の予言','水に映る未来は三つに分かれる。',[choice('dive','未来を選ぶ','同確率で遺物1つ／技晶7／装備1個と鍛晶3。',[roll([a('relic',0)],[a('insight',7)],[a('gear',1),a('ore',3)])]),choice('listen','予言を聞く','次戦E+8、現在E+20。',[a('prepare'),a('energy',20)]),pass()]);
 event('healers_tent','灯縫いの天幕','旅の治療師が傷を診てくれる。',[choice('treat','治療を頼む','残響片3で傷痕1除去・HP45%回復。',[a('repair'),a('heal',.45)],{cost:3}),choice('rest','応急手当','HP25%回復。',[a('heal',.25)])]);
 event('broken_altar','砕けた誓約碑','力を得るには痛みを受け入れる必要がある。',[choice('vow','再誓約する','HP22%消失、最大HP+12、才能+1。',[a('injury',.22),a('hp',12),a('talent',1)]),choice('scrape','刻印を採る','技晶4。',[a('insight',4)]),pass()]);
 event('shard_rain','残響の雨','光る欠片が降り注いでいる。',[choice('run','雨の中心へ','75%で残響片9、失敗でも残響片3・HP18%消失。',[chance(.75,[a('shards',9)],[a('shards',3),a('injury',.18)])]),choice('cover','慎重に採集','残響片4。',[a('shards',4)]),pass()]);
 event('iron_cage','鉄籠の囚人','閉じ込められた旅人が助けを求めている。',[choice('free','鍵を買って解放','残響片4でランダム装備1個・技晶4。',[a('gear',1),a('insight',4)],{cost:4}),choice('share','灯を分ける','残響片2でHP30%回復・才能+1。',[a('heal',.30),a('talent',1)],{cost:2}),pass()]);
 event('crystal_well','晶脈の井戸','硬質な鉱脈の奥に大きな結晶がある。',[choice('mine','深掘りする','HP16%消失、鍛晶8。',[a('injury',.16),a('ore',8)]),choice('skim','表面を採掘','鍛晶4。',[a('ore',4)]),pass()]);
 event('wind_gate','逆風の門','風が時間の欠片を運ぶ。',[choice('cross','逆風を押し切る','60%で固有スキル習得と技晶3、失敗でHP15%消失。',[chance(.6,[a('learn'),a('insight',3)],[a('injury',.15)])]),choice('brace','風を溜める','現在E+25、次戦E+8。',[a('energy',25),a('prepare')]),pass()]);
 event('rune_market','符刻の露店','今日限りの術式取引。',[choice('buy_rune','術式を買う','残響片5で固有スキル習得と技晶4。',[a('learn'),a('insight',4)],{cost:5}),choice('barter','鍛晶を交換','鍛晶4で技晶7。',[a('insight',7)],{oreCost:4}),pass()]);
 event('silent_bell','無音の小鐘','鐘を鳴らせば何かが応える。',[choice('ring','鐘を鳴らす','同確率で遺物1つ／才能+2／HP20%消失・鍛晶3。',[roll([a('relic',0)],[a('talent',2)],[a('injury',.20),a('ore',3)])]),choice('carry','鐘の欠片を運ぶ','残響片3、技晶2。',[a('shards',3),a('insight',2)]),pass()]);
 event('ashen_meal','灰の晩餐','温かな香りが残る小さな食堂。',[choice('feast','食事を取る','残響片2でHP40%回復とE+15。',[a('heal',.40),a('energy',15)],{cost:2}),choice('rest','茶を飲む','HP20%回復。',[a('heal',.20)])]);
 event('training_echo','残響の稽古場','かつての達人の記憶と対峙する。',[choice('spar','模擬戦を挑む','HP20%消失、技晶8、経験値35。',[a('injury',.20),a('insight',8),a('xp',35)]),choice('observe','流儀を見学','才能+1、技晶2。',[a('talent',1),a('insight',2)]),pass()],5);
 event('moon_lens','月蝕の観測器','覗き込むと自身の別の可能性が見える。',[choice('adjust','焦点を調整','技晶5でランダムスキルランク+1・才能+1。',[a('rank'),a('talent',1)],{insightCost:5}),choice('lens','レンズを売却','残響片5。',[a('shards',5)]),pass()],5);
 event('deep_cistern','深層の貯水炉','異質な液体の中に遺物が沈む。',[choice('retrieve','引き上げる','60%で遺物1つ（希少率上昇）、失敗でHP25%消失。',[chance(.6,[a('relic',1)],[a('injury',.25)])]),choice('distill','薬液を精製','HP28%回復、鍛晶2。',[a('heal',.28),a('ore',2)]),pass()],9);
 event('old_guardian','老いた守り手','守り手は武具の手入れを教える。',[choice('repair_gear','装備を精錬','鍛晶4で装備1個を精錬1段階（最大10、消費鍛晶は分解時返却）。',[a('refine',4)],{oreCost:4,requiresRefinable:true}),choice('lesson','訓練を受ける','才能+1、最大HP+5。',[a('talent',1),a('hp',5)]),pass()],9);
 event('twin_shadows','双影の分岐','光と闇の影が異なる報酬を示す。',[choice('light_path','光を選ぶ','HP25%回復、次戦E+8。',[a('heal',.25),a('prepare')]),choice('dark_path','闇を選ぶ','HP18%消失、装備1個、技晶4。',[a('injury',.18),a('gear',1),a('insight',4)]),pass()],9);
 event('riven_bridge','砕けた吊橋','橋の底には遺された荷が見える。',[choice('climb','崖を下りる','50%で装備2個、失敗でHP22%消失・装備1個。',[chance(.5,[a('gear',1),a('gear',1)],[a('injury',.22),a('gear',1)])]),choice('rope','綱を回収','鍛晶4、残響片2。',[a('ore',4),a('shards',2)]),pass()],13);
 event('abyss_clock','逆行する時計','一瞬だけ遠征の時間が歪む。',[choice('rewind','傷の記憶を戻す','残響片3で傷痕1除去、HP25%回復。',[a('repair'),a('heal',.25)],{cost:3}),choice('advance','未来の知識を得る','技晶6、経験値30。',[a('insight',6),a('xp',30)]),pass()],13);
 event('frozen_coffer','凍結した遺物箱','箱には強い冷気と歪んだ力。',[choice('break_ice','強引に開く','HP25%消失、ランダム遺物1・鍛晶5。',[a('injury',.25),a('relic',0),a('ore',5)]),choice('melt','時間をかけて溶かす','残響片3で装備1個。',[a('gear',1)],{cost:3}),pass()],17);
 event('void_dealer','虚無の取引人','取引人はどちらかの結晶を欲しがる。',[choice('trade_ore','鍛晶を渡す','鍛晶6で技晶10。',[a('insight',10)],{oreCost:6}),choice('trade_insight','技晶を渡す','技晶6で鍛晶10。',[a('ore',10)],{insightCost:6}),pass()],17);
 event('final_embers','灯火の墓標','失われた遠征隊の灯がかすかに揺らぐ。',[choice('kindle','灯火を継ぐ','残響片3で共有灯火+1（上限あり）。',[a('kindle',3)],{cost:3}),choice('honor','祈りを捧げる','HP30%回復、技晶3。',[a('heal',.30),a('insight',3)]),pass()],21);
 event('abyss_star','沈んだ星の欠片','力と引き換えに最後の試練を受ける。',[choice('seize','星を取り込む','HP25%消失、攻撃力+3、最大HP+10、技晶5。',[a('injury',.25),a('atk',3),a('hp',10),a('insight',5)]),choice('study','星を観測','固有スキル習得、鍛晶3。',[a('learn'),a('ore',3)]),pass()],25);
 // Audit all 20 jobs. Targeted, moderate adjustments rather than a universal damage increase.
 const sk=(k,patch)=>Object.assign(S[k],patch),effect=(k,type,patch,index=0)=>Object.assign(S[k].effects.filter(o=>o.type===type)[index],patch);
 const dispel=(target='enemy',n=1)=>({type:'dispel',value:n,target});
 const hit=(value,points,target='enemy',extra={})=>({type:'hit',value,points,target,...extra});
 const op=(type,value,target='self',extra={})=>({type,value,target,...extra});
 // Tanks: rapid guarding, specialized counterattacks. Monk unchanged v4.3.4 role except learned group protection.
 sk('bulwark',{priority:1,cost:26,description:'最速で対象に3T持続盾、自身にも即時盾。'});
 sk('rally',{priority:1,cost:36,description:'最速で味方全員に即時盾。'});
 sk('crush',{cost:29});effect('crush','hit',{attackScale:.58});
 sk('pg_cover',{cost:30});effect('pg_return','hit',{value:12});
 sk('v3_monk_1',{priority:1,cost:43});
 // Single-target DPS: distinguish vulnerability burst, crit shot, magazine, focus.
 sk('flurry',{cost:40});effect('flurry','hit',{value:29});sk('execute',{cost:49});effect('execute','hit',{value:37});
 sk('l_quick',{cost:21});sk('v3_duelist_2',{priority:1});
 sk('needle',{cost:27});effect('needle','hit',{value:12,crit:15});sk('piercing_arrow',{cost:48});
 sk('mark_shot',{priority:1}); // support ranged setup; no global crit adjustment
 sk('gn_pierce',{cost:41});effect('gn_pierce','hit',{value:53});sk('gn_reload',{description:'装弾2・E14回復。弾薬を使わない準備行動。'});
 effect('vl_focus','hit',{value:43});effect('u_volleyer','hit',{resourceScale:8});
 // Burst area DPS should not obsolete mixed AoE damage + weakening.
 sk('storm',{cost:42});sk('shatter',{cost:31});sk('v4_arcanist_0',{description:S.v4_arcanist_0.description+' 敵の有益効果1つ解除。',effects:[dispel(),...S.v4_arcanist_0.effects]});
 effect('pc_detonate','hit',{value:31});effect('pc_supernova','hit',{value:45});
 effect('u_spellblade','hit',{value:50,attackScale:1.15});sk('frost_edge',{cost:30});
 sk('rage_cut',{cost:29});effect('rage_cut','hit',{value:19});sk('last_fury',{cost:48});effect('last_fury','hit',{value:39}); // reward HP risk
 // Heal/cleanse niches: warden instant and cleanse, alchemist regeneration and antidote.
 sk('purge',{cost:22,description:'最速で味方1人の全弱体解除、即時回復。'});effect('purge','heal',{value:21});
 sk('sanctuary',{cost:34});sk('panacea',{cost:40,description:'味方全員に持続回復と全弱体解除。高Tierの弱体に対処。',priority:1});
 sk('elixir',{description:'味方1人を即時回復し、出血・毒・炎印を解除。'});effect('elixir','cleanse',{value:1,dots:true});
 // Support: reward using unique actions rather than attacking with basic skills.
 sk('moon_bless',{cost:23,priority:1,description:'最速で味方1人にE回復と2T持続盾。'});effect('moon_bless','energy',{value:18});
 sk('chant',{cost:37,priority:1,description:'最速で味方全員のEを回復し鼓舞。'});effect('chant','energy',{value:10});
 sk('foretell',{priority:1});
 sk('accelerate',{cost:27});effect('accelerate','energy',{value:10});sk('rewind',{cost:39,priority:1});effect('rewind','energy',{value:7});sk('delay',{cost:29});
 sk('sw_motif',{cost:19,description:'味方1人に共鳴譜。次のE消費・非奥義技の与ダメージ+15%、E15返却、奥義+1。'});effect('sw_motif','score',{value:15});sk('sw_chorus',{cost:36});effect('sw_chorus','score',{value:11});
 sk('sw_beat',{cost:24,priority:1});effect('sw_beat','hit',{value:8,attackScale:.8});
 sk('ww_party',{cost:42});effect('ww_party','shield',{value:15});sk('ww_patch',{cost:22});
 // Disruption: two distinct answers to buffs and healing, not equivalent to raw AoE DPS.
 sk('bd_seal',{cost:20,description:'最速。敵の次の障壁・回復・強化・再構築・浄化を1回封じる（2T）。'});sk('bd_dampen',{cost:24});sk('bd_cut',{cost:25,description:'攻撃と減衰II。敵の有益効果を1つ解除。',effects:[dispel(),...S.bd_cut.effects]});
 sk('bd_prison',{cost:38});sk('bd_shatter',{description:S.bd_shatter.description+' 敵の有益効果1つ解除。',effects:[dispel(),...S.bd_shatter.effects]});
 sk('hx_wave',{cost:34,description:'最速で全敵に治癒阻害I、低威力の全体呪蝕攻撃。',effects:[...S.hx_wave.effects,hit(6,0,'allEnemies',{attackScale:.40,healBlockScale:2})]});
 sk('hx_mark',{cost:22});effect('hx_strike','hit',{healBlockScale:4});sk('hx_strike',{description:'単体打撃。敵の治癒阻害Tierごとに基礎威力+4。'}); // conditional damage remains, not a substitute for single DPS
 sk('chain',{cost:21,description:'敵に減衰と小打撃。敵の有益効果を1つ解除。',effects:[dispel(),...S.chain.effects]});
 sk('soul_drain',{cost:28});effect('soul_drain','hit',{value:18});sk('dark_tide',{cost:46});
 C.arcanist.passive='星の叡智：崩し補正+1（崩し技のみ）。';C.warden.description='即時回復と弱体浄化の専門家。持続回復で消耗戦を支え、審火で敵の脆弱も付与する。';
 // Map and encyclopedia data returned to server and browser.
 return {...R,BOSSES:[...R.BOSSES,...alternate],BOSS_POOLS:bossPools,ENCOUNTERS:[...R.ENCOUNTERS,...newEnc],ELITES:[...R.ELITES,...newElite],ENEMY_TIER:f=>Math.min(7,Math.max(1,1+Math.floor((f-1)/5))),ENEMY_BUFFS:['power','haste','fortify'],HEAVY_SINGLE_TYPES:[...R.HEAVY_SINGLE_TYPES,'ashregent','judge','crystalwyrm','elite_bastion']};
});
