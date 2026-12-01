import test from 'node:test';
import assert from 'node:assert/strict';
import tracker from '../src/tracker/tracker.js';
import { choreDueStatus, daysSinceChore, lastChoreCompletion, sortedPrioritizedChores } from '../src/tracker/chores.js';

const chore = { id: 'one', title: 'Clean kitchen', description: 'Counters', notes: 'Use soap', dueDate: '2026-07-20', recurring: true, reminderDays: 7, completions: [{ id: 'a', date: '2026-07-10' }, { id: 'b', date: '2026-07-18' }] };

test('version 22 migrates without losing other data and chores round trip', () => {
  const old = tracker.emptyState();
  old.version = 22;
  delete old.chores;
  old.ideas = [{ id: 'idea', type: 'prompt', title: 'Keep', date: '2026-07-20', completed: false, notes: { type: 'doc', content: [{ type: 'paragraph' }] } }];
  const migrated = tracker.validateState(old);
  assert.equal(migrated.version, 24);
  assert.deepEqual(migrated.chores, []);
  assert.deepEqual(migrated.ideas, old.ideas);
  migrated.chores = [chore, { ...chore, id: 'two', recurring: false, reminderDays: null, completions: [{ id: 'c', date: '2026-07-19' }] }];
  assert.deepEqual(tracker.validateState(JSON.parse(JSON.stringify(migrated))).chores, migrated.chores);
});

test('invalid chore records are rejected instead of losing history', () => {
  const state = tracker.emptyState();
  const reject = chores => assert.throws(() => tracker.validateState({ ...state, chores }));
  reject(undefined);
  reject([chore, chore]);
  reject([{ ...chore, title: ' ' }]);
  reject([{ ...chore, dueDate: '2026-02-29' }]);
  reject([{ ...chore, notes: 'x'.repeat(4001) }]);
  reject([{ ...chore, reminderDays: undefined }]);
  reject([{ ...chore, reminderDays: 0 }]);
  reject([{ ...chore, reminderDays: 1.5 }]);
  reject([{ ...chore, reminderDays: 1000001 }]);
  reject([{ ...chore, recurring: false, completions: [], reminderDays: 7 }]);
  reject([{ ...chore, recurring: false }]);
  reject([{ ...chore, completions: [{ id: 'a', date: '2026-07-10' }, { id: 'a', date: '2026-07-11' }] }]);
  reject([{ ...chore, completions: [{ id: 'a', date: 'not-a-date' }] }]);
});

test('latest completion and elapsed calendar days use dates rather than entry order', () => {
  assert.equal(lastChoreCompletion(chore), '2026-07-18');
  assert.equal(lastChoreCompletion({ ...chore, completions: [] }), null);
  assert.equal(daysSinceChore('2026-03-07', '2026-03-09'), 2);
});

test('version 23 chores migrate without inventing reminder intervals', () => {
  const legacy = tracker.emptyState();
  legacy.version = 23;
  const { reminderDays, ...oldChore } = chore;
  legacy.chores = [oldChore];
  const migrated = tracker.validateState(legacy);
  assert.deepEqual(migrated.chores, [{ ...chore, reminderDays: null }]);
  assert.deepEqual(tracker.validateState(migrated).chores, migrated.chores);
});

test('priority uses the earliest reminder or manual date and excludes unscheduled chores', () => {
  const chores = [
    { ...chore, id: 'long', title: 'Long interval', dueDate: null, reminderDays: 30, completions: [{ id: 'a', date: '2026-06-19' }] },
    { ...chore, id: 'short', title: 'Short interval', dueDate: null, reminderDays: 7, completions: [{ id: 'a', date: '2026-07-08' }] },
    { ...chore, id: 'once', title: 'Finished', recurring: false, reminderDays: null, completions: [{ id: 'a', date: '2026-01-01' }] },
    { ...chore, id: 'never', title: 'Never', dueDate: null, completions: [] },
    { ...chore, id: 'manual', title: 'Manual', dueDate: '2026-07-10', recurring: false, reminderDays: null, completions: [] },
    { ...chore, id: 'unknown', title: 'Missing interval', dueDate: null, reminderDays: null },
  ];
  assert.deepEqual(sortedPrioritizedChores(chores).map(item => item.title), ['Manual', 'Short interval', 'Long interval']);
  assert.equal(choreDueStatus(chores[1], '2026-07-20'), '5 days overdue');
  assert.equal(choreDueStatus(chores[0], '2026-07-20'), '1 day overdue');
  assert.equal(choreDueStatus({ ...chore, dueDate: null, completions: [{ id: 'a', date: '2026-07-13' }] }, '2026-07-20'), 'Due today');
  assert.equal(choreDueStatus({ ...chore, dueDate: null }, '2026-07-20'), 'Due in 5 days');
  assert.equal(choreDueStatus(chores[3], '2026-07-20'), null);
  assert.equal(choreDueStatus({ ...chore, dueDate: null, reminderDays: 2, completions: [{ id: 'a', date: '2026-03-07' }] }, '2026-03-09'), 'Due today');
});
