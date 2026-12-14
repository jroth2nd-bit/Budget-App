import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import tracker from '../src/tracker/tracker.js';
import { BJJ_LOCAL_KEY, initialBjjData } from '../src/tracker/bjjLocal';

const address = 'http://127.0.0.1:5188';

test('curriculum is searchable and retains notes and multiple links', async ({ page }) => {
  const legacy = tracker.emptyState();
  legacy.bjj.skills = [{
    id: 'legacy', name: 'Old move', type: 'Other', positions: [], description: 'Preserve me', link: '',
    practice: 'unset', live: 'unset', preference: 'unset', mastered: false, workOnNext: false,
  }];
  const raw = JSON.stringify(legacy);
  await page.addInitScript(value => localStorage.setItem('mercy-ledger-v1', value), raw);
  await page.goto(address);
  await expect(page.locator('.overview-bjj')).toContainText('never reviewed');
  await page.locator('.overview-bjj').click();
  await expect(page.getByText('Tracker: local only')).toBeVisible();
  await page.getByLabel('Search library').fill('Scissor Sweep');
  await page.getByRole('button', { name: /Scissor Sweep/ }).click();
  const editor = page.getByRole('dialog', { name: 'Edit move' });
  await expect(editor.getByLabel('Video URL')).toHaveCount(2);
  await expect(editor.getByLabel('Link label').first()).toHaveValue('Gi Scissor');
  await expect(editor.getByLabel('Black Lotus')).toBeChecked();
  await editor.getByRole('button', { name: 'Close' }).click();
  await page.getByLabel('Search library').fill('Arm Rotation Sweep');
  await expect(page.getByRole('button', { name: /Arm Rotation Sweep/ })).toHaveCount(2);
  await expect(page.getByText('Possible duplicate')).toHaveCount(2);
  await page.getByLabel('Search library').fill('Wrestlers Pin');
  await page.getByRole('button', { name: /Wrestlers Pin/ }).click();
  await expect(editor.getByLabel('Notes')).toContainText("opponent's hip");
  await expect(editor.getByLabel('Starting position')).toHaveValue('');
  expect(await page.evaluate(() => localStorage.getItem('mercy-ledger-v1'))).toBe(raw);
});

