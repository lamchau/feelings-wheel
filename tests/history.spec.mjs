import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const key = 'feelings-wheel.history.v1';
const path = ['angry', 'angry.let-down', 'angry.let-down.betrayed'];
const checkIns = (page) => page.locator('#check-ins li');
const historyTab = (page) => page.getByRole('tab', { name: 'History' });
const saveButton = (page) => page.getByRole('button', { name: 'Save check-in' });
test.use({ timezoneId: 'America/Los_Angeles' });

async function chooseFeeling(page) {
  for (const name of ['Angry', 'Let down', 'Betrayed']) {
    await page.locator('#choices').getByRole('button', { name, exact: true }).click();
  }
}

test('only explicit saves persist with local date and time after reload', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-17T20:35:00Z'));
  await page.goto('/');
  await expect(saveButton(page)).toBeHidden();
  await chooseFeeling(page);
  await historyTab(page).click();
  await expect(page.getByText('No saved check-ins yet.')).toBeVisible();
  await page.getByRole('tab', { name: 'Explore' }).click();
  await saveButton(page).click();
  await expect(page.getByRole('status')).toContainText('Check-in saved');
  await expect(saveButton(page)).toBeDisabled();
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.reload();
  await historyTab(page).click();
  await expect(checkIns(page)).toHaveCount(1);
  await expect(checkIns(page).first()).toContainText('Angry / Let down / Betrayed');
  const time = checkIns(page).first().locator('time');
  const expected = await page.evaluate(() => new Intl.DateTimeFormat('en', {
    dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date('2026-12-17T20:35:00Z')));
  await expect(time).toHaveText(expected);
  await expect(time).toHaveAttribute('datetime', '2026-12-17T20:35:00.000Z');
});

test('saving never retains more than the 50 newest entries', async ({ page }) => {
  await page.goto('/');
  const newest = '2026-12-17T20:35:00.000Z';
  await page.clock.setFixedTime(new Date(newest));
  const previous = Array.from({ length: 50 }, (_, index) => ({
    at: new Date(Date.parse(newest) - (index + 1) * 60_000).toISOString(), path,
  }));
  await page.evaluate(({ key, previous }) => localStorage.setItem(key, JSON.stringify(previous)), { key, previous });
  await chooseFeeling(page);
  await saveButton(page).click();
  await historyTab(page).click();
  await expect(checkIns(page)).toHaveCount(50);
  await expect(checkIns(page).first().locator('time')).toHaveAttribute('datetime', newest);
  await expect(checkIns(page).last().locator('time')).toHaveAttribute('datetime', previous[48].at);
  const panel = page.getByRole('region', { name: 'All check-ins' });
  const list = panel.getByRole('list', { name: 'All check-ins' });
  await expect(list).toBeVisible();
  const calendar = page.locator('#calendar-days');
  const before = await calendar.boundingBox();
  expect(await list.evaluate((element) => {
    if (element.scrollTop !== 0 || element.scrollHeight <= element.clientHeight) return false;
    element.scrollTop = element.scrollHeight;
    return element.scrollTop > 0;
  })).toBe(true);
  expect((await calendar.boundingBox()).y).toBe(before.y);
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
  expect(stored).toEqual([{ at: newest, path }, ...previous.slice(0, 49)]);
});

test('storage failure leaves the feeling visible and saving retryable', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  });
  await chooseFeeling(page);
  await saveButton(page).click();
  await expect(page.getByRole('status')).toContainText('could not save');
  await expect(saveButton(page)).toBeEnabled();
  await expect(page.locator('#step-title')).toHaveText('Betrayed');
});

test('malformed stored paths do not hide valid history', async ({ page }) => {
  const valid = { at: '2026-12-17T20:00:00.000Z', path };
  const malformed = { ...valid, path: [path[0], { toString: null }, path[2]] };
  await page.addInitScript(({ key, valid, malformed }) => {
    localStorage.setItem(key, JSON.stringify([null, malformed, valid]));
  }, { key, valid, malformed });
  await page.goto('/?tab=history');
  await expect(checkIns(page)).toHaveCount(1);
  await expect(checkIns(page).first()).toContainText('Angry / Let down / Betrayed');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export JSON' }).click(),
  ]);
  expect(JSON.parse(await readFile(await download.path(), 'utf8')).entries).toEqual([valid]);
});

