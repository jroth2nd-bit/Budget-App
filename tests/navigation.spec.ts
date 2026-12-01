import { test, expect } from '@playwright/test';

for (const width of [640, 744, 1024, 1440]) {
  test(`sidebar toggles and remembers its state at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://127.0.0.1:5188');
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    const toggle = nav.getByRole('button', { name: 'Expand navigation' });
    const dashboard = nav.getByRole('button', { name: 'Dashboard', exact: true });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(nav).toHaveCSS('width', '72px');
    await expect(dashboard.locator('.navLabel')).toBeHidden();
    await expect(nav.getByRole('button', { name: 'Admin' })).toHaveAttribute('title', 'Admin');
    const collapsedMainWidth = await page.locator('.mainArea').evaluate(element => element.getBoundingClientRect().width);

    await toggle.focus();
    await page.keyboard.press('Enter');
    const collapse = nav.getByRole('button', { name: 'Collapse navigation' });
    await expect(collapse).toHaveAttribute('aria-expanded', 'true');
    await expect(nav).toHaveCSS('width', '232px');
    await expect(dashboard.locator('.navLabel')).toBeVisible();
    const champLabel = nav.getByRole('button', { name: 'Champ Tracker' }).locator('.navLabel');
    await expect(champLabel).toHaveText('Champ Tracker');
    expect(await champLabel.evaluate(element => element.scrollHeight <= Math.ceil(parseFloat(getComputedStyle(element).lineHeight)))).toBe(true);
    const expandedMainWidth = await page.locator('.mainArea').evaluate(element => element.getBoundingClientRect().width);
    expect(collapsedMainWidth - expandedMainWidth).toBe(160);
    await nav.getByRole('button', { name: 'Weight Tracker' }).click();
    await expect(page.locator('.topBar').getByRole('heading', { name: 'Weight Tracker' })).toBeVisible();
    await expect(nav.getByRole('button', { name: 'Weight Tracker' })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.appRoot')).toHaveAttribute('data-theme', 'weight');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    await page.reload();
    await expect(nav.getByRole('button', { name: 'Collapse navigation' })).toHaveAttribute('aria-expanded', 'true');
    await nav.getByRole('button', { name: 'Collapse navigation' }).click();
    await expect(nav).toHaveCSS('width', '72px');
    await page.reload();
    await expect(nav.getByRole('button', { name: 'Expand navigation' })).toHaveAttribute('aria-expanded', 'false');
  });
}

for (const width of [640, 1440]) {
  test(`all sidebar destinations work expanded and collapsed at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://127.0.0.1:5188');
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    for (const expanded of [false, true]) {
      if (expanded) await nav.getByRole('button', { name: 'Expand navigation' }).click();
      for (const [label, heading] of [
        ['Dashboard', 'Dashboard'],
        ['Budget Tracker', 'Budget Tracker'],
        ['Salary Tracker', 'Salary Tracker'],
        ['Mercy Tracker', 'Mercy Tracker'],
        ['Champ Tracker', 'Champion Builds Tracker'],
        ['BJJ Tracker', 'BJJ Tracker'],
        ['Weight Tracker', 'Weight Tracker'],
        ['Chore Tracker', 'Chore Tracker'],
        ['Daily Stoic', 'Daily Stoic'],
        ['Admin', 'Administration'],
      ]) {
        await nav.getByRole('button', { name: label, exact: true }).click();
        await expect(page.locator('.topBar').getByRole('heading', { name: heading, exact: true })).toBeVisible();
        await expect(nav.getByRole('button', { name: label, exact: true })).toHaveAttribute('aria-current', 'page');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
    }
  });
}

