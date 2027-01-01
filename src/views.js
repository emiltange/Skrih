import { escapeHtml as html } from './markdown-model.js';
import { collectionRecords, NOTE_STATUSES, statusLabel, statusTone, addDays } from './collections.js';
import { queryTasks } from './tasks.js';
import { folderOverview, safeBanner } from './folders.js';

export const NOTE_LAYOUTS = ['Table', 'Board', 'Timeline', 'Gallery'];
export const todayDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};
const viewLabels = { Table: 'Task table', Board: 'Kanban board', Timeline: 'Timeline', Gallery: 'Gallery' };
const viewIcons = {
  Table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16"/>',
  Board: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="14" rx="1.5"/>',
  Timeline: '<path d="M5 3v18M3 6h9M3 12h15M3 18h18"/><path d="M9 4v4M15 10v4M19 16v4"/>',
  Gallery: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
};
const icon = paths => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const title = record => record.isTask
  ? `<button type="button" class="collection-note-title" data-action="edit-task" data-task-id="${html(record.note.id)}">${html(record.note.title)}</button>`
  : `<button type="button" class="collection-note-title" data-note="${html(record.note.id)}">${html(record.note.title)}</button>`;
const linkedRefs = record => record.linkedNotes?.length
  ? `<div class="collection-tags">${record.linkedNotes.map(n => `<button type="button" class="collection-tag" data-note="${html(n.id)}" title="Open linked page">↗ ${html(n.title)}</button>`).join('')}</div>`
  : '';
const tags = record => record.tags.map(tag => `<button type="button" class="collection-tag" data-action="tag-view" data-tag="${html(tag)}">#${html(tag)}</button>`).join('');
const dates = record => record.properties.start ? `${html(record.properties.start)}${record.properties.end && record.properties.end !== record.properties.start ? ` → ${html(record.properties.end)}` : ''}` : '';
const actions = record => record.isTask
  ? `<button type="button" class="collection-properties" data-action="edit-task" data-task-id="${html(record.note.id)}" aria-label="Edit task ${html(record.note.title)}" title="Edit task">···</button>`
  : `<button type="button" class="collection-properties" data-action="properties" data-id="${html(record.note.id)}" aria-label="${record.error ? 'Repair properties' : 'Properties'} for ${html(record.note.title)}" title="${record.error ? 'Repair properties' : 'Properties'}">···</button>`;
const statusControl = (record, statuses, readOnly) => `<label class="collection-status-field"><span class="sr-only">Status for ${html(record.note.title)}</span><select data-property="status" data-id="${html(record.note.id)}" data-tone="${statusTone(record.properties.status)}" ${readOnly || record.error ? 'disabled' : ''}>${statuses.map(status => `<option value="${html(status)}" ${status === record.properties.status ? 'selected' : ''}>${html(statusLabel(status))}</option>`).join('')}</select></label>`;
const error = record => record.error ? `<p class="fb-error collection-error" role="status">${html(record.error)}</p>` : '';
const metadata = record => {
  const items = [linkedRefs(record), record.tags.length ? `<span class="collection-tags">${tags(record)}</span>` : '', record.properties.start ? `<span class="collection-schedule">${dates(record)}</span>` : '', record.note.folder ? `<span class="collection-folder">${html(record.note.folder)}</span>` : ''].filter(Boolean);
  return items.length ? `<div class="collection-metadata">${items.join('')}</div>` : '';
};
const newPage = (status, readOnly, standalone = false) => `<button type="button" class="collection-column-new" data-new-status="${html(status)}" ${readOnly ? 'disabled' : ''}><span aria-hidden="true">+</span> ${standalone ? 'New task' : 'New page'}</button>`;
const cardGrip = '<svg class="collection-card-grip" viewBox="0 0 12 16" aria-hidden="true"><circle cx="3.5" cy="3.5" r="1.2" fill="currentColor"/><circle cx="8.5" cy="3.5" r="1.2" fill="currentColor"/><circle cx="3.5" cy="8" r="1.2" fill="currentColor"/><circle cx="8.5" cy="8" r="1.2" fill="currentColor"/><circle cx="3.5" cy="12.5" r="1.2" fill="currentColor"/><circle cx="8.5" cy="12.5" r="1.2" fill="currentColor"/></svg>';
const card = (record, statuses, readOnly, drag = false, compact = false) => {
  const canDrag = drag && !readOnly && !record.error;
  const heading = canDrag ? `<div class="collection-card-top">${cardGrip}${title(record)}</div>` : title(record);
  return `<article class="collection-card${compact ? ' collection-compact-record' : ''}" data-record-id="${html(record.note.id)}" data-tone="${statusTone(record.properties.status)}" ${canDrag ? `data-board-note="${html(record.note.id)}" tabindex="0"` : ''}>${heading}${metadata(record)}<div class="collection-card-controls">${statusControl(record, statuses, readOnly)}${actions(record)}</div>${error(record)}</article>`;
};

