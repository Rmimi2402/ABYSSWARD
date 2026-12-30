'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{once}=require('node:events'),server=require('../server');
test('HTTP two-player room, class, ready, chat, route, plan, lock and reconnect',async()=>{
 server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 const call=async body=>{const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:res.status,...await res.json()};};
 try{
  for(const url of ['/','/style.css','/expansion.js','/rebalance.js','/v4.js','/v41.js','/v42.js','/v43.js','/v44.js','/v45.js','/v46.js','/rules.js','/client.js'])assert.equal((await fetch(base+url)).status,200);
  const solo=await call({action:'create',practice:true,name:'背水テスト'});
  const own={room:solo.state.id,token:solo.token};
  await call({...own,action:'class',classId:'berserker'});
  const prep=(await call({...own,action:'start'})).state;
  const toggle=await call({...own,action:'bloodLimit',seq:prep.seq,enabled:true});
  assert.equal(toggle.state.players[0].bloodLimit,true);
  assert.equal((await call({...own,action:'bloodLimit',seq:prep.seq-1,enabled:false})).status,400);
  const a=await call({action:'create',name:'Alice'}),room=a.state.id;
  const b=await call({action:'join',name:'Bob',room});assert.equal(b.status,200);
  const req=(p,action,extra={})=>call({room,token:p.token,action,...extra});
  assert.equal((await req(a,'start')).status,400);assert.equal((await req(a,'class',{classId:'arcanist'})).status,200);assert.equal((await req(b,'class',{classId:'warden'})).status,200);await req(b,'ready');
  let s=(await req(a,'start',{difficulty:'abyss',seconds:45,stepSeconds:2})).state;assert.equal(s.phase,'prepare');assert.equal(s.stepSeconds,2);assert.equal(s.players[1].maxHp,96);await req(a,'choose',{seq:s.seq,choice:'ready'});assert.equal((await req(b,'skipWait',{seq:s.seq})).status,400);const oldSeq=s.seq;s=(await req(a,'skipWait',{seq:s.seq})).state;assert.equal(s.phase,'route');assert.equal((await req(a,'skipWait',{seq:oldSeq})).status,400);
  await req(a,'chat',{message:'<script>alert(1)</script> 作戦会議'});let bs=(await req(b,'state')).state;assert.equal(bs.chat[0].name,'Alice');
  const opt=s.options[0].id;await req(a,'choose',{seq:s.seq,choice:opt});s=(await req(b,'choose',{seq:s.seq,choice:opt})).state;assert.equal(s.phase,'combat');
  assert.equal((await req(a,'plan',{seq:s.seq,plan:{skill:'mend',target:b.state.me}})).status,400);
  const target=s.enemies[0].id;
  const randomPlan=await req(a,'plan',{seq:s.seq,plan:{skill:'storm',target:null}});assert.equal(randomPlan.status,200);bs=(await req(b,'state')).state;assert.equal(bs.players[0].plan.skill,'storm');assert.equal(bs.players[0].plan.target,null);
  await req(a,'plan',{seq:s.seq,plan:{skill:'strike',target}});bs=(await req(b,'state')).state;assert.equal(bs.players[0].plan.skill,'strike');
  await req(a,'lock',{seq:s.seq});bs=(await req(b,'state')).state;assert.equal(bs.players[0].locked,true);assert.equal(bs.seq,s.seq);
  await req(b,'plan',{seq:s.seq,plan:{skill:'strike',target}});s=(await req(b,'lock',{seq:s.seq})).state;assert.equal(s.phase,'resolving');assert.equal(s.resolution.index,0);await new Promise(r=>setTimeout(r,2300));s=(await req(a,'state')).state;assert.equal(s.phase,'resolving');assert.equal(s.resolution.index,1);assert.ok(s.resolution.active);
  const reconnect=(await req(a,'state')).state;assert.equal(reconnect.me,a.state.me);assert.equal(reconnect.seq,s.seq);assert.ok(reconnect.players.every(p=>!('token' in p)));
  assert.equal((await call({action:'state',room,token:'bad'})).code,'SESSION_GONE');
  let vote=(await req(a,'disband',{runId:s.runId,vote:true})).state;assert.equal(vote.disband.votes.length,1);assert.equal(vote.phase,'resolving');vote=(await req(b,'disband',{runId:s.runId,vote:true})).state;assert.equal(vote.phase,'result');assert.equal(vote.result.abandoned,true);assert.equal(vote.result.win,false);
 }finally{await new Promise((res,rej)=>server.close(e=>e?rej(e):res()));}
});
test('HTTP six-player capacity and seventh rejection',async()=>{
 server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 const call=async body=>{const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:res.status,...await res.json()};};
 try{
  const a=await call({action:'create',name:'Host'}),room=a.state.id,players=[a];
  for(let i=1;i<6;i++){const b=await call({action:'join',room,name:'Player'+i});assert.equal(b.status,200);players.push(b);assert.equal((await call({action:'ready',room,token:b.token})).status,200);}
  assert.equal((await call({action:'join',room,name:'Seventh'})).status,400);
  const s=(await call({action:'start',room,token:a.token,mode:'endless'})).state;assert.equal(s.players.length,6);assert.equal(s.mode,'endless');assert.equal(s.limit,null);assert.equal(s.emberMax,5);
  const prep=s.seq;let ready;for(const p of players){ready=(await call({action:'choose',room,token:p.token,seq:prep,choice:'ready'})).state;}assert.equal(ready.phase,'route');const choice=ready.options[0].id;for(const p of players){const res=await call({action:'choose',room,token:p.token,seq:ready.seq,choice});assert.equal(res.status,200);}
  const v=(await call({action:'state',room,token:a.token})).state;assert.equal(v.phase,'combat');
 }finally{await new Promise((res,rej)=>server.close(e=>e?rej(e):res()));}
});