test('preview migrates and edits, filters, review sessions and deletion persist', async ({ page }) => {
  const initial = initialBjjData();
  initial.moves = [
    { id: 'old', name: 'Older escape', position: 'Side control — bottom', type: 'Escape', notes: '', links: [], blackLotus: true, lastReviewed: '2021-01-01', source: '' },
    { id: 'new', name: 'Never escape', position: 'Side control — bottom', type: 'Escape', notes: 'Original notes', links: [], blackLotus: false, lastReviewed: '', source: '' },
    { id: 'outside', name: 'Other move', position: 'Standing', type: 'Takedown', notes: '', links: [], blackLotus: true, lastReviewed: '', source: '' },
  ];
  await page.addInitScript(({ key, value }) => {
    if (!sessionStorage.getItem('bjj-test-seeded')) {
      localStorage.setItem(key, JSON.stringify(value));
      sessionStorage.setItem('bjj-test-seeded', '1');
    }
  }, { key: BJJ_LOCAL_KEY, value: initial });
  await page.goto(address);
  await page.locator('.overview-bjj').click();
  await page.getByRole('button', { name: 'Edit rank' }).click();
  const rank = page.getByRole('dialog', { name: 'Edit rank' });
  await rank.getByLabel('Belt').selectOption('blue');
  await rank.getByLabel('Stripes').selectOption('2');
  await rank.getByLabel('Promotion date').fill('2024-01-12');
  await rank.getByRole('button', { name: 'Save rank' }).click();
  await expect(page.locator('.appRoot')).toHaveAttribute('data-theme', 'bjj-blue');
  await expect(page.getByRole('img', { name: 'Blue belt with 2 stripes' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Position', exact: true }).selectOption('Side control — bottom');
  await page.getByRole('combobox', { name: 'Technique type', exact: true }).selectOption('Escape');
  await page.getByRole('button', { name: 'Start review' }).click();
  await expect(page.locator('.bjjReviewCard h3')).toHaveText('Never escape');
  await page.getByRole('button', { name: 'Edit move' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit move' });
  await editor.getByLabel('Notes').fill('My notes');
  await editor.getByRole('button', { name: 'Add video link' }).click();
  await editor.getByLabel('Link label').fill('My video');
  await editor.getByLabel('Video URL').fill('https://example.com/video');
  await editor.getByRole('button', { name: 'Save move' }).click();
  await expect(page.locator('.bjjReviewCard')).toContainText('My notes');
  await page.getByRole('button', { name: 'Not reviewed' }).click();
  await expect(page.locator('.bjjReviewCard h3')).toHaveText('Older escape');
  await page.getByRole('button', { name: 'Reviewed', exact: true }).click();
  await expect(page.locator('.bjjReviewCard')).toContainText('Review complete');
  await page.getByRole('button', { name: 'End session' }).click();
  await page.getByRole('button', { name: 'Start review' }).click();
  await expect(page.locator('.bjjReviewCard h3')).toHaveText('Never escape');
  await page.getByRole('button', { name: 'End session' }).click();
  await page.getByLabel('Black Lotus only').check();
  await page.getByRole('button', { name: 'Start review' }).click();
  await expect(page.locator('.bjjReviewCard h3')).toHaveText('Older escape');
  await page.getByRole('button', { name: 'End session' }).click();
  await page.getByLabel('Black Lotus only').uncheck();
  await page.getByRole('button', { name: /Never escape/ }).click();
  page.once('dialog', dialog => dialog.accept());
  await editor.getByRole('button', { name: 'Delete move' }).click();
  await expect(page.getByRole('button', { name: /Never escape/ })).toHaveCount(0);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mercy-ledger-v1')!).bjjLibrary);
  expect(saved.moves.find((move: { id: string }) => move.id === 'new')).toBeUndefined();
  expect(saved.moves.find((move: { id: string }) => move.id === 'old').lastReviewed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), BJJ_LOCAL_KEY)).toEqual(initial);
  await page.reload();
  await page.locator('.overview-bjj').click();
  await expect(page.getByRole('img', { name: 'Blue belt with 2 stripes' })).toBeVisible();
  await page.getByLabel('Search library').fill('Never escape');
  await expect(page.getByText('0 moves shown')).toBeVisible();
});

test('manual moves default to unflagged and invalid backup cannot replace saved data', async ({ page }) => {
  await page.goto(address);
  await page.locator('.overview-bjj').click();
  await page.getByRole('button', { name: 'Add move', exact: true }).first().click();
  const editor = page.getByRole('dialog', { name: 'Add move' });
  await expect(editor.getByLabel('Black Lotus')).not.toBeChecked();
  await editor.getByLabel('Move name').fill('My custom move');
  await editor.getByLabel('Starting position').selectOption('Standing');
  await editor.getByLabel('Technique type').selectOption('Takedown');
  await editor.getByRole('button', { name: 'Save move' }).click();
  const before = await page.evaluate(() => localStorage.getItem('mercy-ledger-v1'));
  await page.locator('input[type=file]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"version":1}') });
  await expect(page.getByRole('alert')).toContainText('Could not import BJJ backup');
  expect(await page.evaluate(() => localStorage.getItem('mercy-ledger-v1'))).toBe(before);
});

test('review video buttons open labeled and unlabeled links without advancing', async ({ page, context }) => {
  const state = tracker.emptyState();
  const library = initialBjjData();
  library.moves = [
    { id: 'one', name: 'First move', position: 'Standing', type: 'Takedown', notes: '', links: [{ label: 'Side view', url: 'https://example.com/side' }, { label: '', url: 'https://example.com/other' }], blackLotus: false, lastReviewed: '', source: '' },
    { id: 'two', name: 'Second move', position: 'Standing', type: 'Takedown', notes: '', links: [], blackLotus: false, lastReviewed: '', source: '' },
  ];
  state.bjjLibrary = library;
  await page.setViewportSize({ width: 320, height: 900 });
  await page.addInitScript(value => localStorage.setItem('mercy-ledger-v1', JSON.stringify(value)), state);
  await context.route('https://example.com/**', route => route.fulfill({ contentType: 'text/html', body: 'Video' }));
  await page.goto(address);
  await page.locator('.overview-bjj').click();
  await page.getByRole('button', { name: 'Start review' }).click();
  const review = page.locator('.bjjReviewCard');
  const labeled = review.getByRole('link', { name: 'Watch video: Side view (opens in a new tab)' });
  await expect(labeled).toBeVisible();
  await expect(review.getByRole('link', { name: 'Watch video (opens in a new tab)' })).toHaveAttribute('href', 'https://example.com/other');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const popupPromise = page.waitForEvent('popup');
  await labeled.click();
  const popup = await popupPromise;
  await popup.waitForURL('https://example.com/side');
  await expect(review.locator('h3')).toHaveText('First move');
  await expect(review).toContainText('2 of 2 remaining');
  await popup.close();
  await page.getByRole('button', { name: 'Not reviewed' }).click();
  await expect(review.locator('h3')).toHaveText('Second move');
  await expect(review.getByRole('link', { name: /Watch video/ })).toHaveCount(0);
});

test('local BJJ backups restore and reject stale edits across tabs', async ({ context, page }) => {
  await page.goto(address);
  await page.locator('.overview-bjj').click();
  await page.getByLabel('Search library').fill('Scissor Sweep');
  await page.getByRole('button', { name: /Scissor Sweep/ }).click();
  const editor = page.getByRole('dialog', { name: 'Edit move' });
  const other = await context.newPage();
  await other.goto(address);
  await other.locator('.overview-bjj').click();
  await other.getByLabel('Search library').fill('Scissor Sweep');
  await other.getByRole('button', { name: /Scissor Sweep/ }).click();
  const otherEditor = other.getByRole('dialog', { name: 'Edit move' });
  await otherEditor.getByLabel('Notes').fill('Updated in second tab');
  await otherEditor.getByRole('button', { name: 'Save move' }).click();
  await editor.getByLabel('Notes').fill('Outdated first tab edit');
  await editor.getByRole('button', { name: 'Save move' }).click();
  await expect(editor.getByRole('alert')).toContainText('changed in another tab');
  await editor.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: /Scissor Sweep/ }).click();
  await expect(editor.getByLabel('Notes')).toHaveValue('Updated in second tab');
  await editor.getByRole('button', { name: 'Close' }).click();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export BJJ backup' }).click();
  const download = await downloadPromise;
  const backup = await readFile(await download.path());
  await page.getByRole('button', { name: /Scissor Sweep/ }).click();
  await editor.getByLabel('Notes').fill('Changed after backup');
  await editor.getByRole('button', { name: 'Save move' }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.locator('input[type=file]').setInputFiles({ name: 'bjj.json', mimeType: 'application/json', buffer: backup });
  await page.getByRole('button', { name: /Scissor Sweep/ }).click();
  await expect(editor.getByLabel('Notes')).toHaveValue('Updated in second tab');
});

for (const width of [320, 1440]) {
  test(`BJJ library fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(address);
    await page.locator('.overview-bjj').click();
    await expect(page.getByRole('heading', { name: 'Move library' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
