import { test, expect } from '@playwright/test';
import tracker from '../src/tracker/tracker.js';
import { expectedWeight, makePlan } from '../src/tracker/weight.js';

for (const viewport of [{ width: 320, height: 720 }, { width: 744, height: 1133 }, { width: 1024, height: 768 }, { width: 1440, height: 900 }]) {
  test(`overview cards stay private, responsive and navigable at ${viewport.width}px`, async ({ page }) => {
    const data = tracker.emptyState();
    data.current.shards.Ancient = { Legendary: 205 };
    data.current.shards.Void = { Legendary: 190 };
    data.current.shards.Sacred = { Legendary: 6 };
    data.champions = [{ id: 'one', name: 'Finished', notes: '', statuses: { blessing: 6, books: 'complete', masteries: 'complete', gear: 'complete', glyphs: 'complete', relic: 'complete' } }, { id: 'two', name: 'Unfinished', notes: '', statuses: { blessing: 5, books: 'complete', masteries: 'complete', gear: 'complete', glyphs: 'complete', relic: 'complete' } }];
    data.bjj.skills = [
      { id: 'a', name: 'Marked technique', type: 'Guard', positions: [], description: '', link: '', practice: 'unset', live: 'unset', preference: 'unset', mastered: false, workOnNext: true },
      { id: 'b', name: 'High confidence', type: 'Guard', positions: [], description: '', link: '', practice: 'consistently', live: 'sometimes', preference: 'unset', mastered: false, workOnNext: false },
      { id: 'c', name: 'Lower confidence', type: 'Guard', positions: [], description: '', link: '', practice: 'learning', live: 'learning', preference: 'unset', mastered: false, workOnNext: false },
      { id: 'd', name: 'Complete technique', type: 'Guard', positions: [], description: '', link: '', practice: 'consistently', live: 'consistently', preference: 'unset', mastered: false, workOnNext: false },
    ];
    const plan = makePlan({ id: 'p', type: 'bulk', startDate: '2026-07-01', startWeight: 180, targetWeight: 184, targetDate: null });
    const expected = expectedWeight(plan, '2026-07-10');
    data.weight = { plans: [plan], weighIns: [{ id: 'w', date: '2026-07-10', weight: 181, notes: '', planId: 'p', planType: 'bulk', expectedWeight: expected, difference: 181 - expected }] };
    await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
    await page.addInitScript(seed => {
      localStorage.setItem('mercy-ledger-v1', JSON.stringify(seed));
      localStorage.setItem('incomes', JSON.stringify([{ id: 'pay', name: 'Paycheck', amount: 9876, startDate: '2026-07-25', frequency: 'monthly', isRecurring: true, isPaycheck: true }]));
      localStorage.setItem('startingBalance', '123456');
      localStorage.setItem('income_history', JSON.stringify({ entries: [{ id: '1', effectiveDate: '2025-01-01', annualIncome: 100000, employer: '', title: '', notes: '' }, { id: '2', effectiveDate: '2026-01-01', annualIncome: 110000, employer: '', title: '', notes: '' }, { id: '3', effectiveDate: '2026-06-01', annualIncome: 121000, employer: '', title: '', notes: '' }], annualGoals: {} }));
    }, data);
    await page.setViewportSize(viewport);
    await page.goto('http://127.0.0.1:5188');
    await expect(page).toHaveTitle('Milestone');
    const overview = page.locator('.overviewDashboard');
    await expect(overview.locator('.overviewCard')).toHaveCount(10);
    await expect(overview.locator('.overview-books')).toContainText('0 read');
    await expect(overview.locator('.overview-budget')).toContainText('5 days');
    await expect(overview.locator('.overview-budget')).toContainText('Jul 25, 2026');
    await expect(overview.locator('.overviewCountdownDay')).toHaveCount(5);
    await expect(overview.locator('.overviewCountdownDay').first()).toHaveText('Tue21');
    await expect(overview.locator('.overviewCountdownDay.payday')).toHaveText('Sat25');
    const salaryMetrics = overview.locator('.overviewSalaryMetrics > div');
    await expect(salaryMetrics.nth(0)).toContainText('Since first entry');
    await expect(salaryMetrics.nth(0)).toContainText('+21.0%');
    await expect(salaryMetrics.nth(1)).toContainText('Latest change');
    await expect(salaryMetrics.nth(1)).toContainText('+10.0%');
    await expect(overview.locator('.overview-salary svg polyline')).toHaveCount(0);
    const firstMetric = (await salaryMetrics.nth(0).boundingBox())!;
    const latestMetric = (await salaryMetrics.nth(1).boundingBox())!;
    expect(latestMetric.x).toBeGreaterThan(firstMetric.x);
    expect(await salaryMetrics.nth(1).locator('strong').evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(21);
    await expect(overview.locator('.overview-mercy')).toContainText('Ancient · Legendary');
    await expect(overview.locator('.overview-mercy')).toContainText('In mercy');
    await expect(overview.locator('.overview-mercy')).toContainText('unknown');
    await expect(overview.locator('.overviewMercyRow')).toHaveCount(3);
    await expect(overview.locator('.overviewMercyRow').nth(1)).toContainText('Sacred · Legendary');
    await expect(overview.locator('.overviewMercyBar span').nth(0)).toHaveAttribute('style', 'width: 100%;');
    await expect(overview.locator('.overviewMercyBar span').nth(1)).toHaveAttribute('style', 'width: 50%;');
    await expect(overview.locator('.overview-champions')).toContainText('1 / 2');
    await expect(overview.locator('.overview-bjj li')).toHaveText(['Marked techniqueFocus', 'High confidence85% confidence', 'Lower confidence40% confidence']);
    const weight = overview.locator('.overview-weight');
    await expect(weight.locator('.overviewWeightMetrics > div').nth(0)).toContainText('43');
    await expect(weight.locator('.overviewWeightMetrics > div').nth(1)).toContainText('181.0 lb');
    await expect(weight.locator('.overviewWeightMetrics > div').nth(1)).toContainText('2026-07-10');
    await expect(weight.locator('.overviewWeightMetrics > div').nth(2)).toContainText(`${expectedWeight(plan, '2026-07-20').toFixed(1)} lb`);
    await expect(weight.locator('.overviewWeightMetrics > div').nth(3)).toContainText('184.0 lb');
    await expect(weight.locator('.overviewWeightStatus')).toHaveText('On Track');
    await expect(weight.locator('.overviewWeightStatus')).toHaveClass(/on-track/);
    await expect(weight.locator('.overviewWeightTimelineBar')).toHaveAttribute('aria-valuenow', '30');
    await expect(weight.locator('.overviewWeightTimelineBar > span')).toHaveAttribute('style', 'width: 30%;');
    await expect(weight.locator('.overviewWeightTimeline time')).toHaveAttribute('datetime', plan.plannedEndDate);
    await expect(weight.getByRole('button', { name: /Plan time, 30% elapsed/ })).toHaveCount(1);
    expect((await weight.boundingBox())!.height).toBeLessThanOrEqual(165);
    const metricsBox = (await weight.locator('.overviewWeightMetrics').boundingBox())!;
    const timelineBox = (await weight.locator('.overviewWeightTimeline').boundingBox())!;
    const metricSize = await weight.locator('.overviewWeightMetrics strong').first().evaluate(element => parseFloat(getComputedStyle(element).fontSize));
    expect(metricSize).toBeGreaterThanOrEqual(viewport.width < 700 ? 18 : 21);
    const statusBox = (await weight.locator('.overviewWeightStatus').boundingBox())!;
    const actionBox = (await weight.getByRole('button', { name: '+ Add weigh-in' }).boundingBox())!;
    expect(metricsBox.y + metricsBox.height).toBeLessThanOrEqual(timelineBox.y);
    expect(timelineBox.y + timelineBox.height).toBeLessThanOrEqual(statusBox.y);
    expect(statusBox.x + statusBox.width).toBeLessThanOrEqual(actionBox.x);
    await expect(overview).not.toContainText(/\$|123,?456|110,?000|121,?000|9876/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await overview.getByRole('button', { name: /Budget Tracker/ }).click();
    await expect(page.getByRole('heading', { name: 'Budget Tracker', exact: true })).toBeVisible();
    for (const name of ['Current Balance', 'Upcoming Low Balance', 'Lowest Projected', 'Next Paycheck']) await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Collapse chart' })).toBeVisible();
    await expect(page.locator('.upcomingCard')).toBeVisible();
    await expect(page.locator('.tx')).toBeVisible();
  });
}

for (const width of [320, 1440]) {
  for (const [payday, days, markers] of [['2026-07-21', 1, 1], ['2026-07-27', 7, 7], ['2026-08-03', 14, 6], ['2026-08-19', 30, 6]] as const) {
    test(`paycheck countdown shows ${days} days accurately at ${width}px`, async ({ page }) => {
      await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
      await page.addInitScript(date => localStorage.setItem('incomes', JSON.stringify([{ id: 'pay', name: 'Paycheck', amount: 9876, startDate: date, frequency: 'once', isRecurring: false, isPaycheck: true }])), payday);
      await page.setViewportSize({ width, height: 900 });
      await page.goto('http://127.0.0.1:5188');
      const card = page.locator('.overview-budget');
      await expect(card).toContainText(`${days} ${days === 1 ? 'day' : 'days'}`);
      await expect(card.locator('.overviewCountdownDay')).toHaveCount(markers);
      if (days > 7) {
        await expect(card.locator('.overviewCountdownMore')).toHaveText(`More+${days - 6}`);
        await expect(card.locator('.overviewCountdownDay.payday')).toHaveCount(0);
      } else {
        await expect(card.locator('.overviewCountdownMore')).toHaveCount(0);
        await expect(card.locator('.overviewCountdownDay.payday')).toHaveCount(1);
      }
      const layout = await card.evaluate(element => {
        const bounds = element.getBoundingClientRect();
        const date = element.querySelector('.overviewPaydayDate')!;
        const track = element.querySelector('.overviewCountdown')!.getBoundingClientRect();
        const dateBox = date.getBoundingClientRect();
        const markerBoxes = [...element.querySelectorAll('.overviewCountdownDay')].map(marker => marker.getBoundingClientRect());
        return {
          height: bounds.height,
          dateFontSize: parseFloat(getComputedStyle(date).fontSize),
          dateFits: date.scrollWidth <= date.clientWidth,
          withinCard: track.left >= bounds.left && track.right <= bounds.right && track.bottom <= bounds.bottom,
          belowDate: track.top >= dateBox.bottom,
          markersVisible: markerBoxes.every(marker => marker.width > 0),
        };
      });
      expect(layout.height).toBeLessThanOrEqual(165);
      expect(layout.dateFontSize).toBeGreaterThanOrEqual(18);
      expect(layout.dateFits && layout.withinCard && layout.belowDate && layout.markersVisible).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}

test('paycheck calendar crosses months without changing the payday', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-07-29T12:00:00') });
  await page.addInitScript(() => localStorage.setItem('incomes', JSON.stringify([{ id: 'pay', name: 'Paycheck', amount: 1, startDate: '2026-08-03', frequency: 'once', isRecurring: false, isPaycheck: true }])));
  await page.goto('http://127.0.0.1:5188');
  const card = page.locator('.overview-budget');
  await expect(card).toContainText('5 days');
  await expect(card.locator('.overviewCountdownDay')).toHaveText(['Thu30', 'Fri31', 'Sat1', 'Sun2', 'Mon3']);
  await expect(card.locator('.overviewCountdownDay.payday')).toHaveText('Mon3');
});

test('overview cards update after editing tracker data and all navigate correctly', async ({ page }) => {
  await page.goto('http://127.0.0.1:5188');
  const overview = page.locator('.overviewDashboard');
  await expect(overview.locator('.overview-champions')).toContainText('0 / 0');
  await overview.getByRole('button', { name: /Champion Builds Tracker/ }).click();
  await page.getByRole('button', { name: 'Add champion', exact: true }).click();
  const builds = page.locator('.trackerView');
  await builds.locator('#build-name').fill('New champion');
  await builds.locator('#build-form button[type=submit]').click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Dashboard', exact: true }).click();
  await expect(overview.locator('.overview-champions')).toContainText('0 / 1');
  for (const [card, heading] of [['Salary Tracker', 'Salary Tracker'], ['Mercy Tracker', 'Mercy Tracker'], ['BJJ Tracker', 'BJJ Tracker'], ['Weight Tracker', 'Weight Tracker'], ['Book Tracker', 'Book Tracker']]) {
    await overview.getByRole('button', { name: new RegExp(card) }).click();
    await expect(page.locator('.topBar').getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Dashboard', exact: true }).click();
  }
});

for (const width of [320, 1440]) {
  test(`mercy and BJJ helper text remains readable at ${width}px`, async ({ page }) => {
    const state = tracker.emptyState();
    state.bjj.skills = [{ id: 'skill', name: 'Training priority', type: 'Guard', positions: [], description: '', link: '', practice: 'unset', live: 'unset', preference: 'unset', mastered: false, workOnNext: true }];
    await page.addInitScript(seed => localStorage.setItem('mercy-ledger-v1', JSON.stringify(seed)), state);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://127.0.0.1:5188');
    const nav = page.getByRole('navigation', { name: width < 640 ? 'Mobile navigation' : 'Main navigation' });
    if (width < 640) await nav.getByRole('button', { name: 'More' }).click();
    await nav.getByRole('button', { name: 'Mercy Tracker' }).click();
    const mercy = page.locator('.trackerView');
    for (const selector of ['.row-detail', '.counter-line span', '.footnote', '.remnant-info']) {
      await expect(mercy.locator(selector).first()).toHaveCSS('font-size', '12px');
    }
    if (width < 640) await nav.getByRole('button', { name: 'More' }).click();
    await nav.getByRole('button', { name: 'BJJ Tracker' }).click();
    await expect(page.locator('.trackerView .bjj-priority-info').first()).toHaveCSS('font-size', '13px');
    await expect(page.locator('.trackerView .footnote').first()).toHaveCSS('font-size', '12px');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

for (const width of [320, 1440]) {
  test(`tracker panels share the dashboard silhouette without clipping controls at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://127.0.0.1:5188');
    const overview = page.locator('.overviewDashboard');
    const shape = await overview.locator('.overview-budget').evaluate(element => getComputedStyle(element).clipPath);
    const nav = page.getByRole('navigation', { name: width < 640 ? 'Mobile navigation' : 'Main navigation' });
    for (const [card, panel] of [
      ['budget', '.kpi'],
      ['books', '.bookStatPanel'],
      ['mercy', '.trackerView .mercy-card'],
      ['bjj', '.trackerView .bjj-belt-panel'],
    ]) {
      await overview.locator(`.overview-${card}`).click();
      const tile = page.locator(panel).first();
      await expect(tile).toBeVisible();
      expect(await tile.evaluate(element => getComputedStyle(element, '::before').clipPath)).toBe(shape);
      await expect(tile).toHaveCSS('clip-path', 'none');
      await nav.getByRole('button', { name: 'Dashboard', exact: true }).click();
    }
  });
}

for (const viewport of [{ width: 320, height: 720 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
  test(`shared orange card colors match their pages at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('http://127.0.0.1:5188');
    const overview = page.locator('.overviewDashboard');
    const nav = page.getByRole('navigation', { name: viewport.width < 640 ? 'Mobile navigation' : 'Main navigation' });
    for (const [accent, title, color] of [
      ['budget', 'Budget Tracker', 'rgb(255, 138, 0)'],
      ['salary', 'Salary Tracker', 'rgb(255, 138, 0)'],
      ['mercy', 'Mercy Tracker', 'rgb(255, 138, 0)'],
      ['champions', 'Champion Builds Tracker', 'rgb(255, 138, 0)'],
      ['weight', 'Weight Tracker', 'rgb(255, 138, 0)'],
      ['books', 'Book Tracker', 'rgb(255, 138, 0)'],
      ['stoic', 'Daily Stoic', 'rgb(255, 138, 0)'],
    ]) {
      const card = overview.locator(`.overview-${accent}`);
      await expect(card).toHaveCSS('border-top-color', color);
      await expect(card.locator('.overviewIcon')).toHaveCSS('color', color);
      await card.click();
      await expect(page.locator('.topBar .pageEyebrow')).toHaveCSS('color', color);
      await expect(page.locator('.topBar').getByRole('heading', { name: title, exact: true })).toBeVisible();
      if (accent === 'mercy') await expect(page.locator('.trackerView .mercy-theme .eyebrow').first()).toHaveCSS('color', color);
      await nav.getByRole('button', { name: 'Dashboard', exact: true }).click();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  });
}

test('BJJ card follows the saved belt before opening BJJ and after belt changes', async ({ page }) => {
  const state = tracker.emptyState();
  state.bjj.belt = 'Brown';
  await page.addInitScript(seed => localStorage.setItem('mercy-ledger-v1', JSON.stringify(seed)), state);
  await page.goto('http://127.0.0.1:5188');
  const card = page.locator('.overview-bjj');
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(card).toHaveAttribute('data-belt', 'brown');
  await expect(card).toHaveCSS('border-top-color', 'rgb(201, 157, 125)');
  for (const [belt, color] of [
    ['Blue', 'rgb(121, 168, 255)'],
    ['White', 'rgb(230, 236, 237)'],
    ['Purple', 'rgb(193, 154, 245)'],
    ['Brown', 'rgb(201, 157, 125)'],
    ['Black', 'rgb(173, 185, 198)'],
  ]) {
    await card.click();
    await page.locator('.trackerView #bjj-belt').selectOption(belt);
    await expect(page.locator('.topBar .pageEyebrow')).toHaveCSS('color', color);
    await nav.getByRole('button', { name: 'Dashboard', exact: true }).click();
    await expect(card).toHaveAttribute('data-belt', belt.toLowerCase());
    await expect(card).toHaveCSS('border-top-color', color);
    await expect(card.locator('.overviewIcon')).toHaveCSS('color', color);
  }
});

test('empty summaries do not invent values and the Upcoming drawer closes on return to dashboard', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://127.0.0.1:5188');
  const overview = page.locator('.overviewDashboard');
  await expect(overview.locator('.overview-budget')).toContainText('Not scheduled');
  await expect(overview.locator('.overviewCountdown')).toHaveCount(0);
  await expect(overview.locator('.overview-salary')).toContainText('Not enough data');
  await expect(overview.locator('.overview-bjj')).toContainText('No learning priorities yet');
  await expect(overview.locator('.overview-weight')).toContainText('No active plan');
  await expect(overview.locator('.overviewWeightTimeline')).toHaveCount(0);
  await expect(overview.getByRole('button', { name: '+ Add weigh-in' })).toBeDisabled();
  await overview.getByRole('button', { name: /Budget Tracker/ }).click();
  await page.locator('.topBar').getByRole('button', { name: 'Upcoming' }).click();
  await expect(page.locator('.upcoming')).toHaveClass(/open/);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Dashboard', exact: true }).evaluate(button => (button as HTMLButtonElement).click());
  await expect(page.locator('.upcoming')).not.toHaveClass(/open/);
});

test('salary progress handles a zero starting salary without exposing amounts', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('income_history', JSON.stringify({
    entries: [{ id: '1', effectiveDate: '2024-01-01', annualIncome: 0, employer: '', title: '', notes: '' }, { id: '2', effectiveDate: '2025-01-01', annualIncome: 50000, employer: '', title: '', notes: '' }, { id: '3', effectiveDate: '2026-01-01', annualIncome: 55000, employer: '', title: '', notes: '' }], annualGoals: {},
  })));
  await page.goto('http://127.0.0.1:5188');
  const salary = page.locator('.overview-salary');
  await expect(salary).toContainText('First salary is zero');
  await expect(salary.locator('.overviewSalaryMetrics > div').nth(1)).toContainText('+10.0%');
  await expect(salary).not.toContainText(/Infinity|NaN|\$|50,?000|55,?000/);
  await expect(salary.locator('svg polyline')).toHaveCount(0);
});

test('salary card reports unavailable latest change when the previous salary is zero', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('income_history', JSON.stringify({
    entries: [{ id: '1', effectiveDate: '2024-01-01', annualIncome: 100000, employer: '', title: '', notes: '' }, { id: '2', effectiveDate: '2025-01-01', annualIncome: 0, employer: '', title: '', notes: '' }, { id: '3', effectiveDate: '2026-01-01', annualIncome: 55000, employer: '', title: '', notes: '' }], annualGoals: {},
  })));
  await page.goto('http://127.0.0.1:5188');
  const metrics = page.locator('.overviewSalaryMetrics > div');
  await expect(metrics.nth(0)).toContainText('-45.0%');
  await expect(metrics.nth(1)).toContainText('Previous salary is zero');
  await expect(metrics.nth(1).locator('strong')).toHaveText('—');
  await expect(page.locator('.overview-salary')).not.toContainText(/Infinity|NaN|\$|100,?000|55,?000/);
});

for (const width of [320, 390, 640, 744, 1024, 1440]) {
  test(`book snapshot shows read and unread library statistics at ${width}px`, async ({ page }) => {
    const state = tracker.emptyState();
    const book = { author: 'Writer', series: '', fictionType: 'Fiction' as const, rating: '' as const, summary: '' };
    state.books = [
      { ...book, id: '1', title: 'One', genre: 'Mystery / Thriller', read: true },
      { ...book, id: '2', title: 'Two', genre: 'Mystery / Thriller', read: true },
      { ...book, id: '3', title: 'Three', genre: 'Fantasy', read: true },
      { ...book, id: '4', title: 'Four', genre: 'Fantasy', read: false },
      { ...book, id: '5', title: 'Five', genre: 'Fantasy', read: false },
    ];
    state.reading = { dailyGoal: 50, entries: [
      { id: 'a', date: '2026-07-20', minutes: 10, bookId: '1' },
      { id: 'b', date: '2026-07-20', minutes: 15, bookId: null },
      { id: 'c', date: '2026-07-19', minutes: 5, bookId: null },
    ] };
    await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
    await page.addInitScript(seed => localStorage.setItem('mercy-ledger-v1', JSON.stringify(seed)), state);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://127.0.0.1:5188');
    const card = page.locator('.overview-books');
    await expect(card).toContainText('3 read');
    await expect(card).toContainText('2 unread');
    await expect(card).toContainText('5 total');
    await expect(card.locator('.overviewBooksGenre')).toHaveText('Most-read genreMystery / Thriller');
    await expect(card.locator('.overviewBooksBar span')).toHaveAttribute('style', 'width: 60%;');
    await expect(card.locator('.overviewReadingMetrics')).toContainText('Today 25 / 50 min');
    await expect(card.locator('.overviewReadingMetrics')).toContainText('2 days read');
    await expect(card.locator('.overviewReadingBar')).toHaveAttribute('aria-valuetext', '25 of 50 minutes');
    await expect(card.locator('.overviewReadingBar span')).toHaveAttribute('style', 'width: 50%;');
    const layout = await card.evaluate(element => {
      const card = element.getBoundingClientRect();
      const reading = element.querySelector('.overviewReading')!.getBoundingClientRect();
      const action = element.querySelector('.overviewQuickAction')!.getBoundingClientRect();
      return { height: card.height, readingBottom: reading.bottom, actionTop: action.top, fits: element.scrollWidth <= element.clientWidth };
    });
    expect(layout.height).toBeLessThanOrEqual(200);
    expect(layout.readingBottom).toBeLessThanOrEqual(layout.actionTop);
    expect(layout.fits).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('book snapshot handles missing targets and caps reading progress', async ({ page }) => {
  const state = tracker.emptyState();
  state.reading.entries = [{ id: 'a', date: '2026-07-20', minutes: 45, bookId: null }];
  await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
  await page.addInitScript(seed => localStorage.setItem('mercy-ledger-v1', JSON.stringify(seed)), state);
  await page.goto('http://127.0.0.1:5188');
  const card = page.locator('.overview-books');
  await expect(card.locator('.overviewReadingMetrics')).toContainText('Today 45 min · No target');
  await expect(card.locator('.overviewReadingMetrics')).toContainText('1 day read');
  await expect(card.locator('.overviewReadingBar')).toHaveCount(0);
  await card.locator('.overviewQuickNavigate').click();
  await page.getByLabel('Daily target (minutes)').fill('30');
  await page.getByRole('button', { name: 'Save target' }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Dashboard', exact: true }).click();
  await expect(card.locator('.overviewReadingMetrics')).toContainText('Today 45 / 30 min');
  await expect(card.locator('.overviewReadingBar')).toHaveAttribute('aria-valuenow', '30');
  await expect(card.locator('.overviewReadingBar')).toHaveAttribute('aria-valuetext', '45 of 30 minutes');
  await expect(card.locator('.overviewReadingBar span')).toHaveAttribute('style', 'width: 100%;');
  await card.locator('.overviewQuickNavigate').click();
  await page.getByRole('button', { name: 'Log reading' }).click();
  const dialog = page.getByRole('dialog', { name: 'Log reading' });
  await dialog.getByLabel('Minutes read').fill('10');
  await dialog.getByRole('button', { name: 'Save reading' }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Dashboard', exact: true }).click();
  await expect(card.locator('.overviewReadingMetrics')).toContainText('Today 55 / 30 min');
  await expect(card.locator('.overviewReadingMetrics')).toContainText('1 day read');
});

for (const [status, read, genres, bar] of [
  ['empty', [], 'None yet', '0%'],
  ['unread', [false, false], 'None yet', '0%'],
  ['all read, tied genres', [true, true], '2 genres tied', '100%'],
] as const) {
  test(`book snapshot handles ${status}`, async ({ page }) => {
    const state = tracker.emptyState();
    state.books = read.map((isRead, index) => ({
      id: String(index), title: `Book ${index}`, author: 'Writer', series: '',
      genre: index ? 'History' : 'Fantasy', fictionType: 'Fiction', read: isRead, rating: '', summary: '',
    }));
    await page.addInitScript(seed => localStorage.setItem('mercy-ledger-v1', JSON.stringify(seed)), state);
    await page.goto('http://127.0.0.1:5188');
    const card = page.locator('.overview-books');
    await expect(card).toContainText(`${read.filter(Boolean).length} read`);
    await expect(card).toContainText(`${read.filter(value => !value).length} unread`);
    await expect(card.locator('.overviewBooksGenre')).toContainText(genres);
    await expect(card.locator('.overviewBooksBar span')).toHaveAttribute('style', `width: ${bar};`);
    if (status === 'all read, tied genres') await expect(card.locator('.overviewBooksGenre')).toHaveAttribute('title', 'Fantasy, History');
  });
}

for (const [today, elapsed, remaining] of [['2026-06-30', 0, 63], ['2026-08-01', 50, 31], ['2026-09-01', 100, 0], ['2026-10-01', 100, 0]] as const) {
  test(`weight plan timeline is bounded on ${today}`, async ({ page }) => {
    const state = tracker.emptyState();
    state.weight.plans = [makePlan({ id: 'p', type: 'bulk', startDate: '2026-07-01', startWeight: 180, targetWeight: 184, targetDate: null })];
    await page.clock.install({ time: new Date(`${today}T12:00:00`) });
    await page.addInitScript(seed => localStorage.setItem('mercy-ledger-v1', JSON.stringify(seed)), state);
    await page.goto('http://127.0.0.1:5188');
    const card = page.locator('.overview-weight');
    await expect(card.locator('.overviewWeightMetrics > div').first()).toContainText(String(remaining));
    await expect(card.locator('.overviewWeightTimelineBar')).toHaveAttribute('aria-valuenow', String(elapsed));
    await expect(card.locator('.overviewWeightTimelineBar > span')).toHaveAttribute('style', `width: ${elapsed}%;`);
  });
}

test('weight timeline does not show full progress before its end date', async ({ page }) => {
  const state = tracker.emptyState();
  state.weight.plans = [makePlan({ id: 'p', type: 'bulk', startDate: '2025-01-01', startWeight: 180, targetWeight: null, targetDate: '2026-01-01' })];
  await page.clock.install({ time: new Date('2025-12-31T12:00:00') });
  await page.addInitScript(seed => localStorage.setItem('mercy-ledger-v1', JSON.stringify(seed)), state);
  await page.goto('http://127.0.0.1:5188');
  await expect(page.locator('.overviewWeightTimelineBar')).toHaveAttribute('aria-valuenow', '99');
  await expect(page.locator('.overviewWeightMetrics > div').first()).toContainText('1');
});

for (const width of [320, 1440]) {
  test(`dashboard book quick add and weigh-in stay in sync at ${width}px`, async ({ page }) => {
    const state = tracker.emptyState();
    state.weight.plans = [makePlan({ id: 'p', type: 'bulk', startDate: '2026-07-01', startWeight: 180, targetWeight: 184, targetDate: null })];
    await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
    await page.addInitScript(seed => {
      if (!localStorage.getItem('mercy-ledger-v1')) localStorage.setItem('mercy-ledger-v1', JSON.stringify(seed));
    }, state);
    await page.route('https://openlibrary.org/**', route => route.fulfill({ json: { docs: [] } }));
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://127.0.0.1:5188');
    const card = page.locator('.overview-books');
    const addBook = async (title: string) => {
      const action = card.getByRole('button', { name: '+ Add Book' });
      await action.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', { name: 'Add Book' });
      await dialog.getByLabel('Title').fill(title);
      await dialog.getByLabel('Author').fill('Writer');
      await dialog.getByRole('button', { name: 'Add Book' }).click();
      await expect(dialog).not.toBeVisible();
    };
    await addBook('First book');
    await expect(card).toContainText('1 unread');
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
    await page.locator('.overview-weight').getByRole('button', { name: '+ Add weigh-in' }).click();
    const weightDialog = page.getByRole('dialog', { name: 'Add weigh-in' });
    await weightDialog.getByLabel('Weight (lb)').fill('181');
    await weightDialog.getByRole('button', { name: 'Save weigh-in' }).click();
    await expect(weightDialog).not.toBeVisible();
    await expect(page.locator('.overview-weight')).toContainText('181.0 lb');
    await addBook('Second book');
    await expect(card).toContainText('2 unread');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.reload();
    await expect(card).toContainText('2 unread');
    await expect(page.locator('.overview-weight')).toContainText('181.0 lb');
  });
}

test('dashboard book quick add rejects a stale tracker snapshot', async ({ page }) => {
  await page.route('https://openlibrary.org/**', route => route.fulfill({ json: { docs: [] } }));
  await page.goto('http://127.0.0.1:5188');
  await page.locator('.overview-books').getByRole('button', { name: '+ Add Book' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Book' });
  await dialog.getByLabel('Title').fill('Stale book');
  await dialog.getByLabel('Author').fill('Writer');
  const updated = tracker.emptyState();
  updated.current.shards.Ancient = { Legendary: 42 };
  await page.evaluate(value => localStorage.setItem('mercy-ledger-v1', JSON.stringify(value)), updated);
  await dialog.getByRole('button', { name: 'Add Book' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Tracker data changed in another tab');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mercy-ledger-v1')!));
  expect(saved.current.shards.Ancient.Legendary).toBe(42);
  expect(saved.books).toHaveLength(0);
});

for (const width of [320, 1440]) {
  test(`dashboard weigh-in saves and refreshes the weight card at ${width}px`, async ({ page }) => {
    const state = tracker.emptyState();
    const plan = makePlan({ id: 'p', type: 'bulk', startDate: '2026-07-01', startWeight: 180, targetWeight: 184, targetDate: null });
    const expected = expectedWeight(plan, '2026-07-10');
    state.weight = { plans: [plan], weighIns: [{ id: 'w', date: '2026-07-10', weight: 181, notes: '', planId: plan.id, planType: plan.type, expectedWeight: expected, difference: 181 - expected }] };
    await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
    await page.addInitScript(seed => {
      if (!localStorage.getItem('mercy-ledger-v1')) localStorage.setItem('mercy-ledger-v1', JSON.stringify(seed));
    }, state);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('http://127.0.0.1:5188');
    const card = page.locator('.overview-weight');
    const action = card.getByRole('button', { name: '+ Add weigh-in' });
    await action.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Add weigh-in' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Weight (lb)').fill('181.2');
    await dialog.getByLabel('Date').fill('2026-07-10');
    await dialog.getByRole('button', { name: 'Save weigh-in' }).click();
    await expect(dialog.getByRole('alert')).toContainText('already exists');
    await dialog.getByLabel('Date').fill('2026-07-20');
    await dialog.getByRole('button', { name: 'Save weigh-in' }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
    await expect(card).toContainText('181.2 lb');
    await expect(card).toContainText('2026-07-20');
    await expect(card.locator('.overviewWeightStatus')).toHaveText('On Track');
    await page.reload();
    await expect(card).toContainText('181.2 lb');
  });
}

test('dashboard weigh-in can complete the active plan', async ({ page }) => {
  const state = tracker.emptyState();
  const plan = makePlan({ id: 'p', type: 'bulk', startDate: '2026-07-01', startWeight: 180, targetWeight: 184, targetDate: null });
  state.weight = { plans: [plan], weighIns: [] };
  await page.setViewportSize({ width: 320, height: 900 });
  await page.clock.install({ time: new Date('2026-07-20T12:00:00') });
  await page.addInitScript(seed => localStorage.setItem('mercy-ledger-v1', JSON.stringify(seed)), state);
  await page.goto('http://127.0.0.1:5188');
  const card = page.locator('.overview-weight');
  await expect(card).toContainText('No weigh-ins yet');
  await expect(card.locator('.overviewWeightStatus')).toHaveText('Awaiting plan weigh-in');
  const statusBox = (await card.locator('.overviewWeightStatus').boundingBox())!;
  const actionBox = (await card.getByRole('button', { name: '+ Add weigh-in' }).boundingBox())!;
  const timelineBox = (await card.locator('.overviewWeightTimeline').boundingBox())!;
  expect(timelineBox.y + timelineBox.height).toBeLessThanOrEqual(statusBox.y);
  expect(statusBox.x + statusBox.width).toBeLessThanOrEqual(actionBox.x);
  await card.getByRole('button', { name: '+ Add weigh-in' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add weigh-in' });
  await dialog.getByLabel('Weight (lb)').fill('184');
  page.once('dialog', confirmation => confirmation.accept());
  await dialog.getByRole('button', { name: 'Save weigh-in' }).click();
  await expect(dialog).not.toBeVisible();
  await expect(card).toContainText('184.0 lb');
  await expect(card.locator('.overviewWeightStatus')).toHaveText('No active plan');
  await expect(card.locator('.overviewWeightTimeline')).toHaveCount(0);
});

test('invalid tracker data shows an error instead of empty tracker summaries', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mercy-ledger-v1', '{invalid'));
  await page.goto('http://127.0.0.1:5188');
  await expect(page.locator('.overview-mercy')).toContainText('Could not read tracker data');
  await expect(page.locator('.overview-weight').getByRole('button', { name: '+ Add weigh-in' })).toBeDisabled();
  await expect(page.locator('.overview-books').getByRole('button', { name: '+ Add Book' })).toBeDisabled();
  await expect(page.locator('.overview-champions')).not.toContainText('0 / 0');
  expect(await page.evaluate(() => localStorage.getItem('mercy-ledger-v1'))).toBe('{invalid');
});
