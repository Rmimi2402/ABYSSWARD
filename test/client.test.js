'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),G=require('../engine');
class El {
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.className='';this.textContent='';this.hidden=false;this.disabled=false;this.style={setProperty(){}};this.classList={toggle(){}};this.scrollHeight=0;this.scrollTop=0;this.clientHeight=0;}
 set innerHTML(v){this.html=v;this.children=[];}
 get innerHTML(){return this.html||'';}
 append(x){this.children.push(x);}
 insertBefore(x,b){const i=this.children.indexOf(b);this.children.splice(i<0?this.children.length:i,0,x);}
 querySelectorAll(){return [];}
 showModal(){this.open=true;} close(){this.open=false;}
}
function client(overrides={}){
 const els={},document={getElementById:id=>els[id]??=new El(),createElement:tag=>new El(tag)},ctx=vm.createContext({document,setInterval(){},setTimeout(){},console,sessionStorage:{getItem(){return null;},setItem(){},removeItem(){}},...overrides});
 const run=code=>vm.runInContext(code,ctx);
 for(const f of ['expansion.js','rebalance.js','v4.js','v41.js','v42.js','v43.js','v44.js','v45.js','v46.js','v48.js','rules.js','client.js'])run(fs.readFileSync(path.join(__dirname,'../public',f),'utf8'));
 return {els,run,load:s=>run('state=JSON.parse('+JSON.stringify(JSON.stringify(s))+');render();')};
}
const all=e=>[e,...e.children.flatMap(all)];
test('client renders lobby, combat targets, plan sharing / lock and escapes player input',async()=>{
 const r=G.room('123456',G.player('<img onerror=evil>','sentinel'),false);const b=G.player('Bob','warden');b.ready=true;r.players.push(b);
 const c=client();c.load(G.view(r,r.players[0]));assert.match(c.els.stage.innerHTML,/職業を選ぶ/);assert.match(c.els.party.innerHTML,/&lt;img onerror=evil&gt;/);
 G.start(r,{seed:42});G.enter(r,{id:'f',kind:'battle',name:'試験戦',types:['brute','seer']});c.load(G.view(r,r.players[0]));
 c.run("const calls=[];api=async(action,extra)=>{calls.push({action,extra});return true;};");
 let skill=all(c.els.stage).find(e=>e.className.startsWith('skill')&&e.innerHTML.includes('通常攻撃'));
 assert.ok(skill);skill.onclick();
 const target=all(c.els.stage).find(e=>e.className.startsWith('target-btn'));assert.ok(target);target.onclick();
 const share=all(c.els.stage).find(e=>e.textContent==='予定を共有');assert.ok(share&&!share.disabled);await share.onclick();
 assert.equal(c.run('calls[0].action'),'plan');assert.equal(c.run('calls[0].extra.plan.skill'),'strike');
 const lock=all(c.els.stage).find(e=>e.textContent==='行動確定');await lock.onclick();assert.equal(c.run('calls.at(-1).action'),'lock');
 c.load(G.view(r,r.players[0]));assert.equal(c.run('draft.skill'),'strike'); // polling must preserve unfinished local draft
 assert.match(c.els['guide-content'].innerHTML,/素早さ/);
});
test('client renders equipment, talents, skills, relics, shop and endless decisions',()=>{
 const r=G.room('123456',G.player('A','oracle'),false),b=G.player('B','chrono');b.ready=true;r.players.push(b);G.start(r,{seed:42,mode:'endless'});
 const a=r.players[0];G.grantXp(r,a,1000);G.acquireSkill(r,a,'l_charge');G.acquire(r,a,'heart');G.dropGear(r,a,require('../progression').generate(r,G.rng,{min:4,slot:'weapon'}));
 const c=client();c.load(G.view(r,a));c.run("buildTab='stats';renderBuild();");assert.ok(all(c.els['build-content']).some(e=>e.innerHTML.includes('素早さダイス下限')));c.run("buildTab='gear';gearFilter='weapon';renderBuild();");
 assert.ok(all(c.els['build-content']).some(e=>e.className.startsWith('gear-card')));
 c.run("buildTab='talent';renderBuild();");assert.ok(all(c.els['build-content']).some(e=>e.innerHTML.includes('武勇')));
 c.run("buildTab='skills';renderBuild();");assert.ok(all(c.els['build-content']).some(e=>e.innerHTML.includes('満月の神託')));
 c.run("buildTab='relic';renderBuild();");assert.ok(all(c.els['build-content']).some(e=>e.innerHTML.includes('星脈の心臓')));
 G.enter(r,{id:'shop',kind:'merchant',name:'闇商人'});c.load(G.view(r,a));assert.ok(all(c.els.stage).some(e=>e.textContent==='購入'));
 r.floor=4;G.advance(r);c.load(G.view(r,a));assert.match(c.els.stage.innerHTML,/無窮遠征の決断/);
});
test('v4 playback panel, separate currency and learn/upgrade previews render',()=>{
 const r=G.room('123456',G.player('A','monk'),false),b=G.player('B','warden');b.ready=true;r.players.push(b);G.start(r,{seed:17});const a=r.players[0];G.grantXp(r,a,650);a.insight=20;a.ore=20;
 const c=client();c.load(G.view(r,a));assert.match(c.els['run-info'].innerHTML,/鍛晶/);assert.match(c.els['run-info'].innerHTML,/技晶/);
 c.run("buildTab='skills';renderBuild();");assert.ok(all(c.els['build-content']).some(e=>e.innerHTML.includes('奥義固定枠')||e.textContent==='奥義固定枠'));assert.ok(all(c.els['build-content']).some(e=>e.innerHTML.includes('次のランク R2')));
 G.enter(r,{id:'learn',kind:'academy',name:'学舎'});c.load(G.view(r,a));assert.ok(all(c.els.stage).some(e=>e.innerHTML.includes('使用E')));
 G.enter(r,{id:'test',kind:'battle',name:'戦闘',types:['brute']});r.liveResolution=true;a.energy=100;G.planning(r,a,r.seq,{skill:'iron_palm',target:r.enemies[0].id});G.resolve(r);G.resolve(r);c.load(G.view(r,a));assert.ok(all(c.els.stage).some(e=>e.className==='resolution-panel'&&e.innerHTML.includes('行動処理')));assert.ok(!all(c.els.stage).some(e=>e.textContent==='行動確定'));
});
test('v4.1 lobby classes, ammo indicator and insufficient ammo prevent selection',()=>{
 const r=G.room('123456',G.player('A','gunner'),false),b=G.player('B','binder');b.ready=true;r.players.push(b);
 const c=client();c.load(G.view(r,r.players[0]));assert.ok(all(c.els.stage).some(e=>e.innerHTML.includes('鏡鎧の反閃騎士')));
 G.start(r,{seed:42});G.enter(r,{id:'f',kind:'battle',name:'試験戦',types:['brute']});const a=r.players[0];a.ammo=0;c.load(G.view(r,a));
 assert.ok(all(c.els.stage).some(e=>e.innerHTML.includes('弾薬')&&e.innerHTML.includes('0 / 4')));
 const shot=all(c.els.stage).find(e=>e.className.startsWith('skill')&&e.innerHTML.includes('狙撃砲'));assert.ok(shot&&shot.disabled);
 const reload=all(c.els.stage).find(e=>e.className.startsWith('skill')&&e.innerHTML.includes('手動装填'));assert.ok(reload&&!reload.disabled);
});
test('v4.2 random-target skills show forecast and do not require choosing a target',()=>{
 const r=G.room('123456',G.player('A','arcanist'),false),b=G.player('B','warden');b.ready=true;r.players.push(b);
 G.start(r,{seed:42});G.enter(r,{id:'f',kind:'battle',name:'試験戦',types:['brute','seer']});const a=r.players[0];a.energy=a.maxEnergy;
 const c=client();c.load(G.view(r,a));
 let storm=all(c.els.stage).find(e=>e.className.startsWith('skill')&&e.innerHTML.includes('星片の雨'));assert.ok(storm&&!storm.disabled);assert.match(storm.innerHTML,/重複なし/);storm.onclick();
 assert.ok(!all(c.els.stage).some(e=>e.className.startsWith('target-btn')));assert.equal(c.run('draft.target'),null);
 assert.ok(all(c.els.stage).some(e=>e.innerHTML.includes('対象指定不要')&&e.innerHTML.includes('最初の1ヒット')));
 const share=all(c.els.stage).find(e=>e.textContent==='予定を共有');assert.ok(share&&!share.disabled);
});
test('v4.3 preparation exchange, merchant slot display, disband confirmation and standalone chat',()=>{
 const r=G.room('123456',G.player('A','monk'),false),b=G.player('B','warden');b.ready=true;r.players.push(b);G.start(r,{seed:42});
 const a=r.players[0];a.shards=20;const c=client();c.load(G.view(r,a));
 c.run("buildTab='supply';renderBuild();");assert.ok(all(c.els['build-content']).some(e=>e.textContent==='残響片 5 → 鍛晶 4'&&!e.disabled));
 assert.equal(c.els['disband-open'].hidden,false);c.els['disband-open'].onclick();assert.match(c.els['disband-content'].innerHTML,/過半数/);
 assert.ok(all(c.els['disband-content']).some(e=>e.textContent==='途中解散に賛成する'));
 c.els['chat-toggle'].onclick();assert.equal(c.els['chat-panel'].hidden,false);c.els['chat-close'].onclick();assert.equal(c.els['chat-panel'].hidden,true);
 r.chat.push({id:'test-chat',name:'B',message:'こんにちは'});c.load(G.view(r,a));assert.match(c.els['chat-toggle'].textContent,/1件/);
 G.enter(r,{id:'shop',kind:'merchant',name:'闇商人'});c.load(G.view(r,a));assert.ok(all(c.els.stage).some(e=>e.innerHTML.includes('slot-badge')&&e.innerHTML.includes('T1')));
 G.enter(r,{id:'f',kind:'battle',name:'戦闘',types:['brute','seer']});c.load(G.view(r,a));assert.ok(all(c.els.stage).some(e=>e.innerHTML.includes('order-roll')&&e.innerHTML.includes('order-position')));
});

