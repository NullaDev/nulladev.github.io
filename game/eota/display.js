// Browsers may restrict the native lock to fullscreen. The board also has a
// rotated CSS layout so entering a match never depends on this permission.
let active = false;
let startedFullscreen = false;
const touch = matchMedia('(pointer: coarse)');
const root = document.documentElement;
const fullscreen = () => document.fullscreenElement || document.webkitFullscreenElement;
const enter = root.requestFullscreen || root.webkitRequestFullscreen;
const exit = document.exitFullscreen || document.webkitExitFullscreen;

export const canExpand = !!(enter && exit && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled));
export const isExpanded = () => !!fullscreen();

async function orient() {
    if (!active || !touch.matches) return;
    try {
        await screen.orientation?.lock?.('landscape');
        if (!active) screen.orientation?.unlock?.();
    } catch { /* CSS keeps the board horizontal even in an embedded browser. */ }
}

function onFullscreen() {
    if (!fullscreen()) startedFullscreen = false;
    for (const b of document.querySelectorAll('[data-cmd="expand"]')) {
        b.setAttribute('aria-label', isExpanded() ? '退出全屏' : '全屏');
        b.title = b.getAttribute('aria-label');
        b.setAttribute('aria-pressed', String(isExpanded()));
    }
    if (fullscreen()) orient();
}
document.addEventListener('fullscreenchange', onFullscreen);
document.addEventListener('webkitfullscreenchange', onFullscreen);

export async function toggleFullscreen() {
    if (isExpanded()) return exit.call(document);
    try {
        await enter.call(root);
        startedFullscreen = true;
    } catch {
        throw Error('浏览器未允许全屏，仍可横屏对战。');
    }
}

export function battleDisplay(enabled) {
    active = enabled;
    document.body.classList.toggle('in-match', enabled);
    if (enabled) {
        if (touch.matches && canExpand && !fullscreen() && navigator.userActivation?.isActive) {
            toggleFullscreen().catch(orient);
        } else orient();
    } else {
        try { screen.orientation?.unlock?.(); } catch { /* unsupported */ }
        if (startedFullscreen && fullscreen()) Promise.resolve(exit.call(document)).catch(() => {});
        startedFullscreen = false;
    }
}
