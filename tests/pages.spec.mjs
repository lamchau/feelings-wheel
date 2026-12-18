import { test, expect } from '@playwright/test';

test('the built Pages site loads and links both pages under the repository path', async ({ page }) => {
  const failedRequests = [];
  page.on('requestfailed', (request) => failedRequests.push(request.url()));
  page.on('response', (response) => {
    if (response.status() >= 400) failedRequests.push(response.url());
  });

  await page.goto('./');
  await page.getByRole('button', { name: 'Sad', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Lonely', exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Instructions', exact: true }).click();
  await expect(page).toHaveURL(/\/feelings-wheel\/instructions\.html$/);
  await expect(page.getByRole('heading', { name: 'Instructions', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Back to Feelings Wheel' }).click();
  await expect(page).toHaveURL(/\/feelings-wheel\/$/);
  await expect(page.getByRole('heading', { name: 'Feelings Wheel', level: 1 })).toBeVisible();

  expect(failedRequests).toEqual([]);
});
