const MAX_OPEN_TABS = 40;

export function tabsStorageKey(workspaceId) {
  const id = typeof workspaceId === 'string' && workspaceId.trim() ? workspaceId.trim() : 'personal';
  return `skrih-open-tabs:${id}`;
}

export function openTab(tabs, noteId) {
  const list = Array.isArray(tabs) ? tabs.filter(id => typeof id === 'string' && id) : [];
  if (!noteId || typeof noteId !== 'string') return [...list];
  if (list.includes(noteId)) return [...list];
  const next = [...list, noteId];
  return next.length > MAX_OPEN_TABS ? next.slice(next.length - MAX_OPEN_TABS) : next;
}

export function closeTab(tabs, activeId, noteId) {
  const list = Array.isArray(tabs) ? tabs.filter(id => typeof id === 'string' && id) : [];
  const index = list.indexOf(noteId);
  if (index === -1) return { tabs: [...list], activeId: activeId || null };
  const next = list.filter(id => id !== noteId);
  if (activeId !== noteId) return { tabs: next, activeId: activeId || null };
  const fallback = next[index] ?? next[index - 1] ?? null;
  return { tabs: next, activeId: fallback };
}

export function reconcileTabs(tabs, activeId, notes = []) {
  const valid = new Set((notes || []).filter(note => note && !note.deleted && typeof note.id === 'string').map(note => note.id));
  const seen = new Set();
  const cleaned = [];
  for (const id of Array.isArray(tabs) ? tabs : []) {
    if (valid.has(id) && !seen.has(id)) {
      seen.add(id);
      cleaned.push(id);
    }
  }
  const nextActive = activeId && valid.has(activeId) ? activeId : (cleaned[0] ?? null);
  if (nextActive && !seen.has(nextActive)) cleaned.push(nextActive);
  return {
    tabs: cleaned.length > MAX_OPEN_TABS ? cleaned.slice(cleaned.length - MAX_OPEN_TABS) : cleaned,
    activeId: nextActive,
  };
}
