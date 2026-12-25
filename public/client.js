'use strict';
const $=id=>document.getElementById(id);
const R=Rules,{CLASSES,SKILLS,COMMON,RELICS,ENEMIES,ACTS,DIFFICULTY,MODES,RARITIES,STAT_LABELS,TALENTS,MAX_BAG,MAX_LOADOUT,MAX_TALENT,SKILL_RANK_MAX,ULT_CHARGE,MAX_LEVEL,AFFIX_ENEMIES}=R;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const percent=(n,max)=>Math.max(0,Math.min(100,100*n/Math.max(1,max)));
let state=null,identity=null,inFlight=null,draft={seq:-1,skill:null,target:null},connectionFailures=0,config={difficulty:'abyss',mode:'story',seconds:'45'},buildTab='gear';
const kindNames={battle:'通常戦',elite:'精鋭戦',boss:'封印ボス',camp:'休息',forge:'鍛冶',cache:'宝庫',event:'イベント',merchant:'商人',academy:'学舎'};
const phaseNames={lobby:'遠征隊ロビー',route:'進路選択',combat:'戦闘中',reward:'遺物選択',camp:'安息の焚火',forge:'残響の鍛冶場',cache:'失われた宝庫',event:'イベント',merchant:'闇商人',academy:'古術の学舎',checkpoint:'帰還の決断',result:'遠征結果'};
function status(text,kind=''){$('connection').textContent=text;$('connection').className='connection '+kind;}
function error(text=''){$('error').textContent=text;$('error').hidden=!text;const el=$('build-error');if(el){el.textContent=text;el.hidden=!text;}}
function saveSession(){try{if(identity)sessionStorage.setItem('abyssward.session',JSON.stringify(identity));else sessionStorage.removeItem('abyssward.session');}catch{}}
function resetEntry(){if($('build-dialog')?.open)$('build-dialog').close();identity=null;state=null;draft={seq:-1,skill:null,target:null};saveSession();$('entry').hidden=false;$('game').hidden=true;status('待機中');}
async function api(action,extra={}){
 if(inFlight&&action==='state')return false;
 while(inFlight)await inFlight;
 const work=(async()=>{
  try{
   const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...(identity||{}),...extra})});
   const d=await res.json();
   if(d.error){if(d.code==='SESSION_GONE'){resetEntry();error('前回の遠征隊は終了しています。新しいルームを作成してください。');return false;}throw Error(d.error);}
   if(d.left){resetEntry();error();return true;}
   if(!d.state)throw Error('サーバーの応答が不正です');
   if(d.token){identity={room:d.state.id,token:d.token};saveSession();}
   const updated=JSON.stringify(state)!==JSON.stringify(d.state);
   state=d.state;connectionFailures=0;status('接続中','ok');error();
   if(updated||action!=='state')render();return true;
  }catch(e){connectionFailures++;status('通信再試行中','bad');error(e.message);return false;}
 })();
 inFlight=work;const ok=await work;if(inFlight===work)inFlight=null;return ok;
}
$('create').onclick=()=>api('create',{name:$('name').value});
$('join').onclick=()=>api('join',{name:$('name').value,room:$('room').value.trim()});
$('practice').onclick=()=>api('create',{name:$('name').value.trim()||'練習者',practice:true});
$('copy').onclick=async()=>{if(!state)return;try{await navigator.clipboard.writeText(state.id);$('copy').textContent='コピー済み';setTimeout(()=>{$('copy').textContent='IDをコピー';},1000);}catch{error('ルームID：'+state.id);}};
$('help').onclick=()=>$('guide').showModal();$('close-guide').onclick=()=>$('guide').close();
$('build-open').onclick=()=>{if(state&&state.phase!=='lobby'){renderBuild();$('build-dialog').showModal();}};$('close-build').onclick=()=>$('build-dialog').close();
$('chat-form').onsubmit=async e=>{e.preventDefault();const message=$('chat-input').value.trim();if(message&&await api('chat',{message}))$('chat-input').value='';};
$('quick-chat').querySelectorAll('button').forEach(b=>b.onclick=()=>api('chat',{message:b.dataset.chat}));
function buildGuide(){
 const sk=k=>'<li><b>'+esc(SKILLS[k].name)+'</b>（E '+SKILLS[k].cost+' / CD '+SKILLS[k].cd+'T） '+esc(SKILLS[k].description)+'</li>';
 const rows=Object.entries(CLASSES).map(([id,c])=>'<details><summary>'+esc(c.name)+' — '+esc(c.role)+'</summary><p>'+esc(c.description)+'　HP '+c.hp+' / 攻撃 '+c.atk+'</p><p><b>固有パッシブ：</b>'+esc(c.passive)+'</p><ul>'+[...c.skills,c.ultimate].map(sk).join('')+'</ul></details>').join('');
 $('guide-content').innerHTML='<p>2〜6人で協力するターン制ローグライク。短編12階層、長編36階層、無限に続く無窮遠征を選択できる。1人練習も可能。4階層ごとに封印ボス、全滅・侵食（通常18ターン、ボス22ターン）で失敗。</p>'+
 '<h3>戦闘</h3><ul><li>敵の攻撃予兆は単体・複数人・範囲攻撃の対象と威力を表示。減衰などの補正や盾は実際の処理時に反映されます。</li><li>スキルと対象を選び、予定を共有。全員確定または時間切れで解決。未選択時は防御。</li><li>エネルギーは基本最大5、開始3、毎ターン+1。防御・集中で追加回復。CD1は次の1ターン使用不可。</li><li>体勢崩壊で現在ターンの敵行動を阻止し、その後の与ダメージ+25%。脆弱は被ダメ+25%、減衰は敵威力-20%、衰弱は味方攻撃-25%、鼓舞は攻撃+5。炎印は敵に毎ターン8、出血は味方に毎ターン6の貫通ダメージ。シールドはターン終了で消滅。敵の狂化は通常9T、ボス10Tから。</li><li>戦闘不能で傷痕+1（最大4、最大HP-8/個）。勝利後にHP25%で復帰。共有灯火を消費して戦闘中も蘇生できる。共有上限は人数により3〜5。1人練習は攻撃+5、敵緩和、灯火で自動蘇生。</li></ul>'+
 '<h3>ビルドの成長</h3><p>戦闘・イベントで経験値を獲得。レベル上限80。毎レベル攻撃+2、最大HP+3、才能ポイント+1。才能は6項目、各12段階。Lv4で職業固有奥義が解放され、通常行動による奥義ゲージ3とE2で発動。各職業の固有パッシブは常時発動。習得共通スキルは4枠まで装着、職業・習得スキルのランクは最大5、1ランクごと攻撃・回復・盾の基礎値+3。</p>'+
 '<p>戦闘勝利時に装備ドロップ。装備は武器1・防具1・アクセサリー2枠。装備品は36階層・エンドレスでもランクが上昇し、5つのレアリティ、ランダム数値、追加効果を持つ。所持24枠（装備中も含む）。空き装備枠には自動装備。満杯なら新規ドロップを残響片へ変換。装備変更・分解・才能振り分け・習得スキル装着・ランク強化は「装備・成長」から戦闘外のみ可能。装備変更時は現在HP割合を維持（端数切り捨て）。</p>'+
 '<h3>探索と報酬</h3><p>通常戦、精鋭戦、キャンプ、鍛冶場、宝庫、闇商人、古術の学舎、ランダムイベント。戦闘勝利後は遺物・スキル習得・強化・追加装備・回復・残響片から1つ選ぶ。遺物は遠征終了まで保持。商人は個人別の装備を販売。各商品1回まで、残響片と所持枠の許す限り複数購入可能。無窮遠征はボス突破後に続行・帰還投票（続行が過半数の場合のみ進む）。</p>'+
 '<h3>共通スキル</h3><ul>'+COMMON.map(sk).join('')+'</ul><h3>職業（'+Object.keys(CLASSES).length+'種）</h3>'+rows+
 '<details><summary>習得スキル（'+R.LEARNABLE.length+'種）</summary><ul>'+R.LEARNABLE.map(sk).join('')+'</ul></details>'+
 '<details><summary>遺物（'+Object.keys(RELICS).length+'種）</summary><ul>'+Object.values(RELICS).map(o=>'<li><b>'+esc(o.name)+'</b> '+esc(o.description)+'</li>').join('')+'</ul></details>'+
 '<details><summary>装備系統（'+Object.keys(R.GEAR).length+'種）</summary><ul>'+Object.values(R.GEAR).map(o=>'<li><b>'+esc(o.name)+'</b> '+esc(slotName(o.slot))+'：'+esc(statText(o.stats))+'</li>').join('')+'</ul></details>'+
 '<h3>通信</h3><p>同じタブの再読み込みでセッション復帰。サーバー再起動でルームは消滅。友人と同じURL・ルームIDを共有して遊んでください。</p>';
}
function statText(stats){return Object.entries(stats||{}).map(([k,v])=>(STAT_LABELS[k]||k)+' +'+v).join(' / ');}
function slotName(slot){return {weapon:'武器',armor:'防具',accessory:'アクセサリー',accessory1:'アクセサリー I',accessory2:'アクセサリー II'}[slot]||slot;}