test('v4.3.2 skill slots highlight five equipped skills, empty slots, filters and fixed skills',()=>{
 const R=require('../public/rules'),r=G.room('123456',G.player('A','monk'),false),b=G.player('B','warden');b.ready=true;r.players.push(b);G.start(r,{seed:42});
 const a=r.players[0],choices=R.learnableFor(a);G.acquireSkill(r,a,choices[0]);G.acquireSkill(r,a,choices[1]);assert.equal(a.loadout.length,5);
 const c=client();c.load(G.view(r,a));c.els['build-dialog'].open=true;c.run("buildTab='skills';renderBuild();");
 const contents=()=>all(c.els['build-content']);
 let summary=contents().find(e=>e.className==='skill-loadout-summary');
 assert.match(summary.innerHTML,/5 \/ 5 装着中/);for(const k of a.loadout)assert.ok(summary.innerHTML.includes(R.SKILLS[k].name));
 assert.equal(contents().filter(e=>e.className.includes('skill-equipped')).length,5);
 assert.ok(contents().some(e=>e.className.includes('skill-unequipped')&&e.innerHTML.includes('未装着')));
 assert.ok(contents().some(e=>e.className.includes('skill-fixed')&&e.innerHTML.includes('固定枠')));
 contents().find(e=>e.textContent==='未装着 1').onclick();assert.equal(contents().filter(e=>e.className.includes('skill-equipped')).length,0);assert.ok(contents().some(e=>e.className.includes('skill-unequipped')));
 G.buildAction(r,a,r.seq,{action:'loadout',key:a.loadout[0]});c.load(G.view(r,a));summary=contents().find(e=>e.className==='skill-loadout-summary');assert.match(summary.innerHTML,/4 \/ 5 装着中/);assert.match(summary.innerHTML,/空き枠/);
 contents().find(e=>e.textContent==='装着中 4').onclick();assert.equal(contents().filter(e=>e.className.includes('skill-equipped')).length,4);assert.ok(contents().filter(e=>e.className.includes('skill-equipped')).every(e=>e.innerHTML.includes('装着中 · スキル枠')));
 G.enter(r,{id:'brute',kind:'battle',name:'戦闘',types:['brute']});c.load(G.view(r,a));assert.ok(contents().filter(e=>e.textContent==='スキル枠から外す').every(e=>e.disabled));assert.ok(all(c.els.stage).some(e=>e.innerHTML.includes('強力な単体攻撃')));
});

