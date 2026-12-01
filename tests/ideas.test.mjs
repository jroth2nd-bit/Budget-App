import test from 'node:test';
import assert from 'node:assert/strict';
import tracker from '../src/tracker/tracker.js';

const idea = { id: 'one', type: 'prompt', title: 'A prompt', date: '2026-07-20', completed: false, notes: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Formatted text', marks: [{ type: 'bold' }] }] }] } };

test('version 21 migrates without losing reading data and ideas round trip', () => {
  const old = tracker.emptyState();
  old.version = 21;
  delete old.ideas;
  old.reading = { dailyGoal: 30, entries: [{ id: 'r', date: '2026-07-20', minutes: 5, bookId: null }] };
  const state = tracker.validateState(old);
  assert.equal(state.version, 24);
  assert.deepEqual(state.ideas, []);
  assert.deepEqual(state.reading, old.reading);
  state.ideas = [idea, { ...idea, id: 'two', type: 'tracker', completed: true }];
  assert.deepEqual(tracker.validateState(JSON.parse(JSON.stringify(state))).ideas, state.ideas);
});

test('ideas reject malformed metadata and unsafe or invalid rich text', () => {
  const state = tracker.emptyState();
  const reject = ideas => assert.throws(() => tracker.validateState({ ...state, ideas }));
  reject(undefined);
  reject([idea, idea]);
  reject([{ ...idea, title: ' ' }]);
  reject([{ ...idea, type: 'other' }]);
  reject([{ ...idea, date: '2026-02-29' }]);
  reject([{ ...idea, completed: 'yes' }]);
  reject([{ ...idea, notes: { type: 'doc', content: [{ type: 'script', text: 'alert(1)' }] } }]);
  reject([{ ...idea, notes: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }] }] } }]);
  reject([{ ...idea, notes: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x'.repeat(100001) }] }] } }]);
});