buildGuide();
const meter=(val,max,cls='')=>'<div class="meter '+cls+'"><span style="width:'+percent(val,max)+'%"></span></div>';
const me=()=>state.players.find(p=>p.id===state.me);
const labelFor=(id)=>state.players.find(p=>p.id===id)?.name||state.enemies.find(e=>e.id===id)?.name||'';
function planText(p){
 if(p.hp<=0&&state.phase==='combat')return '戦闘不能';
 if(state.phase==='combat'){if(!p.plan)return '行動未選択';return (p.locked?'✓ ':'')+SKILLS[p.plan.skill].name+(p.plan.target?' → '+labelFor(p.plan.target):'');}
 if(state.phase==='lobby')return p.id===state.host?'ホスト':p.ready?'✓ 準備完了':'準備中';
 if(p.choice){const opt=state.options.find(o=>o.id===p.choice);return '✓ '+(opt?.name||RELICS[p.choice]?.name||'選択済み');}
 return '選択待ち';
}
function renderParty(){
 const s=state;$('party-count').textContent=s.players.length+' / '+(s.practice?'1':'6')+'人';
 $('party').innerHTML=s.players.map(p=>{
  const c=CLASSES[p.classId],lobby=s.phase==='lobby',hp=lobby?c.hp:p.hp,maxHp=lobby?c.hp:p.maxHp;
  const incoming=s.phase==='combat'?s.enemies.filter(e=>e.hp>0&&e.intent?.targets.includes(p.id)).reduce((n,e)=>n+e.intent.damage,0):0;
  const tags=[incoming?'予告 '+incoming:null,p.shield?'盾 '+p.shield:null,p.bleed?'出血 '+p.bleed+'T':null,p.weaken?'衰弱 '+p.weaken+'T':null,p.wounds?'傷痕 '+p.wounds:null,p.power?'鼓舞 '+p.power+'T':null].filter(Boolean);
  return '<article class="party-card '+(p.id===s.me?'me ':'')+(p.hp===0?'down':'')+'" style="--class:'+c.color+'"><div class="party-top"><span class="classmark">'+c.mark+'</span><div class="party-name"><b>'+esc(p.name)+(p.id===s.me?' <span class="badge good">自分</span>':'')+'</b><div class="party-role">'+esc(c.name)+(lobby?'':' · Lv'+p.level)+'</div></div></div>'+
   '<div class="meter-label"><span>HP</span><strong>'+hp+' / '+maxHp+'</strong></div>'+meter(hp,maxHp)+
   (!lobby?'<div class="energy" aria-label="エネルギー '+p.energy+'/'+p.maxEnergy+'">'+Array.from({length:p.maxEnergy},(_,i)=>'<i class="'+(i<p.energy?'on':'')+'"></i>').join('')+'<small>'+p.energy+'/'+p.maxEnergy+' E</small></div><div class="party-stats"><span>攻撃 '+p.attack+'</span><span>残響片 '+p.shards+'</span>'+tags.map(t=>'<span class="'+(t.startsWith('予告')||t.startsWith('出血')||t.startsWith('衰弱')||t.startsWith('傷痕')?'harm':'')+'">'+esc(t)+'</span>').join('')+'</div>':'<div class="subtle">基礎攻撃 '+c.atk+'</div>')+
   '<div class="plan-summary">'+esc(planText(p))+'</div>'+
   (!lobby?'<div class="party-growth"><span title="'+esc(p.gearSummary.map(i=>i.name).join(' / '))+'">装備 '+p.gearSummary.length+'/4</span><span title="'+esc(p.relics.map(k=>RELICS[k].name).join(' / '))+'">遺物 '+p.relics.length+'</span><span>奥義 '+p.charge+'/'+ULT_CHARGE+'</span></div>'+(!p.id||p.id!==s.me?'':'<div class="meter-label"><span>EXP</span><strong>'+p.xp+' / '+p.xpNeed+'</strong></div>'+meter(p.xp,p.xpNeed,'xp')+'<button id="my-build" class="ghost mini-build">装備・成長'+(p.talentPoints?'　才能 '+p.talentPoints:'')+'</button>'):'')+'</article>';
 }).join('');const btn=$('my-build');if(btn)btn.onclick=()=>{renderBuild();$('build-dialog').showModal();};
}
function renderMap(){
 const s=state;$('map').hidden=s.phase==='lobby';if(s.phase==='lobby')return;
 const acts=[...new Set(s.map.map(x=>x.act))].filter(n=>Math.abs(n-s.act)<=1||s.act===1&&n===3);
 $('map').innerHTML=acts.map(act=>'<div class="map-act"><div class="map-act-label">'+act+'章 '+esc(ACTS[(act-1)%ACTS.length])+'</div><div class="map-nodes">'+Array.from({length:4},(_,i)=>{
  const floor=(act-1)*4+i+1,entry=s.path.find(x=>x.floor===floor),current=s.floor===floor&&s.phase!=='result',done=floor<=s.cleared;
  const node=s.map.find(x=>x.floor===floor);const desc=entry?entry.name:node?.nodes.map(n=>n.name).join(' / ')||'';
  return '<div class="map-node '+(i===3?'boss ':'')+(done?'done ':'')+(current?'current':'')+'" title="'+esc('第'+floor+'層：'+desc)+'">'+(done?'✓':i===3?'◆ '+floor:floor)+'</div>';
 }).join('')+'</div></div>').join('');
}
function renderTop(){
 const s=state;$('run-title').textContent=s.phase==='lobby'?'遠征隊ロビー':s.phase==='result'?'遠征結果':'第'+s.floor+'層 · '+ACTS[(s.act-1)%ACTS.length];
 $('roomline').textContent='ROOM '+s.id+' / '+(s.practice?'練習 · ':'')+MODES[s.mode].name+' · '+DIFFICULTY[s.difficulty].name;
 $('build-open').hidden=s.phase==='lobby';
 $('run-info').innerHTML=(s.phase!=='lobby'?'<div class="stat-chip">層数 <b>'+s.floor+'/'+(s.limit??'∞')+'</b></div><div class="stat-chip">灯火 <b>'+s.embers+'/'+s.emberMax+'</b></div>':'')+
 (s.deadline?'<div class="stat-chip timer" id="timer">残り <b id="clock">--</b></div>':'');
 renderClock();
}

