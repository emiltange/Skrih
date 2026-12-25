import test from 'node:test';
import assert from 'node:assert/strict';
import { openTab, closeTab, reconcileTabs, tabsStorageKey } from '../src/tabs.js';

test('openTab appends a new tab without duplicating an already open tab', () => {
  assert.deepEqual(openTab([], 'a'), ['a']);
  assert.deepEqual(openTab(['a', 'b'], 'c'), ['a', 'b', 'c']);
  assert.deepEqual(openTab(['a', 'b', 'c'], 'b'), ['a', 'b', 'c']);
  assert.deepEqual(openTab(['a'], ''), ['a']);
});

test('closeTab selects the next tab, or previous tab when closing the last tab, and keeps active tab when closing another', () => {
  assert.deepEqual(closeTab(['a', 'b', 'c'], 'b', 'b'), { tabs: ['a', 'c'], activeId: 'c' });
  assert.deepEqual(closeTab(['a', 'b', 'c'], 'c', 'c'), { tabs: ['a', 'b'], activeId: 'b' });
  assert.deepEqual(closeTab(['a', 'b', 'c'], 'a', 'c'), { tabs: ['a', 'b'], activeId: 'a' });
  assert.deepEqual(closeTab(['a'], 'a', 'a'), { tabs: [], activeId: null });
});

test('reconcileTabs removes deleted or missing notes, deduplicates, and ensures active note is present when open', () => {
  const notes = [
    { id: 'a', deleted: false },
    { id: 'b', deleted: false },
    { id: 'c', deleted: true },
  ];
  assert.deepEqual(reconcileTabs(['a', 'c', 'a', 'missing'], 'b', notes), {
    tabs: ['a', 'b'],
    activeId: 'b',
  });
  assert.deepEqual(reconcileTabs(['c', 'missing'], 'c', notes), {
    tabs: [],
    activeId: null,
  });
});

test('tabsStorageKey scopes saved tabs per workspace', () => {
  assert.equal(tabsStorageKey('personal'), 'skrih-open-tabs:personal');
  assert.equal(tabsStorageKey('work-1'), 'skrih-open-tabs:work-1');
  assert.equal(tabsStorageKey(''), 'skrih-open-tabs:personal');
});