function table(records, statuses, readOnly, standalone = false) {
  return `<div class="collection-scroll" tabindex="0" role="region" aria-label="Task table"><table class="collection-table"><thead><tr><th scope="col">Task</th><th scope="col">Status</th><th scope="col">Folder</th><th scope="col">Schedule</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>${records.map(record => `<tr data-record-id="${html(record.note.id)}" data-tone="${statusTone(record.properties.status)}"><td>${title(record)}${linkedRefs(record)}${record.tags.length ? `<div class="collection-tags">${tags(record)}</div>` : ''}${error(record)}</td><td>${statusControl(record, statuses, readOnly)}</td><td class="collection-table-folder">${html(record.note.folder || 'Vault root')}</td><td><div class="collection-table-dates">${['start', 'end'].map(key => `<label><span class="sr-only">${key === 'start' ? 'Start' : 'Inclusive end'} date for ${html(record.note.title)}</span><input type="date" min="0001-01-01" max="9999-12-31" data-property="${key}" data-id="${html(record.note.id)}" value="${html(record.properties[key])}" ${readOnly || record.error ? 'disabled' : ''}/></label>`).join('<span aria-hidden="true">→</span>')}</div></td><td>${actions(record)}</td></tr>`).join('') || `<tr><td colspan="5" class="collection-empty">${standalone ? 'No tasks yet. Create a standalone task and optionally link any Markdown page.' : 'No matching tasks.'}</td></tr>`}</tbody><tfoot><tr><td colspan="5">${newPage('Not started', readOnly, standalone)}</td></tr></tfoot></table></div>`;
}

function board(records, statuses, customStatuses, readOnly, addingSwimlane, allRecords, standalone = false) {
  const customSet = new Set(customStatuses);
  return `<div class="collection-board">${statuses.map(status => {
    const matches = records.filter(record => record.properties.status === status);
    // Empty means no task has this status, not merely that the search hides them all.
    const removable = !readOnly && customSet.has(status) && !allRecords.some(record => record.properties.status === status);
    return `<section class="collection-column" data-board-status="${html(status)}" data-tone="${statusTone(status)}" aria-label="${html(statusLabel(status))}"><header class="collection-column-heading"><h2 class="collection-status-pill"><span class="collection-status-dot" aria-hidden="true"></span>${html(statusLabel(status))}</h2><span class="collection-column-count" aria-label="${matches.length} tasks">${matches.length}</span>${removable ? `<button type="button" class="collection-swimlane-remove" data-remove-swimlane="${html(status)}" aria-label="Remove ${html(status)} swimlane" title="Remove empty swimlane">×</button>` : ''}</header><div class="collection-column-cards">${matches.map(record => card(record, statuses, readOnly, true)).join('')}</div>${newPage(status, readOnly, standalone)}</section>`;
  }).join('')}${readOnly ? '' : `<section class="collection-column collection-column--add" aria-label="Add swimlane">${addingSwimlane ? `<form class="collection-swimlane-form"><label class="sr-only" for="new-swimlane-input">Swimlane name</label><input id="new-swimlane-input" name="swimlane" placeholder="Swimlane name (e.g. Blocked)…" maxlength="80" required autocomplete="off"/><div class="collection-swimlane-actions"><button type="submit" class="collection-new">Add</button><button type="button" class="collection-export" data-cancel-swimlane>Cancel</button></div></form>` : `<button type="button" class="collection-add-swimlane" data-add-swimlane><span aria-hidden="true">+</span> Add swimlane</button>`}</section>`}</div>`;
}

function dateNavigation(start, end) {
  return `<div class="collection-date-nav" role="group" aria-label="Visible date range"><button type="button" class="collection-date-step" data-date-step="-1" ${start >= '0001-01-29' ? '' : 'disabled'} aria-label="Previous 28 days">←</button><h2><time datetime="${start}">${html(start)}</time> – <time datetime="${end}">${html(end)}</time></h2><button type="button" class="collection-date-step" data-date-step="1" ${start <= '9999-11-06' ? '' : 'disabled'} aria-label="Next 28 days">→</button><button type="button" class="collection-date-today" data-date-today>Today</button><label class="collection-date-jump"><span class="sr-only">Jump to date</span><input type="date" min="0001-01-01" max="9999-12-31" value="${start}" data-date-jump/></label></div>`;
}

function scheduledExtras(records, start, end, statuses, readOnly) {
  const unscheduled = records.filter(record => !record.properties.start || record.error);
  const outside = records.filter(record => record.properties.start && !record.error && (record.properties.start > end || (record.properties.end || record.properties.start) < start));
  return [[unscheduled, 'Unscheduled / needs repair'], [outside, 'Outside this range']].map(([matches, label]) => matches.length ? `<section class="collection-date-extra"><h2>${label}<span class="collection-count">${matches.length}</span></h2><div class="collection-date-records">${matches.map(record => card(record, statuses, readOnly, false, true)).join('')}</div></section>` : '').join('');
}

