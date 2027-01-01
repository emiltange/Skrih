export const SAVE_SETTLE_MS = 1800;
export const SAVE_FLASH_MS = 2200;

/**
 * Coordinates the debounced save status shown in Skrih's sidebar and toolbar.
 * Local persistence can keep running every ~300ms while this controller waits
 * for a short pause in typing before confirming "Saved", or updates immediately
 * on manual save (Ctrl+S / clicking the save control).
 */
export function createSaveIndicator({
  settleMs = SAVE_SETTLE_MS,
  flashMs = SAVE_FLASH_MS,
  setTimeoutFn = setTimeout,
  clearTimeoutFn = clearTimeout,
  onChange = () => {},
} = {}) {
  let typingQuiet = true;
  let awaitingConfirm = false;
  let justSaved = false;
  let saveSeq = 0;
  let settleTimer = null;
  let flashTimer = null;
  let destroyed = false;
  let signals = {
    pendingLocal: false,
    writingFolders: false,
    failedLocal: false,
    folderError: false,
    folderConnected: false,
    baseStatus: 'Opening vault…',
  };

  function computeState() {
    if (signals.failedLocal || signals.folderError) {
      return {
        phase: 'error',
        icon: 'save',
        sidebarLabel: signals.failedLocal
          ? 'Some edits need saving'
          : 'Saved locally · Folder save failed',
        toolbarLabel: 'Save failed',
        justSaved: false,
      };
    }
    if (!typingQuiet) {
      return {
        phase: 'editing',
        icon: 'save',
        sidebarLabel: 'Editing…',
        toolbarLabel: 'Unsaved',
        justSaved: false,
      };
    }
    if (signals.pendingLocal || signals.writingFolders) {
      return {
        phase: 'saving',
        icon: 'save',
        sidebarLabel: signals.writingFolders
          ? 'Writing Markdown files…'
          : 'Saving on this device…',
        toolbarLabel: 'Saving…',
        justSaved: false,
      };
    }
    return {
      phase: 'saved',
      icon: 'save-check',
      sidebarLabel: signals.folderConnected
        ? 'Saved locally & to folder'
        : signals.baseStatus,
      toolbarLabel: 'Saved',
      justSaved,
      saveSeq,
    };
  }

  function stateSignature(state) {
    return `${state.phase}|${state.icon}|${state.sidebarLabel}|${state.toolbarLabel}|${state.justSaved}|${state.saveSeq}`;
  }

  function clearSettleTimer() {
    if (settleTimer !== null) {
      clearTimeoutFn(settleTimer);
      settleTimer = null;
    }
  }

  function clearFlashTimer() {
    if (flashTimer !== null) {
      clearTimeoutFn(flashTimer);
      flashTimer = null;
    }
  }

  function startJustSavedFlash() {
    clearFlashTimer();
    justSaved = true;
    saveSeq++;
    awaitingConfirm = false;
    flashTimer = setTimeoutFn(() => {
      flashTimer = null;
      if (destroyed) return;
      justSaved = false;
      onChange(computeState());
    }, flashMs);
  }

  function isHealthyAndIdle() {
    return !signals.pendingLocal && !signals.writingFolders && !signals.failedLocal && !signals.folderError;
  }

  function markEditing() {
    if (destroyed) return;
    const before = stateSignature(computeState());
    typingQuiet = false;
    awaitingConfirm = true;
    if (justSaved) justSaved = false;
    clearFlashTimer();
    clearSettleTimer();
    settleTimer = setTimeoutFn(() => {
      settleTimer = null;
      if (destroyed) return;
      typingQuiet = true;
      if (isHealthyAndIdle()) {
        startJustSavedFlash();
      }
      onChange(computeState());
    }, settleMs);
    const next = computeState();
    if (stateSignature(next) !== before) onChange(next);
  }

  function markImmediateChange() {
    if (destroyed) return;
    awaitingConfirm = true;
  }

  function triggerManualSave() {
    if (destroyed) return;
    clearSettleTimer();
    typingQuiet = true;
    awaitingConfirm = true;
    if (isHealthyAndIdle()) {
      startJustSavedFlash();
    } else if (signals.failedLocal || signals.folderError) {
      justSaved = false;
      clearFlashTimer();
    }
    onChange(computeState());
  }

  function sync(nextSignals = {}) {
    if (destroyed) return;
    signals = { ...signals, ...nextSignals };
    if (signals.failedLocal || signals.folderError) {
      justSaved = false;
      clearFlashTimer();
      return;
    }
    if (typingQuiet && awaitingConfirm && isHealthyAndIdle()) {
      startJustSavedFlash();
    }
  }

  function destroy() {
    destroyed = true;
    clearSettleTimer();
    clearFlashTimer();
  }

  return {
    markEditing,
    markImmediateChange,
    triggerManualSave,
    sync,
    getState: computeState,
    destroy,
  };
}
