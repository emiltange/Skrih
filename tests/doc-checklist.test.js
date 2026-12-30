import test from 'node:test';
import assert from 'node:assert/strict';
import { extractDocChecklistItems, toggleDocChecklistItem } from '../src/doc-checklist.js';

test('extractDocChecklistItems finds - [ ] and - [x] items outside fenced code blocks', () => {
  const notes = [
    {
      id: 'n1',
      title: 'Session 12',
      folder: 'Campaign',
      content: [
        '# Session 12',
        '- [x] Prepare tavern rumor table',
        '- [ ] Place Defias scouts',
        '  - [ ] Subtask: set archer DC',
        '```md',
        '- [ ] Ignored inside code fence',
        '```',
        '* [ ] Buy snacks',
      ].join('\n'),
    },
    { id: 'n2', title: 'Deleted', folder: '', deleted: true, content: '- [ ] Should ignore' },
  ];

  const items = extractDocChecklistItems(notes);
  assert.equal(items.length, 4);
  assert.deepEqual(items.map(i => ({ text: i.text, done: i.done, index: i.itemIndex })), [
    { text: 'Prepare tavern rumor table', done: true, index: 0 },
    { text: 'Place Defias scouts', done: false, index: 1 },
    { text: 'Subtask: set archer DC', done: false, index: 2 },
    { text: 'Buy snacks', done: false, index: 3 },
  ]);
});

test('toggleDocChecklistItem toggles only the exact Nth checkbox and preserves CRLF and code fences', () => {
  const src = '- [ ] First\r\n```md\r\n- [ ] Code\r\n```\r\n- [x] Second\r\n  - [ ] Third';
  const toggled1 = toggleDocChecklistItem(src, 1);
  assert.equal(toggled1, '- [ ] First\r\n```md\r\n- [ ] Code\r\n```\r\n- [ ] Second\r\n  - [ ] Third');
  const toggled2 = toggleDocChecklistItem(toggled1, 2);
  assert.equal(toggled2, '- [ ] First\r\n```md\r\n- [ ] Code\r\n```\r\n- [ ] Second\r\n  - [x] Third');
  // Out of range leaves content unchanged
  assert.equal(toggleDocChecklistItem(src, 99), src);
});
