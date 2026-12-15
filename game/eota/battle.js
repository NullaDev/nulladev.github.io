import { $,h,state as s,actions,app,header,call,go,run,toast,modal,close,button,select,command,card,tile,art,prof,deckSelect,validate,cache,store,read,heading,chooseFile,download } from './app.js';
import { inspection, face } from './inspection.js';
import { battleDisplay, canExpand, isExpanded, toggleFullscreen } from './display.js';
import { icon } from './icons.js';
import { bindHistory, historyButton, preserveHistory, updateHistory } from './history.js';

let snap, selected, mulligan=new Set(), polling, auto, position, replayCount, lastFrame, mode, lastSettings, speed=1;
const names=['玩家一','玩家二'];
const events={EntityEntered:'进场',EntityDied:'阵亡',SpellResolved:'法术生效',EntityMoved:'移动',HeroHealthChanged:'英雄生命变化',EntityDamaged:'受到伤害',TurnStarted:'新回合',EntityHealed:'治疗',CardDrawn:'抽牌',CardBurned:'爆牌',EntityTransformed:'变形',CardGenerated:'生成卡牌',EntityBanished:'移除',CombatDeclared:'交战'};
const why={InsufficientCost:'费用不足',InvalidLane:'目标路线不可用',PlayerAlreadySubmitted:'你已确认本回合',CardAlreadyPlanned:'这张卡已加入计划'};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const my=v=>v.private?.playerId??0;
const enemy=v=>1-my(v);
const waiting=v=>v.private && v.players[my(v)].submitted;
const local=()=>mode==='ai'||mode==='hotseat';
const phase=v=>v.stage==='Mulligan'?'换牌阶段':v.stage==='Planning'?'规划阶段':'正在结算';
function setup(ai){
    if(!s.deckList.length)throw Error('请先在牌组工坊创建一套可用牌组。');
    const opponent=Math.max(0,s.deckList.findIndex(d=>d.profession!==s.deckList[0]?.profession));
    modal(ai?'人机对战':'本机双人',`<div class="stack">
        <label>${ai?'你的牌组':'玩家一'}${deckSelect('one',0)}</label>
        <label>${ai?'对手牌组':'玩家二'}${deckSelect('two',opponent)}</label>
        ${ai?`<label>AI 难度${select('difficulty',[['Easy','简单'],['Normal','普通'],['Hard','困难']],'Normal')}</label>`:'<p>每次提交后请把设备交给另一位玩家，确认身份后才会显示手牌。</p>'}
        <p class="summary">${h(s.protocol.summary)}</p>
        <div class="actions end">${button('protocol','对战协议')}${button('begin','开始对战',ai?'ai':'hotseat','primary')}</div></div>`);
}
async function start(settings){
    await validate(settings.one);await validate(settings.two);
    const seed=crypto.getRandomValues(new Uint32Array(1))[0];
    const result=await call('start',{...settings,seed,protocol:s.protocol.json});
    lastSettings=settings;
    begin(result,settings.ai?'ai':'hotseat');
}
function begin(result,type){
    $('.battle-log')?.remove();
    mode=type; close();selected=null;mulligan.clear();
    s.mode=({ai:'人机对战',hotseat:'本机双人',online:'联机对战',spectate:'观战',replay:'对局回放'})[mode];
    battleDisplay(true);header();window.scrollTo(0,0);
    snap=result;lastFrame=null;
    if(mode==='hotseat')handoff();else board(result.view);
    clearInterval(polling);
    if(['online','spectate','ai'].includes(type)){
        polling=setInterval(()=>{
            if(s.busy||snap.view.status!=='Active')return;
            if($('#deadline'))$('#deadline').textContent=remaining();
            run(async()=>{
                const next=await call('poll');
                if(next.matchRevision!==snap.matchRevision||next.connection!==snap.connection||next.connectionGeneration!==snap.connectionGeneration||
                    next.timer?.deadlineUnixMilliseconds!==snap.timer?.deadlineUnixMilliseconds||next.frames.length)await receive(next);
            });
        },350);
    }
}
function handoff(){
    previewCards.clear();displayed=null;
    app(`<section class="loading handoff"><img src="./crest.svg" width="66" alt=""><small>本机双人 · 交接</small><h1>请交给${names[my(snap.view)]}</h1>
        <p>对手的计划已经隐藏</p>${button('take','我是'+names[my(snap.view)]+'，继续对局','','primary')}</section>`);
}
function remaining(){
    return snap.timer?Math.max(0,Math.ceil((Number(snap.timer.deadlineUnixMilliseconds)-Date.now())/1000))+' 秒':'';
}
function eventText(frame) {
    const lines=frame?.events?.filter(e=>events[e.kind]).map(e=>{
        const value=e.previousValue!=null && e.currentValue!=null?` ${e.previousValue} → ${e.currentValue}`:'';
        return (e.laneId!=null?`${e.laneId+1} 路 · `:'')+(e.card?card(e.card.prototypeId).name+' ':'')+events[e.kind]+value;
    })??[];
    return [...new Set(lines)].slice(0,3).join('　');
}
async function receive(next){
    const prev=snap.view;
    if(prev.turn!==next.view.turn||prev.stage!==next.view.stage){selected=null;mulligan.clear()}
    snap=next;
    const frames=next.frames.filter(f=>eventText(f));
    if(frames.length) {
        lastFrame=frames.at(-1);
        if(!speed) {board(next.view);await updateHistory();return}
        for(const f of frames.slice(-9)){board(f.view,f,true);await delay(215/speed)}
    }
    board(next.view,lastFrame);
    if(next.frames.length)await updateHistory();
}
let displayed, focusKey, pinnedKey;
const previewCards = new Map();

