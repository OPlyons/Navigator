import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {loadEvents} from '../scripts/build-whats-on.mjs';
import {organiserFor} from '../site/whats-on/organisers.js';
import {occurrences,add,monday} from '../site/whats-on/dates.js';

const events=await loadEvents(process.cwd());
const latest=events.map(e=>e.checked).sort().at(-1);
const fixed=new Date(latest+'T00:01:00Z');
const rows=occurrences(events,+fixed);
const path='/whats-on/';
const noOverflow=async page=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBeTruthy();
async function audit(page){
  const a=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']).analyze();
  expect(a.violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)])).toEqual([]);
}
test.beforeEach(async({page})=>{
  await page.clock.setFixedTime(fixed);await page.goto(path);
  await expect(page.locator('#results .card').first()).toBeVisible();
});
test('What’s On stays easy to find in the menu and with pictures hidden',async({page})=>{
  const menu=page.locator('#menu-toggle'),nav=page.locator('#primary-nav');
  if(await menu.isVisible())await menu.click();
  const link=nav.getByRole('link',{name:'What’s On',exact:true});
  await expect(link).toHaveAttribute('aria-current','page');
  await expect(link.locator('svg')).toBeVisible();
  await expect(link.locator('svg')).toHaveAttribute('aria-hidden','true');
  await page.evaluate(()=>document.fonts.ready);
  for(const width of [1150,1220,1280,1366,1440]){
    await page.setViewportSize({width,height:800});
    const tops=await nav.locator('a').evaluateAll(links=>links.map(a=>a.offsetTop));
    expect(new Set(tops).size,'Menu rows at '+width+'px').toBe(1);
  }
  await page.locator('#reading-options summary').click();
  await page.locator('#hide-pictures').click();await page.keyboard.press('Escape');
  await expect(link.locator('svg')).toBeHidden();
  await expect(link).toBeVisible();await noOverflow(page);
});
test('the mobile homepage offers a direct shortcut to What’s On',async({page})=>{
  await page.goto('/');
  await page.evaluate(()=>document.fonts.ready);
  const nav=page.locator('#primary-nav');
  await page.setViewportSize({width:1280,height:800});
  await expect(nav).toBeVisible();
  expect(await nav.locator('a').evaluateAll(links=>new Set(links.map(a=>a.offsetTop)).size)).toBe(1);
  await page.setViewportSize({width:390,height:844});
  await expect(nav).toBeHidden();
  const jump=page.getByRole('link',{name:'I want something to do',exact:true});
  await expect(jump.locator('svg')).toBeVisible();
  await jump.click();
  await expect(page).toHaveURL(/\/whats-on\/$/);
  await expect(page.locator('#results .card').first()).toBeVisible();
});
test('views, map, keyboard navigation, tablet and large text',async({page})=>{
  await audit(page);
  for(const view of ['today','tomorrow','week','weekend','month','regular','map']){
    await page.locator('[data-view="'+view+'"]').click();await noOverflow(page);
    if(view==='week'){
      await expect(page.locator('.cells button')).toHaveCount(7);await audit(page);
      await page.locator('[data-step="1"]').click();
    }
  }
  await page.locator('[data-area="'+rows[0].area+'"]').press('Enter');
  await expect(page.locator('#basics [name=area]')).toHaveValue(rows[0].area);
  await audit(page);
  await page.setViewportSize({width:768,height:1024});await noOverflow(page);
  await page.locator('#reading-options summary').click();
  await page.locator('#larger-text').click();await page.locator('#reduce-colours').click();
  await page.keyboard.press('Escape');await noOverflow(page);
  await page.setViewportSize({width:320,height:740});await noOverflow(page);
});
test('saved dates survive reload, download and clear without a search request',async({page})=>{
  const posts=[];page.on('request',r=>{if(r.method()==='POST')posts.push(r.url());});
  const first=page.locator('.card').first();
  await first.locator('.save').click();await page.reload();await page.locator('#mine').click();
  await expect(page.locator('.card')).toHaveCount(1);await noOverflow(page);await audit(page);
  const download=page.waitForEvent('download');await page.locator('#download-week').click();
  expect((await download).suggestedFilename()).toMatch(/\.ics$/);
  await page.emulateMedia({media:'print'});await expect(first.locator('.print-only')).toBeVisible();
  await page.emulateMedia({media:'screen'});
  await page.locator('#clear-plan').click();await page.locator('#delete-plan button[value=yes]').click();
  await expect(page.locator('#saved-count')).toHaveText('0');await page.reload();
  await expect(page.locator('#saved-count')).toHaveText('0');expect(posts).toEqual([]);
});
test('in-browser search, guiding questions and a permanent link',async({page})=>{
  await page.locator('#q').fill('Free in Hillingdon tomorrow');await page.locator('#q').press('Enter');
  await expect(page.locator('[data-clear=area]')).toContainText('Hillingdon');
  await expect(page.locator('[data-clear=cost]')).toContainText('Free');
  await page.locator('#guide').click();await page.locator('#guided [name=travel]').selectOption('choose');
  await page.locator('#destinations [value="'+rows[0].area+'"]').check();await page.locator('#guided [value=go]').click();
  const link=page.locator('.card').first().locator('a[href^="#event/"]');
  await page.locator('.about>details>summary').first().click();await link.click();await page.reload();
  await expect(page.locator('.card')).toHaveCount(1);await expect(page.locator('.card h3')).toHaveText(rows[0].name);
  await page.locator('[data-correct]').click();await expect(page.locator('#suggest-kind')).toHaveValue('Change');
  await expect(page.locator('#resource-suggestion-name')).toHaveValue(rows[0].name.slice(0,90));
  await page.keyboard.press('Escape');
});
test('suggestions go only to the existing private review endpoint',async({page})=>{
  let payload;
  await page.route('**/api/suggest-resource',async route=>{
    payload=route.request().postDataJSON();await route.fulfill({json:{status:'pending_review',id:'test-only'}});
  });
  await page.locator('#suggest').click();await page.locator('#suggest-kind').selectOption('Cancellation');
  await page.locator('#resource-suggestion-name').fill('Cancelled session');
  await page.locator('#resource-suggestion-website').fill('https://example.org/');
  await page.locator('#resource-suggestion-description').fill('Check the date with the group.');
  await page.locator('[name=publicDetails]').check();await page.locator('#resource-suggestion-send').click();
  await expect(page.locator('#resource-suggestion-success')).toBeVisible();expect(payload.name).toBe('[Event: Cancellation] Cancelled session');
});

