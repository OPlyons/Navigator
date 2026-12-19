import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import {interceptSentry} from './support.js';

const season=JSON.parse(fs.readFileSync('config/christmas-2026.json','utf8'));
const noOverflow=async page=>expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
async function audit(page){
 const scan=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice']).analyze();
 expect(scan.violations.map(r=>[r.id,r.nodes.map(n=>n.target)])).toEqual([]);
}
test.beforeEach(async({page})=>{
 await interceptSentry(page);
 await page.clock.setFixedTime(new Date('2026-12-19T11:30:00Z'));
});
test('the paired shortcuts and Christmas guide work on desktop and phone',async({page})=>{
 await page.goto('/');
 await expect(page.locator('#energy-toggle + #crisis-help-button')).toBeVisible();
 const energy=page.locator('#energy-toggle');
 await expect(energy.locator('svg')).toBeVisible();
 const a=await energy.boundingBox(),b=await page.locator('#crisis-help-button').boundingBox();
 expect(a.x+a.width).toBeLessThan(b.x);
 expect(Math.abs(a.y-b.y)).toBeLessThan(4);
 await energy.click();
 if(season.showButton)await page.locator('.winter-link').click();
 else await page.goto('/christmas/');
 await expect(page.locator('#energy-toggle')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#day article:visible')).toHaveCount(3);
 await page.locator('#day .more-help').click();
 await expect(page.locator('#day article:visible')).toHaveCount(6);
 await page.locator('#winter-area').selectOption('hillingdon');
 await page.locator('#choices [href="#warm"]').click();
 await expect(page.locator('#warm article:visible').first()).toContainText('Hillingdon');
 await expect(page.locator('#warm article:visible')).toHaveCount(2);
 await page.reload();
 await expect(page.locator('#warm')).toBeVisible();
 await noOverflow(page);
 await audit(page);
});
test('gifts and gatherings expire in London time and the guide reflows with larger text',async({page})=>{
 await page.goto('/christmas/#gifts');
 await page.locator('#winter-area').selectOption('barnet');
 const grotto=page.getByRole('heading',{name:/Tarling Road/});
 await expect(grotto).toBeVisible();
 await page.clock.setFixedTime(new Date('2026-12-19T15:01:00Z'));
 await page.reload();
 await expect(grotto).toBeHidden();
 await expect(page.locator('#gifts article:visible').first()).toContainText('Salvation Army');
 await page.setViewportSize({width:320,height:740});
 await page.locator('#reading-options summary').click();
 await page.locator('#larger-text').click();
 await page.keyboard.press('Escape');
 await noOverflow(page);
 await audit(page);
 await page.clock.setFixedTime(new Date('2026-12-26T00:01:00Z'));
 await page.goto('/christmas/#day');
 await expect(page.locator('#day article:visible')).toHaveCount(0);
 await expect(page.locator('#day .result-count')).toContainText('has passed');
 await page.goto('/christmas/');
 await expect(page.locator('#warm')).toBeVisible();
});
test('pet support is available from the guides, directory and search',async({page})=>{
 await page.goto('/guides/');
 await page.locator('a[href="/guides/pets/"]').first().click();
 await expect(page.getByRole('heading',{name:'Help with pets'})).toBeVisible();
 await expect(page.locator('.pet-section article')).toHaveCount(8);
 await noOverflow(page);await audit(page);
 await page.locator('#food a[href^="/#service/"]').click();
 await expect(page.locator('#service-details')).toContainText('Blue Cross');
 await page.goto('/');
 await page.locator('#service-search').fill('pet food');
 await page.locator('#navigator-submit').click();
 await expect(page.locator('#navigator-results')).toContainText('Blue Cross');
 await expect(page.locator('#navigator-missing')).toBeHidden();
 await page.goto('/');await page.reload();
 await page.locator('#service-search').fill('help with my vet bills');
 await page.locator('#navigator-submit').click();
 await expect(page.locator('#navigator-result-summary')).toContainText('vet bills and care');
 await expect(page.locator('#navigator-results')).toContainText('PDSA');
 await expect(page.locator('#navigator-missing')).toBeHidden();
});
test('returning visitors get the current Low energy shortcut across sections',async({page})=>{
 const old=[];
 await page.route(/\/assets\/(?:reading-navigation\.js|(?:guides|neurodiversity|support-pages)\.css)(?:\?.*)?$/,route=>{
  old.push(route.request().url());
  return route.fulfill({status:200,contentType:'text/plain',body:''});
 });
 for(const path of ['/christmas/','/guides/pets/','/whats-on/','/guides/','/neurodiversity/']){
  await page.goto(path);
  await expect(page.locator('#energy-toggle + #crisis-help-button')).toBeVisible();
  await noOverflow(page);
 }
 expect(old).toEqual([]);
});
