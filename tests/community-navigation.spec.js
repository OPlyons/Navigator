import {test,expect} from '@playwright/test';
import {interceptSentry} from './support.js';

const shortcuts=['.community-link','#reading-options summary','#energy-toggle','#crisis-help-button'];
test.beforeEach(async({page})=>{await interceptSentry(page);});

test('every shared header offers Community corkboard without opening the menu',async({page,isMobile})=>{
 for(const route of ['/','/whats-on/','/guides/','/guides/pets/','/neurodiversity/','/christmas/']){
  await page.goto(route);
  const link=page.locator('.navigator-masthead').getByRole('link',{name:'Community corkboard',exact:true});
  await expect(link).toHaveAttribute('href','/community/');
  await expect(link).toBeInViewport({ratio:1});
  if(isMobile)await expect(page.locator('#primary-nav')).toBeHidden();
 }
});

test('the Community corkboard link opens the board and matches its heading',async({page})=>{
 await page.route('**/api/corkboard',route=>route.fulfill({json:{notices:[]}}));
 await page.goto('/');
 const link={name:'Community corkboard',exact:true};
 await page.getByRole('link',link).click();
 await expect(page).toHaveURL(/\/community\/$/);
 await expect(page.getByRole('heading',link)).toBeVisible();
 const menu=page.locator('#toggle');
 if(await menu.isVisible())await menu.click();
 const current=page.locator('#nav').getByRole('link',link);
 await expect(current).toHaveAttribute('aria-current','page');
 if(await menu.isVisible())await menu.click();
 await page.setViewportSize({width:913,height:800});
 await page.locator('#reading summary').click();
 await page.locator('[data-setting=large]').click();
 await page.keyboard.press('Escape');
 await page.evaluate(()=>document.fonts.ready);
 await expect(current).toBeInViewport({ratio:1});
 await expect(page.locator('.mast .crisis')).toBeInViewport({ratio:1});
});

test('corkboard and support shortcuts stay accessible at narrow widths and with larger text',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>document.fonts.ready);
 await page.locator('#energy-toggle').click();
 for(const large of [false,true]){
  if(large){
   await page.locator('#reading-options summary').click();
   await page.locator('#larger-text').click();
   await page.setViewportSize({width:881,height:800});
   await page.locator('.community-link').click({trial:true});
   await page.keyboard.press('Escape');
  }
  for(const width of [320,390,768,1150,1280,1440,1680]){
   await page.setViewportSize({width,height:800});
   const geometry=await page.evaluate(selectors=>{
    const visible=selectors.every(selector=>{
     const {x,y,width,height}=document.querySelector(selector).getBoundingClientRect();
     return width>0&&height>0&&x>=0&&y>=0&&x+width<=innerWidth&&y+height<=innerHeight;
    });
    const rows=new Set([...document.querySelectorAll('#primary-nav a')].map(a=>a.offsetTop)).size;
    return {visible,rows,overflow:document.documentElement.scrollWidth-innerWidth};
   },shortcuts);
   expect(geometry.visible,'Header shortcuts at '+width+'px').toBe(true);
   expect(geometry.overflow,'Page overflow at '+width+'px').toBeLessThanOrEqual(1);
   if(width>=1150)expect(geometry.rows,'Menu rows at '+width+'px').toBe(1);
  }
 }
});
