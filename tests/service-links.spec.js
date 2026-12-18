import {test,expect} from '@playwright/test';
import {loadEvents} from '../scripts/build-whats-on.mjs';
import {occurrences} from '../site/whats-on/dates.js';

const events=await loadEvents(process.cwd());
const fixed=new Date(events.map(e=>e.checked).sort().at(-1)+'T00:01:00Z');

test('a directory listing opens only its dates and each activity links back',async({page})=>{
  await page.clock.setFixedTime(fixed);
  const calls=[];
  page.on('request',r=>{if(r.url().includes('/api/navigate'))calls.push(r.url());});
  const rows=occurrences(events,+fixed);
  const id=rows.find(e=>e.resourceId).resourceId;
  const keys=new Set(rows.filter(e=>e.resourceId===id).map(e=>e.key));
  const route='#service/'+id;
  await page.goto('/'+route);
  const listing=page.getByRole('dialog',{name:'Directory listing'});
  const name=await listing.locator('h3').innerText();
  await listing.getByRole('link',{name:'See upcoming activities for '+name,exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/whats-on/' && url.hash===route && !url.search);
  const cards=page.locator('#results .card');
  await page.reload();
  await expect(page.locator('#clear-service')).toContainText(name);
  await expect(cards.first()).toBeVisible();
  for(const key of await cards.evaluateAll(nodes=>nodes.map(el=>el.dataset.key)))expect(keys.has(key)).toBeTruthy();
  await page.locator('#mine').click();await page.locator('#browse').click();
  await expect(page.locator('#clear-service')).toContainText(name);
  await cards.first().locator('.about>details>summary').click();
  await cards.first().locator('a[href^="#event/"]').click();
  await page.locator('#browse').click();
  await expect(page.locator('#clear-service')).toContainText(name);
  await cards.first().locator('.about>details>summary').click();
  await cards.first().getByRole('link',{name:'Directory listing · '+name,exact:true}).click();
  await expect(listing.locator('h3')).toHaveText(name);
  await page.goBack();
  await page.locator('#clear-service').click();
  await expect(page).toHaveURL(url=>!url.hash && !url.search);
  await expect(cards.first()).toBeVisible();
  expect(calls).toEqual([]);
});

test('unavailable service links never silently show unrelated activities',async({page})=>{
  await page.clock.setFixedTime(fixed);
  await page.goto('/whats-on/#service/removed-service');
  await expect(page.locator('#results')).toContainText('No upcoming dates for this service');
  await expect(page.locator('#results .card')).toHaveCount(0);
  await page.getByRole('button',{name:'Browse all activities'}).click();
  await expect(page.locator('#results .card').first()).toBeVisible();
  await page.goto('/#service/removed-service');
  await expect(page.locator('#service-details')).toContainText('no longer available');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/#support$/);
});
