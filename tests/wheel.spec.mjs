import { expect, test } from '@playwright/test';

test('instructions are linked from the wheel and cite the reference sources', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Instructions', exact: true }).click();
  await expect(page).toHaveURL(/\/instructions\.html$/);
  await expect(page.getByRole('heading', { name: 'Instructions', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Try a short check-in' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Calm's guide/ })).toHaveAttribute(
    'href', 'https://blog.calm.com/blog/the-feelings-wheel',
  );
  await expect(page.getByRole('link', { name: 'The Feeling Wheel', exact: true })).toHaveAttribute(
    'href', 'https://doi.org/10.1177/036215378201200411',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => innerWidth));
  await page.getByRole('link', { name: 'Back to Feelings Wheel' }).click();
  await expect(page.getByRole('tab', { name: 'Explore' })).toBeVisible();
  await page.getByRole('link', { name: 'Sources', exact: true }).click();
  await expect(page).toHaveURL(/\/instructions\.html#sources$/);
});

test('hovering a wheel label saturates its slice', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Requires mouse hover');
  await page.goto('/?tab=full-wheel');
  const wheel = page.getByRole('img', { name: /feelings wheel/i });
  const label = wheel.getByText('Angry', { exact: true });
  const index = await wheel.locator('text').evaluateAll((labels) =>
    labels.findIndex((node) => node.textContent === 'Angry'));
  const slice = wheel.locator('path').nth(index);
  const readStyle = () => slice.evaluate((element) => {
    const { fill, stroke, strokeWidth, filter } = getComputedStyle(element);
    return { fill, stroke, strokeWidth, filter };
  });
  const before = await readStyle();
  const box = await label.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const hovered = await readStyle();
  expect(hovered.fill).toMatch(/^oklch\(/);
  expect(hovered).toEqual({ ...before, fill: hovered.fill });
  await page.getByRole('button', { name: 'Zoom' }).hover();
  await expect(wheel.locator('path:hover')).toHaveCount(0);
  expect(await readStyle()).toEqual(before);
});

test('tab links survive reloads and browser navigation', async ({ page }) => {
  await page.goto('/?tab=full-wheel&source=test#panel');
  const fullWheel = page.getByRole('tab', { name: 'Full wheel' });
  const history = page.getByRole('tab', { name: 'History' });
  await expect(fullWheel).toHaveAttribute('aria-selected', 'true');
  await history.click();
  await expect(page).toHaveURL(/\?tab=history&source=test#panel$/);
  await expect(page.getByRole('tabpanel', { name: 'History' })).toBeVisible();
  await page.locator('#export-history').focus();
  await page.goBack();
  await expect(fullWheel).toHaveAttribute('aria-selected', 'true');
  await expect(fullWheel).toBeFocused();
  await page.goForward();
  await expect(history).toHaveAttribute('aria-selected', 'true');
  await expect(history).toBeFocused();
  await page.reload();
  await expect(history).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: 'Explore' }).click();
  await expect(page).toHaveURL(/\?tab=explore&source=test#panel$/);
  await page.goto('/?tab=unknown');
  await expect(page.getByRole('tabpanel', { name: 'Explore' })).toBeVisible();
});

