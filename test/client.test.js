'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),G=require('../engine');
class El {
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.className='';this.textContent='';this.hidden=false;this.disabled=false;this.style={setProperty(){}};this.classList={toggle(){}};this.scrollHeight=0;this.scrollTop=0;this.clientHeight=0;}
 set innerHTML(v){this.html=v;this.children=[];}
 get innerHTML(){return this.html||'';}
 append(x){this.children.push(x);}
 querySelectorAll(){return [];}
}
function client(){
 const els={},document={getElementById:id=>els[id]??=new El(),createElement:tag=>new El(tag)},ctx=vm.createContext({document,setInterval(){},setTimeout(){},console,sessionStorage:{getItem(){return null;},setItem(){},removeItem(){}}});
 const run=code=>vm.runInContext(code,ctx);
 for(const f of ['expansion.js','rebalance.js','rules.js','client.js'])run(fs.readFileSync(path.join(__dirname,'../public',f),'utf8'));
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
