import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {loadEvents} from '../scripts/build-whats-on.mjs';
import {occurrences} from '../site/whats-on/dates.js';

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
  await expect(page.locator('link[rel=stylesheet]')).toHaveAttribute('href',script.replace('app.js','calendar.css'));
  await page.locator('.card > .date-actions .diary').first().click();
  await expect(page.locator('#diary')).toBeVisible();
  expect(previous).toEqual([]);
});
