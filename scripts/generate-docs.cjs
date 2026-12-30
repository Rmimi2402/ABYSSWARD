'use strict';
const fs=require('fs'),path=require('path');
const source=path.join(__dirname,'..');
const R=require(path.join(source,'public/rules')), G=require(path.join(source,'engine')), P=require(path.join(source,'progression'));
const root=path.join(source,'docs');
const {CLASSES:C,SKILLS:S,GEAR:GE,RELICS:RE,STAT_LABELS:SL}=R;
const write=(name,body)=>{const f=path.join(root,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,body.trim()+'\n');};
const cell=x=>String(x??'—').replace(/\|/g,'\\|').replace(/\r?\n/g,' / ');
const table=(headers,rows)=>'| '+headers.map(cell).join(' | ')+' |\n| '+headers.map(()=> '---').join(' | ')+' |\n'+rows.map(row=>'| '+row.map(cell).join(' | ')+' |').join('\n')+'\n';
const stats=s=>Object.entries(s||{}).map(([k,v])=>(SL[k]||k)+' '+(v>=0?'+':'')+v).join(' / ')||'—';
const skillLink=k=>'['+S[k].name+'](#skill-'+k+')';
const classLink=(id,pre='')=>'['+C[id].name+']('+pre+id+'.md)';
const target=t=>({self:'自分',ally:'味方1人',selected:'選択した味方',party:'味方全員',enemy:'敵1体',allEnemies:'敵全体',randomDistinct:'ランダムな異なる敵',randomHits:'ランダムな生存敵（重複あり）',targetHits:'指定敵への連射',weakest:'HP割合が最も低い生存味方',down:'戦闘不能の味方',none:'対象なし'})[t]||t||'—';
const actor=(id,lv=1)=>{let p=G.player('資料用',id);p.level=lv;G.recompute(p);p.hp=p.maxHp;const c=C[id];if(c.resource)p[c.resource.key]=c.resource.start;return p;};
const allStats={attack:'攻撃力',maxHp:'最大HP',maxEnergy:'最大E',defense:'防御力',shieldBonus:'通常の盾加算（実値）',focusShield:'精神集中の盾',healBonus:'即時与回復補正%',hotBonus:'持続与回復補正%',crit:'会心率%',breakRaw:'崩し補正（生値）',breakBonus:'崩し補正（実値）',speedMin:'素早さ下限',speedMax:'素早さ上限',regen:'毎ターンE回復',startEnergy:'初戦開始E',startCharge:'戦闘開始時の奥義加算',damageBonus:'与ダメ%',bossBonus:'対ボス%',vulnerableBonus:'脆弱特効%',breakDamageBonus:'BREAK特効%',highCostBonus:'高消費攻撃加算',lifeSteal:'攻撃回復',turnHeal:'毎T回復',afterHeal:'勝利回復',startShield:'戦闘開始盾',dotGuard:'継続ダメージ軽減',xpBonus:'経験値補正%',shardBonus:'報酬片追加',directResist:'直接被ダメ軽減%',pierce:'障壁貫通%',affixDamage:'特性持ち特効%',paidRefund:'高消費行動E返却',roleHeal:'職業別・即時回復係数%',roleHot:'職業別・持続回復係数%',hotMultiplier:'全職共通持続回復係数%'};
const byClass=Object.fromEntries(Object.keys(C).map(id=>{let p=actor(id),r=G.room('docs',p);return [id,G.view(r,p).players[0].fullStats];}));
const effectNames={vulnerable:'脆弱',power:'鼓舞',burn:'炎印',sap:'減衰',slow:'鈍足',haste:'加速',bleed:'出血',poison:'毒',healblock:'治癒阻害'};
function rawEffect(e,c){
 const v=e.value,d=e.duration||1,t=e.type, res=c?.resource?.name||e.key;
 if(t==='hit'){
  const a=['基礎威力 = ⌊攻撃力 × '+(e.attackScale??1)+'⌋ '+(v>=0?'+ ':'− ')+Math.abs(v),'基礎崩し '+(e.points||0)];
  if(e.count)a.push((e.target==='randomDistinct'?'最大':'')+e.count+(e.target==='randomDistinct'?'体（重複なし）':'ヒット'));
  if(e.armorScale)a.push('防御×'+e.armorScale+'を加算（上限 '+e.armorCap+'、連射型は分割）');
  if(e.echoScale)a.push('反響×'+e.echoScale+'加算');
  if(e.resourceBreakKey)a.push(res+'残量×'+(e.resourceBreakScale||1)+'を基礎崩しに加算');
  if(e.resourceScale)a.push(res+'×'+e.resourceScale+'加算（連射型は分割）');
  if(e.healBlockScale)a.push('敵の治癒阻害Tier×'+e.healBlockScale+'加算');
  if(e.execute)a.push('敵HP35%以下で基礎+'+e.execute);
  if(e.lowBonus)a.push('自分HP50%以下で基礎+'+e.lowBonus);
  if(e.pierce)a.push('障壁貫通 +'+e.pierce+'%');
  if(e.crit)a.push('会心率 +'+e.crit+'%');
  return a.join(' / ');
 }
 if(effectNames[t])return effectNames[t]+' Tier '+(e.tier||1)+' / '+v+'T';
 switch(t){
 case 'shield':return (d>1?'持続盾':'即時盾')+' 基礎 '+v+' / '+d+'T'+(e.focusScaling?'（精神集中式・Lv/防御補正）':e.fixed?'（通常の盾補正無効）':e.basic?'（基本防御・盾ボーナスの一部のみ）':'');
 case 'heal':return '即時HP回復 基礎 '+(e.values?e.values.map((n,i)=>(i+1)+'人選択 '+n).join(' / '):v);
 case 'hot':return '持続HP回復 基礎 '+(e.values?e.values.map((n,i)=>(i+1)+'人選択 '+n).join(' / '):v)+'/T × '+d+'T';
 case 'drainBarrier':return '各対象の最大HP '+Math.round(v*100)+'%まで吸収（HP40%下限）、実吸収量×'+e.ratio+'の自己持続盾 / '+d+'T。盾上限55%、必要量のみ吸収。';
 case 'energy':return 'E +'+v;
 case 'revive':return '最大HP '+Math.round(v*100)+'%で蘇生（切り上げ）、灯火1消費。蘇生した対象に基礎15の即時盾（術者の盾補正あり）';
 case 'intercept':return '今Tの各味方への直接攻撃を '+v+'%肩代わり';
 case 'cleanse':return e.dots?'出血・毒・炎印解除':v>=2?'全弱体解除':'出血解除';
 case 'injury':return (c===C.berserker?'自身の現在HP ':'自身の最大HP ')+Math.round(v*100)+'%消費（HP最低1）';
 case 'strip':return '敵の障壁 −'+v;
 case 'dispel':return '敵の有益効果 '+v+'個解除（堅護→鼓舞→加速）';
 case 'cooldown':return '対象のスキルCD −'+v+'T（自分に対しては使用中の技を除く）';
 case 'taunt':return '挑発 '+v+'T（敵の単体・複数攻撃の1人分を自分へ。弱体・有益効果解除対象外）';
 case 'deflect':return '直接被ダメージ −'+v+'% / '+d+'T';
 case 'consumeEcho':return '反響を全消費';
 case 'echo':return '反響 +'+v;
 case 'score':return (e.variant==='break'?'崩奏譜':e.variant==='burst'?'強奏譜':'共鳴譜')+' '+d+'T：次のE消費・非奥義'+(e.variant==='break'?'崩し攻撃':e.variant==='burst'?'攻撃':'技')+'で与ダメ+'+e.bonus+'%、E'+v+'返却、奥義+1'+(e.breakBonus?'、各敵の初回崩し+'+e.breakBonus:'')+'。自身対象外・重複不可';
 case 'ammo':return '弾薬 +'+v;
 case 'seal':return '術式封印 '+v+'T：次の補助行動1回を阻止';
 case 'suppress':return '特性抑制 '+v+'T：凶暴・再生・呪いを停止';
 case 'resourceGain':return res+' +'+v+(e.by==='hit'?'（異なる命中敵数まで）':e.by==='shield'?'（盾の実付与・補強が成功した異なる味方数まで）':e.by==='broken'?'（命中したBREAK中・撃破済みの異なる敵数まで）':'');
 case 'resourceConsume':return res+'を全消費';
 case 'reinforce':return '最短残りTの持続盾を基礎 '+v+'補強（盾なし無効）';
 case 'extendBarrier':return '最短残りTの持続盾を '+v+'T延長（最大'+e.maxTurns+'T、既に長い盾は短縮なし）';
 default:throw Error('Unhandled '+t);
 }
}
function preview(k,id,rank,level){
 const a=actor(id,level);a.skillRanks[k]=rank;const r=G.room('docs',a);
 return G.previews(a,r,k,false);
}
const previewNote='数値例は装備・遺物・才能なし、HP満タン、通常の敵状態なし。通常技はLv1、奥義は解放直後のLv4、専用資源は戦闘開始値を使用。R15は同じ条件でランクだけを15にした比較（実際の育成Lvではさらに変化）。敵の障壁・脆弱・BREAK・会心発生などの影響を受ける前の参考値であり、資源が不足していても計算例は表示する。回復/盾は実際の不足HP・盾上限などで減ることがある。実ゲームのプレビュー関数は各効果を独立に試算するため、資源支払い・自傷・先行する効果による変化を完全には反映しない。実際は専用資源の固定消費後に、表の上から順番に効果が処理される。';
function skill(k,id,kind){
 const s=S[k],common=kind==='共通',level=s.ultimate?4:1,c=C[id],res=R.resourceForSkill(s);
 let meta=['**'+kind+'**','E '+s.cost,'CD '+s.cd+'T','選択対象：'+target(s.target),s.priority>0?'★ 最速':s.priority<0?'▼ 最遅':'通常速度','カテゴリ：'+s.tag,'系統：'+([s.magic?'魔法':null,s.attack?'攻撃':null].filter(Boolean).join('・')||'非魔法・非攻撃')];
 if(s.target==='selected')meta.push('1〜'+s.maxTargets+'人'+(s.otherOnly?'（自分以外）':''));if(s.hpCost)meta.push('必須代償HP：最大HP '+Math.round(s.hpCost*100)+'%（切り上げ・HP1以上を残す必要あり）');
 if(res)meta.push(res.name+' '+res.cost+'消費');if(s.ultimate)meta.push('Lv4解放 / 奥義ゲージ '+R.ULT_CHARGE+'消費');
 const p1=preview(k,id,1,level),p15=common?null:preview(k,id,R.SKILL_RANK_MAX,level),pHeal=common?preview(k,'warden',1,1):null;
 const out=['<a name="skill-'+k+'"></a>','### '+s.name,'','ID: `'+k+'`','',meta.join(' · '),''];
 if(s.description&&s.description!==s.tag)out.push('ゲーム内説明：'+s.description,'');
 out.push(table(['効果対象・基礎（R1）',common?'R1：守護騎士':'R1実値',common?'R1：灯守の司祭':'R15実値'],s.effects.map((e,i)=>[
   '**'+target(e.target||(e.type==='injury'?'self':e.type==='strip'?'enemy':undefined))+'**：'+rawEffect(e,c),
   p1[i]?.text,
   (common?pHeal:p15)[i]?.text
 ])));
 return out.join('\n');
}
const topClass='[データ集トップ](../README.md) · [職業一覧](README.md) · [共通スキル](../skills/README.md) · [計算ルール](../mechanics.md)';
let initial=0,learned=0,ultimate=0;
for(const [id,c] of Object.entries(C)){
 let p=actor(id),f=byClass[id],init=R.starter(p),learn=R.learnableFor(p),ult=c.ultimate;
 initial+=init.length;learned+=learn.length;ultimate++;
 const kv=Object.entries(allStats).map(([key,name])=>[name,f[key]]);
 const rows=[];for(let j=0;j<kv.length;j+=2)rows.push([...kv[j],...(kv[j+1]||['—','—'])]);
 const groups=[['初期スキル',init,'初期'],['追加習得スキル',learn,'追加習得'],['固有奥義',[ult],'奥義']];
 const nav=groups.map(([name,ks])=>'### '+name+'（'+ks.length+'）\n\n'+table(['スキル','E','CD','対象','行動優先','専用資源'],ks.map(k=>{let s=S[k],r=R.resourceForSkill(s);return [skillLink(k),s.cost,s.cd+'T',target(s.target)+(s.target==='selected'?' 1〜'+s.maxTargets+'人'+(s.otherOnly?'（自分以外）':''):''),s.priority>0?'最速':s.priority<0?'最遅':'通常',r?r.name+' '+r.cost:'—'];}))).join('\n');
 write('classes/'+id+'.md',[
 '# '+c.name,topClass,'','**役割：'+c.role+'**','',c.description,'','職業ID：`'+id+'`','','## 固有パッシブ','',c.passive,'','**パッシブによる生の補正：** '+stats(c.passiveStats),'',
 ...(c.resource?['## 専用資源','', '**'+c.resource.name+'**（戦闘開始 '+c.resource.start+' / 最大 '+c.resource.max+'）','', c.resource.description,'']:[]),
 '## ステータス（Lv1）','','装備・遺物・才能なし、パッシブ反映済み。素のHP '+c.hp+'、攻撃力 '+c.atk+'、速度 '+c.speed.join('〜')+'。戦闘開始時ボーナスは初戦の値。','',table(['ステータス','値','ステータス','値'],rows),
 '## 入手可能スキル一覧','','初期 '+init.length+'種 / 追加 '+learn.length+'種 / 固有奥義1種。全職共通の'+R.COMMON.length+'種は[共通スキル](../skills/README.md)に掲載。','',nav,
 '## スキル詳細','',previewNote,'',...groups.map(([name,ks,kind])=>'## '+name+'の詳細\n\n'+ks.map(k=>skill(k,id,kind)).join('\n---\n\n')),'',topClass
 ].join('\n'));
}
write('classes/README.md',[
 '# 職業一覧','[データ集トップ](../README.md) · [共通スキル](../skills/README.md) · [計算ルール](../mechanics.md)','','全'+Object.keys(C).length+'職。職業名をクリックすると、全ステータス、固有パッシブ、初期・追加習得スキルと奥義の詳細に移動する。','','## 初期能力比較','','Lv1・装備なし・パッシブ反映後。速度は毎ターンのダイス範囲。盾+は装備欄上の生値ではなく実際の加算。','',table(['職業','役割','HP','攻撃','防御','最大E','素早さ','会心','崩し補正','盾+'],Object.entries(C).map(([id,c])=>{let f=byClass[id];return [classLink(id),c.role,f.maxHp,f.attack,f.defense,f.maxEnergy,f.speedMin+'〜'+f.speedMax,f.crit+'%',f.breakBonus,f.shieldBonus];})),
 '## パッシブ・専用資源','',table(['職業','パッシブ','生の加算値','専用資源（開始/最大）','固有スキル数'],Object.entries(C).map(([id,c])=>[classLink(id),c.passive,stats(c.passiveStats),c.resource?c.resource.name+' '+c.resource.start+'/'+c.resource.max:'—',c.skills.length+R.learnableFor(actor(id)).length+1]))
].join('\n'));
write('skills/README.md',[
 '# 全職共通スキル','[データ集トップ](../README.md) · [職業一覧](../classes/README.md) · [計算ルール](../mechanics.md)','','共通スキルは全職業で最初から使用できる固定スキル。装備枠を消費せず、ランク強化の対象外（R1固定）。','',table(['スキル','E','CD','対象','行動優先'],R.COMMON.map(k=>{let s=S[k];return [skillLink(k),s.cost,s.cd+'T',target(s.target)+(s.target==='selected'?' 1〜'+s.maxTargets+'人'+(s.otherOnly?'（自分以外）':''):''),s.priority>0?'最速':s.priority<0?'最遅':'通常'];})), '数値例はLv1・装備なし。守護騎士と灯守の司祭を比較し、職業別回復係数や盾補正の違いを示す。','',...R.COMMON.map(k=>skill(k,'sentinel','共通'))].join('\n'));