test('v4.3.3 raw and effective break bonus and boss heal forecast details render',()=>{
 const r=G.room('123456',G.player('A','monk'),false),b=G.player('B','warden');b.ready=true;r.players.push(b);G.start(r,{seed:42});const a=r.players[0];
 const c=client();c.load(G.view(r,a));c.run("buildTab='stats';renderBuild();");
 assert.ok(all(c.els['build-content']).some(e=>e.innerHTML.includes('崩し補正（合計・軽減前）')&&e.innerHTML.includes('実効崩し補正')));
 r.floor=24;r.act=6;G.enter(r,{id:'boss',kind:'boss',name:'ボス',types:['devourer']});r.turn=2;r.enemies[0].hp=Math.floor(r.enemies[0].maxHp*.7);G.assignIntents(r);c.load(G.view(r,a));
 assert.ok(all(c.els.stage).some(e=>e.innerHTML.includes('最大HP5%')&&e.innerHTML.includes('敵全体のHP回復')));
});

test('v4.3.4 monk role, armor damage bonus and shoulder protection are visible in skill and party displays',()=>{
 const r=G.room('123456',G.player('A','monk'),false),b=G.player('B','warden');b.ready=true;r.players.push(b);const a=r.players[0],c=client();
 c.load(G.view(r,a));assert.ok(all(c.els.stage).some(e=>e.innerHTML.includes('攻撃型タンク / 崩し')));
 G.start(r,{seed:42});c.load(G.view(r,a));c.run("buildTab='skills';renderBuild();");
 assert.ok(all(c.els['build-content']).some(e=>e.innerHTML.includes('鉄掌打')&&e.innerHTML.includes('防御力由来の基礎威力')));
 assert.ok(all(c.els['build-content']).some(e=>e.innerHTML.includes('不動の呼吸')&&e.innerHTML.includes('35%肩代わり')));
 G.enter(r,{id:'test',kind:'battle',name:'戦闘',types:['brute']});r.liveResolution=true;a.energy=100;G.planning(r,a,r.seq,{skill:'breath'});G.resolve(r);G.resolve(r);c.load(G.view(r,a));assert.match(c.els.party.innerHTML,/肩代わり 35/);
});
test('v4.4 lobby, focus requirement, fixed-target volley forecast and heal-cut intent render',()=>{
 const r=G.room('123456',G.player('A','volleyer'),false),b=G.player('B','hexplague');b.ready=true;r.players.push(b);
 const c=client(),a=r.players[0];c.load(G.view(r,a));
 for(const name of ['災焔の爆術師','裂光の連弩士','晶環の結界師','蝕命の呪詛師'])assert.ok(all(c.els.stage).some(e=>e.innerHTML.includes(name)),name);
 G.start(r,{seed:42});G.enter(r,{id:'f',kind:'battle',name:'試験戦',types:['brute','seer']});a.energy=a.maxEnergy;c.load(G.view(r,a));
 const focus=all(c.els.stage).find(e=>e.className.startsWith('skill')&&e.innerHTML.includes('収束光弩'));
 assert.ok(focus&&focus.disabled);assert.match(focus.innerHTML,/焦点 2/);
 const rapid=all(c.els.stage).find(e=>e.className.startsWith('skill')&&e.innerHTML.includes('裂光三連'));assert.ok(rapid&&!rapid.disabled);rapid.onclick();
 assert.ok(all(c.els.stage).some(e=>(e.innerHTML+e.textContent).includes('指定敵への全連射')));
 r.floor=24;G.enter(r,{id:'boss',kind:'boss',name:'試験',types:['devourer']});const e=r.enemies[0];e.hp=Math.floor(e.maxHp*.7);r.turn=2;G.assignIntents(r);G.applyStatus(r,e,'healblock',3,3,b.id);
 c.load(G.view(r,a));assert.ok(Object.values(c.els).flatMap(all).some(e=>e.innerHTML.includes('阻害後上限')&&e.innerHTML.includes('-30%')));
});
test('v4.5 enemy tier, buff value, multi-hit and event resource gates are visible',()=>{
 const r=G.room('123456',G.player('A','binder'),false),a=r.players[0],b=G.player('B','warden');b.ready=true;r.players.push(b);
 G.start(r,{seed:42});r.floor=36;r.act=9;G.enter(r,{id:'boss',kind:'boss',name:'晶骸龍',types:['crystalwyrm']});const e=r.enemies[0],c=client();
 r.turn=2;G.assignIntents(r);c.load(G.view(r,a));const html=()=>Object.values(c.els).flatMap(all).map(e=>e.innerHTML+' '+e.textContent).join(' ');
 assert.match(html(),/敵効果基準.*Tier VII/);assert.match(html(),/堅護 VII/);assert.match(html(),/直接被ダメ -28%/);
 r.turn=1;G.assignIntents(r);c.load(G.view(r,a));assert.match(html(),/3連撃・各/);
 G.enter(r,{id:'forge-event',kind:'event',event:'silver_forge',name:'銀火の職人'});a.insight=1;a.ore=1;c.load(G.view(r,a));assert.match(html(),/技晶 4/);assert.match(html(),/鍛晶 4/);
 const cards=all(c.els.stage).filter(e=>e.innerHTML.includes('技晶を溶かす'));assert.ok(cards.some(card=>all(card).some(el=>el.textContent==='選ぶ'&&el.disabled)));
});
test('v4.6 independent enemy telegraphs, slow skills, overbreak, disabled magic and relic rank render',()=>{
 const a=G.player('A','arcanist'),b=G.player('B','warden'),r=G.room('123456',a);b.ready=true;r.players.push(b);
 G.start(r,{seed:46});r.floor=28;r.act=7;G.enter(r,{id:'boss',kind:'boss',name:'試験',types:['clockgod']});const e=r.enemies[0];e.intent={kind:'single',label:'一撃',targets:[a.id],damage:12,priority:1};e.extraIntents=[{kind:'single',label:'追撃',targets:[b.id],damage:4,priority:0},{kind:'single',label:'溜め',targets:[a.id],damage:5,priority:-1}];
 e.broken=true;e.overbreak=5;e.breakSkip=false;G.initiative(r);a.energy=100;G.applyStatus(r,a,'silence',1,1,e.id);G.acquire(r,a,'heart');G.acquire(r,a,'heart');
 const c=client();c.load(G.view(r,a));const elements=all(c.els.stage),cards=elements.filter(o=>o.className.startsWith('enemy-card'));
 assert.ok(cards.some(x=>x.innerHTML.includes('3回行動')&&x.innerHTML.includes('OVERBREAK')&&x.innerHTML.includes('行動 3')));
 const nova=elements.find(o=>o.className.startsWith('skill')&&o.innerHTML.includes(RulesName('nova')));assert.ok(nova?.disabled&&nova.innerHTML.includes('最遅'));
 assert.ok(!c.els['skip-wait'].hidden);
 c.run("buildTab='relic';renderBuild();");assert.ok(all(c.els['build-content']).some(e=>e.innerHTML.includes('R2/3')&&e.innerHTML.includes('次 R3')));
 c.load(G.view(r,b));assert.ok(c.els['skip-wait'].hidden);
 function RulesName(k){return require('../public/rules').SKILLS[k].name;}
});

