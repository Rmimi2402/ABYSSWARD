'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const G=require('./engine'),{CLASSES,DIFFICULTY}=require('./public/rules');
const rooms=new Map();
const files={'/':['index.html','text/html; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/expansion.js':['expansion.js','application/javascript; charset=utf-8'],'/rebalance.js':['rebalance.js','application/javascript; charset=utf-8'],'/v4.js':['v4.js','application/javascript; charset=utf-8'],'/v41.js':['v41.js','application/javascript; charset=utf-8'],'/v42.js':['v42.js','application/javascript; charset=utf-8'],'/v43.js':['v43.js','application/javascript; charset=utf-8'],'/v44.js':['v44.js','application/javascript; charset=utf-8'],'/v45.js':['v45.js','application/javascript; charset=utf-8'],'/v46.js':['v46.js','application/javascript; charset=utf-8'],'/v48.js':['v48.js','application/javascript; charset=utf-8'],'/rules.js':['rules.js','application/javascript; charset=utf-8'],'/client.js':['client.js','application/javascript; charset=utf-8']};
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 function send(status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}
 try{
  if(url.pathname!=='/api'){
   if(!Object.hasOwn(files,url.pathname)||!['GET','HEAD'].includes(req.method)){res.writeHead(404);return res.end();}
   const [file,type]=files[url.pathname];res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'"});
   return res.end(req.method==='HEAD'?undefined:fs.readFileSync(path.join(__dirname,'public',file)));
  }
  if(req.method!=='POST')return send(405,{error:'POSTのみ'});
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>12000)return send(413,{error:'リクエストが大きすぎます'});}
  const b=JSON.parse(raw);if(!b||typeof b!=='object'||Array.isArray(b))throw Error('リクエストが不正です');
  const name=typeof b.name==='string'?b.name.trim().slice(0,20):'';
  let r=rooms.get(b.room),p=r?.players.find(x=>x.token===b.token);
  if(b.action==='create'){
   if(!name)throw Error('冒険者名を入力してください');if(rooms.size>=250)throw Error('ルームが満室です');
   let id;do{id=String(crypto.randomInt(100000,1000000));}while(rooms.has(id));
   p=G.player(name);r=G.room(id,p,b.practice===true);r.liveResolution=true;rooms.set(id,r);return send(200,{token:p.token,state:G.view(r,p)});
  }
  if(b.action==='join'){
   if(!name||!r||r.phase!=='lobby'||r.players.length>=6||r.practice)throw Error('参加できません（ID・人数・開始状態を確認）');
   p=G.player(name,'duelist');r.players.push(p);r.last=Date.now();return send(200,{token:p.token,state:G.view(r,p)});
  }
  if(!r||!p)return send(404,{error:'ルームまたはセッションが見つかりません',code:'SESSION_GONE'});
  r.last=Date.now();
  if(r.deadline&&Date.now()>=r.deadline)G.resolve(r);
  switch(b.action){
   case 'state':break;
   case 'class':
    if(r.phase!=='lobby'||!Object.hasOwn(CLASSES,b.classId))throw Error('職業を変更できません');
    p.classId=b.classId;p.ready=false;break;
   case 'ready':
    if(r.phase!=='lobby')throw Error('既に開始しています');p.ready=!p.ready;break;
   case 'start':
    if(p.id!==r.host)throw Error('ホストのみ開始できます');G.start(r,{difficulty:b.difficulty,mode:b.mode,seconds:b.seconds,prepSeconds:b.prepSeconds,stepSeconds:b.stepSeconds});break;
   case 'skipWait':G.skipWait(r,p,b.seq);break;
   case 'bloodLimit':
    if(p.classId!=='berserker'||r.seq!==b.seq||['lobby','result','resolving'].includes(r.phase)||r.locked[p.id]||typeof b.enabled!=='boolean')throw Error('現在は背水維持を変更できません');
    p.bloodLimit=b.enabled;break;
   case 'plan':G.planning(r,p,b.seq,b.plan);break;
   case 'lock':G.lock(r,p,b.seq,b.value!==false);break;
   case 'choose':G.choose(r,p,b.seq,b.choice);break;
   case 'exchange':case 'equip':case 'unequip':case 'salvage':case 'talent':case 'refundTalent':case 'resetTalents':case 'loadout':case 'train':case 'untrain':case 'refineItem':G.buildAction(r,p,b.seq,b);break;
   case 'chat':{
    const message=typeof b.message==='string'?b.message.trim().slice(0,160):'';
    if(!message)throw Error('メッセージを入力してください');
    if(Date.now()-(p.lastChat||0)<500)throw Error('少し待ってから送信してください');
    p.lastChat=Date.now();r.chat.push({id:crypto.randomUUID(),name:p.name,message,time:Date.now()});r.chat=r.chat.slice(-60);break;
   }
   case 'disband':G.voteDisband(r,p,b.runId,b.vote);break;
   case 'rematch':
    if(p.id!==r.host)throw Error('ホストのみ再挑戦できます');G.rematch(r);break;
   case 'leave':
    if(!['lobby','result'].includes(r.phase))throw Error('戦闘中は離脱できません。再接続できます。');
    r.players=r.players.filter(x=>x.id!==p.id);if(!r.players.length)rooms.delete(r.id);else if(r.host===p.id)r.host=r.players[0].id;return send(200,{left:true});
   default:throw Error('操作が不正です');
  }
  return send(200,{state:G.view(r,p)});
 }catch(e){if(!res.headersSent)send(400,{error:e.message});else res.end();}
});
const timer=setInterval(()=>{for(const [id,r] of rooms){
 if(Date.now()-r.last>7200000){rooms.delete(id);continue;}
 if(r.deadline&&Date.now()>=r.deadline){try{G.resolve(r);}catch(e){console.error('Room processing failed',id,e);G.finish(r,false,'内部エラーが発生しました');}}
}},200);
timer.unref();server.on('close',()=>clearInterval(timer));
if(require.main===module)server.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('ABYSSWARD: listening'));
module.exports=server;