test('add a single date to a personal calendar without saving a plan',async({page})=>{
  const first=page.locator('.card').first();
  const button=first.locator(':scope > .date-actions .diary');
  await button.press('Enter');
  const dialog=page.locator('#diary');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('#diary-name')).toHaveText(rows[0].name);
  await dialog.locator('#diary-once').click();
  await expect(dialog.locator('#duration-label')).toBeVisible({visible:!!rows[0].at&&!rows[0].finish});
  await audit(page);await noOverflow(page);
  await dialog.locator('#diary-neutral').check();
  const pending=page.waitForEvent('download');
  await dialog.locator('#diary-ics').click();
  const file=await pending;
  expect(file.suggestedFilename()).toBe('activity-'+rows[0].date+'.ics');
  const {readFile}=await import('node:fs/promises');
  const ics=await readFile(await file.path(),'utf8');
  expect(ics).toContain('Personal appointment');
  expect(ics).not.toContain(rows[0].url);
  expect(ics).not.toContain(rows[0].id);
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  await expect(dialog).not.toBeVisible();
  await expect(button).toBeFocused();
  await expect(page.locator('#saved-count')).toHaveText('0');
  await page.locator('[data-view=regular]').click();
  const group=page.locator('.card:has(.routine)').first();
  await group.locator('.about>details>summary').click();
  await group.locator('.routine>summary').click();
  const later=group.locator('.routine-row .diary').first();
  const key=await later.getAttribute('data-export');
  await later.click();
  await expect(dialog).toHaveAttribute('data-key',key);
  await expect(dialog.locator('#diary-neutral')).not.toBeChecked();
  await page.keyboard.press('Escape');
  await expect(later).toBeFocused();
});

test('returning browsers load the current calendar controls with their styles',async({page})=>{
  const previous=[];
  await page.route(/\/whats-on\/[^/]+\.(?:js|css)(?:\?.*)?$/,route=>{
    previous.push(route.request().url());
    return route.fulfill({status:200,contentType:'text/plain',body:''});
  });
  await page.reload();
  const script=await page.locator('script[type=module]').getAttribute('src');
  expect(script).toMatch(/^\.\/ui-[a-f0-9]{16}\/app\.js$/);
  await expect(page.locator('link[rel=stylesheet][href$="/calendar.css"]')).toHaveAttribute('href',script.replace('app.js','calendar.css'));
  await page.locator('.card > .date-actions .diary').first().click();
  await expect(page.locator('#diary')).toBeVisible();
  expect(previous).toEqual([]);
});