test('clearing history requires confirmation and removes check-ins without changing preferences', async ({ page }) => {
  const themeKey = 'feelings-wheel.theme';
  await page.clock.setFixedTime(new Date('2026-12-17T20:35:00Z'));
  await page.goto('/');
  await page.evaluate(({ key, path, themeKey }) => {
    localStorage.setItem(key, JSON.stringify([{ at: new Date().toISOString(), path }]));
    localStorage.setItem(themeKey, 'dark');
  }, { key, path, themeKey });
  await historyTab(page).click();
  const day = page.getByRole('button', { name: 'Thursday, December 17, 2026 (1)' });
  await day.click();
  const clear = page.getByRole('button', { name: 'Clear history' });
  page.once('dialog', (dialog) => dialog.dismiss());
  await clear.click();
  await expect(checkIns(page)).toHaveCount(1);

  page.once('dialog', (dialog) => dialog.accept());
  await clear.click();
  await expect(page.getByText('Saved check-ins cleared.')).toBeVisible();
  await expect(page.getByText('No saved check-ins yet.')).toBeVisible();
  await expect(day).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Show all' })).toBeHidden();
  await page.reload();
  await expect(page.getByRole('switch', { name: 'Dark mode' })).toBeChecked();
  await historyTab(page).click();
  await expect(checkIns(page)).toHaveCount(0);
});

test('JSON export can be imported without duplicating entries', async ({ page }) => {
  const at = '2026-12-17T20:35:00.000Z';
  await page.clock.setFixedTime(new Date(at));
  await page.goto('/');
  await chooseFeeling(page);
  await saveButton(page).click();
  await historyTab(page).click();

  const backups = page.getByRole('region', { name: 'Backups' });
  const management = page.getByRole('region', { name: 'Manage history' });
  await expect(management.getByRole('button', { name: 'Clear history' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => innerWidth));
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    backups.getByRole('button', { name: 'Export JSON' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('feelings-wheel-history.json');
  const buffer = await readFile(await download.path());
  expect(JSON.parse(buffer.toString())).toEqual({ version: 1, entries: [{ at, path }] });

  const [picker] = await Promise.all([
    page.waitForEvent('filechooser'),
    backups.getByRole('button', { name: 'Import JSON' }).click(),
  ]);
  await picker.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer });
  await expect(page.getByText(/Backup merged/)).toBeVisible();
  await expect(checkIns(page)).toHaveCount(1);

  await page.evaluate((key) => localStorage.removeItem(key), key);
  await page.locator('#history-file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer });
  await expect(checkIns(page).first().locator('time')).toHaveAttribute('datetime', at);
  await expect(checkIns(page)).toHaveCount(1);
});

test('import keeps the latest 50 across both histories and rejects invalid backups', async ({ page }) => {
  await page.goto('/');
  const entries = Array.from({ length: 50 }, (_, index) => ({
    at: new Date(Date.UTC(2026, 11, 17, 10, index)).toISOString(), path,
  }));
  await page.evaluate(({ key, entries }) => localStorage.setItem(key, JSON.stringify(entries)), { key, entries });
  await historyTab(page).click();
  const newEntry = { at: '2026-12-17T12:00:00.000Z', path };
  async function importEntries(entries) {
    await page.locator('#history-file').setInputFiles({
      name: 'backup.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ version: 1, entries })),
    });
  }
  await importEntries([newEntry, entries[5]]);
  await expect(page.getByText(/Backup merged/)).toBeVisible();
  await expect(checkIns(page)).toHaveCount(50);
  await expect(checkIns(page).first().locator('time')).toHaveAttribute('datetime', newEntry.at);
  await expect(checkIns(page).last().locator('time')).toHaveAttribute('datetime', entries[1].at);
  const before = await page.evaluate((key) => localStorage.getItem(key), key);
  await importEntries([{ ...newEntry, path: ['angry', 'sad.hurt', 'sad.hurt.disappointed'] }]);
  await expect(page.getByText(/not a valid check-in backup/)).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(before);
});

test('a higher retention preference persists and applies to imports and saves', async ({ page }) => {
  const newest = '2026-12-17T20:35:00.000Z';
  await page.clock.setFixedTime(new Date(newest));
  await page.goto('/?tab=history');
  const limit = page.getByLabel('Check-ins to keep');
  await expect(limit).toHaveValue('50');
  await limit.selectOption('100');
  await page.reload();
  await expect(limit).toHaveValue('100');
  const entries = Array.from({ length: 100 }, (_, index) => ({
    at: new Date(Date.parse(newest) - (index + 1) * 60_000).toISOString(), path,
  }));
  await page.locator('#history-file').setInputFiles({
    name: 'backup.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 1, entries })),
  });
  await expect(checkIns(page)).toHaveCount(100);
  await page.getByRole('tab', { name: 'Explore' }).click();
  await chooseFeeling(page);
  await saveButton(page).click();
  await historyTab(page).click();
  await expect(checkIns(page)).toHaveCount(100);
  await expect(checkIns(page).first().locator('time')).toHaveAttribute('datetime', newest);
  await limit.selectOption('50');
  await expect(checkIns(page)).toHaveCount(100);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export JSON' }).click(),
  ]);
  expect(JSON.parse(await readFile(await download.path(), 'utf8')).entries).toHaveLength(100);
});

