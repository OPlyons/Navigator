import {test,expect} from '@playwright/test';
import {interceptSentry,keepSearchInBrowser,mockNavigator,openSupport} from './support.js';

test('borough searches include London groups and respect the SASH catchment',async({page})=>{
  await interceptSentry(page);
  const calls=await mockNavigator(page);
  await openSupport(page);
  await keepSearchInBrowser(page);
  const search=page.locator('#service-search'),results=page.locator('#resource-list');
  for(const [area,query,expected] of [
    ['brent','Atypiqueers','Atypical LGBTQ+ group at London Friend'],
    ['islington','Antidote','Antidote at London Friend'],
    ['westminster','SASH','SASH London']
  ]){
    await page.locator('#area').selectOption(area);
    await search.fill(query);
    await search.press('Enter');
    await expect(results).toContainText(expected);
  }
  await page.locator('#area').selectOption('camden');
  await expect(page.locator('#resource-count')).toContainText('matching “SASH”');
  await expect(results).not.toContainText('SASH London');
  expect(calls).toHaveLength(0);
});