test('v4.6.1 groups effects by target across live, training and reward previews without dropping values',()=>{
 const c=client(),r=G.room('123456',G.player('A','arcanist'),true);G.start(r,{seed:42});const a=r.players[0];G.grantXp(r,a,1000);G.enter(r,{id:'f',kind:'battle',name:'試験',types:['brute','seer']});c.load(G.view(r,a));
 const markup=c.run("previewHtml('u_arcanist')");
 assert.equal((markup.match(/class="effect-line"/g)||[]).length,1);
 assert.equal((markup.match(/敵全体/g)||[]).length,1);assert.match(markup,/脆弱/);assert.match(markup,/ダメージ/);
 const html=c.run("effectGroupsHtml([{target:'敵全体',text:'<毒>'},{target:'自分',text:'E +5'},{target:'敵全体',text:'崩し 2'}],(v,i)=>['差分 '+i])");
 assert.equal((html.match(/class="effect-line"/g)||[]).length,2);assert.match(html,/&lt;毒&gt;.*差分 0.*崩し 2.*差分 2.*自分.*E \+5.*差分 1/);
 c.run("buildTab='skills';renderBuild()");
 const upgrade=all(c.els['build-content']).find(e=>e.className==='rank-preview'&&e.innerHTML.includes('脆弱')&&e.innerHTML.includes('ダメージ'));
 assert.ok(upgrade);assert.equal((upgrade.innerHTML.match(/class="effect-line"/g)||[]).length,1);assert.match(upgrade.innerHTML,/stat-up/);
 const view=G.view(r,a);view.phase='academy';view.options=[{id:'learn:hex',name:'試験技',category:'skill',description:'テスト',preview:view.skillPreviews.hex}];c.load(view);
 const choice=all(c.els.stage).find(e=>e.className.startsWith('choice-card'));assert.equal((choice.innerHTML.match(/class="effect-line"/g)||[]).length,1);
});

