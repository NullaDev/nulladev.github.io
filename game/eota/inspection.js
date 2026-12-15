import { h, art, prof, card } from './app.js';

const names = {
    Swift:'迅捷', Guard:'守备', Slow:'迟缓', FirstStrike:'先攻', Execute:'斩杀',
    Lifesteal:'吸血', Skirmisher:'游击', Pursuit:'追猎', Replace:'替换', Replaceable:'可替换'
};
const notes = {
    迅捷:'入场当回合就能主动攻击。',
    守备:'不主动攻击，受到攻击时仍会防守。',
    迟缓:'不能攻击或防守。战斗开始时已有的迟缓在战斗结束后减1。',
    先攻:'先造成随从战斗伤害。击杀对方可避免反击。双方都有先攻时同时造成伤害。',
    斩杀:'对随从结算战斗伤害时直接消灭它。',
    吸血:'按对敌方英雄造成的战斗伤害恢复己方英雄的生命。',
    游击:'本路有敌方随从时，尝试移动到没有敌方随从的相邻空位。',
    追猎:'本路没有敌方随从时，尝试移动到有敌方随从的相邻空位。',
    可替换:'允许友方同类卡牌替换它。',
    替换:'部署时可以替换本路友方同类卡牌。',
    蓄能:'计入己方可用于充能的资源。',
    充能:'同一时点的总需求不超过剩余费用与蓄能之和时，一起发动。',
    共鸣:'本路己方以太等级达到所写数值时生效。',
    以太活化:'将这一路的己方以太提升到至少指定等级。',
    快速法术:'入场阶段之后、移动之前结算。',
    慢速法术:'战斗之后、回合结束效果之前结算。'
};

export function face(x) {
    return {...card(x.prototypeId), cost:x.cost, attack:x.attack, health:x.maximumHealth};
}

function liveKeywords(instance, entity) {
    return (entity?.keywords ?? instance?.keywords ?? []).map(k => {
        const n = names[k.kind] ?? k.kind;
        const count = k.kind==='Slow' ? entity?.slowTurnsRemaining ?? k.parameter : k.parameter;
        return n + (count > 0 ? count : '');
    });
}

export function inspection(c, instance, entity) {
    const keywords = liveKeywords(instance, entity);
    const stats = [c.cost + ' 费'];
    if (c.attack != null) {
        stats.push((entity?.attack ?? c.attack) + ' 攻击');
        stats.push((entity ? entity.currentHealth + '/' + entity.maximumHealth : c.health) + ' 生命');
    }
    if (c.kind==='Field') stats.push('耐久 ' + (entity ? entity.fieldEnergy ?? '∞' : c.durability ?? '∞'));
    const traits = [...keywords];
    if (entity?.storedCharge > 0) traits.push('蓄能' + entity.storedCharge);
    if (entity?.chargeRequirementOverride!=null) traits.push('充能需求 ' + entity.chargeRequirementOverride);
    if (Number(entity?.incomingDamageAdjustment)) traits.push('受到伤害' + (entity.incomingDamageAdjustment > 0 ? '+' : '') + entity.incomingDamageAdjustment);
    const status = traits.join('、');
    let text = [c.description,...(c.keywords??[]),...traits].join(' ');
    const glossary = [];
    for (const [term, note] of Object.entries(notes)) {
        if (!text.includes(term)) continue;
        text = text.replaceAll(term,' ');
        glossary.push(`<div><dt>${term}</dt><dd>${note}</dd></div>`);
    }
    return `<div class="focus-face"><img src="${art(c)}" alt="">
        <div><small>${h(prof(c.profession))} · ${h(c.typeLabel)}</small><h3>${h(c.name)}</h3>
        <b>${h(stats.join(' · '))}</b></div></div>
        <div class="focus-rules"><p>${h(c.description || '无额外效果。')}</p>
        ${status?`<div class="current-traits">当前 · ${h(status)}</div>`:''}
        ${glossary.length?`<dl>${glossary.join('')}</dl>`:''}</div>`;
}