test('phone navigation remains unchanged and preserves the sidebar choice on resize', async ({ page }) => {
  await page.setViewportSize({ width: 744, height: 900 });
  await page.goto('http://127.0.0.1:5188');
  await page.getByRole('button', { name: 'Expand navigation' }).click();
  await page.setViewportSize({ width: 320, height: 720 });
  await expect(page.getByRole('navigation', { name: 'Main navigation', includeHidden: true })).toBeHidden();
  const mobile = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect(mobile).toBeVisible();
  await mobile.getByRole('button', { name: 'More' }).click();
  await mobile.getByRole('button', { name: 'Admin' }).click();
  await expect(page.locator('.topBar').getByRole('heading', { name: 'Administration' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.setViewportSize({ width: 744, height: 900 });
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(nav.getByRole('button', { name: 'Collapse navigation' })).toHaveAttribute('aria-expanded', 'true');
  await expect(nav.getByRole('button', { name: 'Admin' })).toHaveAttribute('aria-current', 'page');
});

for (const width of [320, 1440]) {
  test(`navigating to each page starts at the top at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 600 });
    await page.goto('http://127.0.0.1:5188');
    const mobile = width < 640;
    const nav = page.getByRole('navigation', { name: mobile ? 'Mobile navigation' : 'Main navigation' });
    const goTo = async (label: string) => {
      if (mobile && !['Dashboard', 'Budget Tracker', 'Salary Tracker'].includes(label)) {
        await nav.getByRole('button', { name: 'More' }).click();
      }
      await nav.getByRole('button', { name: label, exact: true }).click();
    };

    for (const label of ['Dashboard', 'Budget Tracker', 'Salary Tracker', 'Mercy Tracker', 'Champ Tracker', 'BJJ Tracker', 'Weight Tracker', 'Book Tracker', 'Idea Tracker', 'Chore Tracker', 'Daily Stoic', 'Admin']) {
      await goTo(label === 'Salary Tracker' ? 'Budget Tracker' : 'Salary Tracker');
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
      await goTo(label);
      await expect(nav.getByRole('button', { name: mobile && !['Dashboard', 'Budget Tracker', 'Salary Tracker'].includes(label) ? 'More' : label, exact: true })).toHaveClass(/active/);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    }
  });
}

test('upcoming list distinguishes posted transactions from past-due ones', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
  await page.addInitScript(() => {
    localStorage.setItem('incomes', JSON.stringify([{ id: 'pay', name: 'Paycheck', amount: 100, startDate: '2026-07-15', frequency: 'biweekly', isRecurring: true, isPaycheck: true }]));
    localStorage.setItem('expenses', JSON.stringify([
      { id: 'paid', name: 'Paid expense', amount: 10, startDate: '2026-07-17', frequency: 'once', isRecurring: false },
      { id: 'late', name: 'Late expense', amount: 10, startDate: '2026-07-18', frequency: 'once', isRecurring: false },
      { id: 'future', name: 'Future expense', amount: 10, startDate: '2026-07-22', frequency: 'once', isRecurring: false },
    ]));
    localStorage.setItem('posted_map', JSON.stringify({ ['paid' + new Date('2026-07-17').toISOString()]: true, ['future' + new Date('2026-07-22').toISOString()]: true }));
  });
  await page.goto('http://127.0.0.1:5188');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Budget Tracker' }).click();
  const list = page.locator('.upcomingCard .dotList');
  const paid = list.locator('.dotRow').filter({ hasText: 'Paid expense' });
  const late = list.locator('.dotRow').filter({ hasText: 'Late expense' });
  const future = list.locator('.dotRow').filter({ hasText: 'Future expense' });
  await expect(paid).toContainText('Posted');
  await expect(paid).not.toContainText('Past due');
  await expect(paid).not.toHaveClass(/pastDue/);
  await expect(late).toContainText('Past due');
  await expect(future).toContainText('Posted');
  await paid.locator('input').uncheck();
  await expect(paid).toContainText('Past due');
  await paid.locator('input').check();
  await expect(paid).toContainText('Posted');
  await expect(paid).not.toContainText('Past due');
});

for (const width of [320, 1440]) {
  test(`admin cards use the shared angular surfaces at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://127.0.0.1:5188');
    const shape = await page.locator('.overview-budget').evaluate(element => getComputedStyle(element).clipPath);
    const nav = page.getByRole('navigation', { name: width < 640 ? 'Mobile navigation' : 'Main navigation' });
    if (width < 640) await nav.getByRole('button', { name: 'More' }).click();
    await nav.getByRole('button', { name: 'Admin' }).click();
    for (const card of await page.locator('.admin-section').all()) {
      expect(await card.evaluate(element => getComputedStyle(element, '::before').clipPath)).toBe(shape);
    }
    const danger = page.locator('.admin-dangerZone');
    expect(await danger.evaluate(element => getComputedStyle(element).getPropertyValue('--tile-accent').trim())).toBe(await danger.evaluate(element => getComputedStyle(element).getPropertyValue('--neg').trim()));
    await expect(danger.getByRole('button', { name: /Wipe All Data/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

for (const width of [320, 1440]) {
  test(`salary action is at the top and goals cards remain spaced at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://127.0.0.1:5188');
    const nav = page.getByRole('navigation', { name: width < 640 ? 'Mobile navigation' : 'Main navigation' });
    await nav.getByRole('button', { name: 'Salary Tracker', exact: true }).click();
    const add = page.locator(width <= 850 ? '.mobilePageAction' : '.desktopPageAction').getByRole('button', { name: 'Add salary change' });
    await expect(add).toBeVisible();
    await add.click();
    await expect(page.getByRole('dialog', { name: 'Add salary change' })).toBeVisible();
    await page.getByRole('dialog', { name: 'Add salary change' }).getByRole('button', { name: 'Close' }).click();
    const chart = page.locator('.incomeHistoryChart');
    const goals = page.locator('.incomeHistoryCollapsible');
    const history = page.locator('.incomeHistoryTableCard');
    for (const open of [false, true]) {
      if (open) await goals.locator('summary').click();
      const gap = async (upper: typeof chart, lower: typeof chart) => {
        const upperBox = await upper.boundingBox();
        const lowerBox = await lower.boundingBox();
        expect(upperBox).not.toBeNull();
        expect(lowerBox).not.toBeNull();
        return lowerBox!.y - (upperBox!.y + upperBox!.height);
      };
      expect(await gap(chart, goals)).toBeGreaterThanOrEqual(12);
      expect(await gap(goals, history)).toBeGreaterThanOrEqual(12);
    }
  });
}