function timeline(records, date, statuses, readOnly) {
  const start = date > '9999-12-04' ? '9999-12-04' : date;
  const end = addDays(start, 27);
  const scheduled = records.filter(record => record.properties.start && !record.error && record.properties.start <= end && (record.properties.end || record.properties.start) >= start);
  const days = Array.from({ length: 28 }, (_, index) => addDays(start, index));
  const rows = scheduled.map(record => {
    const first = days.findIndex(day => day >= record.properties.start);
    const last = days.findLastIndex(day => day <= (record.properties.end || record.properties.start));
    return `<div class="collection-timeline-row" data-record-id="${html(record.note.id)}" data-tone="${statusTone(record.properties.status)}"><div class="collection-timeline-label">${title(record)}<span class="fb-meta">${dates(record)} · ${html(statusLabel(record.properties.status))}</span>${actions(record)}</div><div class="collection-timeline-track"><button type="button" class="collection-gantt-bar" style="grid-column:${first + 1} / ${last + 2}" ${record.isTask ? `data-action="edit-task" data-task-id="${html(record.note.id)}"` : `data-action="properties" data-id="${html(record.note.id)}"`} aria-label="${html(record.note.title)}: ${dates(record)}, ${html(statusLabel(record.properties.status))}. Open details">${html(record.note.title)}</button></div></div>`;
  }).join('');
  return dateNavigation(start, end) + `<div class="collection-scroll" tabindex="0" role="region" aria-label="Timeline and Gantt chart"><div class="collection-timeline"><div class="collection-timeline-row"><div class="fb-meta">Task / inclusive dates</div><div class="collection-timeline-days">${days.map(day => `<time datetime="${day}" title="${day}">${day.slice(-2)}</time>`).join('')}</div></div>${rows || '<p class="collection-empty">No tasks scheduled in these 28 days.</p>'}</div></div>` + scheduledExtras(records, start, end, statuses, readOnly);
}