test('v4.6.1 shared rarity palette and clearly distinguished member states',()=>{
 const R=require('../public/rules'),P=require('../progression'),r=G.room('123456',G.player('A','monk'),false),b=G.player('B','warden');r.players.push(b);const a=r.players[0],c=client();
 c.load(G.view(r,a));assert.match(c.els.party.innerHTML,/state-waiting/);assert.match(c.els.party.innerHTML,/準備中/);
 b.ready=true;c.load(G.view(r,a));assert.match(c.els.party.innerHTML,/state-done/);assert.match(c.els.party.innerHTML,/準備完了/);
 G.start(r,{seed:42});G.enter(r,{id:'shop',kind:'merchant',name:'商人'});const opt=G.view(r,a).options.find(o=>o.gear);assert.ok(opt);
 // Supply the merchant's item as an inventory fixture, without mutating its rarity.
 G.dropGear(r,a,opt.gear);c.load(G.view(r,a));c.run("buildTab='gear';gearFilter="+JSON.stringify(opt.gear.slot)+";renderBuild()");
 const rarity='rarity-'+R.RARITIES[opt.gear.rarity].id;
 assert.ok(all(c.els.stage).some(e=>e.className.includes('equipment-rarity')&&e.className.includes(rarity)));
 assert.ok(all(c.els['build-content']).some(e=>e.className.includes('equipment-rarity')&&e.className.includes(rarity)));
 assert.ok(all(c.els['build-content']).some(e=>e.className.startsWith('equipment-slot')&&e.className.includes(rarity)));
 const css=fs.readFileSync(path.join(__dirname,'../public/style.css'),'utf8');for(const tier of R.RARITIES)assert.ok(css.includes('.equipment-rarity.rarity-'+tier.id));
 G.enter(r,{id:'f',kind:'battle',name:'試験',types:['brute']});G.planning(r,b,r.seq,{skill:'guard'});c.load(G.view(r,a));assert.match(c.els.party.innerHTML,/state-planned/);assert.match(c.els.party.innerHTML,/選択中：/);
 G.lock(r,b,r.seq,true);c.load(G.view(r,a));assert.match(c.els.party.innerHTML,/state-done/);assert.match(c.els.party.innerHTML,/選択完了/);
});