test('browse by organisation across branches, combine filters and clear them',async({page})=>{
  const organisations=page.locator('#organisations');
  await expect(organisations.locator('#org-featured')).toBeHidden();
  await organisations.locator('summary').press('Enter');
  await expect(organisations.locator('#org-featured')).toBeVisible();
  const mind=page.locator('#org-featured [data-org="Mind"]');
  const mindRows=rows.filter(e=>organiserFor(e)==='Mind');
  await mind.press('Enter');await expect(mind).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#total')).toContainText(new Set(mindRows.map(e=>e.id)).size+' listings');
  await expect(page.locator('.card .org-credit:not([data-by-org="Mind"])')).toHaveCount(0);
  await page.locator('#basics [name=area]').selectOption(mindRows[0].area);
  await expect(page.locator('.card').first()).toHaveAttribute('data-key',mindRows[0].key);
  await page.locator('#org-browse').click();
  await page.locator('#org-query').fill(mindRows[0].org);
  await expect(page.locator('#org-list [data-org="Mind"]')).toHaveAttribute('aria-pressed','true');
  await page.locator('#org-query').fill('FoodCycle');
  await page.locator('#org-list [data-org="FoodCycle"]').click();
  await noOverflow(page);await audit(page);
  await page.locator('#org-apply').click();
  await expect(page.locator('[data-remove-org]')).toHaveCount(2);
  await page.locator('[data-remove-org="Mind"]').click();
  await expect(mind).toHaveAttribute('aria-pressed','false');
  await page.locator('#filters [type=reset]').click();
  await expect(page.locator('[data-remove-org]')).toHaveCount(0);
  const credit=page.locator('.card .org-credit').first(),name=await credit.getAttribute('data-by-org');
  await credit.click();await expect(page.locator('[data-remove-org]')).toHaveAttribute('data-remove-org',name);
  await page.locator('#org-browse').click();await page.locator('#org-reset').click();await page.keyboard.press('Escape');
  await expect(page.locator('[data-remove-org]')).toHaveAttribute('data-remove-org',name);
  await page.locator('#org-clear').click();await expect(page.locator('[data-remove-org]')).toHaveCount(0);
});

test('subscribe to the selected date or a whole group with a neutral option',async({page,request})=>{
  await page.locator('[data-view=regular]').click();
  const card=page.locator('.card:has(.routine)').first();
  const [id,date]=(await card.getAttribute('data-key')).split('@');
  await card.locator(':scope > .date-actions .diary').click();
  await expect(page.locator('#diary-live')).toHaveAttribute('aria-pressed','true');
  const link=page.locator('#feed-url');
  const single=await link.inputValue();
  expect(single).toContain('/whats-on/feeds/');expect(single.endsWith('-'+date+'.ics')).toBeTruthy();
  await expect(page.locator('#feed-open')).toHaveAttribute('href',single.replace(/^https?:/,'webcal:'));
  const response=await request.get(single);
  expect(response.ok()).toBeTruthy();expect(response.headers()['content-type']).toContain('text/calendar');
  const ics=(await response.text()).replaceAll('\r\n ','');
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);expect(ics).toContain('UID:'+id+'-'+date+'@');
  await page.locator('#diary-scope').selectOption('all');
  const series=await link.inputValue();
  expect(series.endsWith('-all.ics')).toBeTruthy();
  expect((await (await request.get(series)).text()).match(/BEGIN:VEVENT/g).length).toBeGreaterThan(1);
  await page.locator('#diary-neutral').check();
  const neutral=await link.inputValue();expect(neutral).not.toBe(series);
  const contents=await (await request.get(neutral)).text();
  expect(contents).toContain('Personal appointment');expect(contents).not.toContain(id);
  expect(contents).not.toMatch(/LOCATION:|URL:/);
  await page.locator('#feed-copy').click();
  await expect(page.locator('#feed-feedback')).toContainText(/copied|selected link/);
  await audit(page);await noOverflow(page);
  await page.keyboard.press('Escape');await expect(page.locator('#saved-count')).toHaveText('0');
  await card.locator(':scope > .date-actions .diary').click();
  await expect(link).toHaveValue(single);
});

