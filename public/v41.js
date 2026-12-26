'use strict';
((root,factory)=>{if(typeof module==='object'&&module.exports)module.exports=factory;else root.ExpandAbyssward41=factory;})(globalThis,R=>{
 const {SKILLS:S,CLASSES:C,GEAR:G,RELICS:L,STAT_LABELS:LABEL}=R;
 const op=(type,value,target='self',more={})=>({type,value,target,...more});
 const hit=(value,points=0,target='enemy',more={})=>op('hit',value,target,{points,...more});
 const status=(type,turns, tier=1,target='enemy')=>op(type,turns,target,{tier});
 const shield=(value,target='self',duration=1)=>op('shield',value,target,{duration});
 const song=(value,target='ally',duration=2,bonus=15)=>op('score',value,target,{duration,bonus});
 const deflect=(value,target='self',duration=2)=>op('deflect',value,target,{duration});
 const taunt=(duration,target='enemy')=>op('taunt',duration,target);
 const seal=(duration,target='enemy')=>op('seal',duration,target);
 const suppress=(duration,target='enemy')=>op('suppress',duration,target);
 const addClass=(id,data)=>C[id]={...data,skills:[],ultimate:'u_'+id};
 addClass('prismguard',{name:'鏡鎧の反閃騎士',role:'タンク / 挑発・反撃',hp:121,atk:16,color:'#72cada',mark:'鏡',speed:[19,58],description:'敵を挑発し、直接攻撃を受けて反響を蓄積。防御姿勢で耐え、蓄えた力を反撃に転じる。',passive:'反鏡：生存中、敵1体の1行動につき直接攻撃を受けると反響+1（最大6）。反撃技で全消費。',passiveStats:{armor:2},resource:{key:'echo',name:'反響',max:6,start:0,description:'敵行動ごとに直接攻撃を受けると+1（盾で防いだ場合も有効）。反撃技で全消費。'}});
 addClass('scoreweaver',{name:'星譜の楽匠',role:'支援 / 共鳴譜・連携',hp:91,atk:15,color:'#e8cb83',mark:'譜',speed:[38,79],description:'共鳴譜を仲間に託し、次のE消費技に火力・E回収・奥義ゲージを添える。連携するほど輝く。',passive:'星律：素早さ下限+2、上限+3。共鳴譜は対象の次のE消費・非奥義技で発動。自身には付与不可。',passiveStats:{speedMin:2,speedMax:3}});
 addClass('gunner',{name:'硝炎の砲撃士',role:'火力 / 装弾・砲撃',hp:82,atk:22,color:'#f2a875',mark:'砲',speed:[24,68],description:'弾薬を装填して高威力の砲撃へ。単体火力、障壁貫通、範囲砲撃を使い分ける。',passive:'火器携行：戦闘開始時弾薬2、最大4。装填技で補給し、専用射撃は弾薬を消費する。',passiveStats:{crit:3},resource:{key:'ammo',name:'弾薬',max:4,start:2,description:'戦闘開始時2、装填技で補給。砲撃ごとに指定弾数を消費し、不足時は使用不可。'}});
 addClass('binder',{name:'縛界の封術師',role:'妨害 / 術式封印・特性抑制',hp:87,atk:16,color:'#c4a1ed',mark:'封',speed:[36,78],description:'敵の障壁、回復、再構築、浄化を封じる。特殊効果を一時停止し、他職が攻撃できる隙を作る。',passive:'封鍵：素早さ下限+3。封印は補助行動1回のみを阻止し、通常攻撃を止める効果はない。',passiveStats:{speedMin:3}});
 const skill=(id,k,name,cost,cd,target,tag,description,effects,more={})=>{S[k]={name,cost,cd,target,tag,description,effects,owner:id,...more};if(!more.learnable&&!more.ultimate)C[id].skills.push(k);};
 const base=(id,k,...args)=>skill(id,k,...args);
 const learn=(id,k,name,cost,cd,target,tag,description,effects,more={})=>skill(id,k,name,cost,cd,target,tag,description,effects,{...more,learnable:true});
 const ult=(id,name,target,tag,description,effects,more={})=>skill(id,'u_'+id,name,28,1,target,tag,description,effects,{...more,ultimate:true});
 // Tank: redirect one predicted target instead of permanent full-team shielding.
 const P='prismguard';
 base(P,'pg_taunt','鏡面の挑戦',25,1,'enemy','挑発','敵を2T挑発し、自己に軽減を付与。最速。',[taunt(2),deflect(20,'self',2)],{priority:1});
 base(P,'pg_guard','反鏡の構え',29,1,'self','軽減','自身の直接被ダメージを軽減、持続盾を得る。最速。',[deflect(32,'self',2),shield(13,'self',2)],{priority:1});
 base(P,'pg_return','反閃撃',24,0,'enemy','反撃','反響に応じて威力を増し、すべて消費。',[hit(9,2,'enemy',{echoScale:14}),op('consumeEcho',0)]);
 base(P,'pg_cover','映鏡の庇護',34,2,'ally','支援防御','1人の味方を2T直接軽減で守り、自分に即時盾。',[deflect(24,'ally',2),shield(10)],{priority:1});
 ult(P,'鏡界・反照の城','allEnemies','固有奥義','全敵を挑発、自己軽減、反響を全消費して反撃。',[taunt(2,'allEnemies'),deflect(36,'self',2),hit(20,3,'allEnemies',{echoScale:9,attackScale:.75}),op('consumeEcho',0)],{priority:1});
 learn(P,'pg_provoke','万鏡の宣誓',43,3,'allEnemies','挑発','全敵を挑発し自身に軽減。',[taunt(2,'allEnemies'),deflect(26,'self',2)],{priority:1});
 learn(P,'pg_crystal','晶壁の連鎖',39,2,'party','軽減','味方全員に直接軽減。',[deflect(14,'party',2)],{priority:1});
 learn(P,'pg_lance','反光穿槍',41,2,'enemy','反撃','反響を全消費する高威力反撃。',[hit(24,3,'enemy',{echoScale:21}),op('consumeEcho',0)]);
 learn(P,'pg_anchor','不動の鏡柱',28,2,'self','防御','自己軽減と少量のE回復。',[deflect(34,'self',2),op('energy',13)],{priority:1});
 learn(P,'pg_brace','鏡盾の圧力',30,1,'enemy','崩し','低火力・専門崩しと挑発。',[hit(0,6,'enemy',{attackScale:.35}),taunt(2)],{priority:1});
 learn(P,'pg_echo','残光の回収',15,2,'self','反響','反響2を得る。反撃の準備。',[op('echo',2),shield(9,'self',1)]);
 learn(P,'pg_refract','屈折の陣',40,3,'party','防御','全員の直接軽減と持続盾。',[deflect(12,'party',2),shield(11,'party',2)],{priority:1});
 learn(P,'pg_riposte','返照の斬撃',36,2,'enemy','反撃','反響を温存する攻撃。対象に減衰。',[hit(19,2),status('sap',2,1)]);
 // Support: single use sheet music; timing matters and the support can't self-loop.
 const M='scoreweaver';
 base(M,'sw_motif','星音の指揮',22,1,'ally','共鳴譜','味方1人に共鳴譜。次のE消費・非奥義技の与ダメージ+15%、E12返却、奥義+1。',[song(12)],{priority:1});
 base(M,'sw_chorus','星輪の合奏',43,2,'party','共鳴譜','自身以外の全員に共鳴譜。',[song(9,'party',2,12)],{priority:1});
 base(M,'sw_beat','拍節の響き',28,1,'enemy','妨害','小攻撃と鈍足、味方を加速。',[hit(2,1),status('slow',2,1),status('haste',2,1,'party')]);
 base(M,'sw_rest','静奏の幕間',16,2,'self','準備','自身のEを回復し、次の支援に備える。',[op('energy',27),op('shield',8,'self',{duration:1,fixed:true})]);
 ult(M,'星譜・暁天の大楽章','party','固有奥義','自身以外へ強力な共鳴譜、全員へ鼓舞II。',[song(19,'party',3,25),status('power',3,2,'party')],{priority:1});
 learn(M,'sw_solo','独奏の祝律',29,2,'ally','共鳴譜','強い単体共鳴譜。',[song(17,'ally',3,20)],{priority:1});
 learn(M,'sw_overture','疾奏の序曲',38,2,'party','加速','全員に加速IIと小共鳴譜。',[status('haste',3,2,'party'),song(8,'party',2,10)],{priority:1});
 learn(M,'sw_finale','終奏の残響',39,2,'enemy','攻撃支援','単体攻撃、脆弱II。',[status('vulnerable',3,2),hit(13,1)]);
 learn(M,'sw_chord','障壁の和音',36,2,'party','支援','持続盾と鼓舞。',[shield(13,'party',2),status('power',2,1,'party')],{priority:1});
 learn(M,'sw_cadence','響律の終止',31,2,'ally','共鳴譜','浄化と共鳴譜を付与。',[op('cleanse',2,'ally'),song(11,'ally',2,15)],{priority:1});
 learn(M,'sw_fortissimo','強奏の号令',49,3,'party','共鳴譜','強い全体共鳴譜。',[song(14,'party',3,20)],{priority:1});
 learn(M,'sw_counter','反響の不協和',34,2,'allEnemies','妨害','敵全体に減衰II。',[status('sap',2,2,'allEnemies')],{priority:1});
 learn(M,'sw_refrain','再奏の余韻',26,2,'ally','支援','味方のCD短縮とE回復。',[op('cooldown',1,'ally'),op('energy',16,'ally')]);
 // DPS: actual ammo validation, ammo costs are separate from E.
 const F='gunner';
 base(F,'gn_reload','手動装填',0,0,'self','装填','弾薬+2、E+14。攻撃も盾も行わない。',[op('ammo',2),op('energy',14)]);
 base(F,'gn_shot','狙撃砲',26,0,'enemy','砲撃','弾薬1消費。強めの単体射撃。',[hit(27,1,'enemy',{crit:12})],{ammoCost:1});
 base(F,'gn_pierce','穿甲弾',39,1,'enemy','障壁貫通','弾薬2消費。障壁30%貫通の高威力砲撃。',[hit(57,2,'enemy',{pierce:30})],{ammoCost:2});
 base(F,'gn_blast','炸裂散弾',38,1,'allEnemies','範囲','弾薬1消費。敵全体への砲撃。',[hit(17,1,'allEnemies')],{ammoCost:1});
 ult(F,'硝炎・星落とし','allEnemies','固有奥義','弾薬不要。敵全体に大火力、弾薬1補給。',[hit(53,3,'allEnemies',{pierce:15}),op('ammo',1)]);
 learn(F,'gn_quick','速装填',5,2,'self','装填','最速で弾薬3補給、E7回復。',[op('ammo',3),op('energy',7)],{priority:1});
 learn(F,'gn_slug','灼穿の徹甲弾',48,2,'enemy','砲撃','弾薬2消費。障壁45%貫通の大砲撃。',[hit(70,2,'enemy',{pierce:45})],{ammoCost:2});
 learn(F,'gn_rapid','連装掃射',33,1,'enemy','砲撃','弾薬1消費。会心補正付き連射。',[hit(35,1,'enemy',{crit:22})],{ammoCost:1});
 learn(F,'gn_rupture','殻割り火薬',29,1,'enemy','障壁除去','弾薬1消費。障壁を削ってから攻撃。',[op('strip',30,'enemy'),hit(13,2)],{ammoCost:1});
 learn(F,'gn_flare','火花の照明弾',25,1,'allEnemies','弱体','弾薬1消費。全敵に脆弱と炎印。',[status('vulnerable',2,1,'allEnemies'),status('burn',2,1,'allEnemies')],{ammoCost:1,priority:1});
 learn(F,'gn_meteor','災星砲撃',58,3,'allEnemies','範囲','弾薬3消費。敵全体に大火力。',[hit(45,2,'allEnemies',{pierce:15})],{ammoCost:3});
 learn(F,'gn_charge','集束砲',50,2,'enemy','単体火力','弾薬3消費。最大級の単体射撃。',[hit(90,3,'enemy',{crit:20})],{ammoCost:3});
 learn(F,'gn_recover','薬莢再生',12,2,'self','準備','弾薬1補給・E25回復。',[op('ammo',1),op('energy',25)]);
 // Interference: status-based disruption, not another generic stun or infinite BREAK.
 const B='binder';
 base(B,'bd_seal','封鍵の鎖',24,1,'enemy','術式封印','補助行動を次の1回だけ封じる（2T）。最速。',[seal(2)],{priority:1});
 base(B,'bd_dampen','特性の断章',30,1,'enemy','特性抑制','凶暴・再生・呪いを2T停止。最速。',[suppress(2)],{priority:1});
 base(B,'bd_cut','鎖刻み',29,0,'enemy','妨害','攻撃と減衰II。',[hit(8,1),status('sap',2,2)]);
 base(B,'bd_prison','縛界の檻',42,2,'allEnemies','妨害','全敵に鈍足II・脆弱I。',[status('slow',3,2,'allEnemies'),status('vulnerable',2,1,'allEnemies')],{priority:1});
 ult(B,'縛界・無響の封印陣','allEnemies','固有奥義','全敵を3T封印・特性抑制し、減衰IIを付与。',[seal(3,'allEnemies'),suppress(3,'allEnemies'),status('sap',3,2,'allEnemies')],{priority:1});
 learn(B,'bd_shatter','結界解体',26,1,'enemy','障壁除去','障壁を除去し、封印を付与。',[op('strip',37,'enemy'),seal(2)],{priority:1});
 learn(B,'bd_void','無響の領域',47,3,'allEnemies','特性抑制','全敵の特殊効果を3T停止。',[suppress(3,'allEnemies')],{priority:1});
 learn(B,'bd_cripple','封刻の槍',33,1,'enemy','崩し','低火力扱いで大きく崩し、敵に鈍足。',[hit(3,6,'enemy',{attackScale:.35}),status('slow',2,2)]);
 learn(B,'bd_corrupt','呪鎖の浸蝕',35,1,'enemy','毒・脆弱','毒II・脆弱IIを付与。',[status('poison',3,2),status('vulnerable',2,2)]);
 learn(B,'bd_field','二重封界',46,3,'allEnemies','術式封印','全敵の次の補助行動を封印。',[seal(3,'allEnemies')],{priority:1});
 learn(B,'bd_lock','絶律の鎖',36,2,'enemy','特性抑制','封印と特性抑制を同時に付与。',[seal(3),suppress(2)],{priority:1});
 learn(B,'bd_hollow','虚鎖の一閃',42,2,'enemy','火力・妨害','脆弱II付与後に攻撃。',[status('vulnerable',3,2),hit(24,1)]);
 learn(B,'bd_storm','封印破砕波',49,3,'allEnemies','障壁除去','全敵の障壁を削り、低火力・崩し。',[op('strip',25,'allEnemies'),hit(5,3,'allEnemies',{attackScale:.45})]);
 // Generic new stats apply to every class and remain capped; no old gear is removed.
 Object.assign(LABEL,{directResist:'直接被ダメ軽減%',pierce:'障壁貫通%',affixDamage:'特性持ち特効%',paidRefund:'高消費行動E返却'});
 const gear=(slot,prefix,rows)=>rows.forEach(([name,stats],i)=>{const id=prefix+(i+1);G[id]={id,name,slot,stats};});
 gear('weapon','v41w',[
 ['反光の鏡槍',{atk:4,armor:2,directResist:3}],['星譜の指揮杖',{atk:2,paidRefund:2,speedMin:3}],['硝炎の手砲',{atk:8,pierce:6}],['封鍵の鎖刃',{atk:4,affixDamage:7,break:1}],
 ['白磁の大盾槌',{atk:4,hp:8,shield:5}],['断星の弓',{atk:6,pierce:5,crit:4}],['冥晶の短刀',{atk:5,affixDamage:8}],['月鈴の音杖',{atk:3,heal:8,hot:7}],
 ['紺碧の双剣',{atk:7,crit:3,speedMax:4}],['星鉄の破砕剣',{atk:5,break:1,breakDamage:8}],['深層の魔弾銃',{atk:5,highCost:7,pierce:3}],['環律の魔導書',{atk:3,energy:5,paidRefund:2}]
 ]);
 gear('armor','v41a',[
 ['鏡鱗の甲冑',{hp:14,armor:4,directResist:3}],['星奏の演奏衣',{hp:8,speedMin:4,paidRefund:1}],['爆煙の外套',{hp:7,armor:2,pierce:4}],['封術の法衣',{hp:9,affixDamage:5,bleedGuard:2}],
 ['月環の祭服',{hp:9,heal:8,hot:7}],['夜鉄の重鎧',{hp:17,armor:4}],['空翔の軽装',{hp:7,speedMin:5,speedMax:5}],['硝晶の防弾衣',{hp:10,armor:3,directResist:2}],
 ['星壁の外衣',{hp:8,shield:7}],['灰燼の法衣',{hp:9,damage:4}],['黎明の法被',{hp:8,startEnergy:5,paidRefund:1}],['無音の纏布',{hp:10,crit:3,affixDamage:4}]
 ]);
 gear('accessory','v41x',[
 ['反響の鏡片',{hp:6,directResist:3}],['調律の音叉',{paidRefund:2,speedMax:4}],['徹甲の照準器',{pierce:6,crit:4}],['封印の枷飾り',{affixDamage:7,break:1}],
 ['暁色の耳飾り',{heal:8,hot:8}],['黒曜の首環',{hp:8,armor:3}],['残光の弾倉飾り',{atk:4,highCost:5}],['月泉の砂時計',{energy:8,startEnergy:4}],
 ['鏡晶の腕輪',{shield:5,directResist:2}],['紫電の指輪',{speedMin:4,crit:5}],['終淵の鍵片',{boss:7,affixDamage:4}],['破砕の羅針盤',{breakDamage:9,pierce:3}]
 ]);
 const relic=(id,name,rarity,stats,note='')=>L[id]={name,rarity,stats,description:Object.entries(stats).map(([k,v])=>LABEL[k]+' +'+v).join(' / ')+(note?'。'+note:'')};
 // New relics are in ordinary rarity rolls, not guaranteed drops.
 relic('v41_mirror','曇りなき鏡片','common',{directResist:3,hp:5});
 relic('v41_music','欠けた五線譜','common',{speedMin:3,paidRefund:1});
 relic('v41_powder','硝晶の薬莢','common',{atk:3,pierce:4});
 relic('v41_latch','錆びた封鍵','common',{affixDamage:6});
 relic('v41_wick','祈灯の芯','common',{hot:7,heal:5});
 relic('v41_scale','蒼鉄の鱗','common',{armor:2,hp:5});
 relic('v41_feather','旋風の小羽','common',{speedMax:7});
 relic('v41_oasis','月泉の雫','common',{energy:5,startEnergy:3});
 relic('v41_prism','万華鏡の心核','rare',{directResist:5,shield:4});
 relic('v41_tuning','星律の音叉','rare',{paidRefund:2,speedMin:4});
 relic('v41_shell','穿界の弾芯','rare',{pierce:10,atk:3});
 relic('v41_chain','閉界の鎖環','rare',{affixDamage:12,break:1});
 relic('v41_ember','星炎の杯','rare',{highCost:7,crit:3});
 relic('v41_glass','透光の祭器','rare',{heal:8,hot:9});
 relic('v41_crush','崩星の礫','rare',{breakDamage:16,atk:2});
 relic('v41_quartz','刻晶の砂','rare',{speedMin:5,speedMax:7});
 relic('v41_ark','無窮を映す大鏡','legendary',{directResist:7,hp:12,shield:5});
 relic('v41_symphony','暁天の楽譜','legendary',{paidRefund:3,energy:6,speedMin:5});
 relic('v41_cannon','星喰らいの砲芯','legendary',{pierce:16,highCost:8,crit:5});
 relic('v41_seal','終淵を閉ざす鍵','legendary',{affixDamage:18,boss:8,break:1});
 // Explicit wrappers keep the new owner lists coherent across browser/server.
 const knownSkills=p=>[...R.COMMON,...C[p.classId].skills,...(p.level>=4?[C[p.classId].ultimate]:[]),...(p.learned||[]).filter(k=>S[k]?.learnable&&S[k].owner===p.classId)];
 const starter=p=>C[p.classId].skills.slice();
 const learnableFor=p=>Object.keys(S).filter(k=>S[k].learnable&&S[k].owner===p.classId);
 const skillList=p=>[...R.COMMON,...(p.loadout||starter(p)).filter(k=>!R.fixed(k)&&knownSkills(p).includes(k)).slice(0,R.MAX_LOADOUT),...(p.level>=4?[C[p.classId].ultimate]:[])];
 return {...R,starter,skillList,knownSkills,learnableFor,LEARNABLE:Object.keys(S).filter(k=>S[k].learnable)};
});