const slots=[['weapon','武器','weapons.md'],['armor','防具','armor.md'],['accessory','アクセサリー','accessories.md']];
for(const [slot,label,file] of slots){
 const items=Object.values(GE).filter(x=>x.slot===slot);
 write('equipment/'+file,[
 '# '+label+'一覧（'+items.length+'種）','[装備トップ](README.md) · [データ集トップ](../README.md) · [ステータスの意味](../mechanics.md#stats)','','記載値は装備テンプレートの基礎値（ドロップ時のTier・レアリティ・乱数・追加効果・精錬を適用する前）。全ての装備品は職業を問わず装備できる。','',table(['ID','装備名','基礎ステータス','基礎値を+10精錬した参考値'],items.map(x=>['`'+x.id+'`',x.name,stats(x.stats),stats(P.effective({stats:x.stats,refine:10}))])),
 '※ +10欄は元のテンプレート値を固定した精錬比較であり、実際のドロップ性能ではない。'
 ].join('\n'));
}
const count=Object.keys(GE).length;
write('equipment/README.md',[
 '# 装備データ','[データ集トップ](../README.md) · [ステータスの意味](../mechanics.md#stats)','','全'+count+'種。部位ごとの個別一覧は以下から確認できる。','',...slots.map(([slot,label,file])=>'- ['+label+' '+Object.values(GE).filter(x=>x.slot===slot).length+'種]('+file+')'),
 '', '装備枠：武器1、防具1、アクセサリー2。所持枠 '+R.MAX_BAG+'。装備に職業制限なし。','',
 '## レアリティ','',table(['レアリティ','基礎倍率','追加効果数','補正なし抽選率'],R.RARITIES.map((x,i)=>[x.name,x.mult+'倍',x.affixes,['45%','37%','14%','3.7%','0.3%'][i]])),
 '## ドロップ時の性能','','- Tier = max(1, ceil(階層/4) + 13%の確率で1)。\n- 高Tierではレアリティ抽選に最大+0.04の補正が付く。報酬品質によって最低レアリティ保証や追加補正が入る。\n- 固定値の属性は抽選時の倍率・乱数を受けない。\n- 上質以上に付く接辞は重複なし。同名属性は合算する。','',
 table(['属性の種類','生成式'],[
 ['固定値','崩し、最大E、開始E、開始奥義、攻撃回復、毎T回復、勝利回復、報酬片、継続ダメージ軽減、高消費行動E返却：テンプレート値のまま'],
 ['通常成長','攻撃・最大HP・防御・盾付与・背水攻撃・高消費攻撃・開始盾：基礎値 × レア倍率 × (1+0.34×(Tier−1)) × 乱数0.88〜1.12'],
 ['緩やかな成長','その他：基礎値 × レア倍率 × (1+0.055×(Tier−1)) × 乱数0.88〜1.12']
 ]),'各非固定属性の最後に四捨五入し、最低1。接辞にも同じ式が独立して適用される。','',
 '## 追加効果（接辞）','','全'+R.AFFIXES.length+'種。','',table(['名称','基礎ステータス'],R.AFFIXES.map(a=>[a.name,stats(a.stats)])),
 '## 精錬（装備強化）','','最大+10。コストは現在強化値 n に対して鍛晶 3+2n。','',table(['強化','必要鍛晶','累計鍛晶'],Array.from({length:10},(_,i)=>['+'+i+' → +'+(i+1),R.refineCost(i),Array.from({length:i+1},(_,k)=>R.refineCost(k)).reduce((a,b)=>a+b,0)])),
 table(['属性','精錬 n の増加量（元値 v）'],[
 ['崩し、E返却、開始奥義、攻撃回復、毎T回復、勝利回復、報酬片','⌊n/3⌋'],
 ['最大E、開始E、会心、直接軽減、障壁貫通、継続ダメージ軽減','⌊n/2⌋ × max(1, ⌊v×0.10⌋)'],
 ['その他の正の値','n × max(1, ⌈v×0.11⌉)']
 ]),
 '## 分解','','- 残響片：1 + レアリティ番号（一般=0〜伝説=4） + ⌊Tier/4⌋。\n- 鍛晶：1 ＋ 実際に支払った精錬用鍛晶の全額。'
].join('\n'));
const special={
 keen:'攻撃力+5（常時）。',heart:'最大HP+16。取得時に同量回復。',reservoir:'最大E+10（全体上限160）、戦闘開始時E+5、取得時にもE+1。',blood:'HPダメージを与えた攻撃行動後HP+1。吸収合計上限3。',brace:'通常の盾量に+4（防御はその一部、精神集中・固定盾には乗らない）。',spark:'崩し技の生の崩し補正+1。10超はソフトキャップ。',medic:'即時与回復+15%、持続与回復+15%（各上限に含む）。',ward:'戦闘開始時に盾12。盾合計上限の対象。',lucky:'脆弱中の敵への特効+15%（脆弱特効合計上限45%）。',overclock:'敵撃破時E+3（1ターン1回）。',laststand:'自身HP40%以下の時、攻撃力+9。',vigor:'勝利時HP+3（装備などによる勝利回復の上限5とは別の加算）。',phoenix:'探索中1回、致死時に最大HPの30%（切り上げ）で復活。',crucible:'消費E45以上の攻撃に固定加算+5（連射は分割）。',iron:'直接攻撃への固定軽減3（最低ダメージ1）。防御参照の精神集中・打撃にも防御3として加算。',rupture:'BREAK中の敵の特効+20%（BREAK特効合計上限45%、BREAK自体の被ダメ+25%とは別）。',clarity:'戦闘開始時に最大HPの2%（切り上げ）回復。',sustain:'精神集中時、生存している他の味方のうちE最小者にE+3。他にいなければ自分。'
};
const rarityNames={common:'一般',rare:'希少',legendary:'伝説'};
write('relics.md',[
 '# 全遺物一覧（'+Object.keys(RE).length+'種）','[データ集トップ](README.md) · [ステータスの意味](mechanics.md#stats)','','同じ遺物はR3まで重複取得・強化可能。取得時R1、重複ごとにR+1。各数値はR1の基礎値 + (R−1)×⌈基礎値/2⌉（合算上限は維持）。蘇る灯芯はランク分の探索中復活回数。','',
 '## 抽選確率','','遺物抽選が実際に実施された場合のレアリティ確率（部屋ごとのドロップ確率ではない）。同レアの候補に未取得とR1/R2所持品両方がある場合35%で重複強化候補へ。R3は抽選対象外。候補が尽きた場合は一般へフォールバックし、候補がなければ遺物は出ない。同じ選択肢に同一遺物は二重表示されない。','',table(['品質','一般','希少','伝説'],[['通常','87.2%','12%','0.8%'],['高品質','62.5%','35%','2.5%']]),
 '',...Object.entries(rarityNames).map(([rank,name])=>{let es=Object.entries(RE).filter(([k,r])=>r.rarity===rank);return '## '+name+'（'+es.length+'種）\n\n'+table(['ID','遺物','R1','R2','R3'],es.map(([k,r])=>['`'+k+'`',r.name,...[1,2,3].map(rank=>R.relicText({relics:[k],relicRanks:{[k]:rank},phoenixUsed:0},k))]));})
].join('\n'));
const basicMechanics=[
 ['atk','攻撃系スキルの基礎威力に影響。Lvが1上がるごとに攻撃力+3。'],
 ['hp','最大HP。Lvが1上がるごとに+5（狂戦士+9）、傷痕1つにつき−8。最低45。'],
 ['armor','直接攻撃を軽減。通常の防御軽減は元ダメージの42%が上限。防御参照スキル・精神集中にも影響。'],
 ['heal','即時回復を増加（合計上限125%）。'],
 ['shield','通常盾の加算 = 生値の55%切り捨て、最大24。特殊遺物などは別加算。'],
 ['crit','会心率。合計上限65%。'],
 ['break','崩し量が元々正の技のみ補正。10までは全量、超過分は2ごとに+1（切り上げ）。'],
 ['regen','毎ターンの自然回復に加算（装備と遺物で合計+10まで）。'],
 ['energy','最大Eを増加。基本100、上限160。'],
 ['damage','与ダメージを増加。上限50%。'],
 ['boss','ボスへの与ダメージを増加。上限45%。'],
 ['vulnDamage','脆弱中の敵への追加ダメージ補正。上限45%。'],
 ['breakDamage','BREAK中の敵への追加補正。上限45%。'],
 ['startEnergy','戦闘開始時のE加算。通常ステータス分上限15。'],
 ['startShield','戦闘開始時に盾を付与（盾合計は最大HP55%まで）。'],
 ['startCharge','戦闘開始時の奥義ゲージ加算。通常ステータス上限2。'],
 ['turnHeal','毎ターン回復。上限2。'],
 ['afterHeal','勝利時回復。通常ステータス上限5。特定遺物は別加算。'],
 ['xp','戦闘などの獲得経験値を増加。上限100%。'],
 ['shards','報酬残響片の加算。上限4。'],
 ['lowAtk','自身HP50%以下の攻撃力加算。'],
 ['highCost','E45以上消費の攻撃の固定威力加算。連射は分割。'],
 ['lifesteal','HPダメージを与えた攻撃行動後の自己回復。上限3。'],
 ['bleedGuard','出血・毒・炎印などの継続ダメージを軽減。'],
 ['hot','持続回復を増加（合計上限60%）。'],
 ['speedMin','素早さダイスの下限に加算。最低1。'],
 ['speedMax','素早さダイスの上限に加算。上限は下限を下回らない。'],
 ['directResist','直接被ダメージの割合軽減。装備等の上限12%、軽減バフとの合計40%。'],
 ['pierce','直接攻撃の障壁貫通率。装備等の上限25%、スキル込み60%。'],
 ['affixDamage','特性を持つ敵への与ダメージ加算。上限25%。'],
 ['paidRefund','消費E30以上の行動後Eを返却。上限5。']
];
write('mechanics.md',[
 '# 共通の成長・戦闘データ','[データ集トップ](README.md) · [職業一覧](classes/README.md) · [共通スキル](skills/README.md)','','## 成長とスキル習得','',
 '- 最大Lv '+R.MAX_LEVEL+'。初期Lv1。次Lvまでの必要EXPは36＋現在Lv×8。1Lvごとに最大HP+5（狂戦士+9）、攻撃力+3、才能ポイント+1。\n- 各職の初期固有技は4個、セット枠は'+R.MAX_LOADOUT+'。共通スキルと解放後の固有奥義は固定枠であり、セット枠を消費しない。\n- 追加固有スキルは、その職の未取得候補から報酬・学術の選択肢・イベントなどで取得。習得自体の技晶コストは0。空き枠があれば自動セット。\n- 奥義はLv4で解放。E消費に加えて奥義ゲージ'+R.ULT_CHARGE+'必要。非奥義の行動で原則+1、使用時は0に戻る。戦闘をまたいでE・奥義ゲージを維持。\n- 固有技・奥義はR1〜R'+R.SKILL_RANK_MAX+'。共通技はR1固定。スキル強化は技晶を消費するほか、強化報酬でも可能。ランクを下げると実際に支払った技晶が返る。\n- 初期E '+R.E_START+'、基本最大E '+R.E_BASE+'、毎Tの自然回復 '+R.E_REGEN+'。専用資源は戦闘開始時に職固有の初期値へ。\n- 素早さは毎ターン各生存者が範囲内でダイスを振り、高い順に行動。同値はランダム。最速→通常→最遅の順。同じ優先度ではダイスが高い順。一部のボス・精鋭はダイス前に2〜3行動が決まり、独立ダイスと予兆を持つ。','',
 '### ランク強化コスト（技晶）','',table(['ランク','技晶','R1からの累計'],Array.from({length:R.SKILL_RANK_MAX-1},(_,i)=>{let n=i+1;return ['R'+n+' → R'+(n+1),R.trainCost(n),Array.from({length:n},(_,j)=>R.trainCost(j+1)).reduce((a,b)=>a+b,0)];})),
 '### 効果のランク補正','','r = 現在のランク−1。R1のスキル固有値に対し、以下の規則を適用。','',table(['効果','追加・補正'],[
 ['攻撃','基礎威力 × (1+0.03r) ＋ 2r（攻撃倍率により調整、連射は分割）。条件付き威力や各種補正を別途適用。'],
 ['崩し','基礎が3以上なら⌊r/2⌋、1〜2なら⌊r/4⌋加算。0は0のまま。装備等の崩し補正はソフトキャップ。'],
 ['即時回復・持続回復・通常盾・障壁解除','基礎に⌊1.5r⌋加算（固定盾等は例外）。'],
 ['E回復','自分・単体は+r、全体・複数選択は+⌈0.7r⌉。'],
 ['持続盾・持続回復','基礎持続が2T以上なら+⌊r/7⌋T。'],
 ['Tier型のバフ・デバフ','Tier +⌊r/3⌋、最大7。'],
 ['肩代わり','+min(10,⌊0.7r⌋)%ポイント。'],
 ['直接軽減バフ','+⌊r/3⌋%ポイント（最大38%）、持続+⌊r/7⌋T。'],
 ['各種譜','E返却+⌈0.7r⌉、与ダメ+⌊r/3⌋%（通常・崩奏譜30%、強奏譜40%上限）、持続+⌊r/7⌋T。崩奏譜は追加崩し+⌊r/3⌋。'],
 ['CD短縮','R10以上で+1T、最大3T（再演のみ4T）。'],
 ['挑発・術式封印・特性抑制','R10以上で持続+1T。'],
 ['血契吸収','盾変換倍率+0.1×⌊r/3⌋（上限3倍）。吸収率・持続Tは固定。'],
 ['弾薬・反響の直接獲得','R10以上で+1。'],
 ['その他','効果によりランク補正なし。']
 ]),
 '## 回復・盾・崩しの実計算','','- 即時回復：基礎+ランク補正に、与回復%、Lv補正（1+min(1.30,(Lv−1)×0.035)）、職業係数を乗算し切り捨て。ヒーラー（灯守の司祭・翠薬の錬金術師・白環の導療師）は100%、その他50%。\n- 持続回復：同様だが持続与回復%を使用。ヒーラー100%、その他25%。その後全員に×'+R.HOT_MULTIPLIER+'し四捨五入（最低1）。\n- 通常盾：基礎+ランク補正+Lv加算（最大14、⌊(Lv−1)×0.35⌋）+実効盾付与。防御は実効盾付与の25%のみ。\n- 精神集中の盾：5 + min(14,⌊(Lv−1)/4⌋) + min(6,⌊防御/6⌋)。最大25、通常の盾付与補正は無効。\n- 即時盾はターン終了まで、持続盾は残りTまたは破壊まで有効。味方の盾合計上限は最大HPの55%。\n- 崩し補正の実効値：生値10まではそのまま、10超は10+⌈(生値−10)/2⌉。スキル基礎崩しに加算。連射では対象ごとに初回のみ崩しが入る。\n- BREAK中は被ダメ+25%、敵行動1回を阻止。追崩し（発生時の超過分も含む）が最大体勢耐性の60%（切り上げ・最低8）に達するとOVERBREAK：BREAK終了まで被ダメ+40%／生存味方全員E+10、BREAKを1T延長。1回のBREAKにつき1回、終了時リセット。','',
 '## 挑発（Tierなし・戦術効果）','','挑発は弱体・有益効果解除の対象外。生存している挑発者に敵の単体・複数攻撃の1人分を向ける。全体攻撃・対象が既に挑発者の場合は変更しない。残りターン数が尽きると自然解除。戦術効果として青色表示。詳細は[v4.8.1の変更](balance-v481.md)。','','## 状態効果（Tier 1〜7）','',table(['状態','1Tierごとの効果','T7時'],[
 ['脆弱','被ダメ+10%','+70%'],['減衰・衰弱','与ダメージ−10%','−70%'],['鼓舞','攻撃+4','+28'],['加速','素早さ下限・上限+5','+35'],['鈍足','素早さ下限・上限−5','−35'],['出血','最大HPの2%貫通ダメージ/T','14%/T'],['毒','最大HPの1.5%貫通ダメージ/T。味方のみ受回復−7%','10.5%/T、味方受回復−49%'],['炎印','最大HPの1.5%貫通ダメージ/T','10.5%/T'],['治癒阻害','受回復−10%（上限70%）','−70%'],['堅護（敵バフ）','直接被ダメ軽減4%','28%']
 ]),
 '継続ダメージは敵の場合、10+6×Tier+0.4×√最大HP の上限が適用される。味方に毒と治癒阻害が同時にある場合は、より大きい回復減少率のみ適用。持続回復は術者ごとに管理し、同じ術者からの再付与は回復量・残りTをそれぞれ大きい方に更新。異なる術者の持続回復は別個に発動。同じ状態を重ねてもTierは加算されず、より強い効果が優先される。治癒阻害は同Tierなら残りTを更新、低Tierは高Tierを延長しない。','',
 '## 行動制限（Tierなし）','','- 気絶：次の行動を1回失う。元技のE・奥義・専用資源は消費しない。防御を選んで確定できるが行動は失敗する。\n- 沈黙：次の行動は魔法系スキル使用不可。\n- 麻痺：次の行動は攻撃系スキル使用不可（HPダメージを持つ技＋一部攻撃技）。\n- 既に選んだ技が戦闘中に禁止された場合は防御に変更。浄化で解除でき、付与された次Tまで再制御されない。HPダメージが通った場合のみ敵から付与。魔法・攻撃系統は各職スキルページに表記。','', '## 才能','','各才能は最大'+R.MAX_TALENT+'段階。振り直しでは1ポイントずつ返却可能。',table(['才能','1段階ごとの効果','2段階ごと','3段階ごと','6段階ごと','ゲーム内の説明'],Object.values(R.TALENTS).map(t=>[t.name,stats(t.each),stats(t.two),stats(t.step),stats(t.six),t.description])),
 '<a name="stats"></a>','## 全ステータス用語・上限','',table(['ステータス名','内部ID','意味'],basicMechanics.map(([k,d])=>[SL[k],'`'+k+'`',d])),
 '## 参照ソース','','ゲーム内データ・計算処理を参照。v4.8.1の統合ルール（`public/rules.js` と `public/expansion.js`、`public/rebalance.js`、`public/v4.js`、`public/v41.js`、`public/v42.js`、`public/v43.js`、`public/v44.js`、`public/v45.js`、`public/v46.js`、`public/v48.js`）、`engine.js`、`progression.js`。単純な旧定義ではなく、全更新を適用した最終エクスポートを使用。'
].join('\n'));
write('enemy-priorities.md',[
 '# 敵の最速・最遅行動', '[Wikiトップ](README.md) · [戦闘仕様](combat-v46.md)', '',
 '敵の技ごとに固定。下表にない技は通常行動。追加追撃の優先度は別途ターン予兆で決定。', '',
 table(['最速（'+R.ENEMY_FAST.length+'種）','最遅（'+R.ENEMY_LATE.length+'種）'],Array.from({length:Math.max(R.ENEMY_FAST.length,R.ENEMY_LATE.length)},(_,i)=>[R.ENEMY_FAST[i]||'—',R.ENEMY_LATE[i]||'—'])),
 '## 味方の最遅スキル','',table(['スキル','職業','詳細'],Object.entries(S).filter(([k,s])=>s.priority<0).map(([k,s])=>{const owner=s.owner||Object.entries(C).find(([id,c])=>c.skills.includes(k)||c.ultimate===k)?.[0];return [s.name,C[owner]?.name||'共通','[スキル詳細](classes/'+owner+'.md#skill-'+k+')'];}))
].join('\n'));
write('README.md',[
 '# ABYSSWARD v4.8.1 ゲームデータ集','',
 '協力型ターン制ローグライクRPG「ABYSSWARD」の現行v4.8.1データリファレンス。GitHub上で各Markdownを閲覧できる。','',
 '## 目次','',table(['資料','内容'],[
 ['[職業一覧](classes/README.md)','全'+Object.keys(C).length+'職の比較・パッシブ・初期ステータス・職別ページ'],
 ['[共通スキル](skills/README.md)','全'+R.COMMON.length+'種の共通技'],
 ['[装備一覧](equipment/README.md)','全'+count+'種、部位別・レアリティ・接辞・精錬・分解'],
 ['[遺物一覧](relics.md)','全'+Object.keys(RE).length+'種、レアリティ別・抽選確率・R1〜R3の効果'],
 ['[成長・計算・用語](mechanics.md)','ランク強化、回復、盾、崩し、状態異常、才能、ステータスの意味'],['[戦闘仕様](combat-v46.md)','複数行動・OVERBREAK・行動制限・ホストの待機スキップ'],['[v4.8.1 挑発・イベント・精鋭報酬](balance-v481.md)','挑発の戦術効果化、階層別イベント報酬、精鋭の報酬保証と選択肢'],['[v4.8.0 新職業・全職レビュー](balance-v480.md)','HP代償・選択治癒・血契吸収・魂片・編成相性の詳細'],['[v4.7.1 バランス](balance-v471.md)','敵の威力曲線とスキルの差別化'],['[敵・味方の行動優先度一覧](enemy-priorities.md)','敵の最速・最遅技、味方の最遅技一覧']
 ]),
 '## 職業別ページ','',table(['職業','役割','初期','追加習得','奥義'],Object.entries(C).map(([id,c])=>[classLink(id,'classes/'),c.role,R.starter(actor(id)).length,R.learnableFor(actor(id)).length,'['+S[c.ultimate].name+'](classes/'+id+'.md#skill-'+c.ultimate+')'])),
 '## 収録データ数','','- 職業：'+Object.keys(C).length+'\n- スキル：'+Object.keys(S).length+'（共通'+R.COMMON.length+'、初期固有'+initial+'、追加習得'+learned+'、奥義'+ultimate+'）\n- 装備：'+count+'（武器・防具・アクセサリー各'+Object.values(GE).filter(x=>x.slot==='weapon').length+'）\n- 遺物：'+Object.keys(RE).length+'（'+Object.entries(rarityNames).map(([r,n])=>n+Object.values(RE).filter(e=>e.rarity===r).length).join('、')+'）','',
 '## 数値の読み方','','- スキルページに記載する基礎値は最終ルール定義由来。実値例は実装済みの戦闘プレビュー関数から出力。\n- 装備はランダムに性能が変わるため、テンプレートの基礎値を掲載。実際の数値はTier・品質・接辞・精錬に依存。\n- ゲーム内説明と実計算が食い違う場合、効果表・計算ルールを優先。\n- この資料はゲームソースから作成した参照用スナップショット。サーバーやゲーム本体を変更するものではない。','',
 '## GitHubに載せる方法','','このフォルダ `docs/` を既存リポジトリのルートにコピーし、コミットする。既存のルートREADMEに `[ゲームデータ集](docs/README.md)` を追加すると、このページへ誘導できる。','',
 '参照元：ABYSSWARD v4.8.1 の最終統合ルール、`engine.js`、`progression.js`（詳細は[計算ルール](mechanics.md)）。'
].join('\n'));
console.log({classes:Object.keys(C).length,initial,learned,ultimate,skills:Object.keys(S).length,gear:count,relics:Object.keys(RE).length});
