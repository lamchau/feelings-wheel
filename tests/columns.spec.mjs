import { expect, test } from '@playwright/test';

test('mouse hover saturates only the hovered feeling', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Requires mouse hover');
  await page.goto('/');
  const angry = page.getByRole('button', { name: 'Angry', exact: true });
  const sad = page.getByRole('button', { name: 'Sad', exact: true });
  const readStyle = (button) => button.evaluate((element) => {
    const style = getComputedStyle(element);
    return { fill: style.backgroundColor, border: style.borderColor, ink: style.color, filter: style.filter, shadow: style.boxShadow };
  });
  const before = await readStyle(angry);
  const normalFill = await angry.evaluate((element) => {
    element.style.color = 'oklch(from var(--mood-fill) l c h)';
    const color = getComputedStyle(element).color;
    element.style.removeProperty('color');
    return color;
  });
  const sibling = await readStyle(sad);
  await angry.hover();
  const hovered = await readStyle(angry);
  expect(hovered.fill).toMatch(/^oklch\(/);
  const [normalLightness, normalChroma] = normalFill.slice(6).split(' ').map(parseFloat);
  const [hoverLightness, hoverChroma] = hovered.fill.slice(6).split(' ').map(parseFloat);
  expect(hoverLightness).toBeCloseTo(normalLightness, 4);
  expect(hoverChroma / normalChroma).toBeCloseTo(1.3, 2);
  expect(hovered).toEqual({ ...before, fill: hovered.fill });
  expect(await readStyle(sad)).toEqual(sibling);
  await sad.hover();
  expect(await readStyle(angry)).toEqual(before);
  expect((await readStyle(sad)).fill).toMatch(/^oklch\(/);
});

test('Explore uses sorted columns and keeps colors and siblings after the final selection', async ({ page, isMobile }) => {
  await page.goto('/');
  const families = page.getByRole('region', { name: 'Feeling families' });
  const feelings = page.getByRole('region', { name: 'Feelings', exact: true });
  const specifics = page.getByRole('region', { name: 'Specific feelings' });
  await expect(page.getByRole('button', { name: 'Wheel', exact: true })).toHaveCount(0);
  await expect(page.locator('#trail')).toBeHidden();
  await expect(families.locator('strong')).toHaveText(['Angry', 'Bad', 'Disgusted', 'Fearful', 'Happy', 'Sad', 'Surprised']);
  await expect(feelings.getByText('Choose a feeling family first.')).toBeVisible();
  await expect(families).toHaveCSS('opacity', '1');
  await expect(feelings).toHaveCSS('opacity', '0.85');
  async function choose(region, name) {
    const button = region.getByRole('button', { name, exact: true });
    if (isMobile) await button.tap();
    else await button.click();
  }
  await choose(families, 'Angry');
  const surface = (column) => column.evaluate((element) => getComputedStyle(element).backgroundColor);
  const familySurface = await surface(families);
  const angrySurface = await surface(feelings);
  expect(angrySurface).not.toBe(familySurface);
  expect(await surface(specifics)).not.toBe(angrySurface);
  await expect(families).toHaveCSS('opacity', '0.85');
  await expect(feelings).toHaveCSS('opacity', '1');
  await expect(feelings.locator('strong')).toHaveText([
    'Aggressive', 'Bitter', 'Critical', 'Distant', 'Frustrated', 'Humiliated', 'Let down', 'Mad',
  ]);
  await choose(feelings, 'Let down');
  await expect(feelings).toHaveCSS('opacity', '0.85');
  await expect(specifics).toHaveCSS('opacity', '1');
  await expect(specifics.locator('strong')).toHaveText(['Betrayed', 'Resentful']);
  for (const column of [families, feelings, specifics]) {
    const sizes = await column.evaluate((section) => ['h3', 'button strong'].map((selector) =>
      parseFloat(getComputedStyle(section.querySelector(selector)).fontSize)));
    expect(sizes[0]).toBeGreaterThan(sizes[1]);
  }
  const betrayed = specifics.getByRole('button', { name: 'Betrayed' });
  const resentful = specifics.getByRole('button', { name: 'Resentful' });
  const familyFill = await betrayed.evaluate((button) => getComputedStyle(button).backgroundColor);
  await choose(specifics, 'Betrayed');
  if (!isMobile) await page.getByRole('tab', { name: 'Explore' }).hover();
  await expect(specifics).toHaveCSS('opacity', '1');
  await expect(betrayed).toHaveCSS('background-color', familyFill);
  await expect(resentful).toHaveCSS('background-color', familyFill);
  await expect(feelings.getByRole('button', { name: 'Let down' })).toHaveCSS('background-color', familyFill);
  await expect(page.locator('#feeling-summary')).toHaveCSS('color', 'rgb(33, 27, 40)');
  await expect(betrayed).toHaveAttribute('aria-pressed', 'true');
  await expect(specifics.getByRole('button', { name: 'Resentful' })).toBeVisible();
  await expect(feelings.getByRole('button', { name: 'Mad', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save check-in' })).toBeVisible();

  await page.getByRole('tab', { name: 'Full wheel' }).click();
  await page.getByRole('tab', { name: 'Explore' }).click();
  await expect(page.locator('#path')).toHaveText('Angry / Let down / Betrayed');
  await choose(families, 'Sad');
  expect(await surface(families)).toBe(familySurface);
  expect(await surface(feelings)).not.toBe(angrySurface);
  await expect(feelings.getByRole('button', { name: 'Lonely' })).toBeVisible();
  await expect(specifics.getByRole('button')).toHaveCount(0);
  await expect(feelings.getByRole('button', { name: 'Let down' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth)).toBe(true);
});

test('Start over appears only for a specific feeling and clears the selection', async ({ page }) => {
  await page.goto('/');
  const reset = page.getByRole('button', { name: 'Start over' });
  await expect(reset).toBeHidden();
  for (const name of ['Angry', 'Let down', 'Betrayed']) {
    await page.locator('#choices').getByRole('button', { name, exact: true }).click();
    if (name !== 'Betrayed') await expect(reset).toBeHidden();
  }
  await reset.click();
  await expect(page.locator('#step-title')).toBeFocused();
  await expect(page.locator('#trail')).toBeHidden();
  await expect(page.locator('#choices button[aria-pressed="true"]')).toHaveCount(0);
  await expect(reset).toBeHidden();
});

test('the columns support keyboard activation and tab navigation without Back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop keyboard flow');
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('switch', { name: 'Dark mode' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Instructions', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tab', { name: 'Explore' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Full wheel' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: 'History' })).toBeFocused();
  await page.keyboard.press('Home');
  await page.keyboard.press('Tab');
  const angry = page.getByRole('button', { name: 'Angry', exact: true });
  await expect(angry).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.getByRole('heading', { name: 'Feelings', exact: true })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0);
  for (const name of ['Sad', 'Angry', 'Let down', 'Betrayed']) {
    const choice = page.getByRole('button', { name, exact: true });
    await choice.focus();
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('button', { name: 'Save check-in' })).toBeFocused();
});

test('localized labels are sorted without losing the selection or overflowing', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sad', exact: true }).click();
  await page.getByRole('button', { name: 'Lonely', exact: true }).focus();
  await page.evaluate(async () => {
    const { wheel } = await import('/app.mjs');
    const { default: en } = await import('/locales/en.mjs');
    const locale = structuredClone(en);
    locale.lang = 'de';
    locale.feelings.sad[0] = 'Gefühlsbeschreibung'.repeat(4);
    locale.feelings['sad.lonely'][0] = 'AllesAllein'.repeat(5);
    wheel.setLocale(locale);
  });
  await expect(page.locator('#step-title')).toHaveText('Gefühlsbeschreibung'.repeat(4));
  const feelings = page.getByRole('region', { name: 'Feelings', exact: true });
  await expect(feelings.locator('strong').first()).toHaveText('AllesAllein'.repeat(5));
  await expect(feelings.getByRole('button', { name: 'AllesAllein'.repeat(5) })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth)).toBe(true);
});
