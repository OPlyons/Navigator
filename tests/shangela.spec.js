import {test,expect} from '@playwright/test';
import {interceptSentry} from './support.js';

const fundraiser = 'https://www.gofundme.com/f/help-our-staffy-shangela-get-chemotherapy-for-lymphoma-vpasy';

test('Shangela’s card is optional and keeps a direct link to GoFundMe', async ({page}) => {
  await interceptSentry(page);
  const requests = [];
  await page.route('https://www.gofundme.com/**', async route => {
    requests.push(route.request());
    await route.fulfill({contentType:'text/html',body:'<p>Fundraiser preview</p>'});
  });
  await page.goto('/');
  const link = page.getByRole('link', {name:'Shangela’s GoFundMe'});
  await expect(link).toHaveAttribute('href',fundraiser);
  await expect.poll(() => link.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('#shangela-card iframe')).toHaveCount(0);
  expect(requests).toHaveLength(0);
  await link.press('Enter');
  const dialog = page.getByRole('dialog',{name:'Shangela’s treatment'});
  await expect(dialog.getByRole('link')).toHaveAttribute('href',fundraiser);
  await expect(dialog.frameLocator('iframe').getByText('Fundraiser preview')).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0].url().split('?')[0]).toBe(fundraiser+'/widget/large');
  expect(requests[0].headers().referer).toBeUndefined();
  await page.keyboard.press('Escape');
  await expect(link).toBeFocused();
  await expect(page.locator('#shangela-card iframe')).toHaveCount(0);
  await link.locator('img').click();
  await dialog.getByRole('button',{name:'Close'}).click();
  await expect(dialog).toHaveCount(0);
  await page.emulateMedia({media:'print'});
  await expect(link).toBeHidden();
});
