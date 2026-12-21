import {readFileSync} from 'node:fs';

const logo = readFileSync(new URL('../public/community/mark.svg', import.meta.url), 'utf8')
  .trim().replace('<svg ', '<svg aria-hidden="true" focusable="false" ');

const artwork = {
 home:'<path fill="#ffb6c7" d="M3 12v9h17v-9L12 5Z"/><path fill="#ffd571" d="m1 11 11-9 11 9-2 2-9-7-9 7Z"/><path fill="white" d="M10 21v-7h4v7Z"/>',
 search:'<path fill="#d5bff6" d="m14 16 6 6 2-2-6-6Z"/><circle cx="10" cy="10" r="8" fill="#dac3ff"/><path d="M6 10q0-4 4-4" stroke="white"/>',
 calendar:'<path fill="white" d="M2 4h18v16H2Z"/><path fill="#ffaaba" d="M2 4h18v5H2Z"/><path d="M6 2v4m9-4v4M5 13h1m3 0h1m-5 3h1"/><path fill="#e1f568" d="m18 10 1.8 4 4.2.5-3 3 1 4-4-2-4 2 1-4-3-3 4.2-.5Z"/>',
 pin:'<path d="m9 15-7 7"/><path d="m14 2 8 8-2 2-2-1-4 5v3l-1 1L4 11l1-1 3 .1L13 6l-1-2Z" fill="#ff815f"/><path d="m13 6 5 5m-10-1 6 6"/>',
 book:'<path fill="#b6ddf8" d="m1 4 6-1 10 2 6-1v16l-6 1-10-2-6 1Z"/><path d="M7 3v16M17 5v16M10 8l4 1m-4 3 4 1"/>',
 rainbow:'<path fill="#ff9088" d="M1 19C1 0 23 0 23 19Z"/><path fill="#ffd26a" d="M4 19C4 5 20 5 20 19Z"/><path fill="#a5d9fc" d="M7 19C7 10 17 10 17 19Z"/><path fill="white" d="M10 19q2-6 4 0Z"/>',
 print:'<path fill="white" d="M6 3h12v6H6z"/><rect x="2" y="8" width="20" height="10" rx="2" fill="#b7e0cd"/><path d="M17 11h1"/><path fill="white" d="M6 14h12v7H6z"/>',
 contact:'<path d="M3 3h18v14H11l-6 4v-4H3Z" fill="#ffb6c7"/><path d="M7 8h10M7 12h6"/>',
 saved:'<path d="M5 3h14v18l-7-4-7 4Z"/>',
 battery:'<path d="M1 5h19v14H1zm22 4v6M6 9v2m9-2v2m-7 5q2.5-4 5 0"/>',
};

function icon(name) {
  return `<svg class="nh-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${artwork[name]}</svg>`;
}

const sections = [
  ['support', 'Find support', 'search', '#support'],
  ['neighbourhood', 'My neighbourhood', 'home', '/neighbourhood/'],
  ['whats-on', 'What’s On', 'calendar', '/whats-on/', 'calendar-nav-link'],
  ['community', 'Corkboard', 'pin', '/community/', 'community-link'],
  ['guides', 'Practical guides', 'book', '/guides/'],
  ['neurodiversity', 'Neurodiversity', 'rainbow', '/neurodiversity/', 'nd-nav-link'],
  ['resources', 'Printable directories', 'print', '#resources'],
  ['contact', 'Contact and help', 'contact', '#contact'],
];

// The board has its own reading and menu handlers. Retain the original controls
// on both templates so navigation still works without a client-side render.
export function refreshHeader(html, route) {
  return html.replace(/<header class="(navigator-masthead|mast)">[\s\S]*?<\/header>/, (original, headerClass) => {
    const board = headerClass === 'mast';
    const path = route === '/' ? '' : '/';
    const current = route === '/' ? 'support' : route.split('/')[1];
    const reading = original.match(/<details id="reading(?:-options)?">[\s\S]*?<\/details>/)?.[0];
    const buttons = original.match(/<a class="(?:btn crisis|crisis-help-button)"[\s\S]*?<\/button>/)?.[0];
    if (!reading || !buttons) throw new Error(`Missing reading or crisis controls on ${route}`);

    const summary = board ? reading.replace('<strong>Aa</strong>', '<strong aria-hidden="true">Aa</strong>') : reading;
    const tools = board
      ? '<div class="support-shortcuts"><button type="button" id="energy-toggle" aria-pressed="false" hidden>' + icon('battery') + 'Low energy mode<span aria-hidden="true">On</span></button>' + buttons.replace('</a>', '</a></div>')
      : buttons;
    const navigation = sections.map(([key, label, symbol, target, cls]) => {
      const here = current === key ? ' aria-current="page"' : '';
      const attrs = key === 'community' ? ' aria-label="Community corkboard"' + (board ? ' data-cmd="home"' : '') : '';
      const href = key === 'community' && board ? '#board' : target.startsWith('#') ? path + target : target;
      return `<a data-nav="${key}"${here} href="${href}"${cls ? ` class="${cls}"` : ''}${attrs}>${icon(symbol)}<span>${label}</span></a>`;
    }).join('');

    return `<header id="nh" class="${headerClass} nh">
      <div class="neo-bar">
        <div class="nh-top">
          <a href="${board ? '/' : path+'#support'}" class="neo-brand" aria-label="Community Navigator home">${logo}<span>Community<br>Navigator</span></a>
          <div class="neo-utility">
            <a class="nh-saved" href="/neighbourhood/#saved">${icon('saved')}<span class="nh-word">Saved </span><span data-saved-count>0</span></a>
            ${summary}
            ${tools}
          </div>
        </div>
        <nav id="${board ? 'nav' : 'primary-nav'}" aria-label="Main navigation">${navigation}</nav>
      </div>
    </header>`;
  });
}