test('HTTP v4.8 static rules and 3-player selected-target healer plan',async()=>{
 server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 const call=async body=>{const res=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:res.status,...await res.json()};};
 try{
  const page=await fetch(base+'/');assert.equal(page.status,200);assert.match(await page.text(),/v4\.8\.0/);
  const script=await fetch(base+'/v48.js');assert.equal(script.status,200);assert.match(await script.text(),/ExpandAbyssward48/);
  const a=await call({action:'create',name:'Healer'}),room=a.state.id,b=await call({action:'join',name:'Tank',room}),c=await call({action:'join',name:'Mage',room});
  const req=(p,action,extra={})=>call({room,token:p.token,action,...extra});
  for(const [p,classId] of [[a,'lifebinder'],[b,'bloodguard'],[c,'voidmage']])assert.equal((await req(p,'class',{classId})).status,200);
  await req(b,'ready');await req(c,'ready');let s=(await req(a,'start')).state;
  assert.equal(s.phase,'prepare');s=(await req(a,'skipWait',{seq:s.seq})).state;
  const opt=s.options[0].id;await req(a,'choose',{seq:s.seq,choice:opt});await req(b,'choose',{seq:s.seq,choice:opt});s=(await req(c,'choose',{seq:s.seq,choice:opt})).state;assert.equal(s.phase,'combat');
  const ids=[b.state.me,c.state.me];
  assert.equal((await req(a,'plan',{seq:s.seq,plan:{skill:'lb_treat',targets:[ids[0],ids[0]]}})).status,400);
  assert.equal((await req(a,'plan',{seq:s.seq,plan:{skill:'lb_treat',targets:ids}})).status,200);
  assert.deepEqual((await req(b,'state')).state.players.find(p=>p.id===a.state.me).plan.targets,ids);
  assert.equal((await req(b,'plan',{seq:s.seq,plan:{skill:'bg_siphon',targets:[b.state.me]}})).status,400);
  assert.equal((await req(b,'plan',{seq:s.seq,plan:{skill:'bg_siphon',targets:[c.state.me]}})).status,200);
 }finally{await new Promise((res,rej)=>server.close(e=>e?rej(e):res()));}
});
