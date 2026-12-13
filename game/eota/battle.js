import { $,h,state as s,actions,app,header,call,go,run,toast,modal,close,button,select,command,card,tile,art,prof,deckSelect,validate,cache,store,read,heading,chooseFile,download } from './app.js';
import { icon } from './icons.js';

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
    mode=type; close();selected=null;mulligan.clear();
    s.mode=({ai:'人机对战',hotseat:'本机双人',online:'联机对战',spectate:'观战',replay:'对局回放'})[mode];
    header();window.scrollTo(0,0);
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
    app(`<section class="loading"><img src="./crest.svg" width="66" alt=""><small>本机双人 · 交接</small><h1>请交给${names[my(snap.view)]}</h1>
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
        if(!speed) {board(next.view);return}
        for(const f of frames.slice(-9)){board(f.view,f,true);await delay(215/speed)}
    }
    board(next.view,lastFrame);
}
function player(v,id,side) {
    const p=v.players[id], own=id===v.private?.playerId;
    const title=mode==='ai'&&id===1?'AI':mode==='online'?(own?'你':'对手'):names[id];
    return `<div class="player ${side}"><span class="portrait">${h(s.catalog.professions.find(pr=>pr.id===p.profession)?.crest)}</span>
      <div><strong>${title} · ${h(prof(p.profession))}</strong><div class="health"><i style="width:${Math.max(0,Math.min(100,p.heroHealth/p.heroMaximumHealth*100))}%"></i></div></div>
      <b class="hp">♥ ${p.heroHealth}</b>
      <span class="energy">◆ ${own? v.private.availableCost+' / ':''}${p.maxCost} 费</span>
      <span class="muted">手牌 ${p.handCount}　牌库 ${p.deckCount}</span>
      ${button('discard','弃牌 '+p.discard.length,id,'plain')}
      <b class="ready">${p.submitted?'已确认':''}</b></div>`;
}
function lane(v,l){
    const own=my(v), laneId=l.laneId;
    const enabled=selected!=null&&v.private?.planOptions.some(o=>o.cardInstanceId===selected && o.laneId===laneId && o.allowed);
    function half(seat) {
        const a=seat===0?l.playerOne:l.playerTwo;
        const pieces=v.entities.filter(e=>e.controllerId===seat&&e.laneId===laneId);
        const planned=seat===v.private?.playerId?v.private.planning.filter(p=>p.laneId===laneId):[];
        const unit=e=>{
            const c=card(e.card.prototypeId);
            return `<button class="unit ${e.card.cardKind==='Field'?'field':''}" ${command('unit',e.entityId)}>
            <img src="${art(c)}" alt=""><span>${h(c.name)}</span>
            <b>${e.currentHealth!=null?`${e.attack} / ${e.currentHealth}`:'耐久 '+(e.fieldEnergy??'∞')}</b></button>`;
        };
        return `<div class="half"><small title="以太">${a.etherActivation>0?'◆ '+a.etherActivation:''}</small>${pieces.map(unit).join('')}
            ${planned.map(p=>`<span class="pending">${h(card(p.card.prototypeId).name)}</span>`).join('')}</div>`;
    }
    return `<div class="lane ${enabled?'target':''} ${l.frozen?'frozen':''}">
        ${half(1-own)}<div class="lane-no">${laneId+1} 路 ${l.frozen?'❄':''}${l.locked?'锁':''}</div>${half(own)}
        ${enabled?`<button class="place" ${command('place',laneId)}>部署至 ${laneId+1} 路</button>`:''}</div>`;
}
function board(v,frame=null,anim=false){
    const priv=v.private, done=v.status!=='Active', replay=mode==='replay', mull=v.stage==='Mulligan';
    const editable=!replay&&!done&&!anim&&priv&&!waiting(v)&&['Mulligan','Planning'].includes(v.stage);
    const current=priv?.hand.find(c=>c.cardInstanceId===selected);
    const c=current?card(current.prototypeId):null;
    const hand=priv?.hand.map(x=>{
        const active=mull?mulligan.has(x.cardInstanceId):selected===x.cardInstanceId;
        const used=priv.planning.some(p=>p.card.cardInstanceId===x.cardInstanceId);
        const valid=mull||priv.planOptions.some(o=>o.allowed && o.cardInstanceId===x.cardInstanceId);
        return tile({...card(x.prototypeId),cost:x.cost,attack:x.attack,health:x.maximumHealth},command('hand',x.cardInstanceId),[active?'chosen':'',used?'used':'',valid?'':'dim'].join(' '));
    }).join('')||'';
    const hint=anim?'同步结算中…':done?'对局结束':waiting(v)?'已确认，等待对方…':mull?'点选要换掉的手牌，也可以全部保留。':c?c.name+' · '+c.description:'选择一张手牌，再点击高亮路线。';
    const winner=v.outcome==='PlayerOneWon'?0:1;
    const outcome=v.status==='Failed'?'规则结算失败':v.outcome==='Draw'?'平局':
        mode==='online'?(winner===my(v)?'你获胜了':'对手获胜'):
        mode==='ai'?(winner===0?'你获胜了':'AI 获胜'):names[winner]+'获胜';
    app(`<section class="arena"><div class="match-head">
        <strong>第 ${v.turn} 回合　·　${done?'已结束':phase(v)}</strong><span id="deadline">${remaining()}</span>
        ${snap.connection&&snap.connection!=='Connected'?button('reconnect','重新连接'):''}
        <div class="actions">${mode==='online'&&s.links?button('invites','邀请'):''}${local()?button('save','保存回放'):''}
        ${replay?'':button('speed',speed?'动画 '+speed+'×':'跳过动画')}</div></div>
        ${player(v,enemy(v),'top')}
        <div class="lanes ${selected!=null?'aim':''}" style="--count:${v.lanes.length}">${v.lanes.map(l=>lane(v,l)).join('')}</div>
        ${player(v,my(v),'bottom')}
        <div class="event">${h(eventText(frame)||'双方秘密规划 · 确认后同时结算')}</div>
        ${replay?replayControls():done&&!anim?`<div class="actions result"><h2>${outcome}</h2>${local()?button('again','再来一局','','primary'):''}${button('leave','返回大厅')}</div>`:
        priv?`<div class="orders"><span>${h(hint)}</span><div class="actions">
        ${c?button('detail','详情',c.id):''}${editable&&!mull&&c?.global?button('place','施放全局法术','global','primary'):''}
        ${editable?button('commit',mull?(mulligan.size?'换掉 '+mulligan.size+' 张':'保留起手'):'确认回合','','primary'):''}</div></div>
        <div class="plans">${priv.planning.map(p=>button('cancel',h(card(p.card.prototypeId).name)+' · '+(p.laneId==null?'全局':(p.laneId+1)+' 路')+(editable?' ×':''),p.planCommandId,'plan')).join('')}</div>
        <div class="hand">${hand}</div>`:'<p class="center">观战席 · 仅展示公开信息</p>'}
    </section>`);
    if(!anim&&current) $('.hand .chosen')?.scrollIntoView({block:'nearest',inline:'nearest'});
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
    position=Math.min(replayCount-1,Math.max(0,i));
    if(position===replayCount-1)stopPlay();
    const info=await call('frame',position);
    snap=info;board(info.view,info);
}
function stopPlay(){clearInterval(auto);auto=null}
async function leave(){
    clearInterval(polling); stopPlay(); close(); await call('close');s.mode=null;mode=null;s.links=null;go('home');
}
export function arena(){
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
            if(waiting(v))return actions.detail(x.prototypeId);
            if(v.stage==='Mulligan'){
                if(mulligan.has(id))mulligan.delete(id);else mulligan.add(id);
                selected=id;
            }else {
                const opts=v.private.planOptions.filter(o=>o.cardInstanceId===id);
                if(!opts.some(o=>o.allowed)){toast(why[opts[0]?.reason]||'当前无法打出这张牌。');return actions.detail(x.prototypeId)}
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
        unit(id){
            const e=snap.view.entities.find(x=>x.entityId===id),c=card(e.card.prototypeId);
            modal(c.name,`<div class="detail"><img src="${art(c)}" alt=""><div><h3>${e.currentHealth!=null?e.attack+' 攻击 · '+e.currentHealth+' / '+e.maximumHealth+' 生命':'耐久 '+(e.fieldEnergy??'∞')}</h3><p>${h(c.description)}</p><p>${h(e.keywords.map(k=>k.kind).join(' · '))}　蓄能 ${e.storedCharge}</p></div></div>`);
        },
        discard:id=>modal('弃牌堆',`<div class="grid">${snap.view.players[id].discard.map(x=>tile(card(x.prototypeId))).join('')||'暂无弃牌'}</div>`,true),
        speed(){speed=speed===1?2:speed===2?0:1;board(snap.view,lastFrame)},
        async save(){
            const raw=await call('save'),id=Date.now().toString();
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
