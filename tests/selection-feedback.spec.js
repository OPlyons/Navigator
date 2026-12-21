import {test,expect} from '@playwright/test';
import {interceptSentry,openSupport} from './support.js';

test('a filter fills once when chosen and stays clear without motion',async({page})=>{
 await interceptSentry(page);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.addInitScript(()=>{
  window.fills=new WeakMap();
  document.addEventListener('transitionrun',e=>{
   if(e.propertyName==='background-size'&&!e.pseudoElement)
    window.fills.set(e.target,(window.fills.get(e.target)||0)+1);
  });
 });
 const fills=button=>button.evaluate(el=>window.fills.get(el)||0);
 const duration=button=>button.evaluate(el=>parseFloat(getComputedStyle(el).transitionDuration));

 await openSupport(page);
 const area=page.locator('#borough-map [data-area=brent]');
 await area.press('Enter');
 await expect.poll(()=>fills(area)).toBe(1);
 await page.locator('[data-activity=money]').press('Space');
 await expect(area).toHaveAttribute('aria-pressed','true');
 expect(await fills(area)).toBe(1);

 await page.goto('/whats-on/');
 const free=page.locator('[data-quick=cost]');
 await free.click();
 await expect.poll(()=>fills(free)).toBe(1);
 await page.emulateMedia({reducedMotion:'reduce'});
 await expect(free).toHaveAttribute('aria-pressed','true');
 expect(await duration(free)).toBe(0);

 await page.route('**/api/corkboard',r=>r.fulfill({json:{notices:[]}}));
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.goto('/community/');
 const category=page.locator('#category');
 await category.click();
 await page.locator('[data-category=Events]').click();
 await expect(category).toBeFocused();
 await expect.poll(()=>fills(category)).toBe(1);
 await page.locator('#reading summary').click();
 await page.locator('[data-setting=energy]').click();
 await page.keyboard.press('Escape');
 const choose=page.locator('#choose');
 await choose.click();
 await page.locator('[data-area=brent]').click();
 await expect(choose).toBeFocused();
 await expect(choose).toHaveText('Brent');
 expect(await duration(choose)).toBe(0);
 expect(await fills(choose)).toBe(0);
});
