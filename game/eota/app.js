import { icon, sigil } from './icons.js';
import { inspection } from './inspection.js';
import { arena } from './battle.js';
import { workshop } from './workshop.js';

export const $ = s => document.querySelector(s);
export const h = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const command = (a,v='') => `data-cmd="${h(a)}" data-v="${h(v)}"`;
export const button = (a,text,v='',cl='') => `<button ${command(a,v)} class="${cl}">${text}</button>`;
export const select = (id,entries,value,attrs='') => `<select id="${id}" ${attrs}>${entries.map(([key,title])=>`<option value="${h(key)}" ${String(key)===String(value)?'selected':''}>${h(title)}</option>`).join('')}</select>`;
export const heading = (title,tag,tools='')=>`<div class="heading"><div><small>${tag}</small><h1>${title}</h1></div><div class="actions">${tools}</div></div>`;
export const state = { online:false, catalog:null, protocol:null, page:'home', mode:null, deckList:[], data:new Map(), busy:false };
export const actions = {};
export const call = (...args) => state.call(...args);
export const read = (key,alt) => {try{return JSON.parse(localStorage.getItem('eota.'+key))??alt}catch{return alt}};
export const store = (key,v) => localStorage.setItem('eota.'+key,JSON.stringify(v));
export const app = html => { $('#app').innerHTML=html; };
export const close = () => $('#dialog').close();
export function modal(title,html,wide=false) {
    const d=$('#dialog');
    document.body.append($('#toast'));
    d.className=wide?'wide':'';
    d.innerHTML=`<div class="modal-head"><h2>${h(title)}</h2>${button('close',icon('x'),'','plain')}</div><section>${html}</section>`;
    if(!d.open) d.showModal();
    d.scrollTop=0;
}
let toastTimer;
export function toast(msg) {
    const t=$('#toast'); ( $('#dialog').open ? $('#dialog') : document.body ).append(t);
    t.textContent=msg; t.classList.add('show');
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),4000);
}
export function download(name,text) {
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));
    a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