test('v4.6.1 retains detail expansion, closure and independent scroll positions through redraws',()=>{
 const c=client(),r=G.room('123456',G.player('A','monk'),true);G.start(r,{seed:42});const a=r.players[0];G.enter(r,{id:'f',kind:'battle',name:'試験',types:['brute']});G.applyStatus(r,a,'bleed',2,2,r.enemies[0].id);c.load(G.view(r,a));
 assert.match(c.els.party.innerHTML,/data-detail-key="[^"]+:status:/);
 // Bare DOM fixture reproduces replacement of details and independent scroll nodes.
 assert.equal(c.run(`
  const detail=(key,open=false)=>({dataset:{detailKey:key},open});
  let ds=[detail('rank:a',true),detail('rank:b',false)],ss=[{dataset:{scrollKey:'skills'},scrollTop:150}];
  const root={scrollTop:50,querySelectorAll:q=>q.startsWith('details')?ds:ss};
  viewScopes.set(root,'same');
  const redraw=()=>{ds=[detail('rank:b',true),detail('rank:a',false)];ss=[{dataset:{scrollKey:'skills'},scrollTop:0}];root.scrollTop=0};
  preserveView(root,'same',redraw);
  ds[0].open===false&&ds[1].open===true&&ss[0].scrollTop===150&&root.scrollTop===50
 `),true);
 assert.equal(c.run(`ds[1].open=false;preserveView(root,'same',redraw);!ds[1].open`),true);
 assert.equal(c.run(`preserveView(root,'new',redraw);ss[0].scrollTop===0&&root.scrollTop===0`),true);
 // In battle the action controls are separate from the scrollable skill list.
 assert.ok(all(c.els.stage).some(e=>e.className==='combat-skills'));
 const controls=all(c.els.stage).find(e=>e.className==='combat-controls');assert.ok(all(controls).some(e=>e.textContent==='行動確定'));
 c.els['build-dialog'].open=true;const v=G.view(r,a);v.phase='resolving';v.seq++;v.resolution={index:0,total:2,lines:[]};c.load(v);assert.equal(c.els['build-dialog'].open,true);
});

