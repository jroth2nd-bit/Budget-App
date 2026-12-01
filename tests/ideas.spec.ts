import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

for (const width of [320, 768, 1440]) {
  test(`ideas retain formatting and completion at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
    await page.goto('http://127.0.0.1:5188');
    const card = page.locator('.overview-ideas');
    await expect(card).toContainText('0 AI prompts');
    await card.click();
    await page.getByRole('button', { name: 'Add idea', exact: true }).click();
    const form = page.getByRole('dialog', { name: 'Add idea' });
    await form.getByLabel('Title').fill('Write a prompt');
    await expect(form.getByLabel('Entered date')).toHaveValue('2026-07-20');
    const editor = form.getByRole('textbox', { name: 'Detailed notes' });
    await editor.fill('Make this bold');
    await editor.press('Control+A');
    await form.getByRole('button', { name: 'Bold', exact: true }).click();
    await editor.press('ArrowRight');
    await editor.press('Enter');
    await form.getByRole('button', { name: 'Bullet list' }).click();
    await editor.pressSequentially('First point');
    await form.getByRole('button', { name: 'Save idea' }).click();
    const prompts = page.getByRole('region', { name: 'AI prompts' });
    await expect(prompts).toContainText('Write a prompt');
    await prompts.getByText('Notes', { exact: true }).click();
    await expect(prompts.locator('.ideaNotes strong')).toHaveText('Make this bold');
    await expect(prompts.locator('.ideaNotes li')).toHaveText('First point');
    await page.getByRole('button', { name: 'Add idea', exact: true }).click();
    const second = page.getByRole('dialog', { name: 'Add idea' });
    await second.getByLabel('Title').fill('Plan a tracker');
    await second.getByLabel('Idea type').selectOption('tracker');
    await second.getByLabel('Entered date').fill('2026-07-19');
    await second.getByRole('textbox', { name: 'Detailed notes' }).fill('<img src=x onerror=alert(1)>');
    await second.getByRole('button', { name: 'Save idea' }).click();
    const trackers = page.getByRole('region', { name: 'App tracker ideas' });
    await trackers.getByText('Notes', { exact: true }).click();
    await expect(trackers.locator('.ideaNotes')).toContainText('<img src=x onerror=alert(1)>');
    await expect(trackers.locator('.ideaNotes img')).toHaveCount(0);
    await prompts.getByRole('checkbox', { name: 'Mark Write a prompt completed' }).click();
    await expect(prompts.locator('.ideaOpenList')).toHaveCount(0);
    const completed = prompts.locator('.ideaCompleted');
    await expect(completed.locator('summary').first()).toHaveText('Completed (1)');
    await expect(completed.getByRole('checkbox', { name: 'Mark Write a prompt open' })).toBeHidden();
    await completed.locator('summary').first().click();
    await expect(completed.locator('.ideaItem')).toHaveClass(/completed/);
    await prompts.getByRole('button', { name: 'Edit Write a prompt' }).click();
    const edit = page.getByRole('dialog', { name: 'Edit idea' });
    await expect(edit.locator('.tiptap strong')).toHaveText('Make this bold');
    await expect(edit.locator('.tiptap li')).toHaveText('First point');
    await edit.getByLabel('Title').fill('Revised prompt');
    await edit.getByRole('button', { name: 'Save idea' }).click();
    await expect(prompts.getByRole('checkbox', { name: 'Mark Revised prompt open' })).toBeChecked();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.reload();
    await page.locator('.overview-ideas').click();
    await expect(completed).not.toHaveAttribute('open');
    await completed.locator('summary').first().click();
    await expect(prompts.getByRole('checkbox', { name: 'Mark Revised prompt open' })).toBeChecked();
    await expect(trackers).toContainText('Plan a tracker');
    await prompts.getByRole('checkbox', { name: 'Mark Revised prompt open' }).click();
    page.once('dialog', dialog => dialog.accept());
    await trackers.getByRole('button', { name: 'Delete Plan a tracker' }).click();
    await expect(trackers).toContainText('No open ideas.');
    const nav = page.getByRole('navigation', { name: width < 640 ? 'Mobile navigation' : 'Main navigation' });
    await nav.getByRole('button', { name: 'Dashboard', exact: true }).click();
    await expect(card).toContainText('1 AI prompt');
    await expect(card).toContainText('0 tracker ideas');
  });
}

test('completed ideas stay in their own categories and can be reopened', async ({ page }) => {
  await page.goto('http://127.0.0.1:5188');
  await page.locator('.overview-ideas').click();
  for (const [title, type] of [['Prompt idea', 'prompt'], ['Tracker idea', 'tracker']] as const) {
    await page.getByRole('button', { name: 'Add idea', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Add idea' });
    await dialog.getByLabel('Title').fill(title);
    await dialog.getByLabel('Idea type').selectOption(type);
    await dialog.getByLabel('Entered date').fill('2026-01-02');
    await dialog.getByRole('textbox', { name: 'Detailed notes' }).fill(`Details for ${title}`);
    await dialog.getByRole('button', { name: 'Save idea' }).click();
  }
  const prompts = page.getByRole('region', { name: 'AI prompts' });
  const trackers = page.getByRole('region', { name: 'App tracker ideas' });
  for (const [region, title] of [[prompts, 'Prompt idea'], [trackers, 'Tracker idea']] as const) {
    await region.getByRole('checkbox', { name: `Mark ${title} completed` }).click();
    await expect(region).toContainText('0 open');
    await expect(region.locator('.ideaOpenList')).toHaveCount(0);
    const completed = region.locator('.ideaCompleted');
    await expect(completed.locator('summary').first()).toHaveText('Completed (1)');
    await expect(completed).not.toHaveAttribute('open');
    await completed.locator('summary').first().click();
    await expect(completed.getByRole('checkbox', { name: `Mark ${title} open` })).toBeChecked();
    await expect(completed.locator('time')).toHaveText('2026-01-02');
    await completed.getByText('Notes', { exact: true }).click();
    await expect(completed.locator('.ideaNotes')).toContainText(`Details for ${title}`);
  }
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Dashboard', exact: true }).click();
  await expect(page.locator('.overview-ideas')).toContainText('0 AI prompts · 0 tracker ideas');
  await page.locator('.overview-ideas').click();
  for (const [region, title] of [[prompts, 'Prompt idea'], [trackers, 'Tracker idea']] as const) {
    await region.locator('.ideaCompleted > summary').click();
    await region.getByRole('checkbox', { name: `Mark ${title} open` }).click();
    await expect(region.locator('.ideaOpenList')).toContainText(title);
    await expect(region.locator('.ideaCompleted > summary')).toHaveText('Completed (0)');
    await region.locator('.ideaOpenList').getByText('Notes', { exact: true }).click();
    await expect(region.locator('.ideaOpenList .ideaNotes')).toContainText(`Details for ${title}`);
  }
});

test('idea saves detect stale tracker data', async ({ page }) => {
  await page.goto('http://127.0.0.1:5188');
  await page.locator('.overview-ideas').click();
  await page.getByRole('button', { name: 'Add idea', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Add idea' });
  await form.getByLabel('Title').fill('Keep this draft');
  await page.evaluate(() => localStorage.setItem('mercy-ledger-v1', JSON.stringify({ changed: true })));
  await form.getByRole('button', { name: 'Save idea' }).click();
  await expect(form.getByRole('alert')).toContainText('changed in another tab');
  await expect(form.getByLabel('Title')).toHaveValue('Keep this draft');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mercy-ledger-v1')!))).toEqual({ changed: true });
});

test.describe('entered date uses the local calendar', () => {
  test.use({ timezoneId: 'America/Los_Angeles' });
  test('defaults to the local date rather than UTC', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-07-20T02:00:00Z') });
    await page.goto('http://127.0.0.1:5188');
    await page.locator('.overview-ideas').click();
    await page.getByRole('button', { name: 'Add idea', exact: true }).click();
    await expect(page.getByLabel('Entered date')).toHaveValue('2026-07-19');
  });
});

test('formatted ideas survive full backup export and restore', async ({ page }) => {
  await page.goto('http://127.0.0.1:5188');
  await page.locator('.overview-ideas').click();
  await page.getByRole('button', { name: 'Add idea', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Add idea' });
  await form.getByLabel('Title').fill('Backed up idea');
  await form.getByRole('textbox', { name: 'Detailed notes' }).fill('Save this note');
  await form.getByRole('textbox', { name: 'Detailed notes' }).press('Control+A');
  await form.getByRole('button', { name: 'Bold', exact: true }).click();
  await form.getByRole('button', { name: 'Save idea' }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Admin' }).click();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export Everything' }).click();
  const backup = JSON.parse(await readFile(await (await downloaded).path(), 'utf8'));
  expect(backup.tracker.ideas[0].title).toBe('Backed up idea');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Idea Tracker' }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Delete Backed up idea' }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Admin' }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByLabel('Backup file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.getByText('and tracker data', { exact: false })).toBeVisible();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Idea Tracker' }).click();
  await page.getByText('Notes', { exact: true }).click();
  await expect(page.locator('.ideaNotes strong')).toHaveText('Save this note');
});