export function chooseFile(handler) {
    const input=document.createElement('input'); input.type='file';input.accept='.json';
    input.onchange=()=>run(async()=>{
        const f=input.files[0]; if(!f) return;
        if(f.size>8*1024*1024)throw Error('文件超过 8 MiB。');
        await handler(await f.text());
    });input.click();
}
let db;
function database() {
    return new Promise((resolve,reject)=>{
        const req=indexedDB.open('eota.web',1);
        req.onupgradeneeded=()=>req.result.createObjectStore('files');
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
}
export async function cache(key,data) {
    db??=await database();
    return new Promise((resolve,reject)=>{
        const tx=db.transaction('files',data===undefined?'readonly':'readwrite'), files=tx.objectStore('files');
        const req=data===undefined?files.get(key):data===null?files.delete(key):files.put(data,key);
        tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error);
    });
}
export const prof=id=>state.catalog.professions.find(p=>p.id===id)?.name??id;
export const card=id=>state.cards.get(id)??{id,name:id,description:'',kind:'',cost:'?'};
export const art=c=>{
    const m=/^pack:\/\/(standard|dawn|tutorial)\/Art\/([a-z0-9_.-]+)\.png$/i.exec(c.texturePath||'');
    return m?`./art/${m[1]}/${m[2]}.webp`:'./crest.svg';
};
export function tile(c,attrs='',classes='') {
    return `<button ${attrs||command('detail',c.id)} class="card ${classes}" aria-label="${h(c.name+'，'+c.cost+'费，'+c.description)}">
      <div class="picture"><img loading="lazy" alt="" src="${art(c)}"><b class="cost">${h(c.cost)}</b></div>
      <strong>${h(c.name)}</strong><span class="card-kind">${h(c.typeLabel)}</span>
      <span class="card-effect">${h(c.description||'无额外效果。')}</span>
      ${c.attack!=null?`<div class="stats"><b>${h(c.attack)}</b><b>${h(c.health)}</b></div>`:''}</button>`;
}
export function detail(id) {
    const c=card(id);
    modal('卡牌详情',`<div class="inspection expanded">${inspection(c)}</div>
    <code>${h(c.id)}</code>${state.mode?'':`<div class="actions end">${button('clone','以此卡创建新卡',id)}</div>`}`);
}
export async function localText(path) {
    const r=await fetch('./'+path);
    if(!r.ok) throw Error('缺少文件 '+path);return r.text();
}
export async function packageText(id) {
    if(!state.data.has(id)) state.data.set(id,['standard','dawn','tutorial'].includes(id)?await localText(id+'.json'):await cache('pack:'+id));
    const text=state.data.get(id); if(!text) throw Error('未找到内容包 '+id); return text;
}
export async function loadCatalog(ids) {
    const data=await Promise.all(ids.map(packageText));
    const catalog=await call('load',data);
    state.catalog=catalog; state.ids=ids;state.cards=new Map(catalog.cards.map(c=>[c.id,c]));
    state.protocol=catalog.protocol;
    const saved=read('protocol:'+catalog.ruleHash,null);
    if(saved) state.protocol=await call('protocol',saved);
    refreshDecks();
}
export function refreshDecks(){
    const c=state.catalog;
    state.deckList=[...c.archetypeDecks,...c.defaults.filter(d=>!c.archetypeDecks.some(a=>a.profession===d.profession)).map(d=>({...d,name:prof(d.profession)+' · 默认'})),...read('decks',[]).filter(d=>d.cards.every(x=>state.cards.has(x.id)))];
}
export const deckSelect=(id,value,list=state.deckList)=>select(id,list.map((d,i)=>[i,prof(d.profession)+' · '+d.name]),value);
export async function validate(deck,protocol=state.protocol.json) {
    if(!deck) throw Error('请先在牌组工坊创建一套可用牌组。');
    const info=await call('validate',{deck,protocol});
    if(info.errors.length) throw Error(`牌组「${deck.name}」不符合本局构筑规则。请检查张数、职业和副本上限。${info.errors.join(', ')}`);
}
const nav=[['home','对战大厅','battle'],['cards','卡牌图鉴','cards'],['decks','牌组工坊','deck'],['studio','创作中心','pen'],['replays','对局回放','history']];
export function header() {
    if (state.mode) { $('#nav').replaceChildren(); return; }
    $('#nav').innerHTML=`<button class="brand plain" ${command('nav','home')}><img src="./crest.svg" width="38" alt="">EOTA</button>`+
        `<nav>${nav.map(([id,t,ic])=>button('nav',icon(ic)+t,id,'plain '+(state.page===id?'active':''))).join('')}</nav><div class="actions"><span class="badge"><i></i>${state.online?'联机版':'静态版'}</span><button title="游戏指南" aria-label="游戏指南" class="plain" data-cmd="guide">${icon('help')}</button></div>`;
}
export function home(){
    const mode=(id,ic,title,sub,accent)=>`<button class="mode ${accent}" ${command(id)}><span class="sigil">${sigil(ic)}</span><span><strong>${title}</strong><span>${sub}</span></span>${icon('right')}</button>`;
    app(`<section class="hero">
        <div class="hero-text"><div class="overline">EMBERS OF THE ARCANE</div><h1>以太余烬</h1>
        <p>双方秘密规划，出牌同时结算。</p>
        ${button('quick',icon('battle')+'快速对战'+icon('right'),'','primary quick')}</div>
        <i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>
    </section>
    <div class="rule-head"><h2>选择对战模式</h2><span></span>${button('protocol',icon('settings')+'对战协议','','plain')}</div>
    <section class="modes">
    ${mode('cpu','cpu','人机对战','选择牌组与 AI 难度','blue')}
    ${mode('hotseat','people','本机双人','同屏交接，分别规划','copper')}
    ${state.online?mode('lobby','globe','联机对战','创建房间、加入或观战','jade'):''}
    </section>
    <footer>${button('nav',icon('box')+h(state.ids.join(' · '))+'　'+state.catalog.cards.length+' 张卡牌','studio','plain')}<span class="line"></span><span>${JSON.parse(state.protocol.json).protocol.laneCount} 条路线　·　${state.protocol.requiredDeckSize} 张构筑</span></footer>`);
}
function guide(){
    modal('第一局怎么玩',`<h3>01　选择一套牌组</h3><p>快速对战使用默认牌组迎战 AI。开局可以点选不想保留的手牌，再确认换牌。</p>
    <h3>02　同时规划</h3><p>点选手牌，再点高亮的路号部署。左侧显示卡效，长按或右键可放大。全局法术无需指定路线。提交前可以撤回计划，费用会退回。</p>
    <h3>03　结算与胜负</h3><p>两人都确认后，同时揭示计划。随从在本路交战，敌方无人防守时攻击英雄。将对方英雄的生命降到零即可获胜。同一帧双方阵亡则平局。</p>
    <h3>04　以太与自伤</h3><p>每路分别记录双方的以太等级。「以太活化1」让本路己方以太至少达到 1 级。从 0 级连续两次「以太活化1」，结果仍是 1 级。「共鸣2」要求本路己方以太至少有 2 级。</p>
    <p>你的牌对己方英雄造成过伤害后，任一路的「赤晶疗所」都能在本回合结束时检查共鸣并治疗英雄。对方造成的伤害和疲劳不计入。</p>
    <h3>05　看懂卡面时机</h3><p>双方部署 → 入场阶段 → 快速法术 → 移动 → 战斗前充能 → 战斗 → 慢速法术 → 回合结束效果 → 清理。</p>
    <p>「入场时」只在这张牌进入战场时触发。「每回合入场阶段开始时」每回合检查一次，包括刚部署的牌，和本次部署引发的入场效果一起结算。战斗阶段开始时还没有决定谁参战。攻击时只看主动攻击，战斗时也包括防守。</p>
    <h3>06　满血也算受到治疗</h3><p>满血时治疗「针线狂信徒」仍能增加攻击力。按实际恢复量计算的效果在此时数值为 0。增加最大生命不会触发治疗效果。</p>
    <p>本机双人请在交接提示出现后交换设备。自定义内容可在创作中心导入，进度只保存在当前浏览器。</p>`);
}
export function protocol(){
    const fields=state.protocol.fields.filter(f=>f.editable);
    modal('对战协议',`<form id="fields" onsubmit="return false">${fields.map(f=>`<label>${h(f.label)}${f.kind==='number'?`<input id="f-${f.key}" type="number" value="${h(f.value)}">`:select('f-'+f.key,f.kind==='boolean'?[['true','开启'],['false','关闭']]:f.choices.map(c=>[c.value,c.label]),f.value.toLowerCase()==='true'||f.value.toLowerCase()==='false'?f.value.toLowerCase():f.value)} </label>`).join('')}</form><p class="sub">仅影响本机新对局及你创建的新房间。</p>
    <div class="actions end">${button('resetProtocol','恢复默认')}${button('applyProtocol','保存协议','','primary')}</div>`,true);
}
export async function run(fn) {
    if(state.busy)return;
    state.busy=true;
    try {await fn()}catch(e){console.error(e);toast(e.message)}finally{state.busy=false}
}
export function go(page){
    if(state.mode) return actions.exit();
    close();state.page=page;header();actions[page]();window.scrollTo(0,0);
}
export async function init(bridge,online) {
    state.call=bridge;state.online=online;
    Object.assign(actions,{home,guide,close,nav:go,detail,protocol,
        async applyProtocol(){
            const changes=Object.fromEntries(state.protocol.fields.filter(f=>f.editable).map(f=>[f.key,$('#f-'+f.key).value]));
            state.protocol=await call('protocol',changes);
            store('protocol:'+state.catalog.ruleHash,changes);go('home');
        },
        async resetProtocol(){store('protocol:'+state.catalog.ruleHash,null);await loadCatalog(state.ids);go('home')}
    });
    workshop();arena();
    if(online) (await import('./network.js')).network();
    document.addEventListener('error',e=>{
        if(e.target instanceof HTMLImageElement && !e.target.src.endsWith('/crest.svg'))e.target.src='./crest.svg';
    },true);
    document.addEventListener('click',e=>{
        const target=e.target.closest('[data-cmd]');if(!target||target.disabled)return;
        e.preventDefault();run(()=>actions[target.dataset.cmd](target.dataset.v,target));
    });
    $('#dialog').addEventListener('close',()=>{const t=$('#toast');if(t)document.body.append(t)});
    const ids=read('enabled',['standard']);
    try {await loadCatalog(ids)}
    catch(e) {if(ids.join()==='standard')throw e;await loadCatalog(['standard']);toast('内容加载失败，已临时启用标准包。'+e.message)}
    go('home');
    if(online && location.hash.startsWith('#join=')){
        const invitation=decodeURIComponent(location.hash.slice(6));history.replaceState(null,'',location.pathname);
        actions.lobby(invitation);
    }
}
