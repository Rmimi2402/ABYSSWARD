'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{simulate}=require('../test-support/simulate.cjs');
const six=['sentinel','duelist','arcanist','warden','ranger','alchemist'];
test('6-player strategic story clear, basic attacks fail first boss',()=>{const good=simulate(42,six);const bad=simulate(42,six,{smart:false});assert.equal(good.win,true);assert.equal(good.floor,36);assert.equal(bad.win,false);assert.ok(good.bossTurns.every(x=>x[1]>=5));assert.ok(good.used.includes('mend')&&good.used.includes('sanctuary'));});
test('seeded six-person endless beyond floor 36 and two-person short expedition',()=>{const endless=simulate(123,six,{mode:'endless',stop:40});const two=simulate(42,['monk','warden'],{mode:'short'});assert.equal(endless.win,true);assert.equal(endless.floor,40);assert.equal(two.win,true);assert.equal(two.floor,12);});
test('four-player role-balanced story clear',()=>{const result=simulate(123,['sentinel','duelist','arcanist','warden']);assert.equal(result.win,true);assert.equal(result.floor,36);});
test('two-player attacker/healer can clear story across three fixed seeds',()=>{const results=[42,123,2026].map(seed=>simulate(seed,['duelist','warden']));assert.ok(results.every(r=>r.floor>=24),JSON.stringify(results.map(r=>r.floor)));assert.ok(results.some(r=>r.win&&r.floor===36));});
test('new four roles with healer and alchemist clear story',()=>{const s=simulate(42,['prismguard','scoreweaver','gunner','binder','warden','alchemist']);assert.equal(s.win,true);assert.equal(s.floor,36);for(const k of ['pg_taunt','pg_return','sw_motif','gn_reload','gn_shot','bd_seal','bd_dampen'])assert.ok(s.used.includes(k),k);});
test('v4.3.4 monk is the only tank in a role-balanced 4-player story expedition',()=>{const result=simulate(42,['monk','duelist','arcanist','warden']);assert.equal(result.win,true);assert.equal(result.floor,36);for(const k of ['breath','mountain','u_monk','iron_palm'])assert.ok(result.used.includes(k),k);});
test('v4.4 all four new classes clear 36 floors with a tank and healer and use their specialities',()=>{
 const s=simulate(42,['sentinel','pyroclast','volleyer','wardweaver','hexplague','warden']);assert.equal(s.win,true);assert.equal(s.floor,36);
 for(const k of ['pc_ring','pc_detonate','vl_rapid','vl_focus','vl_scatter','ww_single','ww_party','ww_fortress','hx_mark','hx_strike','u_hexplague'])assert.ok(s.used.includes(k),k);
});
test('v4.8.1 all 24 classes can clear the final floor across two seeds with anchor roles',()=>{
 const R=require('../public/rules');let wins=0;
 for(const id of Object.keys(R.CLASSES)){
  let cleared=false;for(const seed of [42,123]){const r=simulate(seed,['sentinel','duelist','warden',id]);assert.ok(r.floor>=32,id+' seed '+seed);if(r.win){assert.equal(r.floor,36);wins++;cleared=true;}assert.ok(r.enemyTierSeen.includes(7),id+' Tier VII was not actually applied');}assert.ok(cleared,id+' must clear at least once');
 }
 assert.ok(wins>=40,'clear count '+wins);
});
test('v4.7.1 coordinated six-person team clears highest difficulty with randomized events, endless 44 and two-person short',()=>{
 const roles=['monk','binder','scoreweaver','spellblade','duelist','warden'];
 for(const seed of [42,123,2026]){const r=simulate(seed,roles,{difficulty:'nightmare',eventBias:seed===2026});assert.equal(r.win,true);assert.equal(r.floor,36);assert.ok(r.enemyTierSeen.includes(7));if(seed===2026)assert.equal(r.events.length,9);}
 const e=simulate(42,roles,{difficulty:'nightmare',mode:'endless',stop:44,eventBias:true});assert.equal(e.win,true);assert.equal(e.floor,44);
 for(const comp of [['duelist','warden'],['pyroclast','alchemist'],['volleyer','warden'],['monk','warden']]){const r=simulate(42,comp,{difficulty:'nightmare',mode:'short'});assert.equal(r.win,true,comp.join());assert.equal(r.floor,12);}
});

test('v4.7.1 highest difficulty with new-class team can survive to the final chapters but is not an automatic win',()=>{
 const roles=['sentinel','pyroclast','volleyer','wardweaver','hexplague','warden'];
 for(const seed of [42,123,2026]){const r=simulate(seed,roles,{difficulty:'nightmare',eventBias:seed===2026});assert.ok(r.floor>=32);assert.ok(r.enemyTierSeen.includes(7));assert.ok(r.win||['探索隊全滅','終淵の侵食に耐えられなかった'].includes(r.reason));}
});

test('v4.8 new professions cooperate in highest difficulty and use all signature ultimates',()=>{
 const roles=['bloodguard','voidmage','lifebinder','soulreaper','volleyer','scoreweaver'];
 for(const seed of [42,123,2026]){const r=simulate(seed,roles,{difficulty:'nightmare'});assert.equal(r.win,true);assert.equal(r.floor,36);for(const k of ['bg_siphon','vm_bolt','vm_burst','lb_treat','sr_reap','sr_crack','u_bloodguard','u_voidmage','u_lifebinder','u_soulreaper'])assert.ok(r.used.includes(k),k);}
});

test('v4.8.1 elite route is viable but high risk; nine elite clears and final boss possible',()=>{
 const roles=['bloodguard','voidmage','lifebinder','soulreaper','volleyer','scoreweaver'];
 for(const seed of [42,123,2026]){const r=simulate(seed,roles,{difficulty:'abyss',eliteBias:true});assert.equal(r.win,true);assert.equal(r.floor,36);assert.equal(r.eliteVisits,9);}
 const hard=[42,123,2026].map(seed=>simulate(seed,roles,{difficulty:'nightmare',eliteBias:true}));
 assert.ok(hard.every(r=>r.floor>=32&&r.eliteVisits>=8));assert.ok(hard.some(r=>r.win&&r.eliteVisits===9));
});
