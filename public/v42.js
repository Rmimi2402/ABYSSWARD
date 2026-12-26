'use strict';
((root,factory)=>{if(typeof module==='object'&&module.exports)module.exports=factory;else root.ExpandAbyssward42=factory;})(globalThis,R=>{
 const S=R.SKILLS;
 // Bounded shields for the free E recovery action. No shield-stat multiplier.
 S.focus.description='即時盾5＋レベル補正（4Lvごとに+1、最大14）＋防御力補正（防御6ごとに+1、最大6）。合計最大25。E+18。盾性能補正は無効。';
 S.focus.effects=[{type:'shield',value:5,target:'self',focusScaling:true},{type:'energy',value:18,target:'self'}];
 const hit=(target,count,attackScale,value,points,extra={})=>({type:'hit',target,count,attackScale,value,points,...extra});
 const distinct=(count,scale,value,points,extra)=>hit('randomDistinct',count,scale,value,points,extra);
 const random=(count,scale,value,points,extra)=>hit('randomHits',count,scale,value,points,extra);
 const revise=(k,target,tag,description,effects)=>Object.assign(S[k],{target,tag,description,effects});
 const learn=(owner,k,name,cost,cd,target,description,effects,more={})=>S[k]={name,cost,cd,target,tag:target==='randomDistinct'?'分散攻撃':'ランダム連撃',description,effects,learnable:true,owner,...more};
 // Existing spells that already have scatter / rapid fire flavour. Other all-target and aimed skills stay unchanged.
 revise('storm','randomDistinct','分散攻撃','生存中の敵からランダムに最大3体を選び、各1回攻撃。同じ敵には重複しない。',[distinct(3,1,4,0)]);
 revise('gn_rapid','randomHits','ランダム連撃','弾薬1消費。ランダムな敵へ3回、会心補正付きの連射。同じ敵にも命中する。',[random(3,.34,12,1,{crit:22})]);
 // Distinct targets: no duplicate hits, even when only one foe remains.
 learn('sentinel','v42_sentinel','旋盾の反波',36,2,'randomDistinct','ランダムな敵最大2体へ盾の衝撃。各敵に崩し3。',[distinct(2,.65,5,3)]);
 learn('arcanist','v42_arcanist','散星の軌跡',39,2,'randomDistinct','ランダムな敵最大3体へ星弾。各敵に崩し1。',[distinct(3,.85,10,1)]);
 learn('ranger','v42_ranger_split','分岐の銀矢',42,1,'randomDistinct','ランダムな敵最大2体に強力な矢を1回ずつ放つ。',[distinct(2,1,17,1)]);
 learn('spellblade','v42_spellblade','霜炎の分岐刃',41,2,'randomDistinct','ランダムな敵最大2体に魔力刃を飛ばし、自身に即時盾。',[distinct(2,.85,12,1),{type:'shield',value:8,target:'self'}]);
 learn('monk','v42_monk','散脈点穴',47,2,'randomDistinct','ランダムな敵最大2体を低威力で攻撃し、各敵に崩し6。',[distinct(2,.22,0,6)]);
 learn('binder','v42_binder','鎖陣の掃討',38,2,'randomDistinct','ランダムな敵最大3体に鎖を放ち、各敵に崩し2。',[distinct(3,.55,6,2)]);
 // Re-rolled targets: a survivor may receive all hits. Flat rank/high-cost bonuses are distributed.
 learn('duelist','v42_duelist','影縫い乱刃',42,2,'randomHits','ランダムな敵へ4連撃。単体戦では集中攻撃になる。',[random(4,.28,7,1)]);
 learn('berserker','v42_berserker','血旋の乱斧',44,2,'randomHits','最大HPの4%を消費してランダムな敵へ3連撃。',[{type:'injury',value:.04,target:'self'},random(3,.42,8,1)]);
 learn('ranger','v42_ranger_barrage','流星連弩',47,2,'randomHits','ランダムな敵へ5連射。会心率+8%。',[random(5,.22,5,1,{crit:8})]);
 learn('chrono','v42_chrono','時層の裂片',42,2,'randomHits','最速でランダムな敵に3回の時空斬撃。',[random(3,.38,6,1)],{priority:1});
 learn('gunner','v42_gunner','硝煙の乱射',45,2,'randomHits','弾薬2消費。ランダムな敵に4連射。障壁15%貫通。',[random(4,.36,8,1,{pierce:15})],{ammoCost:2});
 learn('soulweaver','v42_soulweaver','迷魂の群舞',39,2,'randomHits','ランダムな敵に魂弾を3回放つ。',[random(3,.36,7,1)]);
 return {...R,LEARNABLE:Object.keys(S).filter(k=>S[k].learnable)};
});
