import {test,expect} from '@playwright/test';

test('disclosures keep native keyboard controls and show the same states without motion',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.goto('/neurodiversity/');
 const topic=page.locator('.nd-topic').first();
 const summary=topic.locator('summary');
 const indicator=()=>summary.evaluate(s=>{
  const style=getComputedStyle(s,'::after');
  return {content:style.content,duration:parseFloat(style.transitionDuration),size:style.backgroundSize};
 });
 await summary.focus();
 const closed=await indicator();
 expect(closed.content).toBe('""');
 expect(closed.duration).toBeGreaterThan(0);
 await summary.press('Enter');
 await expect(topic).toHaveJSProperty('open',true);
 await expect(summary).toBeFocused();
 await page.emulateMedia({reducedMotion:'reduce'});
 const open=await indicator();
 expect(open.duration).toBe(0);
 expect(open.size).not.toBe(closed.size);
 await summary.press('Space');
 await expect(topic).toHaveJSProperty('open',false);
 expect((await indicator()).size).toBe(closed.size);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('#energy-toggle').click();
 await summary.click();
 await expect(topic).toHaveJSProperty('open',true);
 expect(await indicator()).toEqual(open);
});
