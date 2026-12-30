'use strict';
const $=id=>document.getElementById(id);
const R=Rules,{CLASSES,SKILLS,COMMON,RELICS,ENEMIES,ACTS,DIFFICULTY,MODES,RARITIES,STAT_LABELS,TALENTS,MAX_BAG,MAX_LOADOUT,MAX_TALENT,SKILL_RANK_MAX,ULT_CHARGE,MAX_LEVEL,AFFIX_ENEMIES}=R;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const percent=(n,max)=>Math.max(0,Math.min(100,100*n/Math.max(1,max)));
let state=null,identity=null,inFlight=null,draft={seq:-1,skill:null,target:null},connectionFailures=0,config={difficulty:'abyss',mode:'story',seconds:'120',prepSeconds:'180',stepSeconds:'3'},chatOpen=false,chatSeen=null,chatRoom=null,buildTab='gear',skillFilter='all',gearFilter='weapon',logTab='battle';
// Keep ephemeral view state separate from the authoritative room state.
const openedDetails=new Map(),viewScopes=new WeakMap();
function detailKey(kind,id){return [state.id,state.runId,kind,id].join(':');}
function preserveView(root,scope,draw){
 const details=()=>Array.from(root.querySelectorAll('details[data-detail-key]'));
 const scrolls=()=>Array.from(root.querySelectorAll('[data-scroll-key]'));
 for(const el of details())openedDetails.set(el.dataset.detailKey,el.open);
 const same=viewScopes.get(root)===scope,top=root.scrollTop||0,positions=new Map(scrolls().map(el=>[el.dataset.scrollKey,el.scrollTop]));
 draw();
 for(const el of details())if(openedDetails.has(el.dataset.detailKey))el.open=openedDetails.get(el.dataset.detailKey);
 root.scrollTop=same?top:0;
 for(const el of scrolls())el.scrollTop=same?(positions.get(el.dataset.scrollKey)||0):0;
 viewScopes.set(root,scope);
 // Bound retained detail state for very long endless expeditions.
 while(openedDetails.size>500)openedDetails.delete(openedDetails.keys().next().value);
}
const roomScope=()=>[state.id,state.runId].join(':');
let turnSound=true,audioContext=null,lastTurnCue=null,pendingTurnCue=null;
try{turnSound=localStorage.getItem('abyssward.turnSound')!=='off';}catch{}
function soundButton(){
 const b=$('turn-sound');b.textContent='通知音 '+(turnSound?'ON':'OFF');b.setAttribute?.('aria-pressed',String(turnSound));
}
function selectableTurn(){
 if(!state||state.phase!=='combat')return null;
 const p=state.players.find(q=>q.id===state.me);
 return p&&p.hp>0&&!p.locked?[state.id,state.runId,state.floor,state.turn,state.seq].join(':'):null;
}
function playTurnCue(){
 if(!turnSound||!pendingTurnCue||pendingTurnCue!==selectableTurn()||audioContext?.state!=='running')return;
 pendingTurnCue=null;
 try{const t=audioContext.currentTime,o=audioContext.createOscillator(),g=audioContext.createGain();o.type='sine';o.frequency.setValueAtTime(880,t);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.13,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+.20);o.connect(g);g.connect(audioContext.destination);o.start(t);o.stop(t+.21);}catch{}
}
function unlockTurnAudio(){
 if(!turnSound)return;
 try{const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)return;if(!audioContext)audioContext=new Audio();if(audioContext.state!=='running')Promise.resolve(audioContext.resume()).then(playTurnCue).catch(()=>{});else playTurnCue();}catch{}
}
function syncTurnCue(){
 const key=selectableTurn();
 if(!key){pendingTurnCue=null;return;}
 if(key===lastTurnCue)return;
 lastTurnCue=key;pendingTurnCue=turnSound?key:null;playTurnCue();
}
$('turn-sound').onclick=()=>{turnSound=!turnSound;pendingTurnCue=null;try{localStorage.setItem('abyssward.turnSound',turnSound?'on':'off');}catch{}soundButton();if(turnSound)unlockTurnAudio();};
document.addEventListener?.('pointerdown',unlockTurnAudio,{capture:true});
document.addEventListener?.('keydown',unlockTurnAudio,{capture:true});
document.addEventListener?.('click',unlockTurnAudio,{capture:true});
soundButton();
const kindNames={battle:'通常戦',elite:'精鋭戦',boss:'封印ボス',camp:'休息',forge:'鍛冶',cache:'宝庫',event:'イベント',merchant:'商人',academy:'学舎'};
const phaseNames={lobby:'遠征隊ロビー',prepare:'ビルド調整',route:'進路選択',combat:'戦闘中',resolving:'行動処理中',reward:'遺物選択',camp:'安息の焚火',forge:'残響の鍛冶場',cache:'失われた宝庫',event:'イベント',merchant:'闇商人',academy:'古術の学舎',checkpoint:'帰還の決断',result:'遠征結果'};
function status(text,kind=''){$('connection').textContent=text;$('connection').className='connection '+kind;}
function error(text=''){$('error').textContent=text;$('error').hidden=!text;const el=$('build-error');if(el){el.textContent=text;el.hidden=!text;}}
function saveSession(){try{if(identity)sessionStorage.setItem('abyssward.session',JSON.stringify(identity));else sessionStorage.removeItem('abyssward.session');}catch{}}
function resetEntry(){if($('build-dialog')?.open)$('build-dialog').close();if($('disband-dialog')?.open)$('disband-dialog').close();chatOpen=false;chatSeen=null;chatRoom=null;identity=null;state=null;lastTurnCue=null;pendingTurnCue=null;openedDetails.clear();draft={seq:-1,skill:null,target:null};saveSession();$('entry').hidden=false;$('game').hidden=true;status('待機中');}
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
$('chat-toggle').onclick=()=>{chatOpen=!chatOpen;renderChatDock();if(chatOpen){$('chat').scrollTop=$('chat').scrollHeight;$('chat-input').focus?.();}};
$('chat-close').onclick=()=>{chatOpen=false;renderChatDock();};
$('disband-open').onclick=()=>{renderDisband();$('disband-dialog').showModal();};
$('close-disband').onclick=()=>$('disband-dialog').close();
function renderChatDock(){
 if(!state)return;
 if(chatRoom!==state.id){chatRoom=state.id;chatSeen=null;chatOpen=false;}
 if(chatOpen)chatSeen=state.chat.at(-1)?.id||null;
 const seenIndex=state.chat.findIndex(m=>m.id===chatSeen),unread=chatOpen?0:state.chat.length-1-seenIndex;
 $('chat-panel').hidden=!chatOpen;$('chat-toggle').textContent=chatOpen?'作戦会議を閉じる':'作戦会議'+(unread?' ('+unread+'件)':'');
 $('chat-toggle').setAttribute?.('aria-expanded',String(chatOpen));
}
function renderDisband(){
 if(!state)return;const s=state,el=$('disband-content');
 if(['lobby','result'].includes(s.phase)){if($('disband-dialog')?.open)$('disband-dialog').close();return;}
 const votes=s.disband?.votes||[],req=s.disband?.required||Math.floor(s.players.length/2)+1,yes=votes.includes(s.me);
 el.innerHTML='<p>過半数（'+req+'人）の賛成で、この遠征を終了します。クリア扱いにはならず、途中保存もしません。戦闘不能者も投票可能です。</p><div class="vote-progress"><strong>'+votes.length+' / '+req+' 賛成</strong><span>'+s.players.length+'人中</span></div><div class="vote-members">'+s.players.map(p=>'<div><b>'+esc(p.name)+'</b><span class="badge '+(votes.includes(p.id)?'good':'')+'">'+(votes.includes(p.id)?'賛成':'未投票')+'</span></div>').join('')+'</div>';
 makeButton(el,yes?'賛成票を取り消す':'途中解散に賛成する',()=>api('disband',{runId:s.runId,vote:!yes}),{cls:yes?'ghost':'danger-button'});
}
$('quick-chat').querySelectorAll('button').forEach(b=>b.onclick=()=>api('chat',{message:b.dataset.chat}));
function resourceCostText(sk,sep=' / '){const need=R.resourceForSkill(sk);return need?sep+esc(need.name)+' '+need.cost:'';}
const priorityText=(v)=>v>0?'★ 最速':v<0?'▼ 最遅':'';
const skillTypes=(sk)=>[sk.magic?'魔法':null,sk.attack?'攻撃':null].filter(Boolean).join(' / ')||'非魔法・非攻撃';
function hasSkillResource(p,sk){const need=R.resourceForSkill(sk);return !need||(p[need.key]||0)>=need.cost;}
function buildGuide(){
 const sk=k=>'<li><b>'+esc(SKILLS[k].name)+'</b>（E '+SKILLS[k].cost+resourceCostText(SKILLS[k])+' / CD '+SKILLS[k].cd+'T'+(SKILLS[k].priority?' / '+priorityText(SKILLS[k].priority):'')+' / '+skillTypes(SKILLS[k])+'） '+esc(SKILLS[k].description)+'</li>';
 const rows=Object.entries(CLASSES).map(([id,c])=>'<details><summary>'+esc(c.name)+' — '+esc(c.role)+'</summary><p>HP '+c.hp+' / 攻撃 '+c.atk+' / 素早さ '+c.speed.join('〜')+'</p><p>'+esc(c.passive)+'</p>'+(c.resource?'<p><b>'+esc(c.resource.name)+'</b>：'+esc(c.resource.description)+'</p>':'')+'<ul>'+[...c.skills,c.ultimate,...R.learnableFor({classId:id})].map(sk).join('')+'</ul></details>').join('');
 $('guide-content').innerHTML='<p>2〜6人協力。短編12層、長編36層、無窮遠征。1人練習あり。</p><h3>戦闘</h3><ul><li>5層以降は敵の通常・精鋭・ボスの攻撃と追撃の威力が段階強化（少人数は補正軽め）。20層以降のボスは5Tごとに最遅の単体大技「終淵・破命撃」を予告。対象と行動順を確認して守ろう。</li><li>敵のバフ・デバフ基準Tierは1〜5層I、6〜10層II、11〜15層III、16〜20層IV、21〜25層V、26〜30層VI、31層以降VII。範囲技などは一部低Tier。鼓舞で攻撃力・加速で素早さ・堅護で直接被ダメ軽減。堅護→鼓舞→加速の順に有益効果解除が可能。敵の治癒阻害は味方の即時・持続回復にも作用し、毒の回復低下とは高い方を適用。</li><li>敵の連撃は予告威力を複数回に分割し、各撃で防御・盾処理。状態異常はHPへダメージが通った時のみ、1行動で1回付与。補助行動は術式封印で阻止可能。</li><li>挑発は弱体ではなく戦術効果（青色）。敵の浄化・有益効果解除では消えない。挑発者が生存中のみ、対象の単体・複数攻撃の1人分を引き受ける。全体攻撃は変更しない。</li><li>精鋭撃破時は希少以上装備1個確定、50%で上質以上1個追加。鍛晶8・技晶9・残響片5・EXP104＋階層×3に加え、高品質遺物などから1つ選択。イベントは選択報酬に加え深度に応じ鍛晶・技晶・EXPを得る。</li><li>毎ターン敵味方が素早さの範囲内でダイスを振り、高い順に実行。行動前に倒れればスキップ。未選択の時間切れは緊急防御。</li><li>基本E100、遠征開始55、毎Tの基本回復+11。装備・遺物で毎T最大+10を加算。戦闘間で残りEは維持。集中でE18回復、即時盾は基本5＋Lv補正（4Lv上昇ごとに+1、最大14）＋防御補正（防御6ごとに+1、最大6）、合計最大25。盾性能＋は乗らない。スキル消費・現在の効果値はカードに表示。</li><li>分散攻撃は生存敵から指定数まで重複なしで各1回。ランダム連撃は命中ごとに生存敵を抽選し、同じ敵に複数ヒット可能。敵が1体なら全弾集中（撃破時点で終了）。同一敵への崩しは各技の初回のみ。会心・障壁・BREAKは命中ごとに計算し、E・弾薬・奥義ゲージは1行動分のみ。</li><li>崩しは専門技で蓄積。BREAKで次の敵行動を1回阻止、次ターン終了まで被ダメージ+25%。BREAK中も追崩しが有効。体勢耐性60%（最低8）でOVERBREAK、被ダメージ+40%と味方全員E+10・BREAKを1T延長。終了時にリセット。</li><li>即時盾はそのターン終了まで、持続盾は表示ターン終了まで。盾合計は最大HP55%まで。体勢耐性＝BREAKに必要な崩し量。持続回復はT終了時に発動。同じ術者の持続回復は更新。最終回復量を65%に調整（四捨五入、最低1）。即時回復と持続Tは変更なし。</li><li>出血・毒・炎印、衰弱・脆弱・減衰、鈍足・加速・鼓舞は段階I〜VII。詳細は状態バッジを開く。毒で受回復も低下。気絶＝次の行動を1回失う、沈黙＝次の魔法不可、麻痺＝次の攻撃不可。いずれも浄化可能、直接HPダメージ時のみ、付与後の次Tまで再付与されない。</li><li>狂化は通常13T・ボス18Tから。侵食は通常23T、ボス30T。戦闘不能で傷痕（最大4）。共有灯火で蘇生可能。</li></ul><h3>職業の戦い方</h3><ul><li>禁理の魔導士：最大HPに基づく必須代償を払い虚蝕を得る。HP不足時は使用不可、行動時に不足した場合は防御。虚蝕を使い大技を放つ。</li><li>白環の導療師：生存味方1〜3人を指定。少人数ほど1人あたり回復が多い。選択外の味方には回復しない。</li><li>血契の守護者：選んだ自分以外の味方からHPを吸収し自己持続盾化。HP40%下限・盾容量まで。吸収時は盾を消費しない。肩代わりは行動後からターン終了まで。</li><li>幽刈の死鎌士：魂片を命中・BREAK対象・撃破から集め、崩し・減衰・脆弱の強い技に消費。</li><li>災焔の爆術師：範囲命中で爆熱を獲得し、大爆発に消費。最大6。盾に吸収された命中も対象、1行動の異なる敵数のみ。</li><li>裂光の連弩士：指定した敵への連射（途中撃破で終了）、重複なしの拡散、焦点消費の収束射撃。焦点は最大5。弾薬不要。</li><li>晶環の結界師：盾を実際に付与・補強した人数に応じ晶核獲得（最大5）。補強・延長は最短残りTの既存持続盾にのみ適用。盾上限55%を維持。</li><li>蝕命の呪詛師：治癒阻害Tier毎10%（最大70%）で敵の回復・再生を減少。阻害Tierに応じて一部打撃強化。他の呪詛師とは同一効果で重複せず、高いTierを優先。</li><li>鉄掌の修羅：攻撃型タンク。防御力が多くの打撃技の基礎威力にも反映される（技ごとの上限あり）。不動の呼吸で味方を肩代わりし、範囲打撃や純崩し技を使い分ける。肩代わりの同時使用は最大割合を優先、同率なら先に行動した者。</li><li>鏡鎧の反閃騎士：敵1行動につき直接攻撃を受けると反響+1（最大6）。挑発で単体・複数攻撃の1人分を自分へ。反撃技は反響を全消費。</li><li>星譜の楽匠：共鳴譜は次の有償非奥義技、崩奏譜は次の有償崩し攻撃、強奏譜は次の有償攻撃で発動。条件外の技では消費されない。自分への付与不可、譜の重複不可。単体の崩奏譜は全体譜で上書きされない。</li><li>硝炎の砲撃士：弾薬は戦闘開始2、最大4。装填で補給し、砲撃技で消費。残弾不足は使用不可。</li><li>縛界の封術師：術式封印は障壁・回復・体勢再構築・浄化の次の1行動を阻止。特性抑制は凶暴・再生・呪いを停止し、不屈や既存障壁は維持。</li><li>装備新効果：直接被ダメ軽減（上限12%、防御後）、障壁貫通（装備等25%、技能合計60%まで）、特性持ち特効（上限25%）、高消費行動E返却（E30以上で最大5）。</li></ul><h3>状態・戦闘用語</h3><ul><li>体勢耐性：BREAKに必要な蓄積崩しの量。不屈で増加。BREAK中は追加崩しでOVERBREAKを狙える。</li><li>障壁：敵のHPより先にダメージを吸収する盾。破壊または障壁解除技まで残る。</li><li>出血：Tierごと最大HP2%、毒・炎印：Tierごと最大HP1.5%のターン終了時貫通ダメージ。敵への継続ダメージは上限あり。</li><li>毒：さらにTierごと受回復7%低下。脆弱：Tierごと被ダメージ+10%。衰弱・減衰：Tierごと与ダメージ-10%。</li><li>加速・鈍足：Tierごと次回ダイス範囲±5。鼓舞：Tierごと攻撃+4。</li><li>吸魔：Eを減少。盾剥離：攻撃前に盾の一定割合を除去。体勢再構築：蓄積崩しを最大耐性の30%分減少。浄化：弱体効果を解除。</li><li>最速：通常の素早さ順よりも先に処理。最速同士ではダイスの高い順。最遅は通常技の後、同じくダイスの高い順。一部敵は1Tに2〜3行動、それぞれ独立ダイス。</li></ul><h3>成長</h3><p>Lv80、才能10系統×12段階。才能は無料で1点ずつ返却・一括振り直し。固有奥義はLv4、ゲージ10とE28で発動（戦闘間に持ち越し、開始補正は最大2加算）。共通技6つと奥義は固定枠、職業技・習得技は別の5枠。共通技は低性能、強力な習得技は職業専用。同じ遺物は再抽選されR3まで強化。強化最大ランク15。技晶で強化、ランクを下げれば支払った技晶を全額返却。鍛晶で装備精錬。分解で支払った鍛晶を全額返却。E回復・崩し・攻撃のランク成長を強化。崩し補正は合計10まで全量、10を超えた分は2ごとに実効+1（端数切り上げ）。固定上限なし。崩し0の技には乗らない。ボスの回復技は基本回復量に自身の最大HPの5%（第二形態7%）を加算。最速→通常→最遅、同じ優先度ならダイス順。</p><p>武器・防具・装飾品各48系統。装備・才能・スキル調整は専用準備時間（60〜900秒）、全員準備完了で進行。行動時間最大600秒。報酬数と遺物の希少性は抽選。闇商人で複数購入可、各章のボス前に商人の進路が必ず出現。装備・成長の補給タブで残響片5を鍛晶または技晶4へ交換（1人1層3回）。解散投票は過半数で終了。</p><h3>職業・スキル</h3>'+rows+'<h3>共通技</h3><ul>'+COMMON.map(sk).join('')+'</ul><h3>遺物</h3><ul>'+Object.values(RELICS).map(o=>'<li><b>'+esc(o.name)+'</b> '+esc(o.description)+'</li>').join('')+'</ul><p>サーバー再起動でルーム消滅。同じタブなら再読み込みで復帰。</p>';
}
function statText(stats){return Object.entries(stats||{}).map(([k,v])=>(STAT_LABELS[k]||k)+' +'+v).join(' / ');}
function gearStats(item){return Object.entries(item.effective).map(([k,v])=>(STAT_LABELS[k]||k)+' '+v+(v>(item.stats[k]||0)?' (+'+(v-item.stats[k])+')':'')).join(' / ');}
function slotName(slot){return {weapon:'武器',armor:'防具',accessory:'アクセサリー',accessory1:'アクセサリー I',accessory2:'アクセサリー II'}[slot]||slot;}

