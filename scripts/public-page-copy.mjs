import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';

// Shared attribution for the website and downloadable directories.
export const projectAuthor = 'Oscar Patton-Lyons';
export const projectCredit = 'Independently developed and funded by ' + projectAuthor;

// Keep the plain credit in the directories. Only the website offers the card.
const fundraiser = 'https://www.gofundme.com/f/help-our-staffy-shangela-get-chemotherapy-for-lymphoma-vpasy';
const card = fundraiser + '/widget/large';
const widget = card + '?attribution_id=sl%3A83ab83d4-df9f-4634-9f0d-1b692d12e525';
const link = `href="${fundraiser}" target="_blank" rel="noopener noreferrer"`;
const portrait = '<img src="/assets/shangela.webp" width="36" height="36" alt="">';
// Match the navigation assets' cache versioning, including on standalone guides.
const cardScript = await readFile(new URL('../public/assets/shangela.js', import.meta.url));
const cardScriptName = 'shangela-' + createHash('sha256').update(cardScript).digest('hex').slice(0,16) + '.js';
export function writeCardScript(out) {
  return writeFile(path.join(out, 'assets', cardScriptName), cardScript);
}

const footerLink = `<a class="shangela-link" ${link}>${portrait}Shangela’s GoFundMe</a>`;
const tile = `<section id="thanks" aria-labelledby="thanks-title">
  <div class="pup" aria-hidden="true">
    <svg viewBox="0 0 154 112" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="76" cy="56" r="47" fill="var(--white)" stroke-width="2"/>
      <g stroke-width="2.25">
        <path fill="var(--rose)" d="M128 24c-7-12-16-1-9 6l11 8c.3-3 8.5-14.8 4-17.7q-3.5-2.4-6 3.7Z" transform="rotate(13 126 29)"/>
        <path d="m18 69-9 4m13 3-6 8m13-1-2 6M115 10l4-6M138 43l7-2"/>
        <path d="m20 19 2.4 7.4L30 29l-7.6 2.6L20 39l-2.4-7.4L10 29l7.6-2.6Z" fill="var(--acid)"/>
        <path d="M130 67q1 10 9 11-8 1-9 11-1-10-9-11 8-1 9-11Z" fill="var(--white)"/>
      </g>
    </svg>
    <img src="/assets/shangela.webp" alt="" width="128" height="128">
  </div>
  <div class="thanks-copy">
    <h2 id="thanks-title">Say <span>thank you<svg viewBox="0 0 150 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 9Q48 0 148 5M28 10q61-7 101-2" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3"/></svg></span> for Navigator</h2>
    <p>Oscar developed Navigator and pays for it himself. <span class="second-thought">He’s hoping for a little help with chemotherapy for his dog, <strong>Shangela</strong>.</span></p>
  </div>
  <a class="give" ${link}>
    <svg width="24" height="24" viewBox="0 0 30 28" aria-hidden="true"><path d="M15 25.4C12 23 2 16.1 2 9.1 2 1.6 11-.2 15 6.6 19-.2 28 1.6 28 9.1 28 16.1 18 23 15 25.4Z" fill="var(--pink)" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M6 10q-.2-3.5 3-4" fill="none" stroke="white" stroke-width="2.1" stroke-linecap="round"/></svg>
    <span>Donate on GoFundMe</span>
  </a>
  <button id="hide-thanks" hidden type="button" aria-label="Dismiss Shangela’s fundraiser" title="Dismiss fundraiser"><svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="m5 5 14 14M5 19 19 5"/></svg></button>
</section>
`;
const dialog = `<dialog id="shangela-card" aria-labelledby="shangela-title" data-widget="${widget}">
  <div class="shangela-bar">
    ${portrait}
    <div><h2 id="shangela-title">Shangela’s treatment</h2>
      <a ${link}>Open in GoFundMe <span aria-hidden="true">↗</span></a>
    </div>
    <button type="button">Close</button>
  </div>
</dialog>`;

// Permit only this campaign frame. GoFundMe scripts never run in Navigator.
export function withCardFrame(policy) {
  return policy.replace("frame-src 'none'; ", '')
    .replace("object-src 'none'", `frame-src ${card}; object-src 'none'`);
}

export function creditPage(html) {
  if (!html.includes('<!-- project credit -->')) throw Error('Missing Navigator credit');
  return html.replace(/<meta\b[^>]*Content-Security-Policy[^>]*>/gi, withCardFrame)
    .replace('<head>', '<head><meta name="author" content="' + projectAuthor + '">')
    .replace('</head>', '<link rel="stylesheet" href="/assets/shangela.css"></head>')
    // The shared header and footer also appear on guides. Only Find support gets the tile.
    .replace('<header class="support-heading">', heading => tile + heading)
    .replace('<!-- project credit -->', projectCredit + ' ' + footerLink)
    .replace('</body>', dialog + `<script src="/assets/${cardScriptName}"></script></body>`);
}

// Update the shared public pages before the guide and directory markup is emitted.
export function editPublicPageCopy(template) {
  return template
    .replace('<meta name="theme-color" content="#075e54">', '')
    .replace('<p class="crisis-eyebrow">Get help now</p>', '')
    .replace('You do not need to use the search or AI wizard to get urgent help.', 'Choose the help you need now, or find crisis support in your area.')
    .replace('Support types and identities <span aria-hidden="true">↓</span>', 'Support types and identities')
    .replace('<span aria-hidden="true">↻</span> Start again', 'Start again')
    .replace('>A few places to start</h2>', '>Where you could start</h2>')
    .replace('See matching wider support →', 'See matching wider support')
    .replace('Search and filter choices stay in the open page.', 'Guide links carry the selected area back to the directory. This tab also remembers your reading options.');
}
