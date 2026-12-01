import { expect, test } from '@playwright/test';

const storageKey = 'milestone-theme-preset';

for (const width of [320, 1440]) {
  test(`appearance control saves the current preset at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://127.0.0.1:5188');
    await expect(page.locator('html')).toHaveAttribute('data-theme-preset', 'command-deck');
    const nav = page.getByRole('navigation', { name: width < 640 ? 'Mobile navigation' : 'Main navigation' });
    if (width < 640) await nav.getByRole('button', { name: 'More' }).click();
    await nav.getByRole('button', { name: 'Admin' }).click();
    const appearance = page.getByRole('region', { name: 'Appearance' });
    await expect(appearance.getByLabel('Theme')).toHaveValue('command-deck');
    await expect(appearance.getByLabel('Theme').locator('option')).toHaveCount(1);
    await appearance.getByRole('button', { name: 'Apply theme' }).click();
    expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe('command-deck');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme-preset', 'command-deck');
  });
}

test('an unavailable theme is preserved until the user applies a replacement', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, 'future-theme'), storageKey);
  await page.goto('http://127.0.0.1:5188');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Admin' }).click();
  await expect(page.getByRole('alert')).toContainText('saved theme is not available');
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe('future-theme');
  await page.getByRole('button', { name: 'Apply theme' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe('command-deck');
});

test('a change in another tab reports an unavailable preset without overwriting it', async ({ page, context }) => {
  await page.goto('http://127.0.0.1:5188');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Admin' }).click();
  const other = await context.newPage();
  await other.goto('http://127.0.0.1:5188');
  await other.evaluate(key => localStorage.setItem(key, 'future-theme'), storageKey);
  await expect(page.getByRole('alert')).toContainText('saved theme is not available');
  await expect(page.locator('html')).toHaveAttribute('data-theme-preset', 'command-deck');
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe('future-theme');
  await other.close();
});

for (const operation of ['getItem', 'setItem'] as const) {
  test(`theme storage ${operation} failures are reported`, async ({ page }) => {
    await page.addInitScript(({ key, operation }) => {
      const original = Storage.prototype[operation];
      Storage.prototype[operation] = function (name: string, value?: string) {
        if (name === key) throw new Error('Storage unavailable');
        if (operation === 'getItem') return (original as typeof Storage.prototype.getItem).call(this, name);
        return (original as typeof Storage.prototype.setItem).call(this, name, value!);
      } as typeof Storage.prototype[typeof operation];
    }, { key: storageKey, operation });
    await page.goto('http://127.0.0.1:5188');
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Admin' }).click();
    if (operation === 'setItem') await page.getByRole('button', { name: 'Apply theme' }).click();
    await expect(page.getByRole('alert')).toContainText(operation === 'getItem' ? 'Could not read the theme preference' : 'Could not save the theme preference');
    await expect(page.locator('html')).toHaveAttribute('data-theme-preset', 'command-deck');
  });
}

test('preset tokens reach dashboard, standard cards and legacy shadow panels without changing page accents', async ({ page }) => {
  await page.goto('http://127.0.0.1:5188');
  const background = await page.locator('.mainArea').evaluate(element => getComputedStyle(element).background);
  expect(background).toContain('241px 211px');
  expect(background).toContain('rgb(11, 18, 22)');
  const dashboard = page.locator('.overview-budget');
  const initialShape = await dashboard.evaluate(element => getComputedStyle(element).clipPath);
  expect(initialShape).toContain('polygon');
  await page.addStyleTag({ content: `:root[data-theme-preset="test-theme"] {
    --text: rgb(5, 6, 7);
    --app-background: rgb(11, 22, 33);
    --tile-texture: linear-gradient(rgb(10, 20, 30), rgb(10, 20, 30));
    --tile-base: linear-gradient(rgb(40, 50, 60), rgb(40, 50, 60));
    --tile-shape: inset(4px);
    --tile-outline: inset(2px);
  }` });
  await page.evaluate(() => { document.documentElement.dataset.themePreset = 'test-theme'; });
  await expect(page.locator('.mainArea')).toHaveCSS('background-color', 'rgb(11, 22, 33)');
  await expect(dashboard).toHaveCSS('clip-path', 'inset(4px)');
  await expect(dashboard.locator('.overviewContent')).toHaveCSS('color', 'rgb(5, 6, 7)');
  expect(await dashboard.evaluate(element => getComputedStyle(element).backgroundImage)).toContain('rgb(10, 20, 30)');

  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('button', { name: 'Admin' }).click();
  const card = page.locator('.admin-section').first();
  expect(await card.evaluate(element => getComputedStyle(element, '::before').clipPath)).toBe('inset(4px)');
  expect(await card.evaluate(element => getComputedStyle(element, '::after').clipPath)).toBe('inset(2px)');
  expect(await card.evaluate(element => getComputedStyle(element, '::before').backgroundImage)).toContain('rgb(10, 20, 30)');

  await nav.getByRole('button', { name: 'Mercy Tracker' }).click();
  const panel = page.locator('.trackerView').locator('.mercy-card').first();
  await expect(panel).toBeVisible();
  expect(await panel.evaluate(element => getComputedStyle(element, '::before').clipPath)).toBe('inset(4px)');
  expect(await panel.evaluate(element => getComputedStyle(element, '::before').backgroundImage)).toContain('rgb(10, 20, 30)');
  expect(await panel.evaluate(element => getComputedStyle(element, '::after').clipPath)).toBe('inset(2px)');

  await nav.getByRole('button', { name: 'BJJ Tracker' }).click();
  await expect(page.locator('.appRoot')).toHaveAttribute('data-theme', /^bjj-/);
  expect(await page.locator('.appRoot').evaluate(element => {
    const styles = getComputedStyle(element);
    const belt = element.getAttribute('data-theme');
    return styles.getPropertyValue('--accent').trim() === styles.getPropertyValue(`--waypoint-${belt}`).trim();
  })).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('data-theme-preset', 'test-theme');
});
