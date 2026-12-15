import { $, h, call, button, actions } from './app.js';
import { icon } from './icons.js';

export function historyButton() {
    return `<button class="plain log-toggle" data-cmd="history" aria-label="对战记录" aria-expanded="${!!$('.battle-log')}" title="对战记录">${icon('history')}记录</button>`;
}

// Keep the scroll position when the board is redrawn, including during animations.
export function preserveHistory() {
    const panel = $('.battle-log');
    const position = panel?.querySelector('.log-body').scrollTop;
    return () => {
        if (!panel) return;
        $('.arena').append(panel);
        panel.querySelector('.log-body').scrollTop = position;
    };
}

export async function updateHistory(reset = false) {
    const body = $('.log-body');
    if (!body) return;
    const sections = await call('history');
    if (!body.isConnected) return;
    const follow = reset || body.scrollHeight - body.clientHeight - body.scrollTop < 12;
    const top = body.scrollTop;
    body.innerHTML = sections?.length ? sections.map(section =>
        `<section><h3>第 ${section.turn} 回合 <span>·</span> ${h(section.stage)}</h3>
        ${section.lines.map(line => `<p>${h(line)}</p>`).join('')}</section>`).join('') :
        '<p class="log-empty">还没有结算记录。双方确认后，公开的出牌和效果会显示在这里。</p>';
    body.scrollTop = follow ? body.scrollHeight : top;
}

export function bindHistory() {
    actions.history = async () => {
        const toggle = $('.log-toggle'), panel = $('.battle-log');
        if (!toggle) return;
        toggle.setAttribute('aria-expanded', String(!panel));
        if (panel) { panel.remove(); toggle.focus({preventScroll:true}); return; }
        $('.arena').insertAdjacentHTML('beforeend', `<aside class="battle-log" aria-label="对战记录">
            <div class="log-header"><strong>${icon('history')}对战记录</strong>
            ${button('latest','回到最新','','plain')}${button('history','收起')}</div>
            <div class="log-body" tabindex="0"></div>
        </aside>`);
        await updateHistory(true);
        $('.log-body')?.focus({preventScroll:true});
    };
    actions.latest = () => {
        const body = $('.log-body');
        if (body) body.scrollTop = body.scrollHeight;
    };
}
