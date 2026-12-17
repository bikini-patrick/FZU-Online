const paths={
 hunt:'M3 9l4-5h10l4 5-9 12L3 9Zm0 0h18M12 4 8 9l4 12 4-12-4-5',
 bike:'M8 16a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M23 16a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M4.5 16l5-8h7L12 16H4.5m5-8 2.5 8m7.5 0L15 4h-3M6 6h4',
 sliders:'M3 5h8m4 0h6M3 12h3m4 0h11M3 19h11m4 0h3M15 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 smile:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 14q4 5 8 0M9 9v.6M15 9v.6',

 chat:'M4 4h16q2 0 2 2v10q0 2-2 2h-9l-6 4v-4H4q-2 0-2-2V6q0-2 2-2ZM7 9h10M7 13h7',
 photo:'M5 6h3l2-3h4l2 3h4q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 3-2ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 plus:'M12 5v14M5 12h14',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4.7 2.5C12 12.5 12 13 12 14m0 3v.1',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0',
 users:'M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 20a7 6 0 0 1 14 0M16 4a4 4 0 0 1 0 8m2 3q4 1 4 5',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 box:'M2 6.8 12 2l10 4.8v10.4L12 22 2 17.2ZM2 7l10 5 10-5M12 12v10M7 4.7l10 4.8v4.3',
 pin:'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 go:'M3 12h17m-7-7 7 7-7 7',
 check:'M5 12l5 5L20 7',
 dice:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3M8 8v.1m4 3.9v.1m4 3.9v.1',
 invite:'M12 15V2m-4 4 4-4 4 4M6 9H4v12h16V9h-2',
 x:'M6 6l12 12M6 18 18 6',
 gear:'M4 6h16M4 12h16M4 18h16M9 4v4m7 2v4m-8 2v4',
 eye:'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 jump:'M12 18V3m-6 6 6-6 6 6M5 21h14',
 sound:'M3 9h4l5-5v16l-5-5H3ZM16 9q3 3 0 6m3-9q6 6 0 12',
 mute:'M3 9h4l5-5v16l-5-5H3ZM16 10l5 5m0-5-5 5',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5'
}
export function icon(n){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[n]+'"/></svg>'}
for(const s of document.querySelectorAll('[data-i]'))s.innerHTML=icon(s.dataset.i)