test('quick choices, duration, price checks and cancelling a filter edit',async({page})=>{
  const free=page.locator('[data-quick=cost]'),drop=page.locator('[data-quick=booking]');
  await free.click();await drop.click();
  await expect(page.locator('.card .meta').first()).toContainText('Free · Drop in');
  await page.locator('[data-quick=mode][value=online]').click();
  await page.locator('[data-quick=mode][value=local]').click();
  await expect(page.locator('[data-quick=mode][value=online]')).toHaveAttribute('aria-pressed','false');
  const before=await page.locator('#total').innerText();
  await page.locator('#open-filters').click();
  const panel=page.locator('#more-filters');
  await expect(panel.locator('[name=cost]')).toHaveValue('free');
  await panel.locator('[name=duration]').selectOption('60');
  await panel.locator('[name=min]').fill('6');await panel.locator('[name=max]').fill('5');
  await expect(panel.locator('#apply')).toBeDisabled();
  await expect(panel.locator('#price-warning')).toContainText('minimum');
  await page.keyboard.press('Escape');
  await expect(panel).not.toBeVisible();await expect(page.locator('#total')).toHaveText(before);
  await page.locator('#open-filters').click();
  await expect(panel.locator('[name=duration]')).toHaveValue('');
  await panel.locator('[name=duration]').selectOption('60');
  await audit(page);await noOverflow(page);
  await panel.locator('#apply').click();
  await expect(page.locator('[data-clear=duration]')).toContainText('Up to 1 hour');
  const valid=rows.filter(e=>e.price===0 && e.booking==='drop' && e.mode!=='online' && e.at && e.finish && e.finish-e.at<=3600000);
  const keys=await page.locator('.card').evaluateAll(els=>els.map(el=>el.dataset.key));
  expect(keys).toEqual(valid.slice(0,12).map(e=>e.key));
  const extra=await page.locator('.routine [data-export]').evaluateAll(els=>els.map(el=>el.dataset.export));
  expect(extra.every(key=>valid.some(e=>e.key===key))).toBeTruthy();
  await page.setViewportSize({width:320,height:680});
  await page.locator('#open-filters').click();
  await expect.poll(()=>panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
  await panel.locator('#reset-more').click();await panel.locator('#apply').click();
  await expect(free).toHaveAttribute('aria-pressed','false');await noOverflow(page);
});

test('returning from a plan restores the chosen week, date, organisation and filters',async({page})=>{
  const futureWeek=rows.find(e=>e.date>=add(monday(latest),7) && e.date<add(monday(latest),14));
  const q=page.locator('#q');
  await q.fill(organiserFor(futureWeek));await q.press('Enter');
  await page.locator('#basics [name=area]').selectOption(futureWeek.area);
  await page.locator('[data-view=week]').click();
  await page.locator('[data-step="1"]').click();
  const selected=page.locator('[data-day="'+futureWeek.date+'"]');
  await selected.click();
  const current=await page.locator('#heading').innerText();
  await page.locator('.card .save').first().click();
  await page.locator('#mine').click();await page.locator('[data-step="1"]').click();
  await page.locator('#browse').click();
  await expect(page.locator('#heading')).toHaveText(current);
  await expect(page.locator('[data-view=week]')).toHaveAttribute('aria-pressed','true');
  await expect(selected).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-remove-org]')).toHaveAttribute('data-remove-org',organiserFor(futureWeek));
  await expect(page.locator('#basics [name=area]')).toHaveValue(futureWeek.area);
  await page.locator('#mine').click();await page.locator('#mine').click();
  await expect(page.locator('.card').first()).toHaveAttribute('data-key',futureWeek.key);
});

