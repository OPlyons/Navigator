import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {testDatabase} from './local-board.mjs';
import {releaseReviewed} from '../maintenance/community/review.mjs';
import worker from '../community/worker.mjs';
import {interceptSentry} from './support.js';

// Route the browser through the real handler, with local SQLite instead of D1.
test('A submitted picture needs private approval, then appears and can be reported',async({page})=>{
 const {db,env}=testDatabase();
 const origin='https://navigator.lxportal.space';
 try{
  await interceptSentry(page);
  await page.route('**/api/corkboard**',async route=>{
   const sent=route.request(), method=sent.method(), headers=sent.headers();
   const url=new URL(sent.url());
   if(method==='POST'){
    expect(headers.origin).toEqual(url.origin);
    headers.origin=origin;
   }
   const req=new Request(origin+url.pathname+url.search,{method,headers,body:sent.postDataBuffer()});
   const response=await worker.fetch(req,env);
   await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
  });
  await page.goto('/');
  await page.locator('.community-link').click();
  await expect(page.locator('.guide')).toHaveCount(4);
  await page.locator('.pin-action').click();
  await page.selectOption('[name=area]','brent');
  await page.selectOption('[name=category]','Events');
  await page.fill('[name=title]','Book club');
  await page.fill('[name=body]','An event in the library on Saturday.');
  await page.check('[name=consent]');
  await page.setInputFiles('#file','public/community/canal.webp');
  await expect(page.locator('#preview')).toBeVisible();
  await page.fill('[name=alt]','Canal in London');
  await page.locator('#submit').click();
  await expect(page.locator('#receipt')).toBeVisible();
  const pending=db.prepare('SELECT * FROM pending_review').get();
  await expect(page.locator('#receipt')).toHaveText(pending.receipt);
  await page.goto('/community/#board/brent');
  await page.reload();
  await expect(page.locator('.guide')).toHaveCount(4);
  await expect(page.getByText('Book club')).toHaveCount(0);
  const {sql,params}=releaseReviewed(pending,pending.pictureKey);
  db.prepare(sql).get(...params);
  await page.reload();
  await page.locator('.open').click();
  await expect(page.locator('#material canvas')).toBeVisible();
  await page.locator('#modal [data-cmd=bookmark]').click();
  await page.locator('#modal [data-cmd=close]').first().click();
  await page.locator('#saved').click();
  await page.locator('.open').click();
  await page.locator('#modal [data-cmd=report]').click();
  await page.selectOption('[name=reason]','privacy');
  await page.locator('#report [type=submit]').click();
  await expect(page.getByText('Notice reported')).toBeVisible();
  expect(db.prepare('SELECT count(*) n FROM public_notices').get().n).toBe(0);
  await page.reload();
  await expect(page.locator('.open')).toHaveCount(0);
 }finally{await page.unrouteAll({behavior:'wait'});db.close();}
});

test('The board, compose form and privacy page are accessible with no queue data',async({page})=>{
 await page.route('**/api/corkboard',r=>r.fulfill({json:{notices:[]}}));
 const check=async()=>expect((await new AxeBuilder({page}).analyze()).violations.map(x=>x.id)).toEqual([]);
 await page.goto('/community/');
 await expect(page.locator('.guide')).toHaveCount(4);
 await check();
 await page.locator('.pin-action').click();
 await check();
 await page.goto('/community/privacy/');
 await check();
});

test('Pictures on selected notices respect reading options and uploaded material',async({page})=>{
 const publishedAt=Date.now()-1000;
 const sample={area:'brent',category:'Events',colour:'yellow',title:'A free activity',body:'Find out more.',
  publishedAt,expiresAt:publishedAt+28*86400000};
 const notices=['08d8e3bc4cd34452bd613ee0abec36e5','13c9ea3545d646518650582e8df491cf','0'.repeat(32)]
  .map(id=>({...sample,id}));
 await page.route('**/api/corkboard',r=>r.fulfill({json:{notices}}));
 await page.goto('/community/');
 const art=page.locator('#board .notice-spot, #board .notice-photo');
 await expect(art).toHaveCount(2);
 await expect(page.locator('#board .notice-photo')).toHaveAttribute('alt','');
 await expect(page.locator('#board .notice-spot')).toHaveAttribute('aria-hidden','true');
 await expect(page.locator('.open').last().locator('.notice-photo,.notice-spot,.drawing')).toHaveCount(0);
 const upload=await page.evaluate(async notice=>{
  const {noticeArt}=await import('/community/notice-art.js');
  return noticeArt({...notice,hasPicture:true});
 },notices[0]);
 expect(upload).toBeNull();
 await page.locator('.open').nth(1).click();
 await expect(page.locator('#modal .notice-spot')).toHaveAccessibleName(/bowl of soup/);
 await page.keyboard.press('Escape');
 for(const mode of ['plain','energy']){
  await page.locator('#reading summary').click();
  const option=page.locator(`[data-setting="${mode}"]`);
  await option.click();
  await expect(art).toHaveCount(0);
  await option.click();
  await expect(art).toHaveCount(2);
  await page.keyboard.press('Escape');
 }
});
