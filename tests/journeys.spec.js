import {test,expect} from '@playwright/test';
import {mockNavigator,interceptSentry,keepSearchInBrowser,openSupport,openMainNavigation,housingIntent,records} from './support.js';

test.beforeEach(async({page})=>{await interceptSentry(page);});
test('standalone home and navigation open the navigator',async({page,isMobile})=>{
 const homeLink=page.getByRole('banner').getByRole('link',{name:'Community Navigator home',exact:true});
 const heading=page.locator('.page.active h1');
 const homeTitle='Find support near you.';
 async function visit(label){
  const navigation=await openMainNavigation(page);
  await navigation.getByRole('link',{name:label,exact:true}).click();
 }
 await page.goto('/');
 await expect(heading).toHaveText(homeTitle);
 await expect(page).toHaveTitle(homeTitle+' | Community Navigator');
 await expect(page.locator('#service-search')).toBeEnabled();
 const navigation=await openMainNavigation(page);
 await expect(navigation.getByRole('link')).toHaveText(['Find support','My neighbourhood','What’s On',...(isMobile?[]:['Corkboard']),'Practical guides','Neurodiversity','Printable directories','Contact and help']);
 await expect(navigation.locator('[aria-current="page"]')).toHaveText('Find support');
 await expect(homeLink).toHaveAttribute('href','#support');
 await expect(homeLink.locator('svg')).toBeVisible();
 await expect(page.locator('a[href*="dtp.lxportal.space"]')).toHaveCount(0);
 await visit('What’s On');
 await expect(page).toHaveURL(/\/whats-on\/$/);
 await expect(page.getByRole('heading',{level:1,name:'What’s On',exact:true})).toBeVisible();
 await expect(page.locator('#primary-nav [aria-current="page"]')).toHaveText('What’s On');
 await expect(page.locator('#q')).toBeVisible();
 await visit('Practical guides');
 await expect(page).toHaveURL(/\/guides\/$/);
 await expect(page.getByRole('heading',{level:1,name:'Practical guides',exact:true})).toBeVisible();
 await expect(page.locator('#primary-nav [aria-current="page"]')).toHaveText('Practical guides');
 await visit('Printable directories');
 await expect(page).toHaveURL(/\/#resources$/);
 await expect(heading).toHaveText('Printable local directories');
 await expect(page).toHaveTitle('Printable local directories | Community Navigator');
 await expect(page.locator('#primary-nav [aria-current="page"]')).toHaveText('Printable directories');
 await visit('Find support');
 await expect(heading).toHaveText(homeTitle);
 await expect(page.locator('#service-search')).toBeEnabled();
 await visit('Contact and help');
 await expect(page).toHaveURL(/\/#contact$/);
 await homeLink.click();
 await expect(page).toHaveURL(/\/#support$/);
 await expect(heading).toHaveText(homeTitle);
});
test('My neighbourhood and Saved reflect the active view in the header',async({page})=>{
 await page.route('**/api/corkboard',route=>route.fulfill({json:{notices:[]}}));
 await page.goto('/');
 const header=page.getByRole('banner');
 const active=header.locator('[aria-current=page]');
 const navigation=await openMainNavigation(page);
 await navigation.getByRole('link',{name:'My neighbourhood',exact:true}).click();
 await expect(active).toHaveAttribute('href','/neighbourhood/');
 await header.getByRole('link',{name:/^Saved/}).click();
 await expect(page).toHaveURL(/\/neighbourhood\/#saved$/);
 await expect(active).toHaveAttribute('href','/neighbourhood/#saved');
 await page.goBack();
 await expect(active).toHaveAttribute('href','/neighbourhood/');
});
test.describe('navigation without JavaScript',()=>{
 test.use({javaScriptEnabled:false});
 test('the main links and crisis help remain visible without opening a menu',async({page})=>{
  for(const path of ['/','/community/']){
   await page.goto(path);
   const header=page.getByRole('banner');
   const nav=header.getByRole('navigation',{name:'Main navigation'});
   await expect(nav.getByRole('link')).toHaveCount(8);
   await expect(nav.getByRole('link',{name:'My neighbourhood'})).toBeVisible();
   await expect(header.getByRole('link',{name:'Crisis help'})).toBeVisible();
  }
 });
});
test('staff area links open matching support without sharing form information',async({page})=>{
 await page.goto('/#area-harrow');await expect(page.locator('#area')).toHaveValue('harrow');await expect(page.locator('#resource-list article').first()).toBeVisible();
 await expect(page.locator('#resource-list article').first().locator('.checked')).toBeVisible();
 await expect(page.locator('#resource-list article').first().locator('.checked')).toContainText('Last source check:');
});
test('the Support wizard explains everyday searches, has one submit and sends nothing while typing',async({page})=>{
 const calls=await mockNavigator(page);await openSupport(page);
 const wizard=page.getByRole('search',{name:'Search groups, activities and support'});
 await expect(wizard.getByRole('heading',{name:'Support wizard',exact:true})).toBeVisible();
 await expect(wizard.locator('button[type=submit]')).toHaveCount(1);
 await expect(wizard.getByRole('button',{name:'Search',exact:true})).toBeVisible();
 await expect(wizard.getByRole('textbox')).toHaveAccessibleDescription(/I need a sofa.*I have no food.*I’m lonely.*Leave out personal details/);
 expect(await page.locator('#navigator-warning').evaluate(el=>el.compareDocumentPosition(document.getElementById('navigator-submit'))&Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();
 await page.locator('#service-search').fill('Housing and benefits in Brent');await expect(page.locator('#navigator-results')).toBeHidden();expect(calls).toHaveLength(0);
});
test('AI returns canonical distinct options and clear next steps',async({page})=>{
 const calls=await mockNavigator(page);await openSupport(page);await page.locator('#service-search').fill('I need somewhere to stay tonight and benefits help in Brent');await page.locator('#navigator-submit').click();
 await expect(page.locator('#navigator-cards article')).toHaveCount(3);await expect(page.locator('#navigator-cards article').first()).toHaveAttribute('data-resource-id','brent-housing');
 await expect(page.locator('#navigator-cards article').first().locator('.navigator-checked')).toBeVisible();
 const ids=await page.locator('#navigator-cards article').evaluateAll(els=>els.map(e=>e.dataset.resourceId));expect(ids.filter(id=>records.find(r=>r.id===id).name.includes('Citizens Advice')).length).toBeLessThanOrEqual(1);
 await expect(page.locator('#navigator-cards')).toContainText('Next step:');await expect(page.locator('#navigator-route-note')).toContainText('do not show available beds');expect(calls).toHaveLength(1);
 expect(new URL(page.url()).search).toBe('');await expect(page.locator('#navigator-result-heading')).toBeFocused();
});
test('area refinement, more results, change search and reset do not add AI calls',async({page})=>{
 const calls=await mockNavigator(page);await openSupport(page);await page.locator('#service-search').fill('Housing and benefits in Brent tonight');await page.locator('#navigator-submit').click();await expect(page.locator('#navigator-results')).toBeVisible();
 await page.locator('#area').selectOption('harrow');await expect(page.locator('#navigator-cards article').first()).toHaveAttribute('data-resource-id','harrow-housing');
 await page.locator('#navigator-more-summary').click();await expect(page.locator('#navigator-more-list article').first()).toBeVisible();
 await page.locator('#navigator-edit').click();await expect(page.locator('#service-search')).toBeFocused();expect(calls).toHaveLength(1);
 await page.locator('#navigator-clear-results').click();await expect(page.locator('#service-search')).toHaveValue('');await expect(page.locator('#area')).toHaveValue('');await expect(page.locator('#navigator-results')).toBeHidden();
});
test('personal identifiers are blocked before the AI request',async({page})=>{
 const calls=await mockNavigator(page);await openSupport(page);
 for(const query of ['NHS number 123 456 7890 needs housing','someone@example.test needs support','DOB 01/02/1990','My name is Example Person and I need advice']){
  await page.locator('#service-search').fill(query);await page.locator('#navigator-submit').click();await expect(page.locator('#navigator-status')).toContainText('remove personal information');
 }
 expect(calls).toHaveLength(0);
});
test('the Search button still finds directory matches if the provider is unavailable',async({page})=>{
 await page.route('**/api/navigate',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"unavailable"}'}));
 await openSupport(page);await page.locator('#service-search').fill('AA meetings in Brent');await page.locator('#navigator-submit').click();await expect(page.locator('#navigator-result-summary')).toContainText('Brent');await expect(page.locator('#navigator-cards')).toContainText('Alcoholics Anonymous');
});
test('directory filters and one clear action work without AI',async({page})=>{
 const calls=await mockNavigator(page);await openSupport(page);await keepSearchInBrowser(page);await page.locator('#area').selectOption('harrow');await page.locator('[data-activity="move"]').click();
 await expect(page.locator('#resource-list article').first()).toBeVisible();await page.locator('#service-search').fill('cycling');await page.getByRole('button',{name:'Search',exact:true}).click();await expect(page.locator('#resource-list')).toContainText(/cycling/i);
 await page.locator('#clear-filters').click();await expect(page.locator('#service-search')).toHaveValue('');await expect(page.locator('#resource-count')).toContainText(records.length+' listings');expect(calls).toHaveLength(0);
});
test('larger text and phone layouts have no sideways overflow',async({page})=>{
 await mockNavigator(page);await openSupport(page);await page.locator('#reading-options > summary').click();await page.locator('#larger-text').click();
 expect(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBeTruthy();
 await page.locator('#service-search').fill('Housing and benefits in Brent tonight');await page.locator('#navigator-submit').click();await expect(page.locator('#navigator-cards article')).toHaveCount(3);
 expect(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBeTruthy();
});