test('search recognises organisations and multiple areas, groups repeated dates and recovers an empty date',async({page})=>{
  const query=async text=>{await page.locator('#q').fill(text);await page.locator('#q').press('Enter');};
  await query('Age UK');
  await expect(page.locator('[data-remove-org]')).toHaveText('Age UK ×');
  await query('Sport in Mind');
  await expect(page.locator('.org-credit').first()).toHaveAttribute('data-by-org','Sport in Mind');
  await query('Free in Harrow or Brent');
  await expect(page.locator('[data-remove-org]')).toHaveCount(0);
  await expect(page.locator('[data-clear=areas]')).toContainText('Harrow');
  await expect(page.locator('[data-clear=areas]')).toContainText('Brent');
  await query('Mind');
  await expect(page.locator('[data-clear=areas]')).toHaveCount(0);
  await page.locator('#group-dates').click();
  const keys=await page.locator('.card').evaluateAll(els=>els.map(el=>el.dataset.key.split('@')[0]));
  expect(new Set(keys).size).toEqual(keys.length);
  const area=rows.find(e=>organiserFor(e)==='Mind').area;
  await page.locator('#basics [name=area]').selectOption(area);
  const count=new Set(rows.filter(e=>e.area===area && organiserFor(e)==='Mind').map(e=>e.id)).size;
  await expect(page.locator('#org-featured [data-org="Mind"] small')).toHaveText(count+' activit'+(count===1?'y':'ies'));
  await page.locator('#open-filters').click();
  await page.locator('#date').fill(add(rows.at(-1).date,10));
  await page.locator('#apply').click();
  await expect(page.locator('#other-days')).toBeVisible();
  await page.locator('#other-days').click();
  await expect(page.locator('[data-clear=date]')).toHaveCount(0);
  await expect(page.locator('[data-remove-org]')).toHaveAttribute('data-remove-org','Mind');
  await expect(page.locator('#basics [name=area]')).toHaveValue(area);
  await expect(page.locator('.card').first()).toBeVisible();
});

test('the weekly picks open real dates and return to the same place',async({page})=>{
  const seen=new Set();
  const picks=rows.filter(e=>e.date<=add(monday(latest),6) && !seen.has(e.category) && seen.add(e.category)).slice(0,3);
  const links=page.locator('#pick-grid .week-pick');
  await expect(links).toHaveCount(picks.length);
  if(!picks.length)return;
  await expect(links.first()).toHaveAttribute('href','#event/'+picks[0].id+'/'+picks[0].date);
  await expect(links.first().locator('svg[aria-hidden=true]')).toBeVisible();
  await links.first().focus();
  const offset=await page.evaluate(()=>scrollY);
  await page.keyboard.press('Enter');
  await expect(page.locator('#results time')).toHaveAttribute('datetime',picks[0].date);
  await page.locator('#browse').click();
  await expect(links.first()).toBeFocused();
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBeCloseTo(offset,0);
  await page.locator('[data-quick=cost]').click();
  await expect(page.locator('#week-picks')).toBeHidden();
});

test('shared area, all-area weekend shortcut and undo in a saved week',async({page})=>{
  const area=page.locator('#basics [name=area]');
  await area.selectOption('hillingdon');
  await page.goto(path+'#free-weekend-all');
  await expect(page.locator('[data-view=weekend]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-quick=cost]')).toHaveAttribute('aria-pressed','true');
  await expect(area).toHaveValue('');
  await page.goto(path+'#today');
  await expect(page.locator('[data-view=today]')).toHaveAttribute('aria-pressed','true');
  await expect(area).toHaveValue('hillingdon');
  await page.locator('[data-clear=area]').click();
  await page.locator('[data-view=upcoming]').click();
  const save=page.locator('.card .save').first();
  await save.click();
  await page.goto(path+'#saved');
  await expect(page.locator('#mine')).toHaveAttribute('aria-pressed','true');
  await save.click();
  await expect(page.locator('#saved-count')).toHaveText('0');
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  await expect(page.locator('#saved-count')).toHaveText('1');
  await expect(save).toHaveAttribute('aria-pressed','true');
  await page.locator('.card h3 a').first().click();
  await expect(page.locator('#browse')).toHaveText('← Back to my activities');
  await page.locator('#browse').click();
  await expect(page.locator('#mine')).toHaveAttribute('aria-pressed','true');
  await page.locator('#browse').click();
  await expect(page.locator('#mine')).toHaveAttribute('aria-pressed','false');
});

test('restored calendars honour removals from Saved and protect a tab-only plan',async({page})=>{
  const saves=page.locator('#results .card .save');
  const second=await saves.nth(1).getAttribute('data-save');
  await saves.first().click();
  // Simulate a removal on another page in this same tab, then browser Back.
  await page.evaluate(()=>{
    localStorage.removeItem('navigator.activities.v1');
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
  });
  await expect(saves.first()).toHaveAttribute('aria-pressed','false');
  await saves.nth(1).click();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('navigator.activities.v1')))).toEqual([second]);
  await page.evaluate(()=>{
    Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage disabled','SecurityError');}});
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
  });
  await expect(saves.nth(1)).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#notice')).toContainText('blocked storage');
});
