import { $,h,app,actions,call,state as s,read,store,toast,modal,close,button,select,command,heading,prof,card,art,tile,validate,refreshDecks,cache,download,chooseFile,packageText,loadCatalog,go,run } from './app.js';
import {icon} from './icons.js';

const custom=()=>read('packs',[]);
const saved=()=>read('decks',[]);
let draft,index,available,editing;
function filters(build=false){
    const groups=s.catalog.professions.map(p=>[p.id,p.name]);
    return `<div class="filters"><input id="q" type="search" placeholder="搜索卡名、效果或标签" aria-label="搜索卡牌">
     ${select('pro',[['','全部职业'],...groups],'')}${select('kind',[['','全部类型'],['Minion','随从'],['Field','场地'],['Spell','法术']],'')}
     ${select('cost',[['','全部费用'],...Array.from({length:8},(_,i)=>[i,i===7?'7+ 费':i+' 费'])],'')}<span id="found"></span></div>
     <div class="grid" id="pool" data-build="${build}"></div>`;
}
function filter(){
    const build=$('#pool').dataset.build==='true',q=$('#q').value.trim().toLowerCase(),pr=$('#pro').value,k=$('#kind').value,c=$('#cost').value;
    const list=s.catalog.cards.filter(x=>(!build||available.has(x.id))&&(!pr||pr===x.profession)&&(!k||x.kind===k)&&
        (!c||Math.min(7,x.cost)===+c)&&[x.id,x.name,x.description,...x.tags,...x.keywords].join(' ').toLowerCase().includes(q));
    $('#found').textContent=list.length+' 张';
    $('#pool').innerHTML=list.map(x=>build?`<div>${tile(x)}${button('add',icon('plus')+'加入牌组',x.id,'add')}</div>`:tile(x)).join('')||'<p>未找到符合条件的卡牌。</p>';
}
function bindFilters(){
    document.querySelectorAll('.filters input,.filters select').forEach(el=>el.oninput=filter);
    filter();
}
function cards(){
    app(heading('卡牌图鉴','COLLECTION',button('nav',icon('box')+'内容包','studio'))+filters());bindFilters();
}
function decks(){
    const row=(d,i,mine)=>`<div class="row"><div><small>${h(prof(d.profession))} · ${count(d)} 张</small><h3>${h(d.name)}</h3></div>
        <div class="actions">${mine?button('exportDeck','导出',i)+button('deleteDeck','删除',i):''}
        ${button(mine?'editDeck':'copyDeck',mine?'编辑':'查看并复制',i)}</div></div>`;
    app(heading('牌组工坊','DECKS',button('importDeck','导入牌组')+button('newDeck',icon('plus')+'新建牌组','','primary'))+
        '<h2>我的牌组</h2><div class="pairs">'+(saved().map((d,i)=>row(d,i,true)).join('')||'<p>从下方模板复制一套牌组，或从零开始构筑。</p>')+
        '</div><h2>预设牌组</h2><div class="pairs">'+s.catalog.archetypeDecks.map((d,i)=>row(d,i,false)).join('')+'</div>');
}
const count=d=>d.cards.reduce((a,b)=>a+b.copies,0);
async function builder(d,i=-1){
    close();draft=structuredClone(d);index=i;
    const review=await call('validate',{deck:draft,protocol:s.protocol.json});
    available=new Set(review.allowed);
    app(heading('编辑牌组',h(prof(draft.profession)),button('decks','返回牌组')+button('saveDeck','保存牌组','','primary'))+
        `<div class="builder"><section>${filters(true)}</section><aside class="panel"><input id="deckName" maxlength="80" value="${h(draft.name)}" aria-label="牌组名">
        <div id="draft"></div></aside></div>`);
    bindFilters();renderDraft();
}
function renderDraft(){
    $('#draft').innerHTML=`<div class="row"><strong>${count(draft)} / ${s.protocol.requiredDeckSize} 张</strong>${button('clearDeck','清空','','plain')}</div>`+
        draft.cards.map(x=>`<div class="entry"><img src="${art(card(x.id))}" alt="">${button('detail',h(card(x.id).name),x.id,'plain')}${button('subtract','−',x.id)}<b>${x.copies}</b>${button('add','+',x.id)}</div>`).join('');
}
function change(id,delta){
    const current=draft.cards.find(x=>x.id===id);
    if(delta>0){
        if(!available.has(id)||count(draft)>=s.protocol.requiredDeckSize||current?.copies>=s.protocol.maxCopies)throw Error('超出牌组或单卡张数上限。');
        if(current)current.copies++;else draft.cards.push({id,copies:1});
    }else if(current&&--current.copies===0)draft.cards=draft.cards.filter(x=>x!==current);
    renderDraft();
}
function studio(){
    const packs=[{id:'standard',name:'基础内容'},{id:'dawn',name:'第一弹 · 破晓'},{id:'tutorial',name:'教学旅团'},...custom()];
    app(heading('创作中心','WORKSHOP',button('importPack','导入内容包')+button('newCard',icon('pen')+'创作卡牌','','primary'))+
    `<div class="columns"><section class="stack"><h2>内容包</h2>${packs.map(({id,name,version},i)=>`<div class="row">
        <label class="check"><input type="checkbox" value="${h(id)}" name="pack" ${s.ids.includes(id)?'checked':''}>
        <span>${h(name)}<small>${h(id)}　${h(version)}</small></span></label>
        <div class="actions">${i>=3?button('manage','编辑',id)+button('uninstall','移除',id):''}${button('exportPack','导出',id)}</div></div>`).join('')}
        <div class="actions end">${button('applyPacks','保存并加载','','primary')}</div></section>
        <aside class="panel"><small>CONTENT PACKS</small><h2>从一张卡开始</h2>
        <p>可以新建一张随从卡，或从图鉴复制已有卡牌。修改卡牌定义后，会使用与桌面端相同的编译器校验。</p>
        <p>启用内容包会重新计算卡池。自定义包只保存在这个浏览器中，请导出 JSON 留作备份。外部卡包的图片缺失时使用纹章代替。</p>
        ${button('nav','前往卡牌图鉴','cards')}</aside></div>`);
}
async function install(raw,enable=false){
    const info=await call('verify',raw);
    if(['standard','dawn','tutorial'].includes(info.id))throw Error('请换一个包 ID，不能覆盖内置包。');
    if(custom().some(p=>p.id===info.id)&&!enable&&!confirm('替换同名的内容包？'))return;
    const ids=enable?[...new Set([...s.ids,info.id])]:s.ids;
    const old=s.data.get(info.id);
    s.data.set(info.id,raw);
    try{
        if(ids.includes(info.id))await loadCatalog(ids);
        await cache('pack:'+info.id,raw);
        store('packs',[...custom().filter(p=>p.id!==info.id),info]);store('enabled',ids);
    }catch(e){
        if(old)s.data.set(info.id,old);else s.data.delete(info.id);
        throw e;
    }
    close();go('studio');toast(enable?'校验通过，已保存并启用。':'已安装，请勾选后加载。');
}
async function manage(id){
    const pack=JSON.parse(await packageText(id));
    modal(pack.name,`<div class="stack">${button('newCard','新增卡牌',id,'primary')}${pack.cards.map(c=>button('modify',h(pack.texts[c.nameLocalizationKey]||c.id),id+'/'+c.id)).join('')}</div>`);
}
async function editor(packId,sourceId,clone=false){
    let pack=packId?JSON.parse(await packageText(packId)):null;
    let raw=pack?.cards.find(c=>c.id===sourceId),name=raw?pack.texts[raw.nameLocalizationKey]:'新兵',desc=raw?pack.texts[raw.descriptionLocalizationKey]:'';
    if(clone) {
        const src=s.ids.map(id=>JSON.parse(s.data.get(id))).flatMap(p=>p.cards).find(c=>c.id===sourceId);
        raw={...src};name=card(sourceId).name+' · 改';desc=card(sourceId).description;
    }
    const id=raw&&!clone?raw.id:'MY-'+Date.now().toString(36).toUpperCase();
    raw??={schemaVersion:'eota.card/v2',kind:'minion',source:'core',profession:'neutral',cost:1,attack:1,health:2,keywords:[],effects:[],texturePath:'ui://card-placeholder'};
    if(!pack){
        const pid='mod-'+Date.now().toString(36);
        pack={schemaVersion:'eota.content-pack/v3',id:pid,version:'1.0.0',name:'我的卡包',hash:'',
            dependencies:s.ids.map(id=>({id})),cards:[],professions:[],texts:{},assets:{},decks:[]};
    }
    const omit=new Set(['id','nameLocalizationKey','descriptionLocalizationKey','cost','attack','health']);
    const extra=Object.fromEntries(Object.entries(raw).filter(([k])=>!omit.has(k)));
    editing={pack,original:clone?null:sourceId};
    modal(sourceId&&!clone?'编辑卡牌':'创作卡牌',`<div class="pairs">
        <label>内容包 ID<input id="pid" value="${h(pack.id)}" ${packId?'readonly':''}></label>
        <label>包名<input id="pname" maxlength="120" value="${h(pack.name)}"></label>
        <label>卡牌 ID<input id="cid" value="${h(id)}" ${editing.original?'readonly':''}></label>
        <label>卡名<input maxlength="120" id="cname" value="${h(name)}"></label></div>
        <div class="facts">${[['cost','费用'],['attack','攻击'],['health','生命']].map(([k,t])=>`<label>${t}<input type="number" id="${k}" value="${h(raw[k])}"></label>`).join('')}</div>
        <label>卡牌说明<input id="desc" value="${h(desc)}"></label>
        <label>规则定义 · JSON（类型、职业、效果与关键词）<textarea rows="9" id="definition" spellcheck="false">${h(JSON.stringify(extra,null,2))}</textarea></label>
        <p>新包将依赖当前启用的内容包。随从使用攻击和生命，法术和场地请在 JSON 中设置相应字段。</p>
        <div class="actions end">${button('saveCard','校验并启用','','primary')}</div>`,true);
}
async function saveCard(){
    const pack=structuredClone(editing.pack),id=$('#cid').value.trim();
    if(!editing.original&&pack.cards.some(c=>c.id===id))throw Error('卡牌 ID 已存在。');
    const pid=$('#pid').value.trim();
    if(pid!==pack.id&&custom().some(p=>p.id===pid))throw Error('内容包 ID 已存在，请从内容包列表编辑。');
    pack.id=pid;pack.name=$('#pname').value.trim();
    const prev=pack.cards.find(c=>c.id===id);
    const source={...JSON.parse($('#definition').value),id,cost:+$('#cost').value,
        nameLocalizationKey:prev?.nameLocalizationKey??'card.'+id+'.name',
        descriptionLocalizationKey:prev?.descriptionLocalizationKey??'card.'+id+'.description'};
    if(source.kind==='minion'){source.attack=+$('#attack').value;source.health=+$('#health').value}
    if(!$('#cname').value.trim())throw Error('请填写卡名。');
    pack.cards=[...pack.cards.filter(c=>c.id!==id),source];
    pack.texts[source.nameLocalizationKey]=$('#cname').value.trim();pack.texts[source.descriptionLocalizationKey]=$('#desc').value;
    await install(await call('seal',pack),true);
}
export function workshop(){
    Object.assign(actions,{cards,decks,studio,manage,saveCard,
        newDeck:()=>modal('新建牌组',`<div class="stack">${s.catalog.professions.filter(p=>p.playable).map(p=>button('build',h(p.name),p.id)).join('')}</div>`),
        build:id=>builder({name:prof(id)+' · 新牌组',profession:id,cards:[]}),
        editDeck:i=>builder(saved()[i],+i),copyDeck:i=>builder({...s.catalog.archetypeDecks[i],name:s.catalog.archetypeDecks[i].name+' · 副本'}),
        add:id=>change(id,1),subtract:id=>change(id,-1),clearDeck(){draft.cards=[];renderDraft()},
        async saveDeck(){
            draft.name=$('#deckName').value.trim();if(!draft.name)throw Error('请填写牌组名称。');
            await validate(draft);const all=saved();if(index<0)all.push(draft);else all[index]=draft;
            store('decks',all);refreshDecks();decks();toast('牌组已保存');
        },
        deleteDeck(i){if(confirm('删除这套牌组？')){store('decks',saved().filter((_,n)=>n!==+i));refreshDecks();decks()}},
        exportDeck:i=>download('deck.json',JSON.stringify(saved()[i],null,2)),
        importDeck:()=>chooseFile(async text=>{
            const d=JSON.parse(text);await validate(d);await builder(d);
        }),
        newCard:id=>editor(id),clone:id=>editor(null,id,true),modify:key=>editor(...key.split('/')),
        importPack:()=>chooseFile(raw=>install(raw)),exportPack:async id=>download(id+'.eotapack.json',await packageText(id)),
        async uninstall(id){
            if(s.ids.includes(id))throw Error('请先取消勾选并保存。');
            if(!confirm('移除这个内容包？'))return;
            await cache('pack:'+id,null);s.data.delete(id);store('packs',custom().filter(p=>p.id!==id));studio();
        },
        async applyPacks(){
            const ids=[...document.querySelectorAll('[name=pack]:checked')].map(i=>i.value);
            if(!ids.length)throw Error('请至少启用一个内容包。');
            await loadCatalog(ids);store('enabled',ids);studio();toast('已载入 '+s.catalog.cards.length+' 张卡牌。');
        }
    });
}