function gallery(records, notes, statuses, readOnly, preferences, banners) {
  // One lookup per folder, and images get their source after insertion: a shared banner inlined into every card made the markup enormous.
  const folderBanners = new Map();
  const bannerFor = folder => {
    if (!folderBanners.has(folder)) {
      const preference = preferences[folder] || {};
      const banner = Object.hasOwn(preference, 'banner') ? preference.banner : folderOverview(notes, folder).banner;
      folderBanners.set(folder, safeBanner(banner) ? banner : null);
    }
    return folderBanners.get(folder);
  };
  return `<div class="collection-gallery">${records.map(record => {
    const folderBanner = bannerFor(record.note.folder);
    const banner = folderBanner || [...record.properties.body.matchAll(/!\[[^\]\n]*\]\((data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2})\)/g)].map(match => match[1]).find(safeBanner);
    const text = record.properties.body.replace(/```[\s\S]*?```/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/[#*_>`]/g, '').trim().slice(0, 240);
    return `<article class="collection-gallery-card" data-record-id="${html(record.note.id)}" data-tone="${statusTone(record.properties.status)}"><button type="button" class="collection-gallery-cover" ${record.isTask ? `data-action="edit-task" data-task-id="${html(record.note.id)}"` : `data-note="${html(record.note.id)}"`} aria-label="Open ${html(record.note.title)}">${banner ? `<img data-banner="${banners.push(banner) - 1}" alt="" loading="lazy"/>` : `<span>${html(text || (record.isTask ? 'Standalone task' : 'No preview text yet.'))}</span>`}</button><div class="collection-gallery-content">${title(record)}${metadata(record)}<div class="collection-card-controls">${statusControl(record, statuses, readOnly)}${actions(record)}</div>${error(record)}</div></article>`;
  }).join('') || '<p class="collection-empty">No matching tasks.</p>'}</div>`;
}

export function renderCollections(container, { notes, tasks, tag, folder, layout, date, customStatuses = [], readOnly, folderPreferences = {}, navigation = null, isCompactNav = false, onPatch, onPreference, onFolder, onCreateNote, onAddSwimlane, onRemoveSwimlane, onError }) {
  folder ??= null;
  tag ||= '';
  clearTimeout(container._searchTimer);
  container._cleanupDrag?.();
  container._cleanupDrag = null;
  date ||= todayDate();
  if (!NOTE_LAYOUTS.includes(layout)) layout = 'Table';
  const cleanCustom = customStatuses.filter(s => typeof s === 'string' && s.trim() && !NOTE_STATUSES.includes(s));
  const standalone = Array.isArray(tasks);
  const options = { notes, tasks, tag, folder, layout, date, customStatuses: cleanCustom, readOnly, folderPreferences, navigation, isCompactNav, onPatch, onPreference, onFolder, onCreateNote, onAddSwimlane, onRemoveSwimlane, onError };
  const notesById = new Map((notes || []).filter(n => !n.deleted).map(n => [n.id, n]));
  const allRecords = standalone
    ? queryTasks(tasks, { folder, tag }).map(task => ({
        isTask: true,
        task,
        note: { id: task.id, title: task.title, folder: task.folder || '', updatedAt: task.updatedAt || 0 },
        properties: { status: task.status, start: task.start || '', end: task.end || '', body: task.notes || '' },
        tags: task.tags || [],
        linkedNotes: (task.linkedNoteIds || []).map(id => notesById.get(id)).filter(Boolean),
        error: null,
      }))
    : collectionRecords(notes, { tag, folder });
  const statuses = [...new Set([...NOTE_STATUSES, ...cleanCustom, ...allRecords.map(record => record.properties.status)])];
  const query = String(container._searchQuery || '').trim().toLowerCase();
  const sortBy = ['updated', 'title', 'status', 'start'].includes(container._sortBy) ? container._sortBy : 'updated';
  container._searchQuery ||= '';
  container._sortBy = sortBy;
  const records = allRecords.filter(record => !query || [record.note.title, record.note.folder, record.properties.status, statusLabel(record.properties.status), ...record.tags, record.properties.body, ...(record.linkedNotes || []).map(n => n.title)].join(' ').toLowerCase().includes(query));
  records.sort((a, b) => {
    const byTitle = () => a.note.title.localeCompare(b.note.title);
    if (sortBy === 'title') return byTitle();
    if (sortBy === 'status') return statuses.indexOf(a.properties.status) - statuses.indexOf(b.properties.status) || byTitle();
    if (sortBy === 'start') return (a.properties.start || '9999-99-99').localeCompare(b.properties.start || '9999-99-99') || byTitle();
    return (b.note.updatedAt || 0) - (a.note.updatedAt || 0) || byTitle();
  });
  const focused = container.ownerDocument.activeElement;
  const searchFocus = focused?.matches('[data-view-search]') && container.contains(focused) ? { start: focused.selectionStart, end: focused.selectionEnd, direction: focused.selectionDirection } : null;
  const sameLayout = container._prevLayout === layout;
  container._prevRects = sameLayout ? new Map([...container.querySelectorAll('[data-record-id]')].map(element => [element.dataset.recordId, element.getBoundingClientRect()])) : new Map();
  container._prevLayout = layout;
  const banners = [];
  const layouts = { Table: () => table(records, statuses, readOnly, standalone), Board: () => board(records, statuses, cleanCustom, readOnly, Boolean(container._addingSwimlane), allRecords, standalone), Timeline: () => timeline(records, date, statuses, readOnly), Gallery: () => gallery(records, notes, statuses, readOnly, folderPreferences, banners) };
  container.innerHTML = `<header class="collection-heading"><div class="collection-heading-title"><h1>${html(folder === null ? 'Workspace tasks' : folder || 'Vault root')}</h1><span class="collection-filter-pill">${html(viewLabels[layout])}</span>${tag ? `<span class="collection-filter-pill">#${html(tag)}</span>` : ''}<span class="collection-count">${records.length} ${records.length === 1 ? 'task' : 'tasks'}</span></div><div class="collection-toolbar-controls"><label class="collection-search">${icon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>')}<input type="search" data-view-search value="${html(container._searchQuery || '')}" placeholder="Search tasks" aria-label="Search tasks" autocomplete="off"/></label><label class="collection-sort"><span class="sr-only">Sort tasks</span><select data-view-sort>${[['updated', 'Last edited'], ['title', 'Title'], ['status', 'Status'], ['start', 'Schedule']].map(([value, label]) => `<option value="${value}" ${sortBy === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label><button type="button" class="collection-export" data-action="backup">Export JSON</button><button type="button" class="collection-new" data-new-status="Not started" ${readOnly ? 'disabled' : ''}>${icon('<path d="M12 5v14M5 12h14"/>')}New</button></div></header>${readOnly ? '<p class="permission-notice" role="status">Read-only workspace</p>' : ''}${layouts[layout]()}`;
  for (const image of container.querySelectorAll('img[data-banner]')) image.src = banners[image.dataset.banner];
  if (navigation) {
    const folders = new Set(['']);
    for (const note of notes.filter(note => !note.deleted)) {
      const parts = note.folder.split('/');
      for (let depth = 1; depth <= parts.length; depth++) folders.add(parts.slice(0, depth).join('/'));
    }
    if (folder !== null) folders.add(folder);
    const topics = [...new Set([...collectionRecords(notes, { folder }).flatMap(record => record.tags), ...(tag ? [tag] : [])])].sort();
    const counts = { Table: allRecords.length, Board: allRecords.filter(record => record.properties.status !== 'Done').length, Timeline: allRecords.filter(record => record.properties.start && !record.error).length };
    navigation.innerHTML = isCompactNav
      ? `<div class="topbar-views-tabs" role="group" aria-label="Task layouts">${NOTE_LAYOUTS.map(name => `<button type="button" class="collection-nav-item" data-layout="${name}" ${name === layout ? 'aria-current="page"' : ''}>${icon(viewIcons[name])}<span>${viewLabels[name]}</span>${Object.hasOwn(counts, name) ? `<span class="collection-nav-count">${counts[name]}</span>` : ''}</button>`).join('')}</div><div class="topbar-views-filters"><label class="collection-nav-filter"><span class="sr-only">Folder filter</span><select data-view-folder aria-label="Folder filter"><option value="*" ${folder === null ? 'selected' : ''}>All folders</option>${[...folders].sort().map(path => `<option value="${html(path)}" ${path === folder ? 'selected' : ''}>${html(path || 'Vault root')}</option>`).join('')}</select></label><label class="collection-nav-filter"><span class="sr-only">Tag filter</span><select data-view-tag aria-label="Tag filter"><option value="">All tags</option>${topics.map(topic => `<option value="${html(topic)}" ${topic === tag ? 'selected' : ''}>#${html(topic)}</option>`).join('')}</select></label>${folder !== null || tag ? '<button type="button" class="collection-nav-reset" data-action="views-all-folders" title="Reset filters">Reset</button>' : ''}</div>`
      : `<section class="collection-side-section"><h2>Task views</h2><div class="collection-side-items">${NOTE_LAYOUTS.map(name => `<button type="button" class="collection-side-item" data-layout="${name}" ${name === layout ? 'aria-current="page"' : ''}>${icon(viewIcons[name])}<span>${viewLabels[name]}</span>${Object.hasOwn(counts, name) ? `<span class="collection-nav-count">${counts[name]}</span>` : ''}</button>`).join('')}</div></section><section class="collection-side-section"><h2>Filters</h2><label class="collection-side-filter">Folder<select data-view-folder><option value="*" ${folder === null ? 'selected' : ''}>All folders</option>${[...folders].sort().map(path => `<option value="${html(path)}" ${path === folder ? 'selected' : ''}>${html(path || 'Vault root')}</option>`).join('')}</select></label><label class="collection-side-filter">Tag<select data-view-tag><option value="">All tags</option>${topics.map(topic => `<option value="${html(topic)}" ${topic === tag ? 'selected' : ''}>#${html(topic)}</option>`).join('')}</select></label>${folder !== null || tag ? '<button type="button" class="collection-nav-reset" data-action="views-all-folders">Reset filters</button>' : ''}</section>`;
    navigation.onclick = event => {
      const control = event.target.closest('[data-layout], [data-action="views-all-folders"]');
      if (!control || control.disabled) return;
      if (control.dataset.layout) onPreference?.({ layout: control.dataset.layout });
      else { event.stopPropagation(); onPreference?.({ tag: '' }); onFolder?.(null); }
    };
    navigation.onchange = event => {
      const control = event.target;
      if (control.matches('[data-view-folder]')) onFolder?.(control.value === '*' ? null : control.value);
      else if (control.matches('[data-view-tag]')) onPreference?.({ tag: control.value });
    };
  }
  const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches || container._keyboardInteraction || searchFocus;
  const lastDropId = container._lastDropId || null;
  const lastDropStatus = container._lastDropStatus || null;
  const nextRects = new Map();
  for (const element of container.querySelectorAll('[data-record-id]')) {
    const next = element.getBoundingClientRect();
    const previous = container._prevRects.get(element.dataset.recordId);
    nextRects.set(element.dataset.recordId, next);
    if (element.dataset.recordId === lastDropId) {
      if (!reduceMotion) element.classList.add('is-settled-kiss');
      continue;
    }
    if (!reduceMotion && previous && element.animate) {
      const dx = previous.left - next.left;
      const dy = previous.top - next.top;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) element.animate([{ transform: `translate(${dx}px, ${dy}px) scale(0.985)` }, { transform: 'translate(0, 0) scale(1)' }], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    }
    if (!reduceMotion && element.dataset.recordId === container._lastPatchedId) element.classList.add('is-landing');
  }
  if (!reduceMotion && lastDropStatus) {
    const targetCol = [...container.querySelectorAll('.collection-column[data-board-status]')].find(col => col.dataset.boardStatus === lastDropStatus);
    targetCol?.querySelector('.collection-status-pill')?.classList.add('is-badge-pop');
  }
  container._prevRects = nextRects;
  container._lastPatchedId = null;
  container._lastDropId = null;
  container._lastDropStatus = null;
  if (searchFocus) {
    const input = container.querySelector('[data-view-search]');
    input.focus({ preventScroll: true });
    input.setSelectionRange(searchFocus.start, searchFocus.end, searchFocus.direction);
  }
  container.onkeydown = () => { container._keyboardInteraction = true; };
  container.onpointerdown = () => { container._keyboardInteraction = false; };
  container.oninput = event => {
    if (!event.target.matches('[data-view-search]')) return;
    container._searchQuery = event.target.value;
    // Every row is rebuilt per search, so wait for a pause in typing.
    clearTimeout(container._searchTimer);
    container._searchTimer = setTimeout(() => renderCollections(container, options), 150);
  };
  const swimlaneForm = container.querySelector('.collection-swimlane-form');
  if (swimlaneForm) {
    const input = swimlaneForm.querySelector('input');
    input?.focus({ preventScroll: true });
    swimlaneForm.onsubmit = event => {
      event.preventDefault();
      const name = input.value.trim();
      if (!name) return;
      try {
        container._addingSwimlane = false;
        onAddSwimlane?.(name);
      } catch (failure) { onError?.(failure); }
    };
    swimlaneForm.onkeydown = event => {
      if (event.key === 'Escape') { event.preventDefault(); container._addingSwimlane = false; renderCollections(container, options); }
    };
  }
  container.onclick = event => {
    const control = event.target.closest('[data-layout], [data-date-step], [data-date-today], [data-new-status], [data-add-swimlane], [data-cancel-swimlane], [data-remove-swimlane]');
    if (!control || control.disabled) return;
    if (control.dataset.layout) onPreference?.({ layout: control.dataset.layout });
    else if (control.hasAttribute('data-add-swimlane')) { container._addingSwimlane = true; renderCollections(container, options); }
    else if (control.hasAttribute('data-cancel-swimlane')) { container._addingSwimlane = false; renderCollections(container, options); }
    else if (control.hasAttribute('data-remove-swimlane')) onRemoveSwimlane?.(control.dataset.removeSwimlane);
    else if (control.hasAttribute('data-new-status')) {
      if (!readOnly) void Promise.resolve().then(() => onCreateNote?.({ folder: folder ?? '', status: control.dataset.newStatus })).catch(onError);
    } else if (control.hasAttribute('data-date-today')) onPreference?.({ date: todayDate() });
    else {
      try { onPreference?.({ date: addDays(date > '9999-12-04' ? '9999-12-04' : date, Number(control.dataset.dateStep) * 28) }); }
      catch (failure) { onError?.(failure); }
    }
  };
  const patchRecord = async (record, patch) => {
    if (patch.status) container._lastPatchedId = record.note.id;
    try { await onPatch(record, patch); }
    catch (failure) { container._lastPatchedId = null; throw failure; }
  };
  container.onchange = event => {
    const control = event.target;
    if (control.matches('[data-view-sort]')) { container._sortBy = control.value; renderCollections(container, options); return; }
    if (control.matches('[data-date-jump]')) {
      if (control.value && control.validity.valid) onPreference?.({ date: control.value });
      return;
    }
    if (!control.matches('[data-property]') || readOnly) return;
    const record = records.find(item => item.note.id === control.dataset.id);
    if (!record || record.error) return;
    control.disabled = true;
    void patchRecord(record, { [control.dataset.property]: control.value }).catch(failure => { control.value = record.properties[control.dataset.property]; onError?.(failure); }).finally(() => { if (control.isConnected) control.disabled = false; });
  };
  // Remove legacy HTML5 drag handlers in favor of window-level pointer drag with M3 physics.
  container.ondragstart = null;
  container.ondragover = null;
  container.ondragleave = null;
  container.ondrop = null;
  container.ondragend = null;

  if (layout === 'Board' && !readOnly) {
    const doc = container.ownerDocument;
    const win = doc.defaultView || window;
    const flipAnims = new WeakMap();
    let suppressClick = false;
    let activeCleanup = null;

    const motionIsReduced = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const motionIsStandard = () => doc.documentElement?.dataset?.motion === 'standard';

    const flipSiblings = mutate => {
      if (motionIsReduced()) { mutate(); return; }
      const cards = [...container.querySelectorAll('.collection-card[data-board-note]')];
      for (const item of cards) {
        const prevAnim = flipAnims.get(item);
        if (prevAnim) { prevAnim.cancel(); flipAnims.delete(item); }
      }
      const first = new Map(cards.map(item => [item, item.getBoundingClientRect()]));
      mutate();
      const duration = motionIsStandard() ? 260 : 420;
      const easing = motionIsStandard()
        ? 'cubic-bezier(0.2, 0, 0, 1)'
        : (win.getComputedStyle?.(doc.documentElement).getPropertyValue('--spring-spatial-default').trim() || 'cubic-bezier(0.28, 1.32, 0.56, 1)');
      for (const item of cards) {
        const prev = first.get(item);
        if (!prev || !item.isConnected || typeof item.animate !== 'function') continue;
        const next = item.getBoundingClientRect();
        const dx = prev.left - next.left;
        const dy = prev.top - next.top;
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
        const frames = [{ transform: `translate3d(${dx}px, ${dy}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }];
        let anim;
        try { anim = item.animate(frames, { duration, easing }); }
        catch { anim = item.animate(frames, { duration, easing: 'cubic-bezier(0.28, 1.32, 0.56, 1)' }); }
        flipAnims.set(item, anim);
        anim.onfinish = () => { if (flipAnims.get(item) === anim) flipAnims.delete(item); };
        anim.oncancel = () => { if (flipAnims.get(item) === anim) flipAnims.delete(item); };
      }
    };

    const onCaptureClick = event => {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    };
    container.addEventListener('click', onCaptureClick, true);

    container._cleanupDrag = () => {
      activeCleanup?.();
      container.removeEventListener('click', onCaptureClick, true);
    };

    for (const cardEl of container.querySelectorAll('.collection-card[data-board-note]')) {
      cardEl.addEventListener('pointerdown', event => {
        if (event.button !== 0 || event.target.closest('select, input, option, .collection-properties, .collection-tag, .collection-status-field')) return;
        const record = records.find(item => item.note.id === cardEl.dataset.boardNote);
        if (!record || record.error) return;
        const origCol = cardEl.closest('.collection-column[data-board-status]');
        const origList = origCol?.querySelector('.collection-column-cards');
        if (!origCol || !origList) return;
        activeCleanup?.();
        container._keyboardInteraction = false;

        const origStatus = origCol.dataset.boardStatus;
        const origTone = statusTone(origStatus);
        const origSiblings = [...origList.querySelectorAll('.collection-card[data-board-note]')];
        const origSlot = origSiblings.indexOf(cardEl);
        const startX = event.clientX;
        const startY = event.clientY;
        const rect = cardEl.getBoundingClientRect();
        const grabX = startX - rect.left;
        const grabY = startY - rect.top;
        const pointerId = event.pointerId;

        let dragging = false;
        let settled = false;
        let lastX = startX;
        let velX = 0;
        let tilt = 0;
        let rafId = 0;
        let overlay = null;
        let tiltLayer = null;
        let dragCard = null;
        let destPill = null;
        let placeholder = null;
        let hoverStatus = origStatus;
        let hoverSlot = origSlot;
        let hoverOutside = false;

        const setHighlight = status => {
          for (const col of container.querySelectorAll('.collection-column[data-board-status]')) {
            col.classList.toggle('is-drop-target', col.dataset.boardStatus === status);
          }
        };

        const tickTilt = () => {
          if (!dragging || settled) return;
          const expressive = !motionIsStandard();
          const maxTilt = motionIsReduced() ? 0 : expressive ? 4.8 : 1.8;
          const targetTilt = Math.max(-maxTilt, Math.min(maxTilt, velX * (expressive ? 0.28 : 0.12)));
          tilt += (targetTilt - tilt) * 0.24;
          velX *= 0.78;
          if (Math.abs(tilt) < 0.02) tilt = 0;
          if (tiltLayer) tiltLayer.style.transform = `rotate(${tilt.toFixed(2)}deg)`;
          rafId = win.requestAnimationFrame(tickTilt);
        };

        const placePlaceholder = (targetStatus, slot) => {
          const col = [...container.querySelectorAll('.collection-column[data-board-status]')].find(item => item.dataset.boardStatus === targetStatus);
          const list = col?.querySelector('.collection-column-cards');
          if (!col || !list) return;
          const siblings = [...list.querySelectorAll('.collection-card[data-board-note]')];
          const clamped = Math.max(0, Math.min(slot, siblings.length));
          const refNode = siblings[clamped] || null;
          if (placeholder.parentElement === list && placeholder.nextElementSibling === refNode) return;
          placeholder.dataset.tone = statusTone(targetStatus);
          flipSiblings(() => { list.insertBefore(placeholder, refNode); });
        };

        const beginDrag = () => {
          dragging = true;
          suppressClick = true;
          doc.body.classList.add('is-dragging-task');

          placeholder = doc.createElement('div');
          placeholder.className = 'collection-drop-placeholder';
          placeholder.dataset.tone = origTone;
          placeholder.style.height = `${Math.round(rect.height)}px`;

          overlay = doc.createElement('div');
          overlay.className = 'task-drag-overlay';
          overlay.style.width = `${Math.round(rect.width)}px`;
          overlay.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;

          tiltLayer = doc.createElement('div');
          tiltLayer.className = 'task-drag-tilt';

          dragCard = cardEl.cloneNode(true);
          dragCard.className = 'collection-card task-drag-card';
          dragCard.removeAttribute('data-board-note');
          dragCard.removeAttribute('data-record-id');
          dragCard.removeAttribute('tabindex');
          dragCard.style.width = '100%';
          destPill = doc.createElement('span');
          destPill.className = 'task-drag-dest';
          destPill.dataset.tone = origTone;
          destPill.textContent = `Moving · ${statusLabel(origStatus)}`;
          dragCard.prepend(destPill);

          tiltLayer.appendChild(dragCard);
          overlay.appendChild(tiltLayer);
          doc.body.appendChild(overlay);

          cardEl.replaceWith(placeholder);
          setHighlight(origStatus);

          win.requestAnimationFrame(() => {
            if (dragCard && !settled) dragCard.classList.add('is-lifted');
          });
          rafId = win.requestAnimationFrame(tickTilt);
          doc.addEventListener('keydown', onKeyDown);
        };

        const onMove = ev => {
          if (ev.pointerId !== pointerId || settled) return;
          if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
          if (!dragging) {
            if (ev.target?.tagName === 'BUTTON' || event.target?.closest('button.collection-note-title')) {
              /* Allow drag starting from title text cleanly once past threshold. */
            }
            beginDrag();
          }
          velX = ev.clientX - lastX;
          lastX = ev.clientX;
          const x = ev.clientX - grabX;
          const y = ev.clientY - grabY;
          overlay.style.transform = `translate3d(${x}px, ${y}px, 0)`;

          const cx = x + rect.width / 2;
          const cy = y + rect.height / 2;
          const hitCol = [...container.querySelectorAll('.collection-column[data-board-status]')].find(col => {
            const r = col.getBoundingClientRect();
            return cx >= r.left - 12 && cx <= r.right + 12 && cy >= r.top - 24 && cy <= r.bottom + 36;
          });

          if (!hitCol) {
            hoverOutside = true;
            setHighlight('');
            destPill.dataset.tone = 'cancel';
            destPill.textContent = 'Release to cancel';
            hoverStatus = origStatus;
            hoverSlot = origSlot;
            placePlaceholder(origStatus, origSlot);
            return;
          }

          hoverOutside = false;
          const nextStatus = hitCol.dataset.boardStatus;
          const list = hitCol.querySelector('.collection-column-cards');
          const siblings = [...list.querySelectorAll('.collection-card[data-board-note]')];
          let nextSlot = siblings.length;
          for (let i = 0; i < siblings.length; i++) {
            const r = siblings[i].getBoundingClientRect();
            if (cy < r.top + r.height / 2) { nextSlot = i; break; }
          }
          hoverStatus = nextStatus;
          hoverSlot = nextSlot;
          setHighlight(nextStatus);
          destPill.dataset.tone = statusTone(nextStatus);
          destPill.textContent = nextStatus === origStatus ? `Reorder · ${statusLabel(nextStatus)}` : `Move to ${statusLabel(nextStatus)}`;
          placePlaceholder(nextStatus, nextSlot);
        };

        const cleanup = () => {
          win.cancelAnimationFrame(rafId);
          win.removeEventListener('pointermove', onMove);
          win.removeEventListener('pointerup', onUp);
          win.removeEventListener('pointercancel', onCancel);
          win.removeEventListener('blur', onBlur);
          doc.removeEventListener('keydown', onKeyDown);
          if (activeCleanup === cancelNow) activeCleanup = null;
        };

        const finish = cancelled => {
          if (settled) return;
          settled = true;
          cleanup();
          if (!dragging) return;

          setHighlight('');
          doc.body.classList.remove('is-dragging-task');
          const shouldDrop = !cancelled && !hoverOutside && hoverStatus !== origStatus;
          if (!shouldDrop && (cancelled || hoverOutside)) placePlaceholder(origStatus, origSlot);

          const destRect = placeholder.getBoundingClientRect();
          const dropMs = motionIsReduced() ? 0 : (motionIsStandard() ? 230 : 320);

          placeholder.classList.add('is-fading');
          overlay.classList.add('is-settling');
          tiltLayer.classList.add('is-settling');
          tiltLayer.style.transform = 'rotate(0deg)';
          dragCard.classList.remove('is-lifted');
          dragCard.classList.add('is-settling');
          if (cancelled || hoverOutside) {
            destPill.dataset.tone = origTone;
            destPill.textContent = 'Cancelled';
          }
          overlay.style.transform = `translate3d(${destRect.left}px, ${destRect.top}px, 0)`;

          let done = false;
          let fallback = 0;
          const complete = () => {
            if (done) return;
            done = true;
            clearTimeout(fallback);
            overlay.removeEventListener('transitionend', onEnd);
            overlay.remove();
            if (shouldDrop) {
              container._lastDropId = record.note.id;
              container._lastDropStatus = hoverStatus;
              if (placeholder.isConnected) placeholder.replaceWith(cardEl);
              void patchRecord(record, { status: hoverStatus }).catch(onError);
            } else if (placeholder.isConnected) {
              placeholder.replaceWith(cardEl);
            }
            win.setTimeout(() => { suppressClick = false; }, 0);
          };
          const onEnd = ev => {
            if (ev.target !== overlay || ev.propertyName !== 'transform') return;
            complete();
          };
          if (dropMs === 0) complete();
          else {
            overlay.addEventListener('transitionend', onEnd);
            fallback = win.setTimeout(complete, dropMs + 40);
          }
        };

        const cancelNow = () => finish(true);
        const onUp = ev => { if (ev.pointerId === pointerId) finish(false); };
        const onCancel = ev => { if (ev.pointerId === pointerId) finish(true); };
        const onBlur = () => finish(true);
        const onKeyDown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); finish(true); } };

        activeCleanup = cancelNow;
        win.addEventListener('pointermove', onMove);
        win.addEventListener('pointerup', onUp);
        win.addEventListener('pointercancel', onCancel);
        win.addEventListener('blur', onBlur);
      });

      cardEl.addEventListener('keydown', event => {
        if (!event.altKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        const record = records.find(item => item.note.id === cardEl.dataset.boardNote);
        if (!record || record.error) return;
        const colIdx = statuses.indexOf(record.properties.status);
        const nextIdx = colIdx + (event.key === 'ArrowRight' ? 1 : -1);
        if (nextIdx < 0 || nextIdx >= statuses.length) return;
        event.preventDefault();
        container._keyboardInteraction = false;
        container._lastDropId = record.note.id;
        container._lastDropStatus = statuses[nextIdx];
        void patchRecord(record, { status: statuses[nextIdx] }).catch(onError);
      });
    }
  }
}
