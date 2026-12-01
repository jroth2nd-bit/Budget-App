import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import tracker from '../src/tracker/tracker.js';

for (const width of [320, 744, 1440]) {
  test(`chore rows are compact and usable at ${width}px`, async ({ page }) => {
    const state = tracker.emptyState();
    const longTitle = 'Long'.repeat(45);
    state.chores = [
      { id: 'short', title: 'Vacuum stairs', description: '', notes: '', dueDate: null, recurring: true, reminderDays: 30, completions: [{ id: 'one', date: '2026-07-18' }] },
      { id: 'long', title: longTitle, description: 'Clean carefully', notes: 'Keep supplies nearby', dueDate: '2026-07-21', recurring: true, reminderDays: 30, completions: [{ id: 'two', date: '2026-07-19' }] },
    ];
    await page.setViewportSize({ width, height: 900 });
    await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
    await page.addInitScript(data => localStorage.setItem('mercy-ledger-v1', JSON.stringify(data)), state);
    await page.goto('http://127.0.0.1:5188');
    await page.locator('.overview-chores').click();
    const short = page.locator('.choreItem').filter({ has: page.getByRole('heading', { name: 'Vacuum stairs' }) });
    const head = (await short.locator('.choreItemHead').boundingBox())!;
    const meta = (await short.locator('.choreMeta').boundingBox())!;
    const actions = (await short.locator('.choreActions').boundingBox())!;
    if (width === 1440) {
      expect(head.x + head.width).toBeLessThanOrEqual(meta.x);
      expect(meta.x + meta.width).toBeLessThanOrEqual(actions.x);
      expect(Math.abs(head.y - meta.y)).toBeLessThan(12);
      expect(Math.abs(meta.y - actions.y)).toBeLessThan(12);
      expect((await short.boundingBox())!.height).toBeLessThanOrEqual(90);
    } else {
      expect(actions.y).toBeGreaterThanOrEqual(Math.max(head.y + head.height, meta.y + meta.height));
    }
    const long = page.locator('.choreItem').filter({ has: page.getByRole('heading', { name: longTitle }) });
    await expect(long).toContainText('Due: 2026-07-21');
    await expect(long).toContainText('Clean carefully');
    await long.getByText('Notes', { exact: true }).click();
    await expect(long).toContainText('Keep supplies nearby');
    await long.getByText('Completion history (1)').click();
    await expect(long.getByLabel(`Completed date for ${longTitle}`)).toHaveValue('2026-07-19');
    for (const element of await long.locator('h3, .choreMeta, .choreActions button, .choreHistoryRow').all()) {
      const box = (await element.boundingBox())!;
      const parent = (await long.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(parent.x);
      expect(box.x + box.width).toBeLessThanOrEqual(parent.x + parent.width + 1);
    }
    await short.getByRole('button', { name: 'Mark Vacuum stairs done' }).click();
    await expect(short).toContainText('0 days ago');
  });
}

for (const width of [320, 1440]) {
  test(`chore creation, suggestions and search work at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
    await page.goto('http://127.0.0.1:5188');
    await page.locator('.overview-chores').click();
    await page.getByRole('button', { name: '+ Clean kitchen' }).click();
    const form = page.getByRole('dialog', { name: 'Add chore' });
    await expect(form.getByLabel('Chore name')).toHaveValue('Clean kitchen');
    await form.getByLabel('Description').fill('Wipe counters');
    await form.getByLabel('Notes').fill('Use gentle cleaner');
    await form.getByLabel('Due date (optional)').fill('2026-07-22');
    await form.getByLabel('Remind me after (days)').fill('30');
    await form.getByLabel('Last completed (optional)').fill('2026-07-15');
    await form.getByRole('button', { name: 'Save chore' }).click();
    const list = page.getByRole('region', { name: 'Your chores' });
    await expect(list).toContainText('5 days ago');
    await expect(list).toContainText('Due: 2026-07-22');
    await page.getByRole('button', { name: 'Add chore', exact: true }).click();
    await form.getByLabel('Chore name').fill('Fix shelf');
    await form.getByLabel('Recurring chore').uncheck();
    await form.getByLabel('Due date (optional)').fill('2026-07-19');
    await form.getByRole('button', { name: 'Save chore' }).click();
    await expect(list).toContainText('Overdue: 2026-07-19');
    await list.getByLabel('Search chores').fill('gentle cleaner');
    await expect(list.locator('.choreItem')).toHaveCount(1);
    await expect(list).toContainText('Clean kitchen');
    await list.getByLabel('Search chores').clear();
    await list.getByLabel('Show').selectOption('due');
    await expect(list.locator('.choreItem')).toHaveCount(1);
    await expect(list).toContainText('Fix shelf');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.reload();
    await page.locator('.overview-chores').click();
    await expect(list).toContainText('Clean kitchen');
    await expect(list).toContainText('Fix shelf');
  });
}

test('completion, correction, reopening and dashboard reflect chore history', async ({ page }) => {
  const state = tracker.emptyState();
  state.chores = [
    { id: 'r', title: 'Vacuum', description: '', notes: '', dueDate: '2026-07-20', recurring: true, reminderDays: 7, completions: [{ id: 'a', date: '2026-07-10' }, { id: 'b', date: '2026-07-18' }] },
    { id: 'n', title: 'Dust', description: '', notes: '', dueDate: null, recurring: true, reminderDays: 7, completions: [] },
    { id: 'o', title: 'Repair', description: '', notes: '', dueDate: '2026-07-19', recurring: false, reminderDays: null, completions: [] },
  ];
  await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
  await page.addInitScript(data => localStorage.setItem('mercy-ledger-v1', JSON.stringify(data)), state);
  await page.goto('http://127.0.0.1:5188');
  const dashboard = page.locator('.overview-chores');
  await expect(dashboard.locator('li')).toHaveText(['Repair1 day overdue', 'VacuumDue today']);
  await dashboard.click();
  await expect(page.getByRole('region', { name: 'Needs first completion' })).toContainText('Dust');
  const vacuum = page.locator('.choreItem').filter({ hasText: 'Vacuum' });
  await vacuum.getByRole('button', { name: 'Mark Vacuum done' }).click();
  await expect(vacuum).toContainText('Last completed: 2026-07-20 · 0 days ago');
  await expect(vacuum).not.toContainText('Due today');
  await vacuum.getByText('Completion history (3)').click();
  const row = vacuum.locator('.choreHistoryRow').first();
  await row.getByLabel('Completed date for Vacuum').fill('2026-07-17');
  await row.getByRole('button', { name: 'Save date' }).click();
  await expect(vacuum).toContainText('Last completed: 2026-07-18 · 2 days ago');
  page.once('dialog', dialog => dialog.accept());
  await vacuum.locator('.choreHistoryRow').first().getByRole('button', { name: 'Delete entry' }).click();
  await expect(vacuum).toContainText('Last completed: 2026-07-17 · 3 days ago');
  const repair = page.locator('.choreItem').filter({ hasText: 'Repair' });
  await repair.getByRole('button', { name: 'Mark Repair done' }).click();
  const done = page.locator('.choreCompleted');
  await expect(done.locator('summary').first()).toHaveText('Completed one-time chores (1)');
  await done.locator('summary').first().click();
  await expect(done).toContainText('Repair');
  await expect(done).toContainText('Was due: 2026-07-19');
  await done.getByText('Completion history (1)').click();
  page.once('dialog', dialog => dialog.accept());
  await done.getByRole('button', { name: 'Delete entry' }).click();
  await expect(done.locator('summary').first()).toHaveText('Completed one-time chores (0)');
  await expect(page.getByRole('button', { name: 'Mark Repair done' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('button', { name: 'Dashboard', exact: true }).click();
  await expect(dashboard.locator('li')).toHaveText(['Repair1 day overdue', 'VacuumDue in 4 days']);
});

for (const width of [320, 1440]) {
  test(`chore list and dashboard stay in the same priority order at ${width}px`, async ({ page }) => {
    const state = tracker.emptyState();
    const make = (id: string, title: string, dates: string[], dueDate: string | null = null, recurring = true, reminderDays: number | null = 7) => ({
      id, title, recurring, reminderDays, dueDate, description: '', notes: '', completions: dates.map((date, index) => ({ id: `${id}-${index}`, date })),
    });
    state.chores = [
      make('recent', 'Recent', ['2026-07-18'], '2026-07-01'),
      make('never-b', 'Never B', [], '2026-07-01', false, null),
      make('old', 'Oldest', ['2026-07-02', '2026-07-05'], '2026-08-01'),
      make('completed', 'Finished once', ['2026-01-01'], null, false, null),
      make('never-a', 'Never A', [], '2026-12-01', true, 30),
      make('middle', 'Middle', ['2026-07-10']),
    ];
    await page.setViewportSize({ width, height: 900 });
    await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
    await page.addInitScript(data => localStorage.setItem('mercy-ledger-v1', JSON.stringify(data)), state);
    await page.goto('http://127.0.0.1:5188');
    const dashboard = page.locator('.overview-chores');
    await expect(dashboard.locator('li')).toHaveText(['Never B19 days overdue', 'Recent19 days overdue', 'Oldest8 days overdue']);
    await dashboard.click();
    const active = page.locator('.chorePanel').first().locator(':scope > .choreList > .choreItem');
    const names = active.locator('h3');
    await expect(names).toHaveText(['Never B', 'Recent', 'Oldest', 'Middle', 'Never A']);
    await page.getByLabel('Show').selectOption('due');
    await expect(names).toHaveText(['Never B', 'Recent', 'Oldest', 'Middle']);
    await page.getByLabel('Show').selectOption('all');
    await page.getByRole('button', { name: 'Mark Never A done' }).click();
    await expect(names).toHaveText(['Never B', 'Recent', 'Oldest', 'Middle', 'Never A']);
    const oldest = active.filter({ has: page.getByRole('heading', { name: 'Oldest', exact: true }) });
    await oldest.getByText('Completion history (2)').click();
    const entry = oldest.locator('.choreHistoryRow').first();
    await entry.getByLabel('Completed date for Oldest').fill('2026-07-19');
    await entry.getByRole('button', { name: 'Save date' }).click();
    await expect(names).toHaveText(['Never B', 'Recent', 'Middle', 'Oldest', 'Never A']);
    await page.getByLabel('Show').selectOption('recurring');
    await expect(names).toHaveText(['Recent', 'Middle', 'Oldest', 'Never A']);
    const nav = page.getByRole('navigation', { name: width < 640 ? 'Mobile navigation' : 'Main navigation' });
    await nav.getByRole('button', { name: 'Dashboard', exact: true }).click();
    await expect(dashboard.locator('li')).toHaveText(['Never B19 days overdue', 'Recent19 days overdue', 'Middle3 days overdue']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('dashboard handles no active chores and fewer than three', async ({ page }) => {
  await page.goto('http://127.0.0.1:5188');
  const dashboard = page.locator('.overview-chores');
  await expect(dashboard).toContainText('No active chores yet.');
  await dashboard.click();
  await page.getByRole('button', { name: '+ Clean kitchen' }).click();
  const form = page.getByRole('dialog', { name: 'Add chore' });
  await form.getByLabel('Remind me after (days)').fill('7');
  await form.getByRole('button', { name: 'Save chore' }).click();
  await page.getByRole('button', { name: 'Mark Clean kitchen done' }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Dashboard', exact: true }).click();
  await expect(dashboard.locator('li')).toHaveText(['Clean kitchenDue in 7 days']);
});

test('existing chores retain history and can be assigned reminder intervals individually', async ({ page }) => {
  const state = tracker.emptyState();
  state.version = 23;
  state.chores = [
    { id: 'legacy', title: 'Legacy', description: 'Kept', notes: 'Keep notes', dueDate: null, recurring: true, reminderDays: null, completions: [{ id: 'old', date: '2026-07-10' }] },
    { id: 'first', title: 'Never done', description: '', notes: '', dueDate: null, recurring: true, reminderDays: null, completions: [] },
  ];
  await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
  await page.addInitScript(data => {
    if (!localStorage.getItem('mercy-ledger-v1')) localStorage.setItem('mercy-ledger-v1', JSON.stringify(data));
  }, state);
  await page.goto('http://127.0.0.1:5188');
  await page.locator('.overview-chores').click();
  const missing = page.getByRole('region', { name: 'Set reminder interval' });
  await expect(missing).toContainText('Legacy');
  await expect(missing).toContainText('Last completed: 2026-07-10');
  await expect(page.getByRole('region', { name: 'Needs first completion' })).toContainText('Never done');
  await missing.getByRole('button', { name: 'Edit Legacy' }).click();
  const form = page.getByRole('dialog', { name: 'Edit chore' });
  const interval = form.getByLabel('Remind me after (days)');
  await expect(interval).toHaveValue('');
  await form.getByRole('button', { name: 'Save chore' }).click();
  await expect(form).toBeVisible();
  expect(await interval.evaluate((input: HTMLInputElement) => input.validity.valueMissing)).toBe(true);
  await interval.fill('0');
  await form.getByRole('button', { name: 'Save chore' }).click();
  expect(await interval.evaluate((input: HTMLInputElement) => input.validity.rangeUnderflow)).toBe(true);
  await interval.fill('7');
  await form.getByRole('button', { name: 'Save chore' }).click();
  await expect(page.locator('.choreItem').filter({ hasText: 'Legacy' })).toContainText('3 days overdue');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mercy-ledger-v1')!));
  expect(saved.version).toBe(24);
  expect(saved.chores[0]).toMatchObject({ reminderDays: 7, description: 'Kept', notes: 'Keep notes', completions: [{ id: 'old', date: '2026-07-10' }] });
  expect(saved.chores[1].reminderDays).toBeNull();
  await page.reload();
  await page.locator('.overview-chores').click();
  await expect(page.locator('.choreItem').filter({ hasText: 'Legacy' })).toContainText('3 days overdue');
});

test.describe('reminders follow the local day', () => {
  test.use({ timezoneId: 'UTC' });
  test('dashboard and chore status update at midnight while open', async ({ page }) => {
    const state = tracker.emptyState();
    state.chores = [{ id: 'daily', title: 'Daily chore', description: '', notes: '', dueDate: null, recurring: true, reminderDays: 1, completions: [{ id: 'done', date: '2026-07-20' }] }];
    await page.clock.install({ time: new Date('2026-07-20T23:59:00Z') });
    await page.addInitScript(data => localStorage.setItem('mercy-ledger-v1', JSON.stringify(data)), state);
    await page.goto('http://127.0.0.1:5188');
    const card = page.locator('.overview-chores');
    await expect(card).toContainText('Due in 1 day');
    await page.clock.fastForward('02:00');
    await expect(card).toContainText('Due today');
    await card.click();
    const chore = page.locator('.choreItem').filter({ hasText: 'Daily chore' });
    await expect(chore).toContainText('Due today');
    await page.clock.fastForward('24:00:00');
    await expect(chore).toContainText('1 day overdue');
  });
});

test('chore edits detect stale data and keep the draft', async ({ page }) => {
  await page.goto('http://127.0.0.1:5188');
  await page.locator('.overview-chores').click();
  await page.getByRole('button', { name: 'Add chore', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Add chore' });
  await form.getByLabel('Chore name').fill('Keep this chore');
  await form.getByLabel('Remind me after (days)').fill('7');
  await page.evaluate(() => localStorage.setItem('mercy-ledger-v1', JSON.stringify({ changed: true })));
  await form.getByRole('button', { name: 'Save chore' }).click();
  await expect(form.getByRole('alert')).toContainText('changed in another tab');
  await expect(form.getByLabel('Chore name')).toHaveValue('Keep this chore');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mercy-ledger-v1')!))).toEqual({ changed: true });
});

test('the mobile menu remains usable on a short screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto('http://127.0.0.1:5188');
  const nav = page.getByRole('navigation', { name: 'Mobile navigation' });
  await nav.getByRole('button', { name: 'More' }).click();
  const menu = page.locator('.mobileTrackerMenu');
  const bounds = await menu.boundingBox();
  expect(bounds!.y).toBeGreaterThanOrEqual(0);
  await nav.getByRole('button', { name: 'Chore Tracker' }).click();
  await expect(page.getByRole('heading', { name: 'Chore Tracker', exact: true })).toBeVisible();
});

test.describe('completion uses the local calendar', () => {
  test.use({ timezoneId: 'America/Los_Angeles' });
  test('records the local date rather than UTC', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-07-20T02:00:00Z') });
    await page.goto('http://127.0.0.1:5188');
    await page.locator('.overview-chores').click();
    await page.getByRole('button', { name: '+ Clean kitchen' }).click();
    const form = page.getByRole('dialog', { name: 'Add chore' });
    await form.getByLabel('Remind me after (days)').fill('7');
    await form.getByRole('button', { name: 'Save chore' }).click();
    await page.getByRole('button', { name: 'Mark Clean kitchen done' }).click();
    await expect(page.locator('.choreItem')).toContainText('Last completed: 2026-07-19 · 0 days ago');
  });
});

test('chores and their history survive full backup and restore', async ({ page }) => {
  await page.goto('http://127.0.0.1:5188');
  await page.locator('.overview-chores').click();
  await page.getByRole('button', { name: 'Add chore', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Add chore' });
  await form.getByLabel('Chore name').fill('Backed up chore');
  await form.getByLabel('Notes').fill('Keep this');
  await form.getByLabel('Remind me after (days)').fill('30');
  await form.getByLabel('Last completed (optional)').fill('2026-01-02');
  await form.getByRole('button', { name: 'Save chore' }).click();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('button', { name: 'Admin' }).click();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export Everything' }).click();
  const backup = JSON.parse(await readFile(await (await downloaded).path(), 'utf8'));
  expect(backup.tracker.chores[0].completions[0].date).toBe('2026-01-02');
  expect(backup.tracker.chores[0].reminderDays).toBe(30);
  await nav.getByRole('button', { name: 'Chore Tracker' }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Delete Backed up chore' }).click();
  await nav.getByRole('button', { name: 'Admin' }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByLabel('Backup file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.getByText('and tracker data', { exact: false })).toBeVisible();
  await nav.getByRole('button', { name: 'Chore Tracker' }).click();
  const restored = page.locator('.choreItem').filter({ hasText: 'Backed up chore' });
  await expect(restored).toContainText('2026-01-02');
  await expect(restored).toContainText('Every 30 days');
  await restored.getByText('Notes', { exact: true }).click();
  await expect(restored).toContainText('Keep this');
});