function renderClock(){if(!state?.deadline||!$('clock'))return;const sec=Math.max(0,Math.ceil((state.deadline-Date.now())/1000));$('clock').textContent=sec+'秒';$('timer').classList.toggle('urgent',sec<=8);}
function makeButton(parent,label,onClick,{cls='',disabled=false}={}){const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.disabled=disabled;b.onclick=onClick;parent.append(b);return b;}
function stageHead(title,description='',tag=''){return '<div class="stage-head"><div><h1>'+esc(title)+'</h1>'+(description?'<p>'+esc(description)+'</p>':'')+'</div>'+(tag?'<span class="badge warn">'+esc(tag)+'</span>':'')+'</div>';}
function renderLobby(){
 const s=state,p=me(),stage=$('stage');
 stage.innerHTML=stageHead('職業を選ぶ','12職業の役割を自由に組み合わせよう。同職業の参加も可能。');
 const grid=document.createElement('div');grid.className='class-grid';
 for(const [id,c] of Object.entries(CLASSES)){
  const card=document.createElement('article');card.className='class-card'+(p.classId===id?' active':'');card.style.setProperty('--class',c.color);
  card.innerHTML='<span class="classmark">'+c.mark+'</span><div class="role">'+esc(c.role)+'</div><h3>'+esc(c.name)+'</h3><p>'+esc(c.description)+'</p><div class="subtle">HP '+c.hp+'　攻撃 '+c.atk+'</div><div class="mini-skills">'+c.skills.map(k=>esc(SKILLS[k].name)).join(' / ')+'</div><div class="subtle">'+esc(c.passive)+'</div><div class="ultimate-preview">固有奥義：'+esc(SKILLS[c.ultimate].name)+'</div>';
  makeButton(card,p.classId===id?'選択中':'この職業を選ぶ',()=>api('class',{classId:id}),{disabled:p.classId===id,cls:p.classId===id?'primary':''});grid.append(card);
 }
 stage.append(grid);
 const foot=document.createElement('div');foot.className='stage-footer';
 if(s.me===s.host){
  const settings=document.createElement('div');settings.className='lobby-settings';settings.innerHTML='<h3 class="section-small">遠征設定</h3><div class="settings-grid"><label>モード<select id="mode"><option value="short">短編 12階層</option><option value="story">長編 36階層</option><option value="endless">無窮（エンドレス）</option></select></label><label>難易度<select id="difficulty"><option value="abyss">深淵 — 標準高難易度</option><option value="nightmare">絶境 — さらに苛烈</option></select></label><label>行動時間<select id="seconds"><option value="30">30秒</option><option value="45">45秒</option><option value="60">60秒</option><option value="90">90秒</option></select></label></div>';stage.append(settings);
  $('difficulty').value=config.difficulty;$('seconds').value=config.seconds;$('mode').value=config.mode;
  $('mode').onchange=()=>config.mode=$('mode').value;$('difficulty').onchange=()=>config.difficulty=$('difficulty').value;$('seconds').onchange=()=>config.seconds=$('seconds').value;
  const ready=(s.practice||s.players.length>=2)&&s.players.every(x=>x.id===s.host||x.ready);
  makeButton(foot,ready?'遠征開始':'仲間の準備を待つ',()=>api('start',{difficulty:config.difficulty,mode:config.mode,seconds:+config.seconds}),{cls:'primary',disabled:!ready});
 }else makeButton(foot,p.ready?'準備を解除':'準備完了',()=>api('ready'),{cls:'primary'});
 makeButton(foot,'退出',()=>api('leave'),{cls:'ghost'});stage.append(foot);
}
function intentMarkup(e){
 if(e.hp<=0)return '<div class="intent barrier"><strong>撃破済み</strong>行動しない</div>';
 const i=e.intent;if(!i)return '';
 const targets=i.targets.map(id=>labelFor(id)).join('、');
 const extra=[i.bleed?'出血 '+i.bleed+'T':null,i.weaken?'衰弱 '+i.weaken+'T':null].filter(Boolean).join(' / ');
 return '<div class="intent '+(['barrier','heal'].includes(i.kind)?'barrier':'')+'"><strong>'+esc(i.label)+'</strong>'+
 (i.kind==='barrier'?'敵全体に障壁 <b>+'+i.shield+'</b>':i.kind==='heal'?'敵全体のHP回復 <b>+'+i.healing+'</b>':(i.kind==='area'?'範囲攻撃：':i.kind==='multi'?i.targets.length+'人攻撃：':'単体攻撃：')+esc(targets)+'<br>予告威力 <b>'+Math.floor(i.damage*(e.sap ? .8 : 1))+'</b>'+(extra?' / '+esc(extra):''))+'</div>';
}
function renderCombat(){
 const s=state,p=me(),stage=$('stage');
 if(draft.seq!==s.seq){draft={seq:s.seq,skill:p.plan?.skill||null,target:p.plan?.target||null};}
 stage.innerHTML=stageHead(s.node.name,'敵の予兆を確認し、行動を共有してから確定。','TURN '+s.turn);
 const grid=document.createElement('div');grid.className='enemy-grid';
 for(const e of s.enemies){const card=document.createElement('article');card.className='enemy-card '+(e.boss?'boss ':'')+(e.hp===0?'dead ':'')+(draft.target===e.id?'targeted':'');
  card.innerHTML='<div class="enemy-top"><span class="enemy-mark">'+ENEMIES[e.type].mark+'</span><div><h3>'+esc(e.name)+'</h3><small>'+esc(e.boss?'封印ボス・形態 '+e.phase:e.elite?'精鋭':'魔物')+'</small></div></div>'+
  '<div class="meter-label"><span>HP</span><strong>'+e.hp+' / '+e.maxHp+'</strong></div>'+meter(e.hp,e.maxHp,'enemy-hp')+'<div class="meter-label"><span>体勢崩し</span><strong>'+e.poise+' / '+e.maxPoise+'</strong></div>'+meter(e.poise,e.maxPoise,'poise')+
  '<div class="status-row">'+(e.shield?'<span class="badge">障壁 '+e.shield+'</span>':'')+(e.vulnerable?'<span class="badge rare">脆弱 '+e.vulnerable+'T</span>':'')+(e.broken?'<span class="badge good">BREAK</span>':'')+(e.sap?'<span class="badge good">減衰 '+e.sap+'T</span>':'')+(e.burn?'<span class="badge bad">炎印 '+e.burn+'T</span>':'')+(e.affix?'<span class="badge warn" title="'+esc(AFFIX_ENEMIES.find(a=>a.id===e.affix)?.description)+'">'+esc(AFFIX_ENEMIES.find(a=>a.id===e.affix)?.name)+'</span>':'')+'</div>'+intentMarkup(e);grid.append(card);
 }
 stage.append(grid);
 const summary=document.createElement('div');summary.className='battle-summary';summary.innerHTML='<span>確定 '+s.players.filter(x=>x.hp>0&&x.locked).length+' / '+s.players.filter(x=>x.hp>0).length+'人</span><span>攻撃 '+p.attack+'</span><span>エネルギー '+p.energy+'/'+p.maxEnergy+'</span><span class="badge rare">奥義 '+p.charge+'/'+ULT_CHARGE+'</span>'+(s.turn>=(s.node.kind==='boss'?10:9)?'<span class="badge bad">狂化中</span>':'');stage.append(summary);
 if(p.hp<=0){const box=document.createElement('div');box.className='down-notice';box.textContent='戦闘不能。仲間の蘇生を待つか、戦闘勝利後に復帰します。作戦会議には参加できます。';stage.append(box);return;}
 const common=document.createElement('h3');common.className='section-small';common.textContent=CLASSES[p.classId].name+' のスキル';stage.append(common);
 const skills=document.createElement('div');skills.className='skill-grid';
 for(const k of [...CLASSES[p.classId].skills,CLASSES[p.classId].ultimate,...p.loadout,...COMMON]){
  const info=SKILLS[k],btn=document.createElement('button'),disabled=p.locked||!p.availableSkills.includes(k)||(info.ultimate&&p.charge<ULT_CHARGE)||p.energy<info.cost||p.cooldowns[k]>0||(info.target==='down'&&(!s.embers||!s.players.some(x=>x.hp===0)));
  btn.type='button';btn.className='skill'+(info.ultimate?' ultimate-skill':'')+(draft.skill===k?' selected':'');btn.disabled=disabled;btn.innerHTML='<span class="skill-top"><strong>'+esc(info.name)+(p.skillRanks[k]?' Lv'+p.skillRanks[k]:'')+'</strong><span class="skill-cost">E '+info.cost+'</span></span><small>'+esc(info.tag)+' · '+esc(info.description)+'</small>'+(info.ultimate?(p.level<4?'<span class="cooldown">Lv4で解放</span>':'<span class="ultimate-preview">奥義 '+p.charge+'/'+ULT_CHARGE+'</span>'):'')+(p.cooldowns[k]?'<span class="cooldown">再使用まで '+p.cooldowns[k]+'T</span>':info.cd?'<span class="subtle">CD '+info.cd+'T</span>':'');
  btn.onclick=()=>{draft.skill=k;const targets=targetList(info);draft.target=targets.length===1?targets[0].id:null;renderCombat();};skills.append(btn);
 }
 stage.append(skills);
 const info=draft.skill?SKILLS[draft.skill]:null;
 const validTargets=info?targetList(info):[];
 if(info&&validTargets.length){
  const targetPanel=document.createElement('div');targetPanel.className='target-panel';targetPanel.innerHTML='<h3>対象を選ぶ</h3>';
  const list=document.createElement('div');list.className='targets';for(const t of validTargets)makeButton(list,t.name+' '+('maxHp'in t?'('+t.hp+'/'+t.maxHp+')':''),()=>{draft.target=t.id;renderCombat();},{cls:'target-btn'+(draft.target===t.id?' selected':''),disabled:p.locked});
  targetPanel.append(list);stage.append(targetPanel);
 }
 const planBox=document.createElement('div');planBox.className='plan-panel'+(p.locked?' locked':'');
 const targetRequired=info&&['enemy','ally','down'].includes(info.target);
 const valid=!!info&&p.availableSkills.includes(draft.skill)&&(!info.ultimate||p.charge>=ULT_CHARGE)&&(!targetRequired||validTargets.some(t=>t.id===draft.target))&&(p.energy>=info.cost)&&!(p.cooldowns[draft.skill]>0);
 const matches=!!p.plan&&p.plan.skill===draft.skill&&(p.plan.target||null)===(draft.target||null);
 planBox.innerHTML='<h3>'+esc(p.locked?'✓ 行動確定済み':info?info.name:'行動を選択してください')+(draft.target?' → '+esc(labelFor(draft.target)):'')+'</h3>'+
 '<p>'+esc(p.locked?'ほかの仲間を待機中。全員の確定前なら解除可能。':p.plan?(matches?'予定は味方に共有済み。':'共有中：'+SKILLS[p.plan.skill].name+(p.plan.target?' → '+labelFor(p.plan.target):'')+'（選択中の内容は未共有）'):'予定を共有すると、仲間があなたの選んだ行動を確認できます。')+'</p>';
 const actions=document.createElement('div');actions.className='plan-actions';
 if(p.locked)makeButton(actions,'確定を解除',()=>api('lock',{seq:s.seq,value:false}),{cls:'ghost'});
 else{
  makeButton(actions,matches?'予定共有済み':'予定を共有',()=>api('plan',{seq:s.seq,plan:{skill:draft.skill,target:draft.target}}),{disabled:!valid||matches,cls:'ghost'});
  makeButton(actions,'行動確定',async()=>{
   const seq=s.seq,plan={skill:draft.skill,target:draft.target};
   if(!matches&&!await api('plan',{seq,plan}))return;
   if(state?.seq===seq)await api('lock',{seq,value:true});
  },{cls:'primary',disabled:!valid});
 }
 planBox.append(actions);stage.append(planBox);
}
function targetList(info){
 if(info.target==='enemy')return state.enemies.filter(e=>e.hp>0);
 if(info.target==='ally')return state.players.filter(p=>p.hp>0);
 if(info.target==='down')return state.players.filter(p=>p.hp===0);
 return [];
}
function renderChoices(){
 const s=state,p=me(),stage=$('stage');
 const desc={route:'多数決で進路を決定。同票は表示順。精鋭戦は危険だが希少遺物を狙える。',reward:'装備はドロップ済み。遺物・スキル・装備・回復などから各自で1つ選択。装備・成長画面でビルドを変更できます。',camp:'体力を回復するか、傷痕を治療するか。',forge:'残響片を使い、探索中の装備を強化する。',cache:'各自で箱の中身を選択。',merchant:'所持枠と残響片の許す限り複数購入可能。最後は「立ち去る」で取引終了。',academy:'新しい習得スキル、ランク強化、才能を選ぶ。',checkpoint:'続行が過半数なら次の章へ。帰還すれば突破階層が記録されます。',event:s.node?.description||''};
 const title=s.phase==='route'?'次の部屋を選ぶ':s.phase==='reward'?'戦闘報酬を選ぶ':s.phase==='checkpoint'?'無窮遠征の決断':s.node?.name||phaseNames[s.phase];
 stage.innerHTML=stageHead(title,desc[s.phase],s.players.filter(x=>x.choice).length+'/'+s.players.length+' 選択');
 const grid=document.createElement('div');grid.className='choice-grid';
 for(const opt of s.options){
  const card=document.createElement('article');card.className='choice-card '+(p.choice===opt.id?'selected ':'')+(opt.rarity&&opt.rarity!=='common'?'rare-choice ':'')+(opt.kind==='boss'?'boss-choice':'');
  const badges=(opt.kind?'<span class="badge '+(opt.kind==='elite'||opt.kind==='boss'?'warn':'')+'">'+esc(kindNames[opt.kind])+'</span>':'')+(opt.rarity?'<span class="badge rare">'+esc(RARITIES.find(r=>r.id===opt.rarity)?.name||opt.rarity)+(opt.category==='gear'?'装備':'遺物')+'</span>':opt.category==='skill'?'<span class="badge good">スキル</span>':opt.category==='gear'?'<span class="badge warn">装備</span>':'');
  const votes=['route','checkpoint'].includes(s.phase)?s.players.filter(x=>x.choice===opt.id):[];
  card.innerHTML=badges+'<h3>'+esc(opt.name)+'</h3><p>'+esc(opt.description)+'</p>'+
   (opt.types?.length?'<div class="type-list">'+opt.types.map(k=>esc(ENEMIES[k].name)).join(' / ')+'</div>':'')+
   (opt.cost?'<span class="cost">残響片 '+opt.cost+'</span>':'')+(votes.length?'<span class="votes">✓ '+votes.map(x=>esc(x.name)).join('、')+'</span>':'');
  const disabled=(s.phase==='merchant'&&!!p.choice)||(opt.cost&&p.shards<opt.cost)||(['kindle','trade','light'].includes(opt.id)&&s.embers>=s.emberMax)||(opt.id==='trade'&&p.shards<2)||(opt.id.startsWith('buy:')&&p.inventory.length>=MAX_BAG)||(opt.id==='refine'&&!p.inventory.some(i=>Object.values(p.equipment).includes(i.id)&&i.refine<10));
  makeButton(card,p.choice===opt.id?'選択済み':s.phase==='merchant'&&opt.id!=='skip'?'購入':'選ぶ',()=>api('choose',{seq:s.seq,choice:opt.id}),{cls:p.choice===opt.id?'primary':'',disabled:!!disabled||p.choice===opt.id});grid.append(card);
 }
 stage.append(grid);
}
function renderResult(){
 const s=state,stage=$('stage'),win=s.result.win,sec=Math.max(0,Math.floor((s.ended-s.started)/1000));
 stage.innerHTML=stageHead('遠征結果')+'<div class="result-banner '+(win?'':'failed')+'"><h2>'+(win?'遠征成功':'遠征失敗')+'</h2><p>'+esc(s.result.reason)+'</p><p>突破 '+s.cleared+'/'+(s.limit??'∞')+'層 · ボス '+s.bossKills+'体 · '+Math.floor(sec/60)+'分 '+sec%60+'秒 · シード '+s.seed+'</p></div>'+
 '<div class="table-wrap"><table class="result-table"><thead><tr><th>冒険者</th><th>Lv</th><th>与ダメ</th><th>回復</th><th>防いだ</th><th>崩し</th><th>遺物</th><th>装備入手</th><th>戦闘不能</th></tr></thead><tbody>'+
 s.players.map(p=>'<tr><td>'+esc(p.name)+'<br><span class="subtle">'+esc(CLASSES[p.classId].name)+'</span></td><td>'+p.level+'</td><td>'+p.stats.damage+'</td><td>'+p.stats.healing+'</td><td>'+p.stats.blocked+'</td><td>'+p.stats.breaks+'</td><td>'+p.relics.length+'</td><td>'+p.stats.gear+'</td><td>'+p.stats.downs+'</td></tr>').join('')+'</tbody></table></div>';
 const actions=document.createElement('div');actions.className='stage-footer';
 if(s.me===s.host)makeButton(actions,'同じ遠征隊で再挑戦',()=>api('rematch'),{cls:'primary'});else actions.innerHTML='<p class="subtle">ホストの再挑戦を待機できます。</p>';
 makeButton(actions,'退出',()=>api('leave'),{cls:'ghost'});stage.append(actions);
}
function renderBuild(){
 if(!state)return;
 const p=me(),s=state,root=$('build-content'),tabs=$('build-tabs'),editable=['route','reward','camp','forge','cache','event','merchant','academy','checkpoint'].includes(s.phase);
 const savedScroll=$('build-dialog').scrollTop;
 tabs.innerHTML='';
 for(const [id,label] of [['gear','装備'],['talent','才能'],['skills','スキル'],['relic','遺物']])makeButton(tabs,label+(id==='gear'?' '+p.inventory.length+'/'+MAX_BAG:id==='talent'?' '+p.talentPoints:id==='skills'?' '+p.loadout.length+'/'+MAX_LOADOUT:' '+p.relics.length),()=>{buildTab=id;renderBuild();},{cls:buildTab===id?'primary':''});
 root.innerHTML='<div id="build-error" class="error" hidden></div><div class="build-overview"><b>'+esc(p.name)+' — '+esc(CLASSES[p.classId].name)+' Lv'+p.level+'</b><span>残響片 '+p.shards+' · 才能 '+p.talentPoints+'</span><span>HP '+p.hp+'/'+p.maxHp+' · 攻撃 '+p.attack+' · E '+p.maxEnergy+'</span></div><p class="subtle">装備・才能・固有補正：'+esc(statText(p.mods)||'なし')+'</p>'+
 '<p class="subtle">'+(editable?'戦闘外では自由に装備・成長を変更できます。':'現在は閲覧のみ可能。戦闘外で変更してください。')+'</p>';
 const act=(action,extra)=>api(action,{seq:s.seq,...extra});
 const rank=k=>p.skillRanks[k]||1;
 if(buildTab==='gear'){
  const top=document.createElement('div');top.className='equipment-slots';
  for(const slot of ['weapon','armor','accessory1','accessory2']){
   const item=p.inventory.find(i=>i.id===p.equipment[slot]),card=document.createElement('div');card.className='equipment-slot';
   card.innerHTML='<span class="subtle">'+slotName(slot)+'</span><strong style="color:'+(item?RARITIES[item.rarity].color:'#8ea0b7')+'">'+esc(item?.name||'未装備')+'</strong>'+(item?'<small>'+esc(statText(item.effective))+'</small>':'');
   if(item)makeButton(card,'外す',()=>act('unequip',{slot}),{disabled:!editable,cls:'ghost'});top.append(card);
  }root.append(top);
  const title=document.createElement('h3');title.className='section-small';title.textContent='装備所持品 '+p.inventory.length+'/'+MAX_BAG;root.append(title);
  const filterRow=document.createElement('div');filterRow.className='subtle';filterRow.textContent='空き枠への自動装備あり。分解で残響片を獲得。装備中は分解不可。';root.append(filterRow);
  const list=document.createElement('div');list.className='gear-list';
  for(const item of [...p.inventory].sort((a,b)=>b.rarity-a.rarity||b.tier-a.tier||b.refine-a.refine)){
   const slots=item.slot==='accessory'?['accessory1','accessory2']:[item.slot],equipped=Object.values(p.equipment).includes(item.id),card=document.createElement('article');card.className='gear-card'+(equipped?' equipped':'');
   card.style.setProperty('--rarity',RARITIES[item.rarity].color);
   card.innerHTML='<div class="gear-heading"><strong>'+esc(item.name)+'</strong><span class="badge">'+esc(slotName(item.slot))+' · T'+item.tier+'</span></div><p>'+esc(statText(item.effective))+'</p><div class="subtle">'+(item.affixes.length?'追加効果：'+esc(item.affixes.join(' / '))+' · ':'')+'精錬 '+item.refine+'/10'+(equipped?' · 装備中':'')+'</div>';
   const controls=document.createElement('div');controls.className='gear-actions';
   for(const slot of slots){
    const old=p.inventory.find(i=>i.id===p.equipment[slot]);const label=p.equipment[slot]===item.id?'装備中':slotName(slot)+'に装備';
    if(old&&old.id!==item.id){const keys=[...new Set([...Object.keys(old.effective),...Object.keys(item.effective)])],diff=keys.map(k=>[(STAT_LABELS[k]||k),(item.effective[k]||0)-(old.effective[k]||0)]).filter(([,n])=>n!==0);const compare=document.createElement('small');compare.className='compare';compare.textContent=slotName(slot)+'比 '+(diff.length?diff.map(([k,n])=>k+' '+(n>0?'+':'')+n).join(' / '):'差なし');card.append(compare);}
    makeButton(controls,label,()=>act('equip',{itemId:item.id,slot}),{cls:'primary',disabled:!editable||p.equipment[slot]===item.id});
   }
   makeButton(controls,'分解 +'+item.salvage+'片',()=>act('salvage',{itemId:item.id}),{cls:'ghost',disabled:!editable||equipped});card.append(controls);list.append(card);
  }root.append(list);
  if(!p.inventory.length){const empty=document.createElement('p');empty.className='subtle';empty.textContent='戦闘に勝利すると装備が手に入ります。';root.append(empty);}
 }else if(buildTab==='talent'){
  const xp=document.createElement('div');xp.className='talent-xp';xp.innerHTML='<div class="meter-label"><span>Lv'+p.level+(p.level===MAX_LEVEL?'（最大）':' → '+(p.level+1))+'</span><strong>'+p.xp+' / '+p.xpNeed+' EXP</strong></div>'+meter(p.xp,p.xpNeed,'xp')+'<p>未使用才能ポイント：<b>'+p.talentPoints+'</b></p>';root.append(xp);
  const grid=document.createElement('div');grid.className='build-grid';
  for(const [k,t] of Object.entries(TALENTS)){const n=p.talents[k]||0,card=document.createElement('article');card.className='gear-card';card.innerHTML='<div class="gear-heading"><strong>'+esc(t.name)+'</strong><span class="badge">'+n+'/'+MAX_TALENT+'</span></div><p>'+esc(t.description)+'</p>'+meter(n,MAX_TALENT,'xp');makeButton(card,'ポイントを振る',()=>act('talent',{key:k}),{cls:'primary',disabled:!editable||!p.talentPoints||n>=MAX_TALENT});grid.append(card);}root.append(grid);
 }else if(buildTab==='skills'){
  const intro=document.createElement('p');intro.innerHTML='固有パッシブ：<b>'+esc(CLASSES[p.classId].passive)+'</b><br>スキル強化はランク1につき攻撃・回復・盾+3（上限5）。習得スキルは4つまで装着。';root.append(intro);
  const grid=document.createElement('div');grid.className='gear-list';
  for(const k of [...CLASSES[p.classId].skills,CLASSES[p.classId].ultimate,...p.learned]){
   const sk=SKILLS[k],learned=!!sk.learnable,locked=sk.ultimate&&p.level<4,cost=3+rank(k)*2,card=document.createElement('article');card.className='gear-card'+(sk.ultimate?' ultimate-skill':'');
   card.innerHTML='<div class="gear-heading"><strong>'+esc(sk.name)+'</strong><span class="badge '+(sk.ultimate?'rare':'')+'">'+(locked?'Lv4解放':sk.ultimate?'奥義':learned?'習得':'固有')+' · R'+rank(k)+'</span></div><p>'+esc(sk.description)+'</p>';
   const controls=document.createElement('div');controls.className='gear-actions';
   if(learned)makeButton(controls,p.loadout.includes(k)?'スキル枠から外す':'スキル枠に装着',()=>act('loadout',{key:k}),{cls:p.loadout.includes(k)?'ghost':'primary',disabled:!editable||(!p.loadout.includes(k)&&p.loadout.length>=MAX_LOADOUT)});
   makeButton(controls,rank(k)>=SKILL_RANK_MAX?'最大ランク':'強化 '+cost+'片',()=>act('train',{key:k}),{disabled:!editable||locked||rank(k)>=SKILL_RANK_MAX||p.shards<cost,cls:'ghost'});card.append(controls);grid.append(card);
  }root.append(grid);
 }else{
  const list=document.createElement('div');list.className='build-grid';
  for(const k of p.relics){const o=RELICS[k],card=document.createElement('article');card.className='gear-card';card.innerHTML='<div class="gear-heading"><strong>'+esc(o.name)+'</strong><span class="badge rare">'+esc(RARITIES.find(x=>x.id===o.rarity)?.name||o.rarity)+'</span></div><p>'+esc(o.description)+(k==='phoenix'&&p.phoenixUsed?'（使用済）':'')+'</p>';list.append(card);}root.append(list);
  if(!p.relics.length){const empty=document.createElement('p');empty.className='subtle';empty.textContent='まだ遺物を所持していません。';root.append(empty);}
 }
 $('build-dialog').scrollTop=savedScroll||0;
}
function renderActivity(){
 const s=state,log=$('log'),chat=$('chat');
 log.innerHTML=s.log.length?s.log.map(x=>'<div class="log-entry '+esc(x.kind)+'">'+esc(x.text)+'</div>').join(''):'<span class="subtle">遠征開始を待っています。</span>';
 const oldScroll=chat.scrollHeight-chat.scrollTop-chat.clientHeight;
 chat.innerHTML=s.chat.length?s.chat.map(x=>'<div class="chat-message"><b>'+esc(x.name)+'</b><span>'+esc(x.message)+'</span></div>').join(''):'<span class="subtle">仲間に作戦を伝えよう。</span>';
 if(oldScroll<40)chat.scrollTop=chat.scrollHeight;
}
function render(){
 $('entry').hidden=true;$('game').hidden=false;renderTop();renderMap();renderParty();
 switch(state.phase){case 'lobby':renderLobby();break;case 'combat':renderCombat();break;case 'result':renderResult();break;default:renderChoices();}
 renderActivity();if($('build-dialog')?.open)renderBuild();
}
try{const saved=JSON.parse(sessionStorage.getItem('abyssward.session')||'null');if(saved?.room&&saved?.token){identity=saved;status('再接続中');api('state');}}catch{}
setInterval(()=>{if(identity&&!inFlight){if(state?.phase==='lobby'&&document.activeElement?.tagName==='SELECT')return;api('state');}},1000);
setInterval(renderClock,250);
