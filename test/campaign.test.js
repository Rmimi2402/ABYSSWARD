'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{simulate}=require('../test-support/simulate.cjs');
const six=['sentinel','duelist','arcanist','warden','ranger','alchemist'];
test('6-player strategic story clear, basic attacks fail first boss',()=>{const good=simulate(42,six);const bad=simulate(42,six,{smart:false});assert.equal(good.win,true);assert.equal(good.floor,36);assert.equal(bad.win,false);assert.ok(good.bossTurns.every(x=>x[1]>=5));assert.ok(good.used.includes('mend')&&good.used.includes('sanctuary'));});
test('seeded six-person endless beyond floor 36 and two-person short expedition',()=>{const endless=simulate(123,six,{mode:'endless',stop:40});const two=simulate(42,['monk','warden'],{mode:'short'});assert.equal(endless.win,true);assert.equal(endless.floor,40);assert.equal(two.win,true);assert.equal(two.floor,12);});
test('four-player role-balanced story clear',()=>{const result=simulate(123,['sentinel','duelist','arcanist','warden']);assert.equal(result.win,true);assert.equal(result.floor,36);});
test('two-player attacker/healer story clear',()=>{const result=simulate(123,['duelist','warden']);assert.equal(result.win,true);assert.equal(result.floor,36);});
test('new four roles with healer and alchemist clear story',()=>{const s=simulate(42,['prismguard','scoreweaver','gunner','binder','warden','alchemist']);assert.equal(s.win,true);assert.equal(s.floor,36);for(const k of ['pg_taunt','pg_return','sw_motif','gn_reload','gn_shot','bd_seal','bd_dampen'])assert.ok(s.used.includes(k),k);});
