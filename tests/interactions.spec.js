import {test,expect} from '@playwright/test';
import {interceptSentry,openMainNavigation} from './support.js';

const style=(locator,property,pseudo=null)=>locator.evaluate((el,[key,part])=>
 getComputedStyle(el,part).getPropertyValue(key),[property,pseudo]);

test('arrows, pen lines and lifted icons keep the same controls in both motion settings',async({page,isMobile})=>{
 await interceptSentry(page);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.goto('/');
 const arrow=page.locator('.start-activities');
 await page.locator('.start-search').press('Tab');
 await expect(arrow).toBeFocused();
 await expect(arrow).toHaveAccessibleName('I want something to do');
 expect(await style(arrow,'animation-name','::after')).toBe('nv-relay');
 await page.emulateMedia({reducedMotion:'reduce'});
 expect(await style(arrow,'animation-name','::after')).toBe('none');
 await expect(arrow).toBeFocused();
 await page.emulateMedia({reducedMotion:'no-preference'});
 const nav=await openMainNavigation(page);
 const guides=nav.locator('[data-nav=guides]');
 // After a touch opens the menu, move to the link with an actual keyboard.
 await nav.locator('.calendar-nav-link').press('Tab');
 if(!isMobile){
  const corkboard=nav.locator('[data-nav=community]');
  await expect(corkboard).toBeFocused();
  await corkboard.press('Tab');
 }
 await expect(guides).toBeFocused();
 await expect.poll(()=>style(guides,'background-size')).toBe('100% 2px');
 await guides.press('Enter');
 const first=page.locator('.guide-group a').first();
 await first.focus();
 const icon=first.locator('.pg-icon');
 await expect.poll(()=>style(icon,'rotate')).toBe('-4deg');
 await page.locator('#energy-toggle').click();
 await first.focus();
 expect(await style(icon,'rotate')).toBe('none');
 await page.goto('/');
 await arrow.focus();
 expect(await style(arrow,'animation-name','::after')).toBe('none');
 await expect(page.locator('#crisis-help-button')).toBeInViewport();
});

test('the corkboard stays still in both reading modes and never confirms a missing receipt',async({page})=>{
 const publishedAt=Date.now()-1000;
 const notice={id:'a'.repeat(32),area:'brent',category:'Events',colour:'pink',title:'Local group',
  body:'An example activity at the library.',publishedAt,expiresAt:publishedAt+28*86400000};
 await page.route('**/api/corkboard',r=>r.fulfill({json:{notices:[notice]}}));
 let attempts=0;
 await page.route('**/api/corkboard/submit',r=>r.fulfill({json:{receipt:++attempts===1?' ':'example-confirmed'}}));
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/community/');
 const tile=page.locator('.tile');
 const still=await style(tile,'transform');
 await tile.locator('.open').focus();
 expect(await style(tile,'transform')).toBe(still);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('#reading summary').click();
 await page.locator('[data-setting=energy]').click();
 await page.keyboard.press('Escape');
 await tile.locator('.open').focus();
 expect(await style(tile,'transform')).toBe(still);
 await page.locator('.pin-action').click();
 await page.selectOption('[name=area]','brent');
 await page.selectOption('[name=category]','Events');
 await page.fill('[name=title]',notice.title);
 await page.fill('[name=body]',notice.body);
 await page.check('[name=consent]');
 const send=page.locator('#submit');
 await send.click();
 await expect(page.locator('#formError')).toBeVisible();
 await expect(send).toBeEnabled();
 await expect(page.locator('.nv-confirmed')).toHaveCount(0);
 await send.click();
 await expect(page.locator('#receipt')).toHaveText('example-confirmed');
 await expect(send).toHaveText('Submitted for review');
 await expect(send).toBeDisabled();
 expect(await style(send,'animation-name','::before')).toBe('none');
 await expect(page.locator('#dialogTitle')).toBeFocused();
 expect(attempts).toBe(2);
});
