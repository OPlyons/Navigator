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
