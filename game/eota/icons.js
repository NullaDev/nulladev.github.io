const shapes={
    expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
    battle:'M3 3l5 1 12 13-3 3L4 8zM14 20l6-6M21 21l-3-3M14 8l4-4 3-1-1 5-4 3M10 16l-3 4-3-3 4-4M4 14l6 6M3 21l3-3',
    cards:'M9 4h11v16H9zM6 6L2 7l3 14 2-1M14.5 8l3 4-3 4-3-4z',
    deck:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
    pen:'M4 21l1-6L17 3l4 4L9 19zM14 6l4 4M4 21l5-2M13 21h8',
    history:'M4 11a8 8 0 1 1 1 6M4 5v6h6M12 7v6l4 2',
    box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l9 5',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17v.2',
    settings:'M3 6h7m5 0h6M3 18h8m5 0h5M3 12h2m5 0h11M14 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M16 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    right:'M9 5l7 7-7 7',x:'M5 5l14 14M5 19L19 5',plus:'M5 12h14M12 5v14',
    back:'M11 5l-7 7 7 7M4 12h16',down:'M12 3v13m-6-6 6 6 6-6M4 17v4h16v-4',
    play:'M7 4v16l13-8z',
    cpu:'M5 3l7 2 7-2 2 8-3 1v6l-4 3v-7l3-3-5 1-5-1 3 3v7l-4-3v-6l-3-1zM12 6v3',
    people:'M12 3l3 4-3 4-3-4zM4 7l3 4-3 4-3-4zM20 7l3 4-3 4-3-4zM6 21l1-5 5-3 5 3 1 5zM2 21v-4l2-1M22 21v-4l-2-1',
    globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20M5 5q7 4 14 0M5 19q7-4 14 0'
};
export const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" class="ico"><path d="${shapes[name]}"/></svg>`;
export const sigil=name=>`<svg aria-hidden="true" viewBox="0 0 100 100" class="emblem"><path fill="currentColor" fill-opacity=".08" d="M50 1 99 50 50 99 1 50Z"/><path stroke="currentColor" stroke-opacity=".5" fill="none" d="M50 1 99 50 50 99 1 50ZM50 8 92 50 50 92 8 50Z"/><circle cx="50" cy="50" r="34" fill="#0c1b29" stroke="currentColor" stroke-width="1.4"/><circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" stroke-opacity=".6" stroke-dasharray="1 4"/><path transform="translate(26 26)scale(2)" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-linejoin="round" stroke-width="1.2" d="${shapes[name]}"/></svg>`;
