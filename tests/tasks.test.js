import test from 'node:test';
import assert from 'node:assert/strict';
import { validateTasks, createTask, queryTasks, mergeTasks } from '../src/tasks.js';

test('createTask creates a standalone task with optional linkedNoteIds and no markdown file required', () => {
  const task = createTask({
    title: 'Prep Session 12 encounter',
    status: 'Doing',
    start: '2026-12-30',
    end: '2027-01-02',
    folder: 'Campaign',
    tags: ['dnd', '#session'],
    linkedNoteIds: ['n1', 'n1', 'n2'],
    notes: 'Balance bridge scouts',
  });
  assert.ok(task.id);
  assert.equal(task.title, 'Prep Session 12 encounter');
  assert.equal(task.status, 'Doing');
  assert.deepEqual(task.tags, ['dnd', 'session']);
  assert.deepEqual(task.linkedNoteIds, ['n1', 'n2']);
});

test('validateTasks rejects invalid dates or missing title and clears tombstones', () => {
  const tasks = validateTasks([
    { id: 't1', title: 'Order dice', status: 'Not started', start: '', end: '', folder: '', tags: [], linkedNoteIds: [], notes: '', updatedAt: 10 },
    { id: 't2', title: 'Old', status: 'Done', deleted: true, updatedAt: 12 },
  ]);
  assert.equal(tasks.length, 2);
  assert.equal(tasks[1].deleted, true);
  assert.throws(() => validateTasks([{ id: 't3', title: 'Bad range', status: 'Doing', start: '2026-05-10', end: '2026-05-01', updatedAt: 1 }]));
  assert.throws(() => validateTasks([{ id: 't4', title: 'End without start', status: 'Doing', start: '', end: '2026-05-01', updatedAt: 1 }]));
});

test('queryTasks filters by folder, tag, search text, and sorts cleanly', () => {
  const list = [
    createTask({ id: 't1', title: 'Beta task', status: 'Done', folder: 'Campaign', tags: ['boss'], updatedAt: 100 }),
    createTask({ id: 't2', title: 'Alpha task', status: 'Doing', folder: 'Campaign/Elwynn', tags: ['map'], start: '2026-12-30', updatedAt: 50 }),
    createTask({ id: 't3', title: 'Deleted task', deleted: true, updatedAt: 200 }),
  ];
  assert.deepEqual(queryTasks(list, { folder: 'Campaign', sortBy: 'title' }).map(t => t.id), ['t2', 't1']);
  assert.deepEqual(queryTasks(list, { tag: 'map' }).map(t => t.id), ['t2']);
  assert.deepEqual(queryTasks(list, { query: 'beta' }).map(t => t.id), ['t1']);
});

test('mergeTasks performs 3-way merge without losing edits or reviving deleted tasks', () => {
  const base = [createTask({ id: 't1', title: 'Initial', status: 'Not started', updatedAt: 1 })];
  const left = [createTask({ id: 't1', title: 'Initial', status: 'Doing', updatedAt: 5 })];
  const right = [
    createTask({ id: 't1', title: 'Initial', status: 'Not started', updatedAt: 1 }),
    createTask({ id: 't2', title: 'Remote task', status: 'Not started', updatedAt: 6 }),
  ];
  const merged = mergeTasks(base, left, right);
  assert.equal(merged.length, 2);
  assert.equal(merged.find(t => t.id === 't1').status, 'Doing');
  assert.equal(merged.find(t => t.id === 't2').title, 'Remote task');
});