test('the vector wheel uses Explore colors and localized labels', async ({ page }) => {
  await page.goto('/');
  const angry = page.getByRole('button', { name: 'Angry', exact: true });
  const palette = await angry.evaluate((button) => {
    const style = getComputedStyle(button);
    return { fill: style.backgroundColor, ink: style.color };
  });
  await page.getByRole('tab', { name: 'Full wheel' }).click();
  const wheel = page.getByRole('img', { name: /feelings wheel/i });
  const labels = wheel.locator('text');
  await expect(labels).toHaveCount(130);
  await expect(wheel.locator('path')).toHaveCount(130);
  const angryLabel = labels.getByText('Angry', { exact: true });
  await expect(angryLabel).toHaveCSS('fill', palette.ink);
  const indices = await labels.evaluateAll((nodes) => ['Angry', 'Let down', 'Betrayed'].map((name) =>
    nodes.findIndex((node) => node.textContent === name)));
  const [inner, middle, outer] = indices.map((index) => wheel.locator('path').nth(index));
  await expect(outer).toHaveCSS('fill', palette.fill);
  const lightness = (slice) => slice.evaluate((element) => {
    const probe = document.createElement('span');
    probe.style.color = `oklch(from ${getComputedStyle(element).fill} l c h)`;
    document.body.append(probe);
    const value = parseFloat(getComputedStyle(probe).color.slice(6));
    probe.remove();
    return value;
  });
  expect(await lightness(inner)).toBeGreaterThan(await lightness(middle));
  expect(await lightness(middle)).toBeGreaterThan(await lightness(outer));
  await page.evaluate(async () => {
    const { wheel } = await import('/app.mjs');
    const { default: en } = await import('/locales/en.mjs');
    const locale = structuredClone(en);
    locale.feelings.angry[0] = 'Anger';
    wheel.setLocale(locale);
  });
  await expect(labels.getByText('Anger', { exact: true })).toBeVisible();
});

test('Full wheel supports magnifier zoom and directs readers to Explore', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Full wheel' }).click();
  const image = page.getByRole('img', { name: /feelings wheel/i });
  const zoom = page.getByRole('button', { name: 'Zoom' });
  await expect(zoom.locator('svg')).toBeVisible();
  await zoom.click();
  await expect(zoom).toHaveAttribute('aria-pressed', 'true');
  expect(await image.evaluate((element) => element.clientWidth)).toBeGreaterThanOrEqual(1200);
  expect(await page.locator('#image-view').evaluate((view) => view.scrollWidth > view.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth)).toBe(true);
  await expect(page.getByText('Read the wheel as text')).toHaveCount(0);
  await expect(image).toHaveAccessibleName(/use the Explore tab/i);
});

test('the compact wheel uses one font size across all three rings', async ({ page }) => {
  await page.goto('/?tab=full-wheel');
  const wheel = page.getByRole('img', { name: /feelings wheel/i });
  const { compact, full } = await wheel.evaluate((svg) => {
    const measure = () => ({
      width: svg.getBoundingClientRect().width,
      fonts: [...new Set(Array.from(svg.querySelectorAll('text'), (label) =>
        parseFloat(getComputedStyle(label).fontSize) * svg.getScreenCTM().a))],
      weights: [...new Set(Array.from(svg.querySelectorAll('text'), (label) =>
        getComputedStyle(label).fontWeight))],
    });
    const compact = measure();
    svg.style.setProperty('--wheel-scale', '1');
    const full = measure();
    svg.style.removeProperty('--wheel-scale');
    return { compact, full };
  });
  expect(compact.width).toBeCloseTo(full.width * .75, 1);
  expect(compact.fonts).toHaveLength(1);
  expect(compact.weights).toEqual(['400']);
  expect(full.fonts).toHaveLength(1);
  expect(full.fonts[0]).toBeCloseTo(12 * full.width / 820, 2);
  expect(compact.fonts[0]).toBeCloseTo(full.fonts[0], 1);
  await page.getByRole('button', { name: 'Zoom' }).click();
  const zoomedSizes = await wheel.locator('text').evaluateAll((labels) =>
    [...new Set(labels.map((label) => getComputedStyle(label).fontSize))]);
  expect(zoomedSizes).toHaveLength(1);
});

test('dark mode starts from the system setting and saves an explicit choice', async ({ page }) => {
  await page.goto('/');
  const toggle = page.getByRole('switch', { name: 'Dark mode' });
  const thumb = toggle.locator('svg');
  const panel = page.locator('.panel');
  await expect(thumb).toBeVisible();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(toggle).toBeChecked();
  await expect(thumb).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 24, 0)');
  await expect(panel).toHaveCSS('background-color', 'rgb(44, 37, 48)');
  await page.locator('#choices').getByRole('button', { name: 'Sad', exact: true }).click();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect(panel).toHaveCSS('background-color', 'rgb(255, 252, 247)');
  await expect(page.locator('#path')).toHaveText('Sad');
  await page.reload();
  await expect(toggle).not.toBeChecked();
});