function previewKey(kind, id, instance, entity) {
    const key = kind + ':' + id;
    previewCards.set(key, {instance,entity});
    return `data-peek="${h(key)}"`;
}
function preview(key) {
    const item=previewCards.get(key), panel=$('#preview');
    if(!item || !panel || focusKey===key) return;
    focusKey=key;
    panel.innerHTML=inspection(face(item.instance),item.instance,item.entity);
    panel.scrollTop=0;
}
function enlarge(key) {
    const item=previewCards.get(key);
    if (!item) return;
    const c=face(item.instance);
    modal('卡牌详情',`<div class="inspection expanded">${inspection(c,item.instance,item.entity)}</div>`);
}

function player(v,id) {
    const p=v.players[id], own=id===v.private?.playerId;
    const title=mode==='ai'&&id===1?'AI':mode==='online'?(own?'你':'对手'):names[id];
    const label=title+' · '+prof(p.profession);
    const crest=s.catalog.professions.find(pr=>pr.id===p.profession)?.crest;
    const ratio=Math.max(0,Math.min(100,p.heroHealth/p.heroMaximumHealth*100));
    const mods=[p.mechanicalAttackBonus>0?'攻击+'+p.mechanicalAttackBonus:'',p.mechanicalHealthBonus>0?'生命+'+p.mechanicalHealthBonus:''].filter(Boolean);
    return `<button class="player" ${command('discard',id)} aria-label="${h(label)}，查看状态与弃牌">
        <span class="portrait">${h(crest)}</span>
        <span class="hero-name">${h(label)}<span class="health"><i style="width:${ratio}%"></i></span></span>
        <b class="hp">♥ ${p.heroHealth}</b>
        ${own?'':`<span class="energy">◆ ${p.maxCost}</span>`}
        <span class="piles">手牌 ${p.handCount}　牌库 ${p.deckCount}　弃牌 ${p.discard.length}</span>
        ${mods.length?`<span class="bonuses">机械${mods.join(' ')}</span>`:''}
        ${p.submitted?'<span class="ready">已确认</span>':''}</button>`;
}
function lane(v,l,canAim) {
    const own=my(v), id=l.laneId;
    const allowed=canAim && v.private.planOptions.some(o=>o.cardInstanceId===selected && o.laneId===id && o.allowed);
    function half(seat) {
        const side=seat===0?l.playerOne:l.playerTwo;
        const pieces=v.entities.filter(e=>e.controllerId===seat&&e.laneId===id);
        const plans=seat===v.private?.playerId?v.private.planning.filter(p=>p.laneId===id):[];
        function slot(kind) {
            const plan=plans.find(p=>p.card.cardKind===kind);
            const entity=pieces.find(e=>e.card.cardKind===kind);
            const instance=plan?.card??entity?.card;
            const field=kind==='Field', type=field?'field':'minion';
            if(!instance) return `<div class="slot ${type}" aria-hidden="true"></div>`;
            const c=face(instance);
            const key=plan?'plan:'+plan.planCommandId:'unit:'+entity.entityId;
            previewCards.set(key,{instance,entity:plan?null:entity});
            const stats=field ? '耐久 '+((plan?c.durability:entity.fieldEnergy)??'∞') :
                (plan?c.attack:entity.attack)+' / '+(plan?c.health:entity.currentHealth);
            return `<button class="unit ${type} ${plan?'pending':''}" data-peek="${h(key)}" ${command('viewCard',key)}
                aria-label="${h(c.name+'，'+stats+(plan?'，已规划':''))}">
                <img src="${art(c)}" alt=""><span>${h(c.name)}</span><b>${h(stats)}</b></button>`;
        }
        const spells=plans.filter(p=>p.card.cardKind==='Spell').length;
        return `<div class="half">
            ${slot('Field')}${slot('Minion')}
            ${side.etherActivation>0?`<small class="ether" aria-label="以太 ${side.etherActivation}">◆${side.etherActivation}</small>`:''}
            ${spells?`<small class="spell-count">${icon('cards')}${spells}</small>`:''}
        </div>`;
    }
    const label=`${id+1} 路${l.frozen?' ❄':''}${l.locked?' 锁':''}`;
    return `<div class="lane ${allowed?'target':''} ${l.frozen?'frozen':''}" ${allowed?command('place',id):''}>
        ${half(1-own)}
        ${allowed?`<button class="lane-no place" ${command('place',id)}>部署 · ${label}</button>`:`<div class="lane-no">${label}</div>`}
        ${half(own)}</div>`;
}
function board(v,frame=null,anim=false) {
    const priv=v.private, done=v.status!=='Active', replay=mode==='replay', mull=v.stage==='Mulligan';
    const editable=!replay&&!done&&!anim&&priv&&!waiting(v)&&['Mulligan','Planning'].includes(v.stage);
    const current=priv?.hand.find(c=>c.cardInstanceId===selected);
    const c=current?face(current):null;
    const canAim=editable&&!mull&&!!c;
    const previous=displayed?.turn===v.turn && displayed?.stage===v.stage && !anim;
    const offsets=['.lanes','.hand','.plans'].map(sel=>previous?$(sel)?.scrollLeft??0:0);
    displayed=v;
    previewCards.clear();
    focusKey=null;
    const hand=priv?.hand.map(x=>{
        const id=x.cardInstanceId;
        const active=mull?mulligan.has(id):selected===id;
        const used=priv.planning.some(p=>p.card.cardInstanceId===id);
        const valid=mull||priv.planOptions.some(o=>o.allowed && o.cardInstanceId===id);
        const attrs=command(editable?'hand':'viewCard',editable?id:'hand:'+id)+' '+previewKey('hand',id,x)+' aria-pressed="'+active+'"';
        return tile(face(x),attrs,[active?'chosen':'',used?'used':'',valid?'':'dim',mull&&active?'swap':''].join(' '));
    }).join('')||'';
    const message=eventText(frame);
    const hint=anim?(message||'同步结算中…'):done?'对局结束':waiting(v)?'已确认，等待对方…':mull?'点选换牌，长按或右键查看卡效。':
        c?c.name+(c.global?' · 确认施放全局法术':' · 选择高亮路线'):'选择手牌，再点亮起的路号。';
    const winner=v.outcome==='PlayerOneWon'?0:1;
    const outcome=v.status==='Failed'?'规则结算失败':v.outcome==='Draw'?'平局':
        mode==='online'?(winner===my(v)?'你获胜了':'对手获胜'):
        mode==='ai'?(winner===0?'你获胜了':'AI 获胜'):names[winner]+'获胜';
    const plans=priv?.planning.map(p=>{
        const key='plan:'+p.planCommandId;
        const label=card(p.card.prototypeId).name+' · '+(p.laneId==null?'全局':(p.laneId+1)+' 路');
        return `<button class="plan" ${previewKey('plan',p.planCommandId,p.card)} ${editable?command('cancel',p.planCommandId):command('viewCard',key)}
            aria-label="${editable?'撤销 ':''}${h(label)}">${h(label)}${editable?' ×':''}</button>`;
    }).join('')??'';
    const commit=editable?button('commit',mull?(mulligan.size?'换掉 '+mulligan.size+' 张':'保留起手'):'确认回合','','primary'):'';
    const expand=canExpand?`<button class="plain expand" ${command('expand')} title="${isExpanded()?'退出全屏':'全屏'}" aria-label="${isExpanded()?'退出全屏':'全屏'}" aria-pressed="${isExpanded()}">${icon('expand')}</button>`:'';
    const restoreHistory=preserveHistory();
    app(`<section class="arena">
        <aside class="reader">
            <div class="reader-head"><span>${icon('cards')}卡牌详情</span>${button('zoom',icon('expand')+'放大','','plain')}</div>
            <div id="preview" class="inspection" tabindex="0"></div>
        </aside>
        <div class="bar top">
            <div class="bar-start">${button('menu',icon('settings')+'菜单','','plain')}${historyButton()}<span class="mode-title">${h(s.mode)}</span></div>
            ${player(v,enemy(v))}
            <div class="bar-end">
            ${snap.connection&&snap.connection!=='Connected'?button('reconnect','重新连接'):''}
            ${!replay?button('speed',speed?'动画 '+speed+'×':'跳过动画','','plain'):''}${expand}</div>
        </div>
        <div class="lanes" style="--count:${v.lanes.length}">${v.lanes.map(l=>lane(v,l,canAim)).join('')}</div>
        <div class="bar bottom">
            <div class="bar-start turn"><strong>第 ${v.turn} 回合</strong><span>${done?'已结束':phase(v)}</span><b id="deadline">${remaining()}</b></div>
            ${player(v,my(v))}
            <div class="bar-end">${priv?`<b class="energy">◆ ${priv.availableCost}/${v.players[my(v)].maxCost} 费</b>`:''}${commit}</div>
        </div>
        <div class="orders">
        ${replay?replayControls():done&&!anim?`<div class="actions result"><h2>${outcome}</h2>${local()?button('again','再来一局','','primary'):''}${button('leave','返回大厅')}</div>`:
        priv?`${plans?`<div class="plans">${plans}</div>`:''}
            ${!plans||canAim||anim?`<span class="hint">${h(hint)}</span>`:''}
            ${canAim&&c.global?button('place','施放全局法术','global','primary'):''}
            ${canAim?button('unselect','取消选牌','','plain'):''}`:
            '<span>观战席 · 仅展示公开信息</span>'}
        </div>
        ${hand&&!done&&!replay?`<div class="hand">${hand}</div>`:''}
        ${message&&!anim?`<div class="event">${h(message)}</div>`:''}
    </section>`);
    restoreHistory();
    pinnedKey=current?'hand:'+selected:previewCards.keys().next().value;
    if (pinnedKey) preview(pinnedKey);
    else {
        $('[data-cmd="zoom"]').hidden=true;
        $('#preview').innerHTML='<div class="no-card"><img src="./crest.svg" alt=""><p>选择场上的牌查看效果</p></div>';
    }
    ['.lanes','.hand','.plans'].forEach((sel,i)=>{const row=$(sel);if(row)row.scrollLeft=offsets[i]});
    const seek=$('#seek');if(seek) seek.onchange=()=>run(()=>showFrame(+seek.value));
}
async function submit(payload){
    const result=await call('submit',payload);
    selected=null;
    if(payload.kind.startsWith('submit')){
        mulligan.clear();
        if(mode==='hotseat'&&result.view.status==='Active'){
            snap=await call('switch');handoff();return;
        }
    }
    await receive(result);
}
function replays(){
    const files=read('replays',[]);
    app(heading('对局回放','REPLAYS',button('importReplay','导入回放','','primary'))+
        `<p>本机双人和人机对局可保存完整回放。播放时会使用当前卡池重新验证结算。</p>
        <section class="stack">${files.map(f=>`<div class="row"><strong>${h(f.name)}</strong><div class="actions">${button('watch','观看',f.id)}${button('exportReplay','导出',f.id)}${button('removeReplay','删除',f.id)}</div></div>`).join('')||'<div class="empty">暂无回放。对战时点击「保存回放」即可记录。</div>'}</section>`);
}
async function play(text){
    const info=await call('replay',text);
    position=0;replayCount=info.count;
    const first=await call('frame',0);begin(first,'replay');
}
function replayControls(){
    return `<div class="replay actions">${button('step','上一帧',-1)}${button('autoplay',auto?'暂停':'播放','','primary')}${button('step','下一帧',1)}
        <input type="range" min="0" max="${replayCount-1}" id="seek" value="${position}"><span>${position+1} / ${replayCount}</span></div>`;
}
async function showFrame(i){
    const rewind=i<position;
    position=Math.min(replayCount-1,Math.max(0,i));
    if(position===replayCount-1)stopPlay();
    const info=await call('frame',position);
    snap=info;board(info.view,info);await updateHistory(rewind);
}
function stopPlay(){clearInterval(auto);auto=null}
async function leave(){
    clearInterval(polling); stopPlay(); close(); await call('close');previewCards.clear();displayed=null;battleDisplay(false);s.mode=null;mode=null;s.links=null;go('home');
}
function bindInspection(){
    const area=$('#app');
    const item=e=>e.target.closest('[data-peek]');
    area.addEventListener('pointerover',e=>{
        if(e.pointerType==='mouse'&&item(e))preview(item(e).dataset.peek);
    });
    area.addEventListener('pointerout',e=>{
        if(e.pointerType==='mouse'&&item(e)&&!item(e).contains(e.relatedTarget))preview(pinnedKey);
    });
    area.addEventListener('focusin',e=>{if(item(e))preview(item(e).dataset.peek)});
    area.addEventListener('focusout',e=>{if(item(e))preview(pinnedKey)});
    area.addEventListener('contextmenu',e=>{
        if(!item(e))return;
        e.preventDefault();
        if(!press)enlarge(item(e).dataset.peek);
    });
    // Long press reads a card without selecting, redrawing or cancelling it.
    let press, suppress;
    function clear(){
        clearTimeout(press?.timer);
        press=null;
    }
    area.addEventListener('pointerdown',e=>{
        clear();suppress=null;
        const el=item(e);
        if(!el || e.pointerType==='mouse' || !e.isPrimary)return;
        press={x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
            if(!el.isConnected || $('#dialog').open)return;
            suppress=el;
            enlarge(el.dataset.peek);
        },420)};
    });
    area.addEventListener('pointermove',e=>{
        if(press && Math.hypot(e.clientX-press.x,e.clientY-press.y)>9)clear();
    });
    for(const name of ['pointerup','pointercancel'])document.addEventListener(name,clear,true);
    area.addEventListener('click',e=>{
        if(suppress&&suppress===item(e)){
            e.preventDefault();e.stopPropagation();suppress=null;
        }
    },true);
    document.addEventListener('keydown',e=>{
        if(!$('.arena') || $('#dialog').open || e.repeat || s.busy)return;
        if(e.key==='Escape'&&$('.battle-log')){actions.history();return}
        if(e.key==='Escape'&&selected!=null&&snap.view.stage==='Planning')actions.unselect();
        if(e.key==='i'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)enlarge(focusKey);
    });
}
function menu(){
    modal('对局菜单',`<div class="stack">
        <p>点「记录」可展开或收起对战记录。点选手牌，再点高亮的路号部署。点场上的牌可查看详情。长按、右键或按 I 放大当前卡牌，查看时不会出牌。</p>
        ${mode==='online'&&s.links?button('invites','邀请'):''}
        ${local()?button('save','保存回放'):''}
        ${button('exit','退出对局','','ghost')}</div>`);
}
export function arena(){
    bindInspection();
    bindHistory();
    Object.assign(actions,{
        cpu:()=>setup(true),hotseat:()=>setup(false),
        begin:type=>start({one:s.deckList[$('#one').value],two:s.deckList[$('#two').value],ai:type==='ai'?$('#difficulty').value:null}),
        async quick(){
            const one=s.deckList[0];
            if(!one)throw Error('当前卡池没有可用牌组，请前往牌组工坊。');
            return start({one,two:s.deckList.find(d=>d.profession!==one.profession)??one,ai:'Normal'});
        },
        take:()=>board(snap.view),again:()=>start(lastSettings),
        exit:()=>modal('退出对局',`<p>${local()?'未保存的本机对局将会丢失。':'确定返回大厅吗？'}</p><div class="actions end">${button('close','取消')}${button('leave','退出','','primary')}</div>`),
        leave, hand(id){
            const v=snap.view,x=v.private.hand.find(c=>c.cardInstanceId===id);
            if(!x)return;
            if(waiting(v))return enlarge('hand:'+id);
            if(v.stage==='Mulligan'){
                if(mulligan.has(id))mulligan.delete(id);else mulligan.add(id);
                selected=id;
            }else {
                const opts=v.private.planOptions.filter(o=>o.cardInstanceId===id);
                if(!opts.some(o=>o.allowed)){toast(why[opts[0]?.reason]||'当前无法打出这张牌。');return enlarge('hand:'+id)}
                selected=selected===id?null:id;
            }
            board(v,lastFrame);
        },
        place(lane){
            const x=snap.view.private.hand.find(c=>c.cardInstanceId===selected);
            if(!x||waiting(snap.view)||snap.view.stage!=='Planning')return toast('请在规划阶段选择一张可用的手牌。');
            return submit({kind:x.cardKind==='Spell'?'planSpell':'planCard',cardInstanceId:selected,laneId:lane==='global'?null:+lane});
        },
        cancel:id=>waiting(snap.view)?null:submit({kind:'cancelPlan',planCommandId:id}),
        commit:()=>submit(snap.view.stage==='Mulligan'?{kind:'submitMulligan',replacedCards:[...mulligan]}:{kind:'submitTurn'}),
        menu, expand:toggleFullscreen, viewCard:enlarge, zoom:()=>enlarge(focusKey),
        unselect(){selected=null;board(snap.view,lastFrame)},
        discard(id){
            const p=displayed.players[id];
            const buffs=[p.mechanicalAttackBonus>0?'攻击力+'+p.mechanicalAttackBonus:'',p.mechanicalHealthBonus>0?'生命+'+p.mechanicalHealthBonus:''].filter(Boolean);
            modal(prof(p.profession)+' · 弃牌堆',`<p>生命 ${p.heroHealth}/${p.heroMaximumHealth}　费用上限 ${p.maxCost}　手牌 ${p.handCount}　牌库 ${p.deckCount}　弃牌 ${p.discard.length}</p>
                ${buffs.length?`<p>从手牌部署的机械获得${h(buffs.join('、'))}</p>`:''}
                <div class="grid">${p.discard.map(x=>tile(face(x))).join('')||'暂无弃牌'}</div>`,true);
        },
        speed(){speed=speed===1?2:speed===2?0:1;board(snap.view,lastFrame)},
        async save(){
            const raw=await call('save'),id=Date.now().toString();close();
            await cache('replay:'+id,raw);
            store('replays',[{id,name:s.mode+' · 第 '+snap.view.turn+' 回合 · '+new Date().toLocaleString()},...read('replays',[])]);
            toast('已保存到对局回放');
        },
        replays,watch:async id=>play(await cache('replay:'+id)),importReplay:()=>chooseFile(play),
        exportReplay:async id=>download('EOTA-'+id+'.json',await cache('replay:'+id)),
        async removeReplay(id){
            if(!confirm('删除这份本地回放？'))return;
            await cache('replay:'+id,null);store('replays',read('replays',[]).filter(r=>r.id!==id));replays();
        },
        step:i=>showFrame(position+Number(i)),
        autoplay(){
            if(auto)stopPlay();else {
                if(position===replayCount-1)position=0;
                auto=setInterval(()=>run(()=>showFrame(position+1)),550);
            }
            return showFrame(position);
        },
        async reconnect(){await call('reconnect');await receive(await call('poll'))}
    });
}
export async function joinBattle(){
    const result=await call('connect');
    begin(result,result.view.private?'online':'spectate');
}
