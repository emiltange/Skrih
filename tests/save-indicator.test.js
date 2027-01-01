import test from 'node:test';
import assert from 'node:assert/strict';
import { createSaveIndicator, SAVE_SETTLE_MS, SAVE_FLASH_MS } from '../src/save-indicator.js';

function createFakeTimers() {
  let now = 0;
  let nextId = 1;
  const tasks = new Map();

  function setTimeoutFn(fn, delay) {
    const id = nextId++;
    tasks.set(id, { fn, at: now + delay });
    return id;
  }

  function clearTimeoutFn(id) {
    tasks.delete(id);
  }

  function advance(ms) {
    const target = now + ms;
    while (true) {
      let earliestId = null;
      let earliest = null;
      for (const [id, task] of tasks.entries()) {
        if (task.at <= target && (!earliest || task.at < earliest.at)) {
          earliestId = id;
          earliest = task;
        }
      }
      if (earliestId === null) break;
      tasks.delete(earliestId);
      now = earliest.at;
      earliest.fn();
    }
    now = target;
  }

  return { setTimeoutFn, clearTimeoutFn, advance, pendingCount: () => tasks.size };
}

test('steady state shows Saved locally & to folder when connected, or baseStatus when local-only', () => {
  const timers = createFakeTimers();
  const indicator = createSaveIndicator(timers);
  indicator.sync({ folderConnected: false, baseStatus: 'Saved on this device' });
  assert.deepEqual(indicator.getState(), {
    phase: 'saved',
    icon: 'save-check',
    sidebarLabel: 'Saved on this device',
    toolbarLabel: 'Saved',
    justSaved: false,
    saveSeq: 0,
  });

  indicator.sync({ folderConnected: true });
  assert.deepEqual(indicator.getState(), {
    phase: 'saved',
    icon: 'save-check',
    sidebarLabel: 'Saved locally & to folder',
    toolbarLabel: 'Saved',
    justSaved: false,
    saveSeq: 0,
  });
  indicator.destroy();
});

test('rapid edits hold editing state and never flash Saved during settle window even when background writes finish', () => {
  const timers = createFakeTimers();
  const changes = [];
  const indicator = createSaveIndicator({ ...timers, onChange: s => changes.push(s) });
  indicator.sync({ folderConnected: true });

  indicator.markEditing();
  assert.equal(indicator.getState().phase, 'editing');
  assert.equal(indicator.getState().icon, 'save');
  assert.equal(indicator.getState().sidebarLabel, 'Editing…');
  assert.equal(indicator.getState().toolbarLabel, 'Unsaved');

  timers.advance(300);
  indicator.sync({ pendingLocal: true });
  timers.advance(100);
  indicator.sync({ pendingLocal: false, writingFolders: true });
  timers.advance(150);
  indicator.sync({ writingFolders: false });

  // Still inside settle window — must stay in editing state!
  assert.equal(indicator.getState().phase, 'editing');
  assert.equal(indicator.getState().justSaved, false);

  // Another keystroke inside the settle window (550 + 1000 = 1550ms < 1800ms) resets the settle timer
  timers.advance(SAVE_SETTLE_MS - 800);
  assert.equal(indicator.getState().phase, 'editing');
  indicator.markEditing();
  timers.advance(SAVE_SETTLE_MS - 1);
  assert.equal(indicator.getState().phase, 'editing');

  // Finishing the quiet pause transitions to saved + justSaved flash
  timers.advance(1);
  assert.equal(indicator.getState().phase, 'saved');
  assert.equal(indicator.getState().icon, 'save-check');
  assert.equal(indicator.getState().sidebarLabel, 'Saved locally & to folder');
  assert.equal(indicator.getState().toolbarLabel, 'Saved');
  assert.equal(indicator.getState().justSaved, true);
  assert.equal(indicator.getState().saveSeq, 1);

  // Flash clears after flashMs
  timers.advance(SAVE_FLASH_MS);
  assert.equal(indicator.getState().phase, 'saved');
  assert.equal(indicator.getState().justSaved, false);
  assert.equal(indicator.getState().saveSeq, 1);
  indicator.destroy();
});

test('waits for in-flight saves after settleMs before confirming Saved', () => {
  const timers = createFakeTimers();
  const indicator = createSaveIndicator(timers);
  indicator.sync({ folderConnected: true });

  indicator.markEditing();
  indicator.sync({ writingFolders: true });
  timers.advance(SAVE_SETTLE_MS);

  assert.equal(indicator.getState().phase, 'saving');
  assert.equal(indicator.getState().icon, 'save');
  assert.equal(indicator.getState().sidebarLabel, 'Writing Markdown files…');
  assert.equal(indicator.getState().toolbarLabel, 'Saving…');
  assert.equal(indicator.getState().justSaved, false);

  indicator.sync({ writingFolders: false });
  assert.equal(indicator.getState().phase, 'saved');
  assert.equal(indicator.getState().icon, 'save-check');
  assert.equal(indicator.getState().justSaved, true);
  indicator.destroy();
});

test('triggerManualSave (Ctrl+S) bypasses settle window and confirms immediately when idle', () => {
  const timers = createFakeTimers();
  const indicator = createSaveIndicator(timers);
  indicator.sync({ folderConnected: true });

  indicator.markEditing();
  assert.equal(indicator.getState().phase, 'editing');

  indicator.triggerManualSave();
  assert.equal(indicator.getState().phase, 'saved');
  assert.equal(indicator.getState().icon, 'save-check');
  assert.equal(indicator.getState().justSaved, true);
  const firstSeq = indicator.getState().saveSeq;
  assert.equal(firstSeq, 1);

  // Back-to-back manual save increments saveSeq so the badge animation can replay
  indicator.triggerManualSave();
  assert.equal(indicator.getState().saveSeq, 2);

  // If a write is still active on Ctrl+S, shows saving then flashes saved on completion
  indicator.markEditing();
  indicator.sync({ pendingLocal: true });
  indicator.triggerManualSave();
  assert.equal(indicator.getState().phase, 'saving');
  assert.equal(indicator.getState().sidebarLabel, 'Saving on this device…');

  indicator.sync({ pendingLocal: false });
  assert.equal(indicator.getState().phase, 'saved');
  assert.equal(indicator.getState().justSaved, true);
  assert.equal(indicator.getState().saveSeq, 3);
  indicator.destroy();
});

test('errors immediately override editing state and recover cleanly when cleared', () => {
  const timers = createFakeTimers();
  const indicator = createSaveIndicator(timers);
  indicator.sync({ folderConnected: true });

  indicator.markEditing();
  indicator.sync({ folderError: true });
  assert.equal(indicator.getState().phase, 'error');
  assert.equal(indicator.getState().icon, 'save');
  assert.equal(indicator.getState().sidebarLabel, 'Saved locally · Folder save failed');
  assert.equal(indicator.getState().toolbarLabel, 'Save failed');

  indicator.sync({ failedLocal: true });
  assert.equal(indicator.getState().sidebarLabel, 'Some edits need saving');

  indicator.sync({ failedLocal: false, folderError: false });
  // Still editing because typingQuiet is false
  assert.equal(indicator.getState().phase, 'editing');

  timers.advance(SAVE_SETTLE_MS);
  assert.equal(indicator.getState().phase, 'saved');
  assert.equal(indicator.getState().justSaved, true);
  indicator.destroy();
});
