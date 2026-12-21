import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {loadEvents} from '../scripts/build-whats-on.mjs';
import {DAY} from '../public/community/core.js';
import {interceptSentry} from './support.js';

// Keep these journeys independent of the weekly event and notice rotation.
const events=await loadEvents(process.cwd());
const now=Date.parse(events.map(e=>e.checked).sort().at(-1)+'T00:01:00Z');
const path='/neighbourhood/';
const local={id:'a'.repeat(32),area:'hillingdon',title:'Library craft club',body:'Bring your own project.',
  colour:'mint',category:'Social groups',publishedAt:now-DAY,expiresAt:now+27*DAY};
const other={...local,id:'b'.repeat(32),area:'brent',title:'Brent book swap'};
const expired={...local,id:'c'.repeat(32),title:'Old club',publishedAt:now-29*DAY,expiresAt:now+DAY};
const noticeLink=n=>'a[href="/community/#notice/'+n.id+'"]';

test.beforeEach(async({page})=>{
  await interceptSentry(page);
  await page.clock.setFixedTime(now);
  await page.route('**/api/corkboard',route=>route.fulfill({json:{notices:[expired,local,other]}}));
});

test('an explicit area carries across sections and can be cleared',async({page})=>{
  await page.goto(path);
  const area=page.locator('#local-area');
  await expect(area).toHaveValue('');
  await expect(page.getByRole('heading',{level:1})).toHaveText('My neighbourhood');
  await area.selectOption('hillingdon');
  await expect(page.getByRole('heading',{level:1})).toHaveText('My Hillingdon');
  await expect(page.locator(noticeLink(local))).toBeVisible();
  await expect(page.locator(noticeLink(other)+','+noticeLink(expired))).toHaveCount(0);
  await page.locator(noticeLink(local)).click();
  await expect(page.locator('#modal')).toContainText(local.title);
  await expect(page.locator('#areaName')).toHaveText('Hillingdon');
  await page.goto('/whats-on/');
  await expect(page.locator('#basics [name=area]')).toHaveValue('hillingdon');
  await page.goto('/');
  await expect(page.locator('#area')).toHaveValue('hillingdon');
  await page.locator('#area').selectOption('all');
  await page.goto(path);
  await expect(area).toHaveValue('');
  await expect(page.locator(noticeLink(other))).toBeVisible();
});

test('Saved brings together calendar dates, public notices and services saved in this tab',async({page})=>{
  await page.goto('/whats-on/');
  const button=page.locator('#results .card .save').first();
  const [id,date]=(await button.getAttribute('data-save')).split('@');
  await button.click();
  await page.goto('/community/');
  await page.getByRole('button',{name:'Save '+local.title,exact:true}).click();
  const service=events.find(e=>e.resourceId).resourceId;
  await page.goto('/#service/'+service);
  await page.locator('#service-details .local-save').click();
  await page.keyboard.press('Escape');
  const count=page.locator('[data-saved-count]');
  await expect(count).toHaveText('3');
  await page.locator('header a[href="/neighbourhood/#saved"]').click();
  await expect(page.locator('a[href="/whats-on/#event/'+id+'/'+date+'"]')).toBeVisible();
  await expect(page.locator(noticeLink(local))).toBeVisible();
  await expect(page.locator('a[href="/#service/'+service+'"]')).toBeVisible();
  await expect(page.locator(noticeLink(other))).toHaveCount(0);
  await page.locator('button[data-local-kind="service"]').click();
  await expect(count).toHaveText('2');
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  await expect(count).toHaveText('3');
  await expect(page.locator('a[href="/#service/'+service+'"]')).toBeVisible();
});

test('the local overview is accessible and fits with large text at phone width',async({page})=>{
  await page.goto(path);
  await page.locator('#local-area').selectOption('kensington-chelsea');
  await page.locator('#reading-options summary').click();
  await page.locator('#larger-text').click();
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:360,height:800});
  await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
  const result=await new AxeBuilder({page}).analyze();
  expect(result.violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)])).toEqual([]);
});
