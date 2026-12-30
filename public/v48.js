'use strict';
((root,factory)=>{if(typeof module==='object'&&module.exports)module.exports=factory;else root.ExpandAbyssward48=factory;})(globalThis,R=>{
 const {CLASSES:C,SKILLS:S,GEAR:G,RELICS:L,STAT_LABELS:LABEL}=R;
 const M='voidmage',H='lifebinder',T='bloodguard',D='soulreaper';
 const o=(type,value,target='self',extra={})=>({type,value,target,...extra});
 const hit=(value,points=0,target='enemy',extra={})=>o('hit',value,target,{points,...extra});
 const status=(type,tier,turns,target='enemy')=>o(type,turns,target,{tier});
 const shield=(value,target='self',duration=1)=>o('shield',value,target,{duration});
 const gain=(key,value,by=null)=>o('resourceGain',value,'self',{key,by});
 const fast={priority:1},late={priority:-1},cost=resourceCost=>({resourceCost});
 const hp=hpCost=>({hpCost});
 const select=(maxTargets,otherOnly=false)=>({maxTargets,otherOnly});
 const heal=(values)=>o('heal',values[0],'selected',{values});
 const hot=(values,duration)=>o('hot',values[0],'selected',{values,duration});
 const drain=(pct,ratio,duration)=>o('drainBarrier',pct,'selected',{ratio,duration});
 const add=(id,data)=>C[id]={...data,skills:[],ultimate:'u_'+id};
 const skill=(id,k,name,cost,cd,target,tag,description,effects,extra={})=>{
  S[k]={name,cost,cd,target,tag,description,effects,owner:id,magic:id!==T||extra.magic===true,attack:effects.some(e=>e.type==='hit'),...extra};
  if(!extra.learnable&&!extra.ultimate)C[id].skills.push(k);
 };
 // Explicit helpers avoid positional ambiguity.
 const l=(id,k,name,e,cd,t,tag,desc,ops,extra={})=>skill(id,k,name,e,cd,t,tag,desc,ops,{...extra,learnable:true});
 const u=(id,name,t,desc,ops,extra={})=>skill(id,'u_'+id,name,28,1,t,'固有奥義',desc,ops,{...extra,ultimate:true});
 add(M,{name:'禁理の魔導士',role:'魔法DPS / HP代償・虚蝕',hp:103,atk:23,color:'#cf98ff',mark:'禁',speed:[26,68],description:'己の生命を禁術に変え、虚蝕を蓄積。高威力の魔法で放出する。HPを削るため回復・盾・E供給との連携が重要。',passive:'禁理：虚蝕開始1・最大6。代償技は最大HPの指定割合を先払い（盾・防御無視、必要HP未満は使用不可）。虚蝕を使う大技は火力が高い。',passiveStats:{highCost:4},resource:{key:'void',name:'虚蝕',start:1,max:6,description:'禁術の代償で獲得。強力な放出技で消費。HP不足時は代償技を選べない。'}});
 skill(M,'vm_bolt','虚蝕の魔弾',27,0,'enemy','代償・単体','最大HP8%を代償に単体高威力魔法、虚蝕+1。',[hit(23,0,'enemy',{attackScale:1.1}),gain('void',1)],hp(.08));
 skill(M,'vm_rain','禁界の降雨',36,1,'allEnemies','代償・範囲','最大HP10%を代償に全体攻撃、虚蝕+2。',[hit(14,0,'allEnemies',{attackScale:.9}),gain('void',2)],hp(.10));
 skill(M,'vm_burst','虚星の解放',43,1,'enemy','虚蝕消費','虚蝕2消費。代償なしの高威力単体魔法。',[hit(53,1,'enemy',{attackScale:1.25,pierce:15})],cost(2));
 skill(M,'vm_meditate','禁書の黙読',12,2,'self','E・安全準備','HP代償なし、E30回復、虚蝕+1。',[o('energy',30),gain('void',1)],{magic:false});
 l(M,'vm_sear','灼命の契約',18,2,'self','代償・強化','最大HP12%を代償に、鼓舞IV・虚蝕+3。',[status('power',4,3,'self'),gain('void',3)],{...hp(.12),...fast});
 l(M,'vm_lance','穿界の禁槍',32,1,'enemy','代償・貫通','最大HP12%を代償、障壁40%貫通、虚蝕+2。',[hit(32,1,'enemy',{attackScale:1.15,pierce:40}),gain('void',2)],hp(.12));
 l(M,'vm_cataclysm','虚界崩落',53,2,'allEnemies','虚蝕消費・範囲','虚蝕3消費で高威力の全体魔法。',[hit(37,0,'allEnemies',{attackScale:1.05})],cost(3));
 l(M,'vm_rupture','絶理の穿孔',55,2,'enemy','代償・極大','虚蝕3と最大HP12%を消費する最遅の強力な一撃。',[hit(93,2,'enemy',{attackScale:1.35,pierce:30})],{...hp(.12),...cost(3),...late});
 l(M,'vm_quick','瞬蝕の閃光',29,1,'enemy','代償・先制','最大HP6%を代償に最速の攻撃、虚蝕+1。',[hit(13,0,'enemy',{attackScale:.95}),gain('void',1)],{...hp(.06),...fast});
 l(M,'vm_twins','双極虚星',44,2,'randomDistinct','虚蝕消費・分散','虚蝕2消費。ランダムな敵2体へ高威力。',[hit(33,0,'randomDistinct',{count:2,attackScale:1.15})],cost(2));
 l(M,'vm_aegis','無光の被衣',23,2,'self','防御・虚蝕消費','虚蝕1消費。自身に持続盾とE18。',[shield(25,'self',2),o('energy',18)],{...cost(1),...fast});
 l(M,'vm_echo','逆理の還流',28,2,'self','代償・E蓄積','最大HP9%を代償、E45回復、虚蝕+2。',[o('energy',45),gain('void',2)],hp(.09));
 u(M,'禁理・終極虚星','enemy','最大HP10%を代償、虚蝕残量×10基礎加算、全消費。',[hit(73,2,'enemy',{attackScale:1.4,resourceKey:'void',resourceScale:10,pierce:25}),o('resourceConsume',0,'self',{key:'void'})],{...hp(.10),...late});
 add(H,{name:'白環の導療師',role:'回復 / 選択集中・精密治癒',hp:99,atk:14,color:'#b0e6d6',mark:'環',speed:[38,80],description:'生存する味方から1～3人を指定し、人数に応じた回復を行う。対象外に回復しないため背水維持中の味方を避けられる。',passive:'白環の導き：即時与回復+12%。選択回復は対象が少ないほど1人あたりの回復量が高い。選択した対象以外には効果なし。',passiveStats:{heal:12}});
 skill(H,'lb_treat','白環の選癒',32,0,'selected','選択・即時','1〜3人を選ぶ。人数が少ないほど1人あたりの回復力が高い。',[heal([52,34,23])],select(3));
 skill(H,'lb_emergency','瞬命の白光',36,1,'selected','選択・最速','1〜2人へ最速の緊急回復。',[heal([62,36])],{...select(2),...fast});
 skill(H,'lb_clean','浄環の指先',32,1,'selected','選択・浄化','1〜3人の全弱体を解除して即時回復。',[o('cleanse',2,'selected'),heal([22,17,12])],{...select(3),...fast});
 skill(H,'lb_rest','静謐の祈り',12,2,'self','E準備','自身E+32と小さな即時盾。',[o('energy',32),shield(9,'self',1)],{magic:false});
 l(H,'lb_regen','月白の環流',39,2,'selected','選択・持続','1〜3人へ持続回復3T。',[hot([25,17,12],3)],select(3));
 l(H,'lb_guard','白環の加護',32,2,'selected','回復・軽減','1〜2人に即時回復と直接軽減18%/2T。',[heal([34,22]),o('deflect',18,'selected',{duration:2})],{...select(2),...fast});
 l(H,'lb_tri','三環の祝祷',48,2,'selected','高威力・選択','1〜3人に高めの即時回復。敵の攻撃後を狙う最遅。',[heal([82,52,37])],{...select(3),...late});
 l(H,'lb_suture','命脈の縫合',30,1,'ally','単体・即時','指定した1人を回復し持続盾を付与。',[o('heal',35,'ally'),shield(18,'ally',2)]);
 l(H,'lb_dot','浄血の輪',25,1,'selected','選択・持続異常解除','1〜3人の出血・毒・炎印を解除し、小回復。',[o('cleanse',2,'selected',{dots:true}),heal([19,15,11])],{...select(3),...fast});
 l(H,'lb_mana','光脈の分配',25,2,'selected','選択・E','1〜3人にE12と小回復。',[o('energy',12,'selected'),heal([15,11,8])],{...select(3),...fast});
 l(H,'lb_seal','白晶の祈盾',35,2,'selected','選択・盾','1〜3人に持続盾2Tと回復。',[shield(18,'selected',2),heal([27,19,14])],{...select(3),...fast});
 l(H,'lb_ray','白環の光条',29,1,'enemy','攻撃・弱体','小威力の魔法で敵を牽制、脆弱II。',[status('vulnerable',2,2),hit(4,0,'enemy',{attackScale:.65})]);
 u(H,'白環・三命の誓祷','selected','選んだ1〜3人を全弱体解除し、強力な即時回復と持続回復。',[o('cleanse',2,'selected'),heal([112,75,54]),hot([24,17,12],2)],{...select(3),...fast});
 add(T,{name:'血契の守護者',role:'特殊タンク / 味方HP→盾・肩代わり',hp:137,atk:17,color:'#e197a0',mark:'契',speed:[31,73],description:'味方からHPを借り受けて自身の持続盾を形成し、攻撃を肩代わりする。味方のHP40%を下回る吸収は行わない。',passive:'血契の盟約：防御+4、最大HPの高いビルドで盾上限が増える。血契の吸収は最低40%HPを残し、実際に吸収できたHPからのみ盾を生成する。',passiveStats:{armor:4}});
 skill(T,'bg_siphon','血盟の徴収',25,0,'selected','吸収・肩代わり','味方1〜2人から各最大HP10%を吸収し2.1倍の自己持続盾2T。肩代わり38%。',[drain(.10,2.1,2),o('intercept',38)],{...select(2,true),...fast});
 skill(T,'bg_cover','血鎧の誓戒',26,1,'self','代償なし・肩代わり','味方HPを吸収せず自己盾と肩代わり30%。',[shield(23,'self',2),o('intercept',30)],fast);
 skill(T,'bg_taunt','紅契の挑発',23,1,'enemy','挑発・軽減','敵を2T挑発し、自身に直接軽減22%/2T。',[o('taunt',2,'enemy'),o('deflect',22,'self',{duration:2})],fast);
 skill(T,'bg_bash','血鎧の撃鉄',28,0,'enemy','攻撃・崩し','防御参照の打撃、崩し4。',[hit(7,4,'enemy',{attackScale:.85,armorScale:.35,armorCap:17})]);
 l(T,'bg_covenant','深紅の盟約',38,2,'selected','大吸収・肩代わり','味方1〜3人から各最大HP15%を吸収、2.2倍の自己持続盾2T、肩代わり55%。',[drain(.15,2.2,2),o('intercept',55)],{...select(3,true),...fast});
 l(T,'bg_long','緋晶の血壁',30,2,'selected','吸収・長期盾','味方1〜2人から各最大HP10%を吸収、2.5倍の持続盾3T。肩代わりなし。',[drain(.10,2.5,3)],{...select(2,true),...fast});
 l(T,'bg_stand','不還の守誓',38,2,'self','代償なし・強防御','自身の盾、直接軽減30%/2T、肩代わり40%。',[shield(32,'self',1),o('deflect',30,'self',{duration:2}),o('intercept',40)],fast);
 l(T,'bg_return','返契の刃',35,1,'enemy','攻撃・防御','防御を参照する単体打撃と小自己盾。',[hit(19,3,'enemy',{attackScale:.85,armorScale:.6,armorCap:24}),shield(12)]);
 l(T,'bg_solid','凝血の結界',33,2,'selected','吸収・防御','味方1〜3人から各最大HP7%を吸収し2.3倍の持続盾2T、自身に直接軽減20%。',[drain(.07,2.3,2),o('deflect',20,'self',{duration:2})],{...select(3,true),...fast});
 l(T,'bg_multitaunt','血界の挑戦',39,3,'allEnemies','全体挑発','全敵に挑発2T、自身に直接軽減26%。',[o('taunt',2,'allEnemies'),o('deflect',26,'self',{duration:2})],fast);
 l(T,'bg_restore','静血の休息',12,2,'self','準備・自己盾','E28回復、固定即時盾12。',[o('energy',28),o('shield',12,'self',{fixed:true,duration:1})],{magic:false});
 l(T,'bg_break','鎖血の砕撃',39,2,'enemy','崩し・挑発','最速の純崩し寄りの一撃、崩し8、挑発2T。',[hit(1,8,'enemy',{attackScale:.25}),o('taunt',2,'enemy')],fast);
 u(T,'血契・万血の赤城','self','味方HPを吸収せず大型持続盾と軽減35%、肩代わり65%。',[shield(62,'self',2),o('deflect',35,'self',{duration:2}),o('intercept',65)],fast);
 add(D,{name:'幽刈の死鎌士',role:'妨害 / 魂刈り・崩し',hp:90,atk:16,color:'#b6b8df',mark:'鎌',speed:[36,79],description:'崩し攻撃で魂片を集め、BREAK中や倒した敵からさらに魂を回収。魂片を使って敵の攻撃・体勢・弱点を支配する。',passive:'冥葬：崩し補正+1。魂片開始1・最大6。魂刈り技は命中で魂片を獲得し、BREAK中・撃破した敵への刈り取りで追加獲得。',passiveStats:{break:1},resource:{key:'souls',name:'魂片',start:1,max:6,description:'魂刈りの命中で獲得。刈り取りの対象がBREAK中または撃破済みなら追加魂片獲得（異なる敵数、各技上限）。弱体・崩しに消費。'}});
 const harvest=(max=1)=>[gain('souls',max,'hit'),gain('souls',max,'broken')];
 skill(D,'sr_reap','魂刈りの鎌',25,0,'enemy','崩し・魂片','敵の体勢を削り、魂片を回収。BREAK中・撃破で追加。',[hit(2,5,'enemy',{attackScale:.5}),...harvest()]);
 skill(D,'sr_decay','冥鎖の刻印',28,1,'enemy','減衰・崩し','減衰IIと小打撃・崩し3、魂片獲得。',[status('sap',2,3),hit(0,3,'enemy',{attackScale:.4}),...harvest()],fast);
 skill(D,'sr_crack','魂殻断ち',33,1,'enemy','魂片消費・崩し','魂片2消費。高崩し10、脆弱II。',[status('vulnerable',2,2),hit(3,10,'enemy',{attackScale:.30})],cost(2));
 skill(D,'sr_field','幽葬の帳',38,2,'allEnemies','魂片消費・全体弱体','魂片2消費。全敵に減衰II・鈍足II。',[status('sap',2,2,'allEnemies'),status('slow',2,3,'allEnemies')],{...cost(2),...fast});
 l(D,'sr_sweep','葬鎌の輪',38,1,'allEnemies','範囲崩し・魂片','全敵に崩し3、命中・BREAK対象で魂片最大4。',[hit(1,3,'allEnemies',{attackScale:.45}),...harvest(2)]);
 l(D,'sr_weak','死印の刻鎖',34,1,'enemy','魂片消費・脆弱','魂片2消費、脆弱IV/3T。',[status('vulnerable',4,3)],{...cost(2),...fast});
 l(D,'sr_slow','冥路の門',32,2,'allEnemies','魂片消費・減速','魂片1消費、全敵に鈍足IIIと小範囲崩し。',[status('slow',3,3,'allEnemies'),hit(-1,2,'allEnemies',{attackScale:.35})],{...cost(1),...fast});
 l(D,'sr_purge','魂衣剥離',30,1,'enemy','解除・障壁削り','有益効果1つ・障壁28を除去して崩し4、魂片1。',[o('dispel',1,'enemy'),o('strip',28,'enemy'),hit(0,4,'enemy',{attackScale:.3}),...harvest()]);
 l(D,'sr_execute','冥断の収穫',42,2,'enemy','魂片消費・崩し','魂片3消費、最遅高崩し14。',[hit(7,14,'enemy',{attackScale:.35,pierce:15})],{...cost(3),...late});
 l(D,'sr_dread','死霊の威圧',35,2,'enemy','魂片消費・減衰','魂片2消費、最速で減衰IV/2T。',[status('sap',4,2)],{...cost(2),...fast});
 l(D,'sr_breathe','幽魂の静寂',12,2,'self','魂片・E準備','E30回復、魂片+1。',[o('energy',30),gain('souls',1)],{magic:false});
 l(D,'sr_shard','冥鎌の散刃',39,2,'randomDistinct','分散・崩し','ランダム最大3体に各崩し4、魂片最大4。',[hit(2,4,'randomDistinct',{count:3,attackScale:.45}),...harvest(2)]);
 u(D,'幽刈・黄泉葬魂陣','allEnemies','全敵に脆弱III・減衰III。魂片をすべて消費して全敵の崩しを増加。',[status('vulnerable',3,3,'allEnemies'),status('sap',3,2,'allEnemies'),hit(5,5,'allEnemies',{attackScale:.5,resourceBreakKey:'souls',resourceBreakScale:1}),o('resourceConsume',0,'self',{key:'souls'})],fast);
 // Equipment is freely usable; new combinations serve each playstyle rather than hard-locking a slot.
 const gear=(slot,rows)=>rows.forEach(([id,name,stats])=>G[id]={id,name,slot,stats});
 gear('weapon',[
 ['v48_w1','虚理の魔導書',{atk:7,highCost:5}],['v48_w2','断命の星杖',{atk:6,pierce:6,damage:3}],
 ['v48_w3','白環の導療杖',{heal:12,atk:2}],['v48_w4','三命の鈴杖',{heal:8,regen:2}],
 ['v48_w5','血盟の大盾',{armor:5,hp:10}],['v48_w6','紅契の鎖槌',{atk:4,armor:4,break:1}],
 ['v48_w7','幽魂の大鎌',{break:2,atk:4}],['v48_w8','葬印の刈刃',{break:1,vulnDamage:8,speedMin:3}]
 ]);
 gear('armor',[
 ['v48_a1','禁理の外套',{hp:12,highCost:4}],['v48_a2','深蝕の法衣',{hp:9,damage:4,regen:1}],
 ['v48_a3','白環の祭衣',{hp:9,heal:9}],['v48_a4','浄光の装束',{hp:10,heal:5,speedMin:4}],
 ['v48_a5','血晶の重鎧',{hp:18,armor:4}],['v48_a6','緋盟の護衣',{hp:14,directResist:4}],
 ['v48_a7','葬魂の法衣',{hp:10,break:1,armor:2}],['v48_a8','無音の冥衣',{hp:9,speedMin:5,breakDamage:7}]
 ]);
 gear('accessory',[
 ['v48_x1','虚星の禁印',{highCost:6,hp:8}],['v48_x2','背理の宝珠',{damage:5,regen:1}],
 ['v48_x3','白環のロザリオ',{heal:11}],['v48_x4','三命の腕輪',{heal:7,energy:5}],
 ['v48_x5','血晶の契環',{hp:15,armor:2}],['v48_x6','紅契のペンダント',{hp:12,directResist:3}],
 ['v48_x7','冥刈の首飾り',{break:2}],['v48_x8','幽魂の瞳',{break:1,speedMin:4}]
 ]);
 const relic=(id,name,rarity,stats)=>L[id]={name,rarity,stats,description:Object.entries(stats).map(([k,v])=>LABEL[k]+' +'+v).join(' / ')+'。'};
 relic('vm_ink','禁書の墨滴','common',{highCost:4,hp:5});relic('vm_star','虚星の涙','rare',{damage:7,regen:2});relic('vm_grimoire','終理の頁','legendary',{highCost:8,damage:8,pierce:7});
 relic('lb_bell','白環の小鈴','common',{heal:6,speedMin:2});relic('lb_prism','三命の結晶','rare',{heal:12,energy:5});relic('lb_lotus','光環の聖蓮','legendary',{heal:17,hot:7,regen:2});
 relic('bg_oath','血盟の印章','common',{hp:7,armor:2});relic('bg_vial','緋血の聖杯','rare',{hp:15,directResist:4});relic('bg_heart','赤城の心臓','legendary',{hp:22,armor:4,directResist:5});
 relic('sr_bone','葬鐘の骨片','common',{break:1,speedMin:2});relic('sr_chime','冥魂の鈴','rare',{break:2,breakDamage:9});relic('sr_gate','黄泉の墓標','legendary',{break:2,speedMin:5,vulnDamage:10});
 // Existing professions: preserve unique niches, sharpen alternatives to the four additions.
 S.shatter.cost=28;S.shatter.effects[0].points=6;S.shatter.description='低コストの単体崩し。魂片などの専用資源が不要。';
 S.hex.effects[0].tier=2;S.hex.description='脆弱IIを先に与える単体魔法。';
 S.pc_comet.effects[0].value=35;S.pc_comet.description='爆熱1消費。爆炎を単体に集束し、代償なしで火力を出す。';
 S.v4_warden_0.effects.find(x=>x.type==='heal').value=16;S.v4_warden_0.description='最速の全体浄化と即時回復。4〜6人の危機に対応。';
 S.elixir.effects.sort((a,b)=>Number(b.type==='cleanse')-Number(a.type==='cleanse'));S.elixir.description='味方1人の出血・毒・炎印を先に解除し、即時回復。';
 S.acid.effects[0].value=23;S.acid.description='低コストの障壁削り、脆弱、補助攻撃。';
 S.soul_pact.effects[0].value=20;S.soul_pact.description='味方1人に持続盾と鼓舞。自己吸収型の攻撃との切り替え。';
 S.piercing_arrow.effects[0].value=40;S.piercing_arrow.description='高会心率の長距離単体攻撃。HP代償なし。';
 // All class helpers must use the final skill registry, including skills added after v4.6.
 R.HEALERS=[...R.HEALERS,H];
 R.fixed=k=>R.COMMON.includes(k)||!!S[k]?.ultimate;
 R.starter=p=>C[p.classId].skills.slice();
 R.knownSkills=p=>[...R.COMMON,...C[p.classId].skills,...(p.level>=4?[C[p.classId].ultimate]:[]),...(p.learned||[]).filter(k=>S[k]?.learnable&&S[k].owner===p.classId)];
 R.learnableFor=p=>Object.keys(S).filter(k=>S[k].learnable&&S[k].owner===p.classId);
 R.skillList=p=>[...R.COMMON,...(p.loadout||R.starter(p)).filter(k=>!R.fixed(k)&&R.knownSkills(p).includes(k)).slice(0,R.MAX_LOADOUT),...(p.level>=4?[C[p.classId].ultimate]:[])];
 R.LEARNABLE=Object.keys(S).filter(k=>S[k].learnable);
 R.RESOURCE_KEYS=[...new Set(Object.values(C).map(c=>c.resource?.key).filter(Boolean))];
 R.resourceForSkill=s=>s?.resourceCost?{...C[s.owner].resource,cost:s.resourceCost}:s?.ammoCost?{...C.gunner.resource,cost:s.ammoCost}:null;
 R.hpPrice=(p,s)=>s?.hpCost?Math.ceil(p.maxHp*s.hpCost):0;
 R.drainRatio=(op,rank=1)=>Math.min(3,op.ratio+Math.floor((rank-1)/3)*.1);
 R.drainForecast=(p,targets,op,rank=1)=>{
  const ratio=R.drainRatio(op,rank);
  const capacity=Math.max(0,Math.floor(p.maxHp*.55)-(p.shield||0)-(p.barriers||[]).reduce((n,b)=>n+b.amount,0));
  let budget=Math.floor(capacity/ratio+1e-9),total=0;const donors=[];
  for(const t of targets){if(!t||t.id===p.id||t.hp<=0)continue;
   const amount=Math.max(0,Math.min(Math.floor(t.maxHp*op.value),t.hp-Math.ceil(t.maxHp*.40),budget));
   budget-=amount;total+=amount;donors.push({id:t.id,amount});
  }
  return {ratio,donors,total,shield:Math.min(capacity,Math.floor(total*ratio+1e-9))};
 };
 R.skillBlock=(p,k)=>p.effects?.stun&&k!=='guard'?'気絶：行動不能':p.effects?.silence&&S[k]?.magic?'沈黙：魔法系スキル使用不可':p.effects?.paralysis&&S[k]?.attack?'麻痺：攻撃系スキル使用不可':'';
 // Roles cover all 24 professions. Pair-specific advice supplements party coverage.
 const groups={tank:['sentinel','monk','prismguard',T],dps:['duelist','arcanist','berserker','ranger','spellblade','soulweaver','gunner','pyroclast','volleyer',M],healer:['warden','alchemist',H],support:['oracle','chrono','scoreweaver','wardweaver'],debuff:['binder','hexplague',D]};
 const roleNames={tank:'タンク',dps:'火力',healer:'回復',support:'支援',debuff:'妨害'};
 R.ROLE_NAMES=roleNames;R.CLASS_ROLES=Object.fromEntries(Object.entries(groups).flatMap(([role,ids])=>ids.map(id=>[id,role])));
 const pair=(a,b)=>{const roles=[R.CLASS_ROLES[a],R.CLASS_ROLES[b]];const is=(x,y)=>a===x&&b===y||a===y&&b===x;const withRole=(id,role)=>a===id&&roles[1]===role||b===id&&roles[0]===role;
  if(a===b)return null;
  if(is(H,T))return {weight:5,text:'選択回復で吸収したHPを補い、血契の盾と肩代わりを維持'};
  if(is(H,'berserker'))return {weight:5,text:'回復対象から狂戦士を外し、背水状態を維持'};
  if(withRole(M,'healer'))return {weight:5,text:'禁術のHP代償を回復して火力を維持'};
  if(is(T,'berserker'))return {weight:2,text:'吸収で背水圏に調整可能（HP管理に注意）'};
  if(is(D,'scoreweaver'))return {weight:5,text:'崩奏譜と魂刈りでBREAK・OVERBREAKを促進'};
  if(is(D,'monk')||is(D,'arcanist'))return {weight:4,text:'崩しを集中させBREAK・魂片獲得を狙う'};
  if(is('binder','hexplague'))return {weight:4,text:'術式封印と治癒阻害でボスの回復を二重に対策'};
  if(is('prismguard','wardweaver')||is(T,'wardweaver'))return {weight:3,text:'持続盾で肩代わり・被弾を支える'};
  if(withRole(M,'support'))return {weight:3,text:'E・CD・盾・譜で高消費の禁術を補助'};
  if((a==='oracle'||b==='oracle')&&roles.includes('dps'))return {weight:3,text:'E供給で高火力技の手数を維持'};
  if((a==='scoreweaver'||b==='scoreweaver')&&roles.includes('dps'))return {weight:3,text:'共鳴譜と強奏譜で火力を増幅'};
  if((a==='chrono'||b==='chrono')&&roles.includes('dps'))return {weight:3,text:'CD短縮で大技の使用回数を増やす'};
  if(roles.includes('dps')&&roles.includes('debuff'))return {weight:3,text:'脆弱・崩し・妨害で火力の好機を作る'};
  if(roles.includes('tank')&&roles.includes('healer'))return {weight:3,text:'肩代わりと回復で前線を維持'};
  if(roles.includes('dps')&&roles.includes('tank'))return {weight:2,text:'守りを任せて火力行動に集中'};
  if(roles.includes('healer')&&roles.includes('dps'))return {weight:2,text:'攻撃役のHPを維持'};
  if(roles.includes('support')&&roles.includes('tank'))return {weight:2,text:'支援で防御行動の継続を補助'};
  return null;
 };
 R.compositionAdvice=(players,myId)=>{
  const others=players.filter(p=>p.id!==myId&&C[p.classId]);const n=Math.min(6,Math.max(2,players.length));
  const need=n<=2?{dps:1,healer:1}:n===3?{dps:1,tank:1,healer:1}:n===4?{dps:1,tank:1,healer:1,support:1}:n===5?{dps:2,tank:1,healer:1,debuff:1}:{dps:2,tank:1,healer:1,debuff:1,support:1};
  const counts=Object.fromEntries(Object.keys(groups).map(k=>[k,others.filter(p=>R.CLASS_ROLES[p.classId]===k).length]));
  const candidates=Object.keys(C).map(id=>{const role=R.CLASS_ROLES[id],missing=Math.max(0,(need[role]||0)-counts[role]);
   const pairs=others.flatMap(p=>{const v=pair(id,p.classId);return v?[{playerId:p.id,classId:p.classId,...v}]:[];}).sort((a,b)=>b.weight-a.weight);
   const coverage=missing?(role==='healer'?8:role==='tank'?7:6)+missing:0;
   const score=coverage+pairs.slice(0,3).reduce((v,p)=>v+p.weight,0)-others.filter(p=>p.classId===id).length*3-Math.max(0,counts[role]-(need[role]||0)+1)*2;
   return {classId:id,role,score,missing:!!missing,pairs,reason:missing?'不足している'+roleNames[role]+'を補える':pairs[0]?.text||'別の役割との組み合わせも有効'};
  }).sort((a,b)=>b.score-a.score||a.classId.localeCompare(b.classId));
  return {counts,need,candidates};
 };
 return R;
});