test('v4.6.1 notification is once per selectable turn, respects audio unlock and saved toggle',async()=>{
 let cues=0;const stored={};
 class Audio{constructor(){this.state='suspended';this.currentTime=0;this.destination={};}resume(){this.state='running';return Promise.resolve();}createOscillator(){return {frequency:{setValueAtTime(){}},connect(){},start(){cues++},stop(){}}}createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}}
 const c=client({AudioContext:Audio,localStorage:{getItem:k=>stored[k],setItem:(k,v)=>stored[k]=v}}),r=G.room('123456',G.player('A','monk'),true);G.start(r,{seed:42});const a=r.players[0];G.enter(r,{id:'f',kind:'battle',name:'試験',types:['brute']});
 let view=G.view(r,a);c.load(view);assert.equal(cues,0);c.run('unlockTurnAudio()');await new Promise(setImmediate);assert.equal(cues,1);
 c.load(view);c.run('unlockTurnAudio()');assert.equal(cues,1);view.players[0].locked=true;c.load(view);view.players[0].locked=false;c.load(view);assert.equal(cues,1);
 view.turn++;view.seq++;c.load(view);assert.equal(cues,2);
 c.els['turn-sound'].onclick();assert.equal(stored['abyssward.turnSound'],'off');view.turn++;view.seq++;c.load(view);assert.equal(cues,2);
 c.els['turn-sound'].onclick();assert.equal(stored['abyssward.turnSound'],'on');view.turn++;view.seq++;view.players[0].hp=0;c.load(view);assert.equal(cues,2);
 view.turn++;view.seq++;view.players[0].hp=1;c.load(view);assert.equal(cues,3);
 view.phase='resolving';view.seq++;view.resolution={index:0,total:1,lines:[]};c.load(view);assert.equal(cues,3);
});

