import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {mockNavigator,interceptSentry} from './support.js';
import {loadEvents} from '../scripts/build-whats-on.mjs';

const events=await loadEvents(process.cwd());
const fixed=new Date(events.map(e=>e.checked).sort().at(-1)+'T00:01:00Z');
const noOverflow=async page=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
async function audit(page){
 const scan=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','best-practice']).analyze();
 expect(scan.violations.map(r=>[r.id,r.nodes.map(n=>n.target)])).toEqual([]);
}
test.beforeEach(async({page})=>{
 await interceptSentry(page);await page.clock.setFixedTime(fixed);await page.goto('/');
 await expect(page.locator('#service-search')).toBeEnabled();
});
test('the four starting points open the search, hospital, guided choices and activities',async({page})=>{
 const calls=await mockNavigator(page);
 const start=page.locator('.home-start');
 await expect(start.locator('a,button')).toHaveCount(4);
 await start.getByText('I need some support').click();
 await expect(page.locator('#service-search')).toBeFocused();
 await start.getByText('I’m leaving hospital').click();
 await expect(page.locator('#after-hospital-dialog')).toBeVisible();
 await page.keyboard.press('Escape');await expect(page.locator('.start-hospital')).toBeFocused();
 await page.locator('#start-unsure').click();
 await expect(page.locator('#start-area')).toBeHidden();
 await page.locator('[data-need="peers"]').click();
 await page.locator('#start-back').click();
 await expect(page.locator('[data-need="peers"]')).toBeFocused();
 await page.locator('[data-need="meet"]').click();
 await page.locator('#start-area').selectOption('hillingdon');
 await page.locator('#start-show').click();
 await expect(page.locator('#resource-results-heading')).toBeFocused();
 await expect(page.locator('#area')).toHaveValue('hillingdon');
 await expect(page.locator('#resource-list article').first()).toBeVisible();
 await expect(page.locator('[data-activity=meet]')).toHaveAttribute('aria-pressed','true');
 expect(calls).toHaveLength(0);
 await start.getByText('I want something to do').click();
 await expect(page.locator('#basics [name=area]')).toHaveValue('hillingdon');
 await expect(page).toHaveURL(/\/whats-on\/$/);
 await expect(page.locator('#results .card').first()).toBeVisible();
});
test('low energy pages directory and wizard results without resending searches',async({page})=>{
 const calls=await mockNavigator(page);
 const mode=page.locator('#energy-toggle');
 await mode.click();
 await expect(page.locator('#area-map-panel')).toBeHidden();
 await expect(page.locator('#crisis-help-button')).toBeVisible();
 await page.locator('#area').selectOption('hillingdon');
 const list=page.locator('#resource-list article');
 await expect(list).toHaveCount(3);
 const first=await list.first().locator('h3').innerText();
 await page.locator('#more-resources').click();
 await expect(list).toHaveCount(3);await expect(list.first().locator('h3')).not.toHaveText(first);
 await page.locator('#previous-resources').click();await expect(list.first().locator('h3')).toHaveText(first);
 await page.locator('#navigator-reset').click();
 await page.locator('#service-search').fill('Housing and benefits in Brent tonight');
 await page.locator('#navigator-submit').click();
 const matches=page.locator('#navigator-cards article');
 await expect(matches).toHaveCount(3);
 await page.locator('#navigator-results .energy-page').last().click();
 await expect(matches).toHaveCount(3);
 await mode.click();await expect(page.locator('#area-map-panel')).toBeVisible();
 await expect(page.locator('#navigator-more')).toBeVisible();
 expect(calls).toHaveLength(1);
});
test('low energy follows the tab and the calendar guide asks one question at a time',async({page})=>{
 await page.locator('#energy-toggle').click();
 await page.locator('.start-activities').click();
 const cards=page.locator('#results .card');
 await expect(cards).toHaveCount(3);
 await expect(page.locator('#energy-toggle')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#org-featured')).toBeHidden();
 const id=await cards.first().getAttribute('data-key');
 await page.locator('#more').click();await expect(cards).toHaveCount(3);
 await expect(cards.first()).not.toHaveAttribute('data-key',id);
 await page.locator('#previous-ideas').click();await expect(cards.first()).toHaveAttribute('data-key',id);
 await page.locator('#guide').click();
 for(let i=0;i<5;i++){
  await expect(page.locator('#guided select:visible')).toHaveCount(1);
  await page.locator('#guide-next').click();
 }
 await expect(page.locator('#guided select:visible')).toHaveCount(1);
 await page.locator('#guide-back').click();
 await expect(page.locator('#questions [name=cost]')).toBeVisible();
 await page.locator('#guide-next').click();await page.locator('#guided [value=go]').click();
 await expect(cards).toHaveCount(3);
 await page.locator('#energy-options').click();
 await expect(page.locator('#org-featured')).toBeVisible();
 await page.locator('#energy-toggle').click();await expect(cards).toHaveCount(12);
 await page.reload();await expect(page.locator('#energy-toggle')).toHaveAttribute('aria-pressed','false');
});
test('low energy is accessible at narrow widths with other reading preferences',async({page})=>{
 await page.setViewportSize({width:320,height:740});
 await page.locator('#reading-options summary').click();
 for(const id of ['larger-text','reduce-colours','hide-pictures'])await page.locator('#'+id).click();
 await page.locator('#reading-options .energy-toggle').click();
 await page.keyboard.press('Escape');await noOverflow(page);
 await expect(page.locator('.home-start svg').first()).toBeHidden();
 await page.locator('#start-unsure').click();await noOverflow(page);await audit(page);
 await page.keyboard.press('Escape');
 await page.locator('.start-activities').click();await expect(page.locator('#results .card')).toHaveCount(3);
 await noOverflow(page);await audit(page);
 await page.locator('#energy-toggle').click();
 await expect(page.locator('html')).toHaveClass(/large/);
 await expect(page.locator('html')).toHaveClass(/reduced-colours/);
 await expect(page.locator('html')).toHaveClass(/no-pictures/);
});
