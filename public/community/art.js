const paths={
 plus:'M12 4v16M4 12h16', x:'M5 5l14 14M5 19 19 5', menu:'M3 6h18M3 12h18M3 18h18',down:'M6 9l6 6 6-6',
 check:'M4 12l5 5L20 6', bookmark:'M5.5 3.5Q5.5 2.5 7 2.5h10q1.5 0 1.5 1v18L12 17l-6.5 4.5Z',
 map:'M20 10c0 5.2-8 12-8 12S4 15.2 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 messages:'M4 3h12q1 0 1 1v9q0 1-1 1H9l-5 4v-4H3q-1 0-1-1V4q0-1 2-1ZM17 8h4q1 0 1 1v9h-3v3l-5-3H9v-4M6 7h7M6 10h4',
 alert:'M12 3 22.5 21h-21ZM12 9v5M12 17.2v.1', papers:'M9 3h11v15H9ZM5 7H4v14h12v-1M12 7h5M12 10h5M12 13h3',
 sliders:'M3 6h9m5 0h4M3 18h4m5 0h9M3 12h3m5 0h10M12 6a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0ZM6 12a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0ZM7 18a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0Z',
 search:'M17.5 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5.5 5.5',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 list:'M3 5h1M3 12h1M3 19h1M8 5h13M8 12h13M8 19h13',
 clip:'M9 14l7.5-7.5a2 2 0 0 1 2.9 2.9L10 19a4 4 0 1 1-5.8-5.8L14 3.4a5.5 5.5 0 0 1 8 7.6L11 22',
 link:'M9 15l6-6M11 6l2.5-2.5a5 5 0 0 1 7 7L18 13M6 11l-2.5 2.5a5 5 0 0 0 7 7L13 18',
 clock:'M12 2a10 10 0 1 0 .01 0M12 6v6l4 2', info:'M12 2a10 10 0 1 0 .01 0ZM12 7v.3M12 11v6',
 shield:'M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5ZM8 12l3 3 5-6',
 flag:'M4 22V3q4-2 8 0t8 0v11q-4 2-8 0t-8 0',trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
 download:'M12 2v13M7 10l5 5 5-5M4 15v6h16v-6',calendar:'M3 5h18v16H3ZM3 10h18M7 3v4M17 3v4',
 image:'M3 4h18v16H3ZM3 16l6-6 6 6 3-4 3 3M16 8h.1',
 group:'M8.5 3a4 4 0 1 0 .01 0ZM2 21v-2a6.5 6.5 0 0 1 13 0v2M16 4a4 4 0 0 1 0 7M18 14q4 1 4 7',
 heart:'M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5Z',
 gift:'M4 11v10h16V11M2 7h20v4H2zM12 7v14M12 7C2 8 5-3 12 7c10 1 7-10 0 0Z',
 leaf:'M3 22 15 10 M6 18C-2 4 16 6 21 2c1 17-9 20-15 16Z',
 edit:'M3 21l1-6L17 2l5 5L9 20ZM14 5l5 5'
}
export const icon=(name)=>'<svg class="ico ico-'+name+'" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
const doodle=(shape, cls)=>'<svg class="drawing '+cls+'" viewBox="0 0 190 98" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+shape+'</svg>';
export const cups=doodle(
'<g transform="rotate(-8 77 63)"><path d="M40 48Q24 41 28 55T43 68M42 55Q34 50 35 56T43 62M42 40C44 61 41 82 55 84Q67 89 85 82Q96 80 92 41Z" fill="#fffdf0"/><ellipse cx="67" cy="41" rx="25.5" ry="6.5" fill="#fffdf0"/><path fill="currentColor" stroke="none" d="M45 43Q63 35 89 44Q67 52 45 43ZM68 75Q48 60 61 57Q67 56 68 62Q77 51 80 62Q80 68 68 75"/><path d="M55 25C43 16 62 14 54 4M68 28c-9-10 7-14 1-23M80 27c-6-7 6-11 4-16"/></g>'+
'<g transform="rotate(9 120 60)"><path d="M143 56q18-9 16 5t-18 15l1-7q11-2 10-8l-9 2" fill="#fffdf0"/><path d="M100 48Q101 82 110 84Q125 89 137 84Q143 81 145 48" fill="#fffdf0"/><ellipse cx="122.5" cy="48" rx="22.5" ry="6" fill="#fffdf0"/><path fill="currentColor" stroke="none" d="M103 50Q120 43 142 51Q124 57 103 50"/><path d="M113 71q9 12 19 0M116 63v2m13-2v2M111 32c-6-7 6-11 3-18M125 36c-10-11 8-13 0-27M135 34c-5-7 8-12 4-17"/></g>'+
'<path d="m16 28 9 5M25 15l7 10m-22 4 1 1M163 40l12-5m-16-3 7-9M47 90q22 5 50-1m6 2 38 1"/><path fill="currentColor" stroke-width="1.4" d="m15 65 2 7 6 2-6 2-2 8-2-8-6-2 6-2Zm155-9 3 9 10 3-10 2-3 11-2-11-9-2 9-3Z"/>','cups');
export const plant=doodle(
'<path fill="#fff5cf" d="m76 60 6 32 26 1 7-34ZM72 53h46v9H72z"/><path d="m88 70 2 12m7-13 1 15m8-15-2 11M95 53Q90 23 70 19M96 52q3-30 20-33M97 48q23-16 40-4m-45 2Q55 33 41 40"/><g fill="#8bd481"><path d="M86 32Q49 39 49 6q38-2 37 26ZM103 32Q103 3 137 5q-1 31-34 27ZM75 42Q50 20 28 53q31 17 47-11ZM113 42q22-19 46 14-32 14-46-14Z"/></g><path d="m66 17 17 13m-9-9v-7m31 17 18-16m-11 9 12 1M49 47l25-5m39 0 25 8M25 28l7-3m-8-7 6 2M153 26l5-7m0 12 10-3M63 69l-9 6m9 4-6 7m69-18 10 6m-12 4 5 8" stroke-width="2.8"/>','plant');
export const riffs=doodle('<path d="M64 67V21l63-13v49M64 35l63-13"/><path fill="currentColor" d="M64 66C64 49 33 65 40 77q12 12 24-11ZM127 56c0-18-32-1-24 11q14 8 24-11Z"/><path d="m30 28 10 5m-2-18 8 9m102 24 16-7m-16 21 12 4M85 69v21m-9-12h18"/>','music');

export const calendar=doodle(
  '<g transform="rotate(-6 91 49)"><rect x="52" y="15" width="88" height="74" fill="currentColor"/><rect x="47" y="11" width="89" height="74" fill="#fffdf0"/><path d="M47 12h89v21H47z" fill="#f87c69"/><path d="M65 5v15m27-15v15m26-15v15"/><path d="M59 45h9v8h-9z" fill="#fa9384"/><path d="M78 45h9v8h-9zM97 45h9v8h-9zM116 45h9v8h-9zM59 64h9v8h-9zM78 64h9v8h-9zM97 64h9v8h-9z" stroke-width="2.4"/></g>'+
  '<path d="m29 34-12-1m15 12-18 5m20 3-8 7"/><path fill="#fff269" d="m138 48 7 14 17 1-12 11 3 16-15-8-14 8 3-16-12-11 17-1Zm18-40 3 11 10 4-10 2-4 11-3-11-10-3 11-3Z"/>','calendar')