buildGuide();
const meter=(val,max,cls='')=>'<div class="meter '+cls+'"><span style="width:'+percent(val,max)+'%"></span></div>';
function resourceMarkup(p){const r=p.resource;if(!r)return '';return '<div class="resource-meter '+esc(r.key)+'" title="'+esc(r.description)+'"><div class="meter-label"><span>'+esc(r.name)+'</span><strong>'+r.value+' / '+r.max+'</strong></div><div class="resource-pips">'+Array.from({length:r.max},(_,i)=>'<span class="'+(i<r.value?'filled':'')+'"></span>').join('')+'</div></div>';}
const me=()=>state.players.find(p=>p.id===state.me);
const hpLabel=(hp,max)=>hp+' / '+max+' ('+Math.round(percent(hp,max))+'%)';
const roman=n=>['','I','II','III','IV','V','VI','VII'][n]||n;
const statNames={directResist:'直接被ダメ軽減%（装備等、上限12）',pierce:'障壁貫通%（装備等、上限25）',affixDamage:'特性持ち特効%（上限25）',paidRefund:'高消費行動E返却（上限5）',attack:'最終攻撃力',maxHp:'最大HP',maxEnergy:'最大E',defense:'防御力（固定軽減込み）',shieldBonus:'盾付与補正',focusShield:'精神集中の即時盾（上限25）',healBonus:'即時与回復%',hotBonus:'持続与回復%',crit:'会心率%',breakRaw:'崩し補正（合計・軽減前）',breakBonus:'実効崩し補正（技のみ）',speedMin:'素早さダイス下限',speedMax:'素早さダイス上限',regen:'毎ターンE回復',startEnergy:'次回戦闘開始時の予測E',startCharge:'戦闘開始奥義',damageBonus:'与ダメージ%',bossBonus:'ボス特効%',vulnerableBonus:'脆弱特効%',breakDamageBonus:'BREAK特効%',highCostBonus:'高消費攻撃補正',lifeSteal:'攻撃時回復（上限適用）',turnHeal:'毎T自己回復',afterHeal:'戦闘後自己回復',startShield:'開始時即時盾',dotGuard:'継続ダメージ軽減',xpBonus:'経験値補正%',shardBonus:'残響片補正',roleHeal:'職業別即時回復倍率%',roleHot:'職業別持続回復倍率%',hotMultiplier:'持続回復の全体補正%'};
function statuses(u){const list=u.statuses||[];return list.length?'<details class="effect-details" data-detail-key="'+esc(detailKey('status',u.type?state.floor+':'+u.id:u.id))+'"><summary>'+list.map(v=>'<span class="badge '+(v.category==='tactic'?'tactic':v.key==='break'?'warn':v.good?'good':'bad')+'">'+esc(v.name)+(v.tier?' '+roman(v.tier):'')+(v.value!==undefined?' '+v.value:'')+(v.turns?' · '+v.turns+'T':'')+'</span>').join(' ')+'</summary><div class="effect-explain">'+list.map(v=>'<div><b>'+esc(v.name)+'</b> '+esc(v.description)+(v.key==='taunt'&&v.owner?' 挑発者：'+esc(labelFor(v.owner)):'')+'</div>').join('')+'</div></details>':'<span class="subtle">状態効果なし</span>';}
function effectGroupsHtml(lines,deltaFor=()=>[]){
 const groups=new Map();
 lines.forEach((v,i)=>{const target=v.target||'効果';if(!groups.has(target))groups.set(target,[]);groups.get(target).push({v,i});});
 return [...groups].map(([target,items])=>'<div class="effect-line"><span class="effect-target">'+esc(target)+'</span><div class="effect-values">'+items.map(({v,i})=>{const delta=deltaFor(v,i);return '<span class="effect-value"><b>'+esc(v.text)+'</b>'+(delta.length?'<small class="stat-up">'+esc(delta.join(' / '))+'</small>':'')+'</span>';}).join('')+'</div></div>').join('');
}
function previewHtml(k){return effectGroupsHtml(state.skillPreviews[k]||[]);}
function gearRarity(card,rarity){
 const r=typeof rarity==='number'?RARITIES[rarity]:RARITIES.find(x=>x.id===rarity);
 if(!r)return;card.className+=' equipment-rarity rarity-'+r.id;card.style.setProperty('--rarity',r.color);
}
function participation(p,s){
 if(['combat','resolving'].includes(s.phase)){
  if(p.hp<=0)return 'state-down';
  return p.locked||s.phase==='resolving'?'state-done':p.plan?'state-planned':'state-waiting';
 }
 if(s.phase==='lobby')return p.id===s.host?'state-host':p.ready?'state-done':'state-waiting';
 if(s.phase==='result')return 'state-neutral';
 return p.choice?'state-done':'state-waiting';
}
function targetPreview(k,id){const enemy=state.enemies.find(e=>e.id===id),breakLabel=enemy?.overbroken?'追崩し（達成済）':enemy?.broken?'追崩し':'崩し';const a=state.targetPreviews?.[k]?.[id];return a?.map(v=>{if(!v.randomKind)return '現状態で予測HPダメージ '+v.normal+' / 会心 '+v.crit+'（障壁 '+v.block+'）・'+breakLabel+' '+v.break;let t='最初の1ヒットが命中した場合：HPダメージ '+v.normal+' / 会心 '+v.crit+'（障壁 '+v.block+'）・'+breakLabel+' '+v.break;if(v.soloNormal){t+=(v.randomKind==='targetHits'?' ｜指定敵への全連射：全通常 ':' ｜単体集中：全通常 ')+v.soloNormal.damage+'（'+v.soloNormal.hits+'Hit）';if(v.soloCrit)t+=' / 全会心 '+v.soloCrit.damage+'（'+v.soloCrit.hits+'Hit）';}return t;}).join(' / ')||'';}
function randomTargetHint(info,s){const op=info?.effects?.find(o=>['randomDistinct','randomHits'].includes(o.target));if(!op)return '';const live=s.enemies.filter(e=>e.hp>0).length;return op.target==='randomDistinct'?'生存敵'+live+'体から最大'+Math.min(live,op.count)+'体を重複なしで抽選。対象指定不要。':live===1?'生存敵1体：最大'+op.count+'連撃が集中。撃破時点で終了。':'生存敵'+live+'体から各ヒットを抽選（最大'+op.count+'回・重複あり）。対象指定不要。';}
const labelFor=(id)=>state.players.find(p=>p.id===id)?.name||state.enemies.find(e=>e.id===id)?.name||'';
const planTargets=plan=>plan?.targets?.length?plan.targets.map(labelFor).filter(Boolean).join('、'):plan?.target?labelFor(plan.target):'';
function planText(p){
 if(p.hp<=0&&['combat','resolving'].includes(state.phase))return '戦闘不能';
 if(['combat','resolving'].includes(state.phase)){if(!p.plan)return state.phase==='resolving'?'処理中':'選択中（未共有）';return (p.locked?'✓ 選択完了：':'選択中：')+SKILLS[p.plan.skill].name+(planTargets(p.plan)?' → '+planTargets(p.plan):'');}
 if(state.phase==='lobby')return p.id===state.host?'ホスト':p.ready?'✓ 準備完了':'準備中';
 if(state.phase==='prepare')return p.choice?'✓ 準備完了':'準備中';
 if(state.phase==='result')return '遠征終了';
 if(p.choice){const opt=state.options.find(o=>o.id===p.choice);return '✓ 選択完了'+(opt?.name?'：'+opt.name:RELICS[p.choice]?.name?'：'+RELICS[p.choice].name:'');}
 return '選択中';
}
function renderParty(){preserveView($('party'),roomScope(),renderPartyContent);}
function renderPartyContent(){
 const s=state;$('party').className=s.players.length>=4?'party-list dense':'party-list';$('party-count').textContent=s.players.length+' / '+(s.practice?'1':'6')+'人';
 $('party').innerHTML=s.players.map(p=>{
 const c=CLASSES[p.classId],lobby=s.phase==='lobby',hp=lobby?c.hp:p.hp,maxHp=lobby?c.hp:p.maxHp;
 const incoming=s.phase==='combat'?Object.values(s.incomingByPlayer?.[p.id]||{}).reduce((n,x)=>n+x.damage,0):0;
 const roll=s.initiative?.find(o=>o.id===p.id);
 return '<article class="party-card '+participation(p,s)+' '+(p.id===s.me?'me ':'')+(p.hp===0?'down':'')+'" style="--class:'+c.color+'"><div class="party-top"><span class="classmark">'+c.mark+'</span><div class="party-name"><b>'+esc(p.name)+(p.id===s.me?' <span class="badge good">自分</span>':'')+'</b><div class="party-role">'+esc(c.name)+(p.bloodLimit?' · 背水維持ON':'')+(lobby?'':' · Lv'+p.level)+'</div></div>'+(roll&&['combat','resolving'].includes(s.phase)?'<span class="roll-badge">'+roll.roll+'</span>':'')+'</div>'+
 '<div class="meter-label"><span>HP</span><strong>'+hpLabel(hp,maxHp)+'</strong></div>'+meter(hp,maxHp)+
 (!lobby?'<div class="meter-label"><span>E</span><strong>'+p.energy+'/'+p.maxEnergy+'</strong></div>'+meter(p.energy,p.maxEnergy,'energy-bar')+resourceMarkup(p)+'<div class="party-stats"><span>攻撃 '+p.attack+'</span><span>防御 '+p.fullStats.defense+'</span>'+(incoming?'<span class="harm">予測HP被害 '+incoming+'</span>':'')+(p.wounds?'<span class="harm">傷痕 '+p.wounds+'</span>':'')+'</div>'+statuses(p):'<div class="subtle">基礎攻撃 '+c.atk+'</div>')+
 '<div class="plan-summary '+participation(p,s)+'">'+esc(planText(p))+'</div>'+
 (!lobby?'<div class="party-growth"><span>装備 '+p.gearSummary.length+'/4</span><span>遺物 '+p.relics.length+'種 / '+p.relics.reduce((n,k)=>n+R.relicRank(p,k),0)+'Rank</span><span>奥義 '+p.charge+'/'+ULT_CHARGE+'</span></div>'+(p.id!==s.me?'':'<div class="meter-label"><span>EXP</span><strong>'+p.xp+' / '+p.xpNeed+'</strong></div>'+meter(p.xp,p.xpNeed,'xp')+'<button id="my-build" class="ghost mini-build">装備・成長'+(p.talentPoints?'　才能 '+p.talentPoints:'')+'</button>'):'')+'</article>';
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
 const blood=$('blood-limit'),actor=me();
 blood.hidden=actor.classId!=='berserker'||['lobby','result'].includes(state.phase);
 blood.disabled=state.phase==='resolving'||actor.locked;
 blood.textContent='背水維持 '+(actor.bloodLimit?'ON':'OFF');
 blood.setAttribute?.('aria-pressed',String(!!actor.bloodLimit));
 blood.onclick=()=>api('bloodLimit',{seq:state.seq,enabled:!actor.bloodLimit});
 const s=state;const skip=$('skip-wait');skip.hidden=s.me!==s.host||!s.deadline||['lobby','resolving','result'].includes(s.phase);skip.onclick=()=>{if(confirm('未確定者は共有済み行動、未選択者は既定行動で進みます。待機をスキップしますか？'))api('skipWait',{seq:s.seq});};$('run-title').textContent=s.phase==='lobby'?'遠征隊ロビー':s.phase==='result'?'遠征結果':'第'+s.floor+'層 · '+ACTS[(s.act-1)%ACTS.length];
 $('roomline').textContent='ROOM '+s.id+' / '+(s.practice?'練習 · ':'')+MODES[s.mode].name+' · '+DIFFICULTY[s.difficulty].name;
 $('build-open').hidden=s.phase==='lobby';$('disband-open').hidden=['lobby','result'].includes(s.phase);$('disband-open').textContent='解散投票'+(s.disband?.votes.length?' '+s.disband.votes.length+'/'+s.disband.required:'');
 $('run-info').innerHTML=(s.phase!=='lobby'?'<div class="stat-chip">層数 <b>'+s.floor+'/'+(s.limit??'∞')+'</b></div><div class="stat-chip">敵効果基準 <b>Tier '+roman(R.ENEMY_TIER(s.floor))+'</b></div><div class="stat-chip">灯火 <b>'+s.embers+'/'+s.emberMax+'</b></div><div class="wallet-chip">残響片 <b>'+me().shards+'</b></div><div class="wallet-chip ore-chip">鍛晶 <b>'+me().ore+'</b></div><div class="wallet-chip insight-chip">技晶 <b>'+me().insight+'</b></div>':'')+
 (s.deadline?'<div class="stat-chip timer" id="timer">残り <b id="clock">--</b></div>':'');
 renderClock();
}

function renderClock(){if(!state?.deadline||!$('clock'))return;if(state.phase==='resolving'){const sec=Math.max(0,Math.ceil((state.deadline-Date.now())/1000));$('clock').textContent='次 '+sec+'秒';const clock=$('resolution-clock');if(clock)clock.textContent='次の処理まで '+sec+' 秒';return;}const sec=Math.max(0,Math.ceil((state.deadline-Date.now())/1000));$('clock').textContent=sec+'秒';$('timer').classList.toggle('urgent',sec<=8);}
function makeButton(parent,label,onClick,{cls='',disabled=false}={}){const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.disabled=disabled;b.onclick=onClick;parent.append(b);return b;}
function stageHead(title,description='',tag=''){return '<div class="stage-head"><div><h1>'+esc(title)+'</h1>'+(description?'<p>'+esc(description)+'</p>':'')+'</div>'+(tag?'<span class="badge warn">'+esc(tag)+'</span>':'')+'</div>';}
function renderLobby(){
 const s=state,p=me(),stage=$('stage');
 stage.innerHTML=stageHead('職業を選ぶ',Object.keys(CLASSES).length+'職業から自由に選択。同職業の参加も可能。');
 const advice=R.compositionAdvice(s.players,s.me),byId=Object.fromEntries(advice.candidates.map(c=>[c.classId,c]));
 const grid=document.createElement('div');grid.className='class-grid';
 for(const [id,c] of Object.entries(CLASSES)){
  const card=document.createElement('article');card.className='class-card'+(p.classId===id?' active':'');card.style.setProperty('--class',c.color);
  card.innerHTML='<span class="classmark">'+c.mark+'</span><div class="role">'+esc(c.role)+'</div><h3>'+esc(c.name)+'</h3><p>'+esc(c.description)+'</p><div class="subtle">HP '+c.hp+'　攻撃 '+c.atk+'</div><div class="mini-skills">'+c.skills.map(k=>esc(SKILLS[k].name)).join(' / ')+'</div><div class="subtle">'+esc(c.passive)+'</div>'+(c.resource?'<div class="resource-info">'+esc(c.resource.name)+'：'+esc(c.resource.description)+'</div>':'')+'<div class="ultimate-preview">固有奥義：'+esc(SKILLS[c.ultimate].name)+'</div>';
  const match=byId[id],pairLines=match.pairs.map(v=>'<li><strong>'+esc(s.players.find(q=>q.id===v.playerId)?.name||'')+'（'+esc(CLASSES[v.classId].name)+'）</strong>：'+esc(v.text)+'</li>').join('');
  const fit=document.createElement('div');fit.className='class-fit';
  fit.innerHTML=(match.missing?'<span class="badge good">役割を補完：'+esc(R.ROLE_NAMES[match.role])+'</span>':'')+(advice.candidates.slice(0,3).some(x=>x.classId===id)?'<span class="badge rare">おすすめ</span>':'')+(pairLines?'<details data-detail-key="'+esc(detailKey('compat',id))+'"><summary>相性の良い仲間 '+match.pairs.length+'人</summary><ul>'+pairLines+'</ul></details>':'<span class="subtle">特殊な相性なし</span>');card.append(fit);
  makeButton(card,p.classId===id?'選択中':'この職業を選ぶ',()=>api('class',{classId:id}),{disabled:p.classId===id,cls:p.classId===id?'primary':''});grid.append(card);
 }
 const foot=document.createElement('div');foot.className='stage-footer';
 if(s.me===s.host){
  const settings=document.createElement('div');settings.className='lobby-settings';settings.innerHTML='<h3 class="section-small">遠征設定</h3><div class="settings-grid"><label>モード<select id="mode"><option value="short">短編 12階層</option><option value="story">長編 36階層</option><option value="endless">無窮（エンドレス）</option></select></label><label>難易度<select id="difficulty"><option value="abyss">深淵 — 標準高難易度</option><option value="nightmare">絶境 — さらに苛烈</option></select></label><label>行動時間<select id="seconds"><option value="30">30秒</option><option value="45">45秒</option><option value="60">60秒</option><option value="90">90秒</option><option value="120">120秒</option><option value="180">180秒</option><option value="300">300秒</option><option value="600">600秒</option></select></label><label>ビルド準備時間<select id="prepSeconds"><option value="60">1分</option><option value="120">2分</option><option value="180">3分</option><option value="300">5分</option><option value="600">10分</option><option value="900">15分</option></select></label><label>行動処理の間隔<select id="stepSeconds"><option value="2">2秒（速め）</option><option value="3">3秒（標準）</option><option value="4">4秒（ゆっくり）</option><option value="5">5秒（詳細確認）</option></select></label></div>';stage.append(settings);
  $('difficulty').value=config.difficulty;$('seconds').value=config.seconds;$('mode').value=config.mode;$('prepSeconds').value=config.prepSeconds;$('prepSeconds').onchange=()=>config.prepSeconds=$('prepSeconds').value;$('stepSeconds').value=config.stepSeconds;$('stepSeconds').onchange=()=>config.stepSeconds=$('stepSeconds').value;
  $('mode').onchange=()=>config.mode=$('mode').value;$('difficulty').onchange=()=>config.difficulty=$('difficulty').value;$('seconds').onchange=()=>config.seconds=$('seconds').value;
  const ready=(s.practice||s.players.length>=2)&&s.players.every(x=>x.id===s.host||x.ready);
  makeButton(foot,ready?'遠征開始':'仲間の準備を待つ',()=>api('start',{difficulty:config.difficulty,mode:config.mode,seconds:+config.seconds,prepSeconds:+config.prepSeconds,stepSeconds:+config.stepSeconds}),{cls:'primary',disabled:!ready});
 }else makeButton(foot,p.ready?'準備を解除':'準備完了',()=>api('ready'),{cls:'primary'});
 makeButton(foot,'退出',()=>api('leave'),{cls:'ghost'});stage.append(foot);
 const recommendations=document.createElement('section');recommendations.className='composition-panel';
 const actual=Object.fromEntries(Object.keys(R.ROLE_NAMES).map(k=>[k,s.players.filter(q=>R.CLASS_ROLES[q.classId]===k).length]));
 recommendations.innerHTML='<h3>現在の編成とおすすめ</h3><div class="composition-roles">'+Object.entries(R.ROLE_NAMES).map(([k,name])=>'<span class="role-chip '+(advice.need[k]&&actual[k]<advice.need[k]?'missing-role':'')+'">'+esc(name)+' <b>'+actual[k]+'</b>'+(advice.need[k]?' / 目安 '+advice.need[k]:'')+'</span>').join('')+'</div><p class="subtle">自分以外の現在の選択から、役割の不足と連携の相性を評価（目安・制限なし）。</p>';
 const top=document.createElement('div');top.className='composition-recommendations';
 for(const item of advice.candidates.slice(0,3)){const c=CLASSES[item.classId],box=document.createElement('article');box.className='recommendation-card';box.style.setProperty('--class',c.color);
  box.innerHTML='<strong>'+esc(c.name)+'</strong><small>'+esc(R.ROLE_NAMES[item.role])+(item.missing?' · 役割補完':'')+'</small><p>'+esc(item.reason)+'</p>'+(item.pairs.length?'<ul>'+item.pairs.slice(0,2).map(v=>'<li>'+esc(s.players.find(q=>q.id===v.playerId)?.name||'')+'：'+esc(v.text)+'</li>').join('')+'</ul>':'');
  makeButton(box,p.classId===item.classId?'選択中':'選択する',()=>api('class',{classId:item.classId}),{disabled:p.classId===item.classId,cls:p.classId===item.classId?'primary':'ghost'});top.append(box);}
 recommendations.append(top);stage.append(recommendations);stage.append(grid);
}
function intentMarkup(e,action=null){
 if(e.hp<=0)return '<div class="intent barrier"><strong>撃破済み</strong>行動しない</div>';if(action?.done)return '<div class="intent barrier"><strong>処理済み：'+esc(action.intent.label)+'</strong></div>';if(action)e={...e,...action};
 const i=e.intent;if(!i)return '';
 const order=state.initiative.filter(x=>x.enemy&&x.id===e.id).sort((a,b)=>(b.priority||0)-(a.priority||0)||b.roll-a.roll);
 const remaining=order.filter(i=>!state.enemies.find(x=>x.id===e.id)?.actions?.find(a=>a.actionId===i.actionId)?.done);const first=remaining[0]?.actionIndex||0;
 if(e.broken&&e.breakSkip&&first===(action?.actionIndex||0))return '<div class="intent barrier"><strong>BREAK：敵の行動を1回阻止</strong>元の予兆：'+esc(i.label)+'</div>';
 if(i.sealed)return '<div class="intent barrier"><strong>術式封印：阻止予定</strong>元の予兆：'+esc(i.label)+'</div>';const targets=i.targets.map(id=>labelFor(id)).join('、'),extra=(e.intentStatuses||[]).map(a=>(R.CONTROL[a.key]||({bleed:'出血',weaken:'衰弱',slow:'鈍足',poison:'毒',burn:'炎印',vulnerable:'脆弱',healblock:'治癒阻害',sap:'減衰'}[a.key]||a.key))+(R.CONTROL[a.key]?'（次の行動1回）':' '+roman(a.tier)+' '+a.turns+'T')).join(' / ');
 const buffs=(e.intentBuffs||[]).map(b=>(b.scope==='party'?'敵全体':'自身')+'：'+({power:'鼓舞',haste:'加速',fortify:'堅護'}[b.key]||b.key)+' '+roman(b.tier)+' / '+b.turns+'T（'+(b.key==='power'?'攻撃 +'+4*b.tier:b.key==='haste'?'素早さ +'+5*b.tier:'直接被ダメ -'+4*b.tier+'%')+'）').join('、');if(i.kind==='buff')return '<div class="intent barrier"><strong>'+esc(i.label)+'</strong>'+esc(buffs)+'</div>';
 const incoming=state.phase==='combat'?(action?state.incoming[e.id]?.actions?.[action.actionId]:state.incoming[e.id]):null;const aimLabel=({shield:'盾の多い味方',energy:'Eの多い味方',hp:'現在HPの高い味方',speed:'素早さ上限の高い味方'}[i.aim]||(i.low?'HP割合の低い味方':''));const extraMechanic=(aimLabel?' / '+aimLabel+'優先':'')+(i.drain?' / E吸収 '+i.drain:'')+(i.stripShield?' / 盾剥離 '+Math.round(i.stripShield*100)+'%':'');if(i.kind==='rebuild'||i.kind==='purify')return '<div class="intent barrier"><strong>'+esc(i.label)+'</strong>'+(i.kind==='rebuild'?'蓄積崩しを最大体勢耐性の30%分回復（BREAK中無効）':(i.party?'敵全体':'自身')+'の弱体効果を全解除')+'</div>';
 return '<div class="intent '+(['barrier','heal'].includes(i.kind)?'barrier':'')+'"><strong>'+esc(i.label)+'</strong>'+
 (i.kind==='barrier'?'敵全体に障壁 <b>+'+i.shield+'</b>':i.kind==='heal'?'敵全体のHP回復 <b>最大 +'+i.healing+'</b>'+(i.bossHealRate?' <span class="boss-heal-bonus">（基本 '+i.baseHealing+' + 最大HP'+Math.round(i.bossHealRate*100)+'%：'+i.bonusHealing+'）</span>':'')+(e.healForecast?.some(f=>f.rate>0)?'<div class="heal-forecast">'+e.healForecast.map(f=>'<div>'+esc(f.name)+' 回復 +'+f.actual+'（阻害後上限 '+f.allowed+(f.rate?' / -'+f.rate+'%':'')+'）</div>').join('')+'</div>':''):(i.kind==='area'?'範囲攻撃：':i.kind==='multi'?i.targets.length+'人攻撃：':(i.heavy?'強力な単体攻撃：':'単体攻撃：'))+esc(targets)+(i.redirected?'（挑発による変更）':'')+'<br>予告威力 <b>'+e.previewDamage+'</b>'+(e.intentHits?.length>1?'（'+e.intentHits.length+'連撃・各 '+e.intentHits.join(' / ')+'）':'')+(extra?' / '+esc(extra):'')+esc(extraMechanic)+(incoming?'<div class="incoming">自分への現状態で予測HPダメージ '+incoming.damage+'（防御 '+incoming.reduction+'・盾 '+incoming.blocked+'）</div>':''))+'</div>';
}
function orderMarkup(s){
 const ordered=s.phase==='combat'?[...s.initiative].map(i=>({...i,priority:i.enemy?(i.priority||0):SKILLS[s.players.find(p=>p.id===i.id)?.plan?.skill]?.priority||0})).sort((a,b)=>b.priority-a.priority||b.roll-a.roll):s.initiative;
 return '<section class="initiative"><h3>行動順 <span>'+(s.phase==='resolving'?'処理順':'最速 → 通常 → 最遅')+' · '+ordered.length+'行動</span></h3><div class="order-list" data-scroll-key="order">'+ordered.map((i,index)=>{
 const active=s.resolution?.active?.actionId?(s.resolution.active.actionId===(i.actionId||i.id+':'+(i.actionIndex||0))):s.resolution?.active?.id===i.id,done=s.resolution&&index<s.resolution.index&&!active;
 return '<div class="order-item '+(i.enemy?'enemy-order':'ally-order')+(active?' current-action':'')+(done?' action-done':'')+'" title="'+esc(i.name)+' / 出目 '+i.roll+'"><span class="order-position">'+(done?'✓':index+1)+'</span><div class="order-main"><small>'+(i.enemy?'敵':'味方')+(i.priority?' · '+priorityText(i.priority):'')+(active?' · 行動中':'')+'</small><b>'+esc(i.name)+(i.enemy?' #'+((i.actionIndex||0)+1):'')+'</b>'+(i.skill?'<small>'+esc(i.skill)+'</small>':'')+'</div><div class="order-roll"><strong>'+i.roll+'</strong><small>'+i.min+'〜'+i.max+'</small></div></div>';
 }).join('')+'</div></section>';
}
function planOverview(s){return '<details class="plan-overview" data-detail-key="'+esc(detailKey('plans','party'))+'"><summary>味方の行動予定（'+s.players.filter(p=>p.hp>0&&p.locked).length+'/'+s.players.filter(p=>p.hp>0).length+' 確定）</summary><div class="plan-grid">'+s.players.map(p=>'<div class="team-plan '+participation(p,s)+'"><b>'+esc(p.name)+'</b><strong>'+esc(planText(p))+'</strong><small>'+(p.plan?'E '+SKILLS[p.plan.skill].cost:'未共有')+'</small></div>').join('')+'</div></details>';}

function renderCombat(){preserveView($('stage'),roomScope()+':'+state.phase+':'+state.seq,renderCombatContent);}
function renderCombatContent(){
 const s=state,p=me(),stage=$('stage');
 if(draft.seq!==s.seq){draft={seq:s.seq,skill:p.plan?.skill||null,target:p.plan?.target||null,targets:[...(p.plan?.targets||[])]};}
 stage.innerHTML=stageHead(s.node.name,s.phase==='resolving'?'全員の行動を順番に処理しています。':'敵の各行動の予兆とダイスを確認。最速 → 通常 → 最遅の順で処理。','TURN '+s.turn);
 const body=document.createElement('div');body.className='combat-layout'+(s.phase==='resolving'?' playback-layout':'');
 const tactics=document.createElement('div');tactics.className='combat-tactics';tactics.setAttribute?.('data-scroll-key','tactics');
 const actionsPane=document.createElement('div');actionsPane.className='combat-actions';
 const skillsPane=document.createElement('div');skillsPane.className='combat-skills';skillsPane.setAttribute?.('data-scroll-key','skills');
 const order=document.createElement('div');order.innerHTML=orderMarkup(s)+planOverview(s);tactics.append(order);
 body.append(tactics);body.append(actionsPane);stage.append(body);
 if(s.phase==='resolving'){const x=s.resolution,live=document.createElement('section');live.className='resolution-panel';live.id='live-resolution';live.innerHTML='<div class="resolve-header"><span>行動処理 '+(x?.index||0)+' / '+(x?.total||0)+'</span><small id="resolution-clock">次の処理まで '+s.stepSeconds+' 秒</small><b>'+esc(x?.active?.name||'作戦確定')+'</b><h2>'+esc(x?.active?.skill||'行動開始を待機')+'</h2></div><div class="resolve-effects">'+(x?.lines?.length?x.lines.map(l=>'<div class="resolve-effect '+esc(l.kind)+'">'+esc(l.text)+'</div>').join(''):'<p class="subtle">次の行動までお待ちください。</p>')+'</div>';actionsPane.append(live);}
 const grid=document.createElement('div');grid.className='enemy-grid'+(s.enemies.length>=4?' crowded':'');
 for(const e of s.enemies){const card=document.createElement('article');card.className='enemy-card '+(e.boss?'boss ':'')+(e.hp===0?'dead ':'')+(draft.target===e.id?'targeted':'');
  card.innerHTML='<div class="enemy-top"><span class="enemy-mark">'+ENEMIES[e.type].mark+'</span><div><h3>'+esc(e.name)+'</h3><small>'+esc((e.boss?'封印ボス・形態 '+e.phase:e.elite?'精鋭':'魔物')+' · '+(e.actions?.length||1)+'回行動')+'</small></div></div>'+
  '<div class="meter-label"><span>HP</span><strong>'+hpLabel(e.hp,e.maxHp)+'</strong></div>'+meter(e.hp,e.maxHp,'enemy-hp')+'<div class="meter-label"><span title="満タンでBREAK。体勢耐性はBREAKに必要な量。">体勢崩し / 耐性</span><strong>'+e.poise+' / '+e.maxPoise+'</strong></div>'+meter(e.poise,e.maxPoise,'poise')+(e.broken?'<div class="meter-label overbreak"><span>OVERBREAK'+(e.overbroken?' 達成':'')+'</span><strong>'+(e.overbreak||0)+' / '+e.overbreakTarget+'</strong></div>'+meter(e.overbreak||0,e.overbreakTarget,'poise overbreak-bar')+'<small class="subtle">達成：被ダメ+40%・味方全員E+10・BREAKを1T延長（1回）</small>':'')+
  '<div class="status-row">'+statuses(e)+'</div>'+(e.affixDetails||[]).map(a=>'<details class="affix" data-detail-key="'+esc(detailKey('affix',state.floor+':'+e.id+':'+a.id))+'"><summary>'+esc(a.name)+' '+roman(a.tier)+'</summary><p>'+esc(a.description)+'</p></details>').join('')+(e.actions?.length?e.actions.map(a=>'<div class="intent-action"><div class="intent-action-head"><b>行動 '+(a.actionIndex+1)+'</b><span>'+esc(priorityText(a.intent.priority)||'通常')+' / ダイス '+(s.initiative.find(i=>i.actionId===a.actionId)?.roll??'—')+'</span></div>'+intentMarkup(e,a)+'</div>').join(''):intentMarkup(e));grid.append(card);
 }
 tactics.append(grid);
 if(s.phase==='resolving')return;
 const summary=document.createElement('div');summary.className='battle-summary';summary.innerHTML='<span>確定 '+s.players.filter(x=>x.hp>0&&x.locked).length+' / '+s.players.filter(x=>x.hp>0).length+'人</span><span>攻撃 '+p.attack+'</span><span>エネルギー '+p.energy+'/'+p.maxEnergy+'</span><span class="badge rare">奥義 '+p.charge+'/'+ULT_CHARGE+'</span>'+(s.turn>=(s.node.kind==='boss'?18:13)?'<span class="badge bad">狂化中</span>':'');actionsPane.append(summary);actionsPane.append(skillsPane);if(p.resource){const res=document.createElement('div');res.className='battle-resource';res.innerHTML=resourceMarkup(p)+'<small>'+esc(p.resource.description)+'</small>';skillsPane.append(res);}
 if(p.hp<=0){const box=document.createElement('div');box.className='down-notice';box.textContent='戦闘不能。仲間の蘇生を待つか、戦闘勝利後に復帰します。作戦会議には参加できます。';skillsPane.append(box);return;}
 if(Object.keys(R.CONTROL).some(k=>p.effects?.[k])){const notice=document.createElement('div');notice.className='down-notice';notice.textContent=Object.keys(R.CONTROL).filter(k=>p.effects?.[k]).map(k=>R.CONTROL[k]).join('・')+'：次の行動が制限されます。気絶中は防御を選んで確定（行動自体は失敗）。浄化で解除可能。';skillsPane.append(notice);}
 const jumps=document.createElement('div');jumps.className='combat-skill-jumps';actionsPane.insertBefore?.(jumps,skillsPane);
 for(const [short,title,keys] of [['職業技','職業・習得技（最大5枠）',p.availableSkills.filter(k=>!R.fixed(k))],['基本技','基本技（固定）',p.availableSkills.filter(k=>COMMON.includes(k))],['奥義','固有奥義（別枠）',p.availableSkills.filter(k=>SKILLS[k].ultimate)]]){
 const group=document.createElement('section');group.className='combat-skill-group';skillsPane.append(group);
 makeButton(jumps,short+' '+keys.length,()=>{skillsPane.scrollTop=group.offsetTop;},{cls:'ghost'});
 const common=document.createElement('h3');common.className='section-small';common.textContent=title;group.append(common);
 const skills=document.createElement('div');skills.className='skill-grid';
 if(!keys.length){const n=document.createElement('p');n.className='subtle';n.textContent=title.startsWith('固有')?'Lv4で固有奥義が解放されます。':'装着したスキルはありません。';skills.append(n);}
 for(const k of keys){
  const info=SKILLS[k],btn=document.createElement('button'),disabled=p.locked||!!R.skillBlock(p,k)||!p.availableSkills.includes(k)||(info.ultimate&&p.charge<ULT_CHARGE)||p.energy<info.cost||p.hp<=R.hpPrice(p,info)||(info.target==='selected'&&!targetList(info).length)||!hasSkillResource(p,info)||p.cooldowns[k]>0||(info.target==='down'&&(!s.embers||!s.players.some(x=>x.hp===0)));
  btn.type='button';btn.className='skill'+(info.ultimate?' ultimate-skill':'')+(draft.skill===k?' selected':'');btn.disabled=disabled;btn.title=R.skillBlock(p,k)||(p.hp<=R.hpPrice(p,info)?'代償HP不足':'')||(!hasSkillResource(p,info)?(R.resourceForSkill(info)?.name||'専用資源')+'不足':'');btn.innerHTML='<span class="skill-top"><strong>'+esc(info.name)+(p.skillRanks[k]?' Lv'+p.skillRanks[k]:'')+'</strong><span class="skill-cost">E '+info.cost+resourceCostText(info)+'</span></span><small>'+esc(info.tag)+(info.priority?' · '+priorityText(info.priority):'')+' · '+skillTypes(info)+'</small>'+previewHtml(k)+(info.ultimate?(p.level<4?'<span class="cooldown">Lv4で解放</span>':'<span class="ultimate-preview">奥義 '+p.charge+'/'+ULT_CHARGE+'</span>'):'')+(p.cooldowns[k]?'<span class="cooldown">再使用まで '+p.cooldowns[k]+'T</span>':info.cd?'<span class="subtle">CD '+info.cd+'T</span>':'');
  btn.onclick=()=>{draft.skill=k;const targets=targetList(info);draft.targets=info.target==='selected'&&targets.length===1?[targets[0].id]:[];draft.target=info.target!=='selected'&&targets.length===1?targets[0].id:null;renderCombat();};skills.append(btn);
 }
 group.append(skills);}
 const controlsPane=document.createElement('div');controlsPane.className='combat-controls';actionsPane.append(controlsPane);
 const info=draft.skill?SKILLS[draft.skill]:null;
 const validTargets=info?targetList(info):[],multi=info?.target==='selected';
 if(multi)draft.targets=(draft.targets||[]).filter(id=>validTargets.some(t=>t.id===id)).slice(0,info.maxTargets);
 const chosen=multi?draft.targets:[],chosenName=multi?chosen.map(labelFor).join('、'):draft.target?labelFor(draft.target):'';
 if(info&&validTargets.length){
  const targetPanel=document.createElement('div');targetPanel.className='target-panel';targetPanel.innerHTML='<h3>'+(multi?'対象を選ぶ（'+chosen.length+' / 最大'+info.maxTargets+'人）':'対象を選ぶ')+'</h3>'+(multi?'<p class="subtle">'+(info.otherOnly?'自分以外。吸収はHP40%下限、盾容量まで。選択順に吸収。':'1〜'+info.maxTargets+'人を自由に選択。再クリックで解除。')+'</p>':'');
  const list=document.createElement('div');list.className='targets';list.setAttribute?.('data-scroll-key','targets');for(const t of validTargets){const picked=multi?chosen.includes(t.id):draft.target===t.id;makeButton(list,(multi&&picked?'✓ '+(chosen.indexOf(t.id)+1)+'. ':'')+t.name+' '+('maxHp'in t?'('+hpLabel(t.hp,t.maxHp)+')':'')+(info.target==='enemy'?' · '+targetPreview(draft.skill,t.id):''),()=>{if(multi){if(chosen.includes(t.id))draft.targets=chosen.filter(id=>id!==t.id);else if(chosen.length<info.maxTargets)draft.targets=[...chosen,t.id];}else draft.target=t.id;renderCombat();},{cls:'target-btn'+(picked?' selected':''),disabled:p.locked||(multi&&!picked&&chosen.length>=info.maxTargets)});}
  targetPanel.append(list);controlsPane.append(targetPanel);
 }
 const planBox=document.createElement('div');planBox.className='plan-panel'+(p.locked?' locked':'');
 const targetRequired=info&&['enemy','ally','down'].includes(info.target);
 const valid=!!info&&p.hp>R.hpPrice(p,info)&&(!multi||chosen.length>=1&&chosen.length<=info.maxTargets)&&!R.skillBlock(p,draft.skill)&&p.availableSkills.includes(draft.skill)&&(!info.ultimate||p.charge>=ULT_CHARGE)&&(!targetRequired||validTargets.some(t=>t.id===draft.target))&&(p.energy>=info.cost)&&hasSkillResource(p,info)&&!(p.cooldowns[draft.skill]>0);
 const matches=!!p.plan&&p.plan.skill===draft.skill&&(p.plan.target||null)===(draft.target||null)&&JSON.stringify(p.plan.targets||[])===JSON.stringify(multi?chosen:[]);
 planBox.innerHTML='<h3>'+esc(p.locked?'✓ 行動確定済み':info?info.name:'行動を選択してください')+(chosenName?' → '+esc(chosenName):'')+'</h3>'+
 (draft.skill?'<div class="selected-preview" data-scroll-key="selected-preview">'+previewHtml(draft.skill)+(multi?selectedPreview(info,p,chosen):draft.target?'<p>'+esc(targetPreview(draft.skill,draft.target))+'</p>':['allEnemies','randomDistinct','randomHits'].includes(info?.target)?((randomTargetHint(info,s)?'<p class="random-target-hint">'+esc(randomTargetHint(info,s))+' 予測は現在の状態を基準にしており、以降のヒットや味方の行動で変動します。</p>':'')+s.enemies.filter(e=>e.hp>0).map(e=>'<p>'+esc(e.name)+'：'+esc(targetPreview(draft.skill,e.id))+'</p>').join('')):'')+'</div>':'')+'<p>'+esc(p.locked?'ほかの仲間を待機中。全員の確定前なら解除可能。':p.plan?(matches?'予定は味方に共有済み。':'共有中：'+SKILLS[p.plan.skill].name+(planTargets(p.plan)?' → '+planTargets(p.plan):'')+'（選択中の内容は未共有）'):'予定を共有すると、仲間があなたの選んだ行動を確認できます。')+'</p>';
 const actions=document.createElement('div');actions.className='plan-actions';
 if(p.locked)makeButton(actions,'確定を解除',()=>api('lock',{seq:s.seq,value:false}),{cls:'ghost'});
 else{
  makeButton(actions,matches?'予定共有済み':'予定を共有',()=>api('plan',{seq:s.seq,plan:{skill:draft.skill,target:draft.target,...(multi?{targets:[...chosen]}:{})}}),{disabled:!valid||matches,cls:'ghost'});
  makeButton(actions,'行動確定',async()=>{
   const seq=s.seq,plan={skill:draft.skill,target:draft.target,...(multi?{targets:[...chosen]}:{})};
   if(!matches&&!await api('plan',{seq,plan}))return;
   if(state?.seq===seq)await api('lock',{seq,value:true});
  },{cls:'primary',disabled:!valid});
 }
 planBox.append(actions);controlsPane.append(planBox);
}
function selectedPreview(info,p,chosen){
 if(!chosen.length)return '<p class="subtle">対象を選択すると個別予測が表示されます。</p>';
 const a=chosen.map(id=>state.players.find(q=>q.id===id)),lines=[];
 for(const [i,op] of info.effects.entries()){
  const metrics=state.skillPreviews[draft.skill]?.[i]?.metrics||{};
  if(op.type==='drainBarrier'){const f=R.drainForecast(p,a,op,p.skillRanks[draft.skill]||1);lines.push(...f.donors.map(d=>labelFor(d.id)+'：HP −'+d.amount), '自身の持続盾 +'+f.shield+'（合計吸収 '+f.total+'）');}
  if(op.type==='heal'&&op.values){const n=metrics['heal'+chosen.length];if(n!=null)lines.push(...a.map(q=>q.name+'：HP 最大 +'+n+'（不足 '+(q.maxHp-q.hp)+'）'));}
  if(op.type==='hot'&&op.values){const n=metrics['hot'+chosen.length];if(n!=null)lines.push('選択した各味方：持続回復 '+n+'/T');}
 }
 return '<div class="selected-detail">'+lines.map(t=>'<p>'+esc(t)+'</p>').join('')+'<small>現在のHP・盾を基準とする予測。先行行動・回復阻害・背水維持などで変動。</small></div>';
}
function targetList(info){
 if(info.target==='enemy')return state.enemies.filter(e=>e.hp>0);
 if(info.target==='selected')return state.players.filter(q=>q.hp>0&&(!info.otherOnly||q.id!==state.me));
 if(info.target==='ally')return state.players.filter(p=>p.hp>0&&(!info.effects.some(o=>o.type==='score')||p.id!==state.me));
 if(info.target==='down')return state.players.filter(p=>p.hp===0);
 return [];
}
function renderChoices(){
 const s=state,p=me(),stage=$('stage');
 const desc={prepare:'専用のビルド調整時間。装備、才能、スキルを変更して、全員が準備完了すると進行。',route:'多数決で進路を決定。同票は表示順。精鋭戦は危険な分、高品質装備・育成素材を狙える。イベントは踏破報酬に加えて選択報酬が得られる。',reward:'装備はドロップ済み。遺物・スキル・装備・回復などから各自で1つ選択。装備・成長画面でビルドを変更できます。',camp:'体力を回復するか、傷痕を治療するか。',forge:'鍛晶で永続ステータスを強化。個別装備精錬は装備画面。',cache:'各自で箱の中身を選択。',merchant:'所持枠と残響片の許す限り複数購入可能。最後は「立ち去る」で取引終了。',academy:'新しい習得スキル、ランク強化、才能を選ぶ。',checkpoint:'続行が過半数なら次の章へ。帰還すれば突破階層が記録されます。',event:s.node?.description||''};
 if(s.phase==='event'){const q=R.eventClearReward(s.floor);desc.event+=' 選択結果とは別に全員：鍛晶+'+q.ore+'・技晶+'+q.insight+'・EXP '+q.xp+'。';}
 if(s.phase==='reward'&&s.node?.kind==='elite')desc.reward='精鋭撃破報酬（希少以上の装備・育成素材）は入手済み。遺物、習得・強化、戦利品箱、鍛錬の戦果、回復から各自1つ選択。';
 const title=s.phase==='prepare'?'次の階層への準備':s.phase==='route'?'次の部屋を選ぶ':s.phase==='reward'?'戦闘報酬を選ぶ':s.phase==='checkpoint'?'無窮遠征の決断':s.node?.name||phaseNames[s.phase];
 stage.innerHTML=stageHead(title,desc[s.phase],s.players.filter(x=>x.choice).length+'/'+s.players.length+' 選択');
 if(s.phase==='prepare'){
 const panel=document.createElement('div');panel.className='prep-panel';panel.innerHTML='<h2>装備・才能・スキルを調整</h2><p>戦闘に入る前にスキル5枠を確認しよう。残響片 '+p.shards+' / 鍛晶 '+p.ore+' / 技晶 '+p.insight+'、未使用才能 '+p.talentPoints+'。</p><div class="plan-grid">'+s.players.map(q=>'<div class="team-plan '+participation(q,s)+'"><b>'+esc(q.name)+'</b><strong>'+(q.choice?'✓ 準備完了':'準備中')+'</strong></div>').join('')+'</div>';
 if(p.choice)makeButton(panel,'準備完了を解除',()=>api('choose',{seq:s.seq,choice:'unready'}),{cls:'ghost'});makeButton(panel,'装備・成長を開く',()=>{renderBuild();$('build-dialog').showModal();},{cls:'primary'});stage.append(panel);
 }
 const grid=document.createElement('div');grid.className='choice-grid';
 for(const opt of s.options){
  const card=document.createElement('article');card.className='choice-card '+(p.choice===opt.id?'selected ':'')+(opt.rarity&&opt.rarity!=='common'?'rare-choice ':'')+(opt.kind==='boss'?'boss-choice':'');
  if(opt.gear)gearRarity(card,opt.gear.rarity??opt.rarity);
  const badges=(opt.kind?'<span class="badge '+(opt.kind==='elite'||opt.kind==='boss'?'warn':'')+'">'+esc(kindNames[opt.kind])+'</span>':'')+(opt.rarity?'<span class="badge rare">'+esc(RARITIES.find(r=>r.id===opt.rarity)?.name||opt.rarity)+(opt.category==='gear'?'装備':'遺物')+'</span>':opt.category==='skill'?'<span class="badge good">スキル</span>':opt.category==='gear'?'<span class="badge warn">装備</span>':'');
  const votes=['route','checkpoint'].includes(s.phase)?s.players.filter(x=>x.choice===opt.id):[];
  const comparison=opt.gear?(opt.gear.slot==='accessory'?['accessory1','accessory2']:[opt.gear.slot]).map(slot=>{const old=p.inventory.find(i=>i.id===p.equipment[slot]);if(!old)return '<div class="compare">'+esc(slotName(slot))+'：未装備</div>';const keys=[...new Set([...Object.keys(opt.gear.stats),...Object.keys(old.effective)])],delta=keys.map(k=>[STAT_LABELS[k]||k,(opt.gear.stats[k]||0)-(old.effective[k]||0)]).filter(([,n])=>n!==0);return '<div class="compare">'+esc(slotName(slot))+'比 '+(delta.length?delta.map(([k,n])=>'<span class="'+(n>0?'stat-up':'stat-down')+'">'+esc(k)+' '+(n>0?'+':'')+n+'</span>').join(' / '):'差なし')+'</div>';}).join(''):'';
  card.innerHTML=badges+(opt.gear?'<span class="badge slot-badge">'+esc(slotName(opt.gear.slot))+' · T'+opt.gear.tier+'</span>':'')+'<h3>'+esc(opt.name)+'</h3><p>'+esc(opt.description)+'</p>'+(opt.preview?effectGroupsHtml(opt.preview):'')+
   (opt.reward?'<div class="route-reward">'+esc(opt.reward)+'</div>':'')+comparison+(opt.types?.length?'<div class="type-list">'+opt.types.map(k=>esc(ENEMIES[k].name)).join(' / ')+'</div>':'')+
   (opt.energyCost!==undefined?'<p class="cost">習得・強化費：無料 ／ 使用E '+opt.energyCost+(opt.resourceCost?' ／ '+esc(opt.resourceName)+' '+opt.resourceCost:'')+' ／ CD '+opt.cd+'T'+(opt.priority?' ／ '+priorityText(opt.priority):'')+'</p>':'')+(opt.cost?'<span class="cost">残響片 '+opt.cost+'</span>':'')+(opt.oreCost?'<span class="cost">鍛晶 '+opt.oreCost+'</span>':'')+(opt.insightCost?'<span class="cost">技晶 '+opt.insightCost+'</span>':'')+(votes.length?'<span class="votes">✓ '+votes.map(x=>esc(x.name)).join('、')+'</span>':'');
  const disabled=(s.phase==='merchant'&&!!p.choice)||(opt.cost&&p.shards<opt.cost)||(opt.oreCost&&p.ore<opt.oreCost)||(opt.insightCost&&p.insight<opt.insightCost)||(opt.requiresRefinable&&!p.inventory.some(i=>Object.values(p.equipment).includes(i.id)&&i.refine<10))||(['kindle','trade','light'].includes(opt.id)&&s.embers>=s.emberMax)||(opt.id==='trade'&&p.shards<2)||(opt.id.startsWith('buy:')&&p.inventory.length>=MAX_BAG)||(opt.id==='refine'&&!p.inventory.some(i=>Object.values(p.equipment).includes(i.id)&&i.refine<10));
  makeButton(card,p.choice===opt.id?'選択済み':s.phase==='prepare'?'準備完了':s.phase==='merchant'&&opt.id!=='skip'?'購入':'選ぶ',()=>api('choose',{seq:s.seq,choice:opt.id}),{cls:p.choice===opt.id?'primary':'',disabled:!!disabled||p.choice===opt.id});grid.append(card);
 }
 stage.append(grid);
}
function renderResult(){
 const s=state,stage=$('stage'),win=s.result.win,sec=Math.max(0,Math.floor((s.ended-s.started)/1000));
 stage.innerHTML=stageHead('遠征結果')+'<div class="result-banner '+(win?'':'failed')+'"><h2>'+(s.result.abandoned?'遠征解散':win?'遠征成功':'遠征失敗')+'</h2><p>'+esc(s.result.reason)+'</p><p>突破 '+s.cleared+'/'+(s.limit??'∞')+'層 · ボス '+s.bossKills+'体 · '+Math.floor(sec/60)+'分 '+sec%60+'秒 · シード '+s.seed+'</p></div>'+
 '<div class="table-wrap"><table class="result-table"><thead><tr><th>冒険者</th><th>Lv</th><th>与ダメ</th><th>回復</th><th>防いだ</th><th>崩し</th><th>遺物</th><th>装備入手</th><th>戦闘不能</th></tr></thead><tbody>'+
 s.players.map(p=>'<tr><td>'+esc(p.name)+'<br><span class="subtle">'+esc(CLASSES[p.classId].name)+'</span></td><td>'+p.level+'</td><td>'+p.stats.damage+'</td><td>'+p.stats.healing+'</td><td>'+p.stats.blocked+'</td><td>'+p.stats.breaks+'</td><td>'+p.relics.length+'</td><td>'+p.stats.gear+'</td><td>'+p.stats.downs+'</td></tr>').join('')+'</tbody></table></div>';
 const actions=document.createElement('div');actions.className='stage-footer';
 if(s.me===s.host)makeButton(actions,'同じ遠征隊で再挑戦',()=>api('rematch'),{cls:'primary'});else actions.innerHTML='<p class="subtle">ホストの再挑戦を待機できます。</p>';
 makeButton(actions,'退出',()=>api('leave'),{cls:'ghost'});stage.append(actions);
}
function renderBuild(){if(state)preserveView($('build-dialog'),roomScope()+':'+buildTab+':'+gearFilter+':'+skillFilter,renderBuildContent);}
function renderBuildContent(){
 if(!state)return;
 const p=me(),s=state,root=$('build-content'),tabs=$('build-tabs'),editable=['prepare','route','reward','camp','forge','cache','event','merchant','academy','checkpoint'].includes(s.phase);
 tabs.innerHTML='';
 for(const [id,label] of [['stats','全ステータス'],['gear','装備'],['talent','才能'],['skills','スキル'],['relic','遺物'],['supply','補給']])makeButton(tabs,label+(id==='stats'||id==='supply'?'':id==='gear'?' '+p.inventory.length+'/'+MAX_BAG:id==='talent'?' '+p.talentPoints:id==='skills'?' '+p.loadout.length+'/'+MAX_LOADOUT:' '+p.relics.length),()=>{buildTab=id;renderBuild();},{cls:buildTab===id?'primary':''});
 root.innerHTML='<div id="build-error" class="error" hidden></div><div class="build-overview"><b>'+esc(p.name)+' — '+esc(CLASSES[p.classId].name)+' Lv'+p.level+'</b><span class="wallet-chip">残響片 '+p.shards+'</span><span class="wallet-chip ore-chip">鍛晶 '+p.ore+'</span><span class="wallet-chip insight-chip">技晶 '+p.insight+'</span><span>才能 '+p.talentPoints+'</span><span>HP '+p.hp+'/'+p.maxHp+' · 攻撃 '+p.attack+' · E '+p.maxEnergy+'</span></div><p class="subtle">装備・才能・固有補正：'+esc(statText(p.mods)||'なし')+'</p>'+
 '<p class="subtle">'+(editable?'戦闘外では自由に装備・成長を変更できます。':'現在は閲覧のみ可能。戦闘外で変更してください。')+'</p>';
 const act=(action,extra)=>api(action,{seq:s.seq,...extra});
 const rank=k=>p.skillRanks[k]||1;
 if(buildTab==='stats'){
  const grid=document.createElement('div');grid.className='stats-grid';grid.innerHTML=Object.entries(statNames).map(([k,label])=>'<div><span>'+esc(label)+'</span><strong>'+p.fullStats[k]+({attack:CLASSES[p.classId].atk,maxHp:CLASSES[p.classId].hp,maxEnergy:R.E_BASE,focusShield:5,speedMin:CLASSES[p.classId].speed[0],speedMax:CLASSES[p.classId].speed[1]}[k]!==undefined&&p.fullStats[k]>{attack:CLASSES[p.classId].atk,maxHp:CLASSES[p.classId].hp,maxEnergy:R.E_BASE,focusShield:5,speedMin:CLASSES[p.classId].speed[0],speedMax:CLASSES[p.classId].speed[1]}[k]?' <small class="stat-up"> (+'+(p.fullStats[k]-{attack:CLASSES[p.classId].atk,maxHp:CLASSES[p.classId].hp,maxEnergy:R.E_BASE,focusShield:5,speedMin:CLASSES[p.classId].speed[0],speedMax:CLASSES[p.classId].speed[1]}[k])+')</small>':'')+'</strong></div>').join('');root.append(grid);
  const other=document.createElement('div');other.className='stats-grid';other.innerHTML=Object.entries(STAT_LABELS).map(([k,label])=>'<div><span>'+esc(label)+'（装備・才能・固有補正）</span><strong>'+ (p.mods[k]||0)+'</strong></div>').join('');root.append(other);
 }else if(buildTab==='gear'){
  const top=document.createElement('div');top.className='equipment-slots';
  for(const slot of ['weapon','armor','accessory1','accessory2']){
   const item=p.inventory.find(i=>i.id===p.equipment[slot]),card=document.createElement('div');card.className='equipment-slot';if(item)gearRarity(card,item.rarity);
   card.innerHTML='<span class="subtle">'+slotName(slot)+'</span><strong style="color:'+(item?RARITIES[item.rarity].color:'#8ea0b7')+'">'+esc(item?.name||'未装備')+'</strong>'+(item?'<small>'+esc(gearStats(item))+'</small>':'');
   if(item)makeButton(card,'外す',()=>act('unequip',{slot}),{disabled:!editable,cls:'ghost'});top.append(card);
  }root.append(top);
  const title=document.createElement('h3');title.className='section-small';title.textContent='装備所持品 '+p.inventory.length+'/'+MAX_BAG;root.append(title);
  const filterRow=document.createElement('div');filterRow.className='subtle';filterRow.textContent='空き枠への自動装備あり。分解で残響片・鍛晶と支払った精錬鍛晶を全額返却。装備中は分解不可。括弧内は精錬による増加値。崩しなどは3段階、会心などは2段階ごとに増加。装備表示は効果上限の適用前、実際の能力は全ステータスを確認。';root.append(filterRow);
  const filters=document.createElement('div');filters.className='gear-filters';for(const k of ['weapon','armor','accessory'])makeButton(filters,slotName(k)+' '+p.inventory.filter(i=>i.slot===k).length,()=>{gearFilter=k;renderBuild();},{cls:gearFilter===k?'primary':'ghost'});root.append(filters);
  const list=document.createElement('div');list.className='gear-list';
  for(const item of p.inventory.filter(i=>i.slot===gearFilter).sort((a,b)=>b.rarity-a.rarity||b.tier-a.tier||b.refine-a.refine)){
   const slots=item.slot==='accessory'?['accessory1','accessory2']:[item.slot],equipped=Object.values(p.equipment).includes(item.id),card=document.createElement('article');card.className='gear-card'+(equipped?' equipped':'');
   gearRarity(card,item.rarity);
   card.innerHTML='<div class="gear-heading"><strong>'+esc(item.name)+'</strong><span class="badge">'+esc(RARITIES[item.rarity].name)+' · '+esc(slotName(item.slot))+' · T'+item.tier+'</span></div><p>'+esc(gearStats(item))+'</p><div class="subtle">'+(item.affixes.length?'追加効果：'+esc(item.affixes.join(' / '))+' · ':'')+'精錬 '+item.refine+'/10'+(item.refinePaid?' · 返却鍛晶 '+item.refinePaid:'')+(equipped?' · 装備中':'')+'</div>';
   const controls=document.createElement('div');controls.className='gear-actions';
   for(const slot of slots){
    const old=p.inventory.find(i=>i.id===p.equipment[slot]);const label=p.equipment[slot]===item.id?'装備中':slotName(slot)+'に装備';
    if(old&&old.id!==item.id){const keys=[...new Set([...Object.keys(old.effective),...Object.keys(item.effective)])],diff=keys.map(k=>[(STAT_LABELS[k]||k),(item.effective[k]||0)-(old.effective[k]||0)]).filter(([,n])=>n!==0);const compare=document.createElement('small');compare.className='compare';compare.innerHTML=esc(slotName(slot))+'比 '+(diff.length?diff.map(([k,n])=>'<span class="'+(n>0?'stat-up':'stat-down')+'">'+esc(k)+' '+(n>0?'+':'')+n+'</span>').join(' / '):'差なし');card.append(compare);}
    makeButton(controls,label,()=>act('equip',{itemId:item.id,slot}),{cls:'primary',disabled:!editable||p.equipment[slot]===item.id});
   }
   if(item.nextEffective){const next=Object.entries(item.nextEffective).map(([k,v])=>[STAT_LABELS[k]||k,v-(item.effective[k]||0)]).filter(([,n])=>n>0),diff=document.createElement('div');diff.className='refine-preview';diff.innerHTML='<b>次の精錬 +'+(item.refine+1)+'</b> '+(next.length?next.map(([k,n])=>'<span class="stat-up">'+esc(k)+' (+'+n+')</span>').join(' / '):'この段階は変化なし（離散効果は2〜3段階ごと）');card.append(diff);}
   makeButton(controls,item.refine>=10?'精錬最大':'精錬 '+R.refineCost(item.refine)+'鍛晶',()=>act('refineItem',{itemId:item.id}),{cls:'primary',disabled:!editable||item.refine>=10||p.ore<R.refineCost(item.refine)});
   makeButton(controls,'分解 +'+item.salvage+'片 / 鍛晶+'+item.salvageOre,()=>act('salvage',{itemId:item.id}),{cls:'ghost',disabled:!editable||equipped});card.append(controls);list.append(card);
  }root.append(list);
  if(!p.inventory.some(i=>i.slot===gearFilter)){const empty=document.createElement('p');empty.className='subtle';empty.textContent='この部位の装備はまだありません。';root.append(empty);}
 }else if(buildTab==='talent'){
  const xp=document.createElement('div');xp.className='talent-xp';xp.innerHTML='<div class="meter-label"><span>Lv'+p.level+(p.level===MAX_LEVEL?'（最大）':' → '+(p.level+1))+'</span><strong>'+p.xp+' / '+p.xpNeed+' EXP</strong></div>'+meter(p.xp,p.xpNeed,'xp')+'<p>未使用才能ポイント：<b>'+p.talentPoints+'</b></p>';root.append(xp);makeButton(xp,'全才能を振り直す（無料）',()=>act('resetTalents',{}),{disabled:!editable||!Object.values(p.talents).some(v=>v>0),cls:'ghost'});
  const grid=document.createElement('div');grid.className='build-grid';
  for(const [k,t] of Object.entries(TALENTS)){const n=p.talents[k]||0,card=document.createElement('article');card.className='gear-card';card.innerHTML='<div class="gear-heading"><strong>'+esc(t.name)+'</strong><span class="badge">'+n+'/'+MAX_TALENT+'</span></div><p>'+esc(t.description)+'</p>'+meter(n,MAX_TALENT,'xp');makeButton(card,'ポイントを振る',()=>act('talent',{key:k}),{cls:'primary',disabled:!editable||!p.talentPoints||n>=MAX_TALENT});makeButton(card,'1ポイント返却',()=>act('refundTalent',{key:k}),{disabled:!editable||!n,cls:'ghost'});grid.append(card);}root.append(grid);
 }else if(buildTab==='skills'){
  const intro=document.createElement('p');intro.innerHTML='固有パッシブ：<b>'+esc(CLASSES[p.classId].passive)+'</b>'+(p.resource?'<br>'+esc(p.resource.name)+'：'+esc(p.resource.description):'')+'<br>基本技・奥義は固定枠。職業技・習得技は5枠。技晶で強化し、支払った分はランクを下げると返却。';root.append(intro);
  const equipped=p.loadout.filter(k=>p.knownSkills.includes(k)&&!R.fixed(k)),fixed=[...new Set([...COMMON,CLASSES[p.classId].ultimate])],unequipped=p.knownSkills.filter(k=>!R.fixed(k)&&!equipped.includes(k));
  const loadout=document.createElement('section');loadout.className='skill-loadout-summary';
  loadout.innerHTML='<div class="loadout-heading"><h3>現在のスキルセット</h3><b class="badge good">'+equipped.length+' / '+MAX_LOADOUT+' 装着中</b></div><div class="loadout-slots">'+Array.from({length:MAX_LOADOUT},(_,i)=>{const k=equipped[i],sk=SKILLS[k];return sk?'<div class="loadout-slot filled"><small>枠 '+(i+1)+' · 装着中</small><strong>'+esc(sk.name)+'</strong><span>R'+rank(k)+' · E '+sk.cost+resourceCostText(sk,' · ')+' · CD '+sk.cd+'T</span></div>':'<div class="loadout-slot empty"><small>枠 '+(i+1)+'</small><strong>空き枠</strong><span>新しい技を装着可能</span></div>';}).join('')+'</div>';
  root.append(loadout);
  const filter=document.createElement('div');filter.className='skill-filter';
  for(const [id,label] of [['all','すべて'],['equipped','装着中 '+equipped.length],['unequipped','未装着 '+unequipped.length],['fixed','基本技・奥義']])makeButton(filter,label,()=>{skillFilter=id;renderBuild();},{cls:skillFilter===id?'primary':'ghost'});root.append(filter);
  function skillCard(k){
   const sk=SKILLS[k],learned=!!sk.learnable,locked=sk.ultimate&&p.level<4,cost=R.trainCost(rank(k)),card=document.createElement('article'),active=equipped.includes(k),slot=equipped.indexOf(k)+1;
   card.className='gear-card skill-set-card'+(active?' skill-equipped':R.fixed(k)?' skill-fixed':' skill-unequipped')+(sk.ultimate?' ultimate-skill':'');
   card.innerHTML='<div class="gear-heading"><strong>'+esc(sk.name)+'</strong><span class="badge '+(sk.ultimate?'rare':'')+'">'+(locked?'Lv4解放':sk.ultimate?'奥義':learned?'習得':COMMON.includes(k)?'共通':'固有')+' · R'+rank(k)+'</span></div>'+(active?'<div class="skill-membership equipped-label">装着中 · スキル枠 '+slot+'</div>':R.fixed(k)?'<div class="skill-membership fixed-label">'+(locked?'Lv4で自動解放':'固定枠 · 枠消費なし')+'</div>':'<div class="skill-membership unequipped-label">未装着'+(equipped.length>=MAX_LOADOUT?' · 空き枠なし':'')+'</div>')+'<p>'+esc(sk.description)+'</p>'+previewHtml(k)+'<div class="subtle">E '+sk.cost+resourceCostText(sk,' · ')+' · CD '+sk.cd+'T'+(sk.priority?' · '+priorityText(sk.priority)+'発動':'')+' · '+skillTypes(sk)+'</div>';
   const controls=document.createElement('div');controls.className='gear-actions';
   if(!R.fixed(k))makeButton(controls,p.loadout.includes(k)?'スキル枠から外す':'スキル枠に装着',()=>act('loadout',{key:k}),{cls:p.loadout.includes(k)?'ghost':'primary',disabled:!editable||locked||(!p.loadout.includes(k)&&p.loadout.length>=MAX_LOADOUT)});
   else{const fixed=document.createElement('span');fixed.className='badge good';fixed.textContent=sk.ultimate?'奥義固定枠':'基本固定枠';controls.append(fixed);}
   if(!COMMON.includes(k)){
    const next=s.nextPreviews?.[k];if(next&&rank(k)<SKILL_RANK_MAX){const preview=document.createElement('details');preview.className='rank-preview';preview.setAttribute?.('data-detail-key',detailKey('rank',k));preview.innerHTML='<summary>次のランク R'+(rank(k)+1)+' のプレビュー</summary>'+effectGroupsHtml(next,(v,i)=>{const old=s.skillPreviews[k]?.[i]?.metrics||{};const delta=Object.entries(v.metrics||{}).filter(([key,n])=>Number.isFinite(n)&&Number.isFinite(old[key])&&n>old[key]).map(([key,n])=>({damage:'ダメージ',crit:'会心',break:'崩し',shield:'盾',heal:'回復',hot:'持続回復',duration:'持続T',tier:'Tier',energy:'E',intercept:'肩代わり%',cooldown:'CD短縮',strip:'障壁解除',directResist:'直接軽減%',bonus:'与ダメ%',pierce:'貫通%',ammo:'弾薬',echo:'反響'}[key]||key)+' +'+(n-old[key]));return delta;})+(Object.hasOwn(s.skillMilestones||{},k)?'<p class="rank-milestone">'+(s.skillMilestones[k]?'次の実効果増加は R'+s.skillMilestones[k].rank+'（ここから計 '+s.skillMilestones[k].cost+'技晶）':'最大ランクまで効果値の変化なし')+'</p>':'');card.append(preview);}
    makeButton(controls,rank(k)>=SKILL_RANK_MAX?'最大ランク':'強化 '+cost+'技晶',()=>act('train',{key:k}),{disabled:!editable||locked||rank(k)>=SKILL_RANK_MAX||p.insight<cost,cls:'primary'});
    makeButton(controls,'ランクを下げる（+'+(p.skillSpend?.[k]?.[rank(k)]||0)+'技晶）',()=>act('untrain',{key:k}),{disabled:!editable||locked||rank(k)<=1,cls:'ghost'});
   }card.append(controls);return card;
  }
  for(const [id,title,keys] of [['equipped','装着中のスキル',equipped],['unequipped','未装着のスキル',unequipped],['fixed','基本技・奥義（固定枠）',fixed]]){
   if(skillFilter!=='all'&&skillFilter!==id)continue;
   const section=document.createElement('section');section.className='skill-set-section '+id+'-section';section.innerHTML='<h3>'+title+' <span>'+keys.length+'種</span></h3>';
   if(keys.length){const grid=document.createElement('div');grid.className='gear-list';for(const k of keys)grid.append(skillCard(k));section.append(grid);}else{const empty=document.createElement('p');empty.className='subtle';empty.textContent=id==='equipped'?'未装着のスキルから選んで装着できます。':'該当するスキルはありません。';section.append(empty);}root.append(section);
  }
 }else if(buildTab==='supply'){
  const used=p.supplyFloor===s.floor?p.supplyUsed:0,left=Math.max(0,R.SUPPLY_LIMIT-used),panel=document.createElement('section');panel.className='gear-card supply-card';panel.innerHTML='<h3>遠征隊の補給</h3><p>残響片 '+p.shards+' / この階層の交換残り '+left+' / '+R.SUPPLY_LIMIT+'回</p><p class="subtle">戦闘外なら商人がいなくても利用できます。鍛晶と技晶の交換回数は共通です。</p>';
  for(const [key,label] of [['ore','鍛晶'],['insight','技晶']])makeButton(panel,'残響片 '+R.SUPPLY_COST+' → '+label+' '+R.SUPPLY_AMOUNT,()=>act('exchange',{key}),{cls:'primary',disabled:!editable||!left||p.shards<R.SUPPLY_COST||p.hp<=0});
  root.append(panel);
 }else{
  const list=document.createElement('div');list.className='build-grid';
  for(const k of p.relics){const o=RELICS[k],card=document.createElement('article');card.className='gear-card';card.innerHTML='<div class="gear-heading"><strong>'+esc(o.name)+'</strong><span class="badge rare">'+esc(RARITIES.find(x=>x.id===o.rarity)?.name||o.rarity)+' · R'+R.relicRank(p,k)+'/3</span></div><p>'+esc(R.relicText(p,k))+'</p>'+ (R.relicRank(p,k)<3?'<p class="subtle">次 R'+(R.relicRank(p,k)+1)+'：'+esc(R.relicText({...p,relicRanks:{...p.relicRanks,[k]:R.relicRank(p,k)+1}},k))+'</p>':'<p class="subtle">最大ランク</p>');list.append(card);}root.append(list);
  if(!p.relics.length){const empty=document.createElement('p');empty.className='subtle';empty.textContent='まだ遺物を所持していません。';root.append(empty);}
 }
}
function renderActivity(){
 const s=state,log=$('log'),chat=$('chat'),list=logTab==='battle'?s.battleLog:s.log;
 $('log-battle').className=logTab==='battle'?'primary':'ghost';$('log-explore').className=logTab==='explore'?'primary':'ghost';
 $('log-battle').onclick=()=>{logTab='battle';renderActivity();};$('log-explore').onclick=()=>{logTab='explore';renderActivity();};
 const old=log.scrollTop||0;log.innerHTML=list.length?list.map(x=>'<div class="log-entry '+esc(x.kind)+'"><small>層'+x.floor+(x.channel==='battle'?' / T'+x.turn:'')+'</small> '+esc(x.text)+'</div>').join(''):'<span class="subtle">記録なし</span>';log.scrollTop=old;
 const oldScroll=chat.scrollHeight-chat.scrollTop-chat.clientHeight;
 chat.innerHTML=s.chat.length?s.chat.map(x=>'<div class="chat-message"><b>'+esc(x.name)+'</b><span>'+esc(x.message)+'</span></div>').join(''):'<span class="subtle">仲間に作戦を伝えよう。</span>';
 if(oldScroll<40)chat.scrollTop=chat.scrollHeight;renderChatDock();
}
function render(){
 $('entry').hidden=true;$('game').hidden=false;$('game').className='phase-'+state.phase;syncTurnCue();renderTop();renderMap();renderParty();
 switch(state.phase){case 'lobby':preserveView($('stage'),roomScope()+':lobby',renderLobby);break;case 'combat':case 'resolving':renderCombat();break;case 'result':preserveView($('stage'),roomScope()+':result',renderResult);break;default:preserveView($('stage'),roomScope()+':'+state.phase+':'+state.seq,renderChoices);}
 renderActivity();if($('build-dialog')?.open)renderBuild();if($('disband-dialog')?.open)renderDisband();
}
try{const saved=JSON.parse(sessionStorage.getItem('abyssward.session')||'null');if(saved?.room&&saved?.token){identity=saved;status('再接続中');api('state');}}catch{}
let lastPoll=0;setInterval(()=>{if(identity&&!inFlight&&Date.now()-lastPoll>=(state?.phase==='resolving'?300:900)){if(state?.phase==='lobby'&&document.activeElement?.tagName==='SELECT')return;lastPoll=Date.now();api('state');}},300);
setInterval(renderClock,250);