test('v4.8 selected target controls persist across polls and share exactly chosen IDs; lobby recommendations update',async()=>{
 const r=G.room('123456',G.player('A','lifebinder'),false),a=r.players[0];for(const [name,id] of [['B','berserker'],['C','bloodguard'],['D','voidmage']]){const p=G.player(name,id);p.ready=true;r.players.push(p);}
 const c=client();c.load(G.view(r,a));const list=()=>all(c.els.stage);assert.equal(list().filter(e=>e.className.includes('class-card')).length,24);assert.ok(list().some(e=>e.className==='composition-panel'&&e.innerHTML.includes('現在の編成とおすすめ')));assert.ok(list().some(e=>e.className==='class-fit'&&e.innerHTML.includes('背水状態を維持')));
 r.players[1].classId='warden';c.load(G.view(r,a));assert.ok(!list().some(e=>e.className==='class-fit'&&e.innerHTML.includes('背水状態を維持')));
 G.start(r,{seed:42});G.enter(r,{id:'f',kind:'battle',name:'試験戦',types:['brute']});a.energy=a.maxEnergy;c.load(G.view(r,a));c.run("const calls=[];api=async(action,extra)=>{calls.push({action,extra});return true;};");
 list().find(e=>e.className.startsWith('skill')&&e.innerHTML.includes('白環の選癒')).onclick();
 const targets=()=>list().filter(e=>e.className.startsWith('target-btn'));assert.equal(targets().length,4);
 targets()[1].onclick();targets()[2].onclick();targets()[3].onclick();assert.ok(targets()[0].disabled);assert.ok(list().some(e=>e.innerHTML.includes('3 / 最大3人')));
 targets()[2].onclick();assert.ok(!targets()[0].disabled);
 c.load(G.view(r,a));assert.equal(c.run('draft.targets.length'),2);
 const share=list().find(e=>e.textContent==='予定を共有');assert.ok(!share.disabled);await share.onclick();assert.deepEqual(JSON.parse(c.run('JSON.stringify(calls[0].extra.plan.targets)')),[r.players[1].id,r.players[3].id]);
});

test('v4.8.1 shows tactical taunt and elite/event rewards before the vote',()=>{
 const r=G.room('123456',G.player('Tank','bloodguard')),a=r.players[0],b=G.player('Healing','lifebinder');b.ready=true;r.players.push(b);G.start(r,{seed:42});r.phase='route';r.floor=2;
 const c=client();c.load(G.view(r,a));const list=()=>all(c.els.stage);assert.ok(list().some(e=>e.innerHTML.includes('route-reward')&&e.innerHTML.includes('希少以上の装備1個確定')));assert.ok(list().some(e=>e.innerHTML.includes('route-reward')&&e.innerHTML.includes('鍛晶+3')));
 const event=r.map.find(x=>x.floor===2).nodes.find(n=>n.kind==='event');G.enter(r,event);c.load(G.view(r,a));assert.match(c.els.stage.innerHTML,/選択結果とは別に全員：鍛晶\+3/);
 G.enter(r,{id:'e',kind:'elite',name:'精鋭',types:['elite_knight']});const e=r.enemies[0];e.effects.taunt={turns:2,owner:a.id};e.taunt=2;c.load(G.view(r,a));assert.ok(list().some(el=>el.innerHTML.includes('badge tactic')&&el.innerHTML.includes('弱体解除・有益効果解除の対象外')));
 e.hp=0;G.resolve(r);c.load(G.view(r,a));assert.match(c.els.stage.innerHTML,/精鋭撃破報酬/);assert.ok(list().some(el=>el.innerHTML.includes('鍛錬の戦果')));
});