test('today is highlighted without a check-in in both themes', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-18T01:00:00Z'));
  await page.goto('/?tab=history');
  const today = page.locator('#calendar-days [aria-current="date"]');
  await expect(today).toHaveText('17');
  await expect(today).toHaveCSS('background-color', 'rgb(216, 235, 250)');
  await page.getByRole('switch', { name: 'Dark mode' }).click();
  await expect(today).toHaveCSS('background-color', 'rgb(185, 215, 239)');
});

test('the calendar groups entries by local date, filters the list, and navigates months', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-17T20:00:00Z'));
  const entries = [
    { at: '2026-12-18T01:00:00.000Z', path },
    { at: '2026-12-17T20:00:00.000Z', path: ['sad', 'sad.lonely', 'sad.lonely.isolated'] },
    { at: '2026-12-01T02:00:00.000Z', path },
  ];
  await page.addInitScript(({ key, entries }) => localStorage.setItem(key, JSON.stringify(entries)), { key, entries });
  await page.goto('/');
  await historyTab(page).click();
  await expect(page.locator('#calendar-month')).toHaveText('December 2026');
  await expect(checkIns(page)).toHaveCount(3);
  const day = page.getByRole('button', { name: 'Thursday, December 17, 2026 (2)' });
  const palette = page.getByRole('list', { name: 'Mood colors' });
  await expect(palette.locator('li')).toHaveText(['Fearful', 'Angry', 'Disgusted', 'Sad', 'Happy', 'Surprised', 'Bad']);
  await expect(day).toHaveAccessibleDescription('Angry and Sad');
  await expect(day.locator('.mood-swatch')).toHaveCount(2);
  const angryFill = await day.locator('.mood-swatch').first().evaluate((swatch) => getComputedStyle(swatch).backgroundColor);
  const sadFill = await day.locator('.mood-swatch').last().evaluate((swatch) => getComputedStyle(swatch).backgroundColor);
  expect(angryFill).not.toBe(sadFill);
  const angryEntry = checkIns(page).filter({ hasText: 'Angry' }).first();
  const sadEntry = checkIns(page).filter({ hasText: 'Sad' });
  await expect(angryEntry).toHaveCSS('background-color', angryFill);
  await expect(sadEntry).toHaveCSS('background-color', sadFill);
  await expect(sadEntry.locator('time')).toHaveCSS('color', 'rgb(33, 27, 40)');
  await expect(day).toHaveAttribute('aria-current', 'date');
  await day.click();
  await expect(day).toHaveAttribute('aria-pressed', 'true');
  await expect(day).toHaveCSS('background-color', 'rgb(216, 235, 250)');
  await expect(checkIns(page)).toHaveCount(2);
  await expect(checkIns(page).first().locator('time')).toHaveAttribute('datetime', entries[0].at);
  await page.getByRole('button', { name: 'Show all' }).click();
  await expect(checkIns(page)).toHaveCount(3);

  await page.getByRole('button', { name: 'Previous month' }).click();
  await expect(page.locator('#calendar-month')).toHaveText('November 2026');
  await expect(page.locator('#calendar-days [aria-current="date"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Monday, November 30, 2026 (1)' }).click();
  await expect(checkIns(page)).toHaveCount(1);
  await expect(checkIns(page).first().locator('time')).toHaveAttribute('datetime', entries[2].at);
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(page.locator('#calendar-month')).toHaveText('December 2026');
  await expect(checkIns(page)).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth)).toBe(true);
});
