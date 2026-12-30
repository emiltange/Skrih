import { NOTE_STATUSES, statusLabel } from './collections.js';
import { portablePath } from './markdown-paths.js';

const MAX_TASKS_PER_VAULT = 10000;

function validateDate(value, name) {
  if (!value) return '';
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${name} must be YYYY-MM-DD.`);
  const [y, m, d] = value.split('-').map(Number);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (y < 1 || m < 1 || m > 12 || d < 1 || d > days[m - 1]) throw new Error(`${name} is not a real calendar date.`);
  return value;
}

function cleanTags(tags) {
  if (!Array.isArray(tags)) return [];
  return [...new Set(
    tags
      .map(t => String(t || '').trim().replace(/^#+/, '').toLocaleLowerCase())
      .filter(t => t && t.length <= 60 && !/[\s\x00-\x1f\x7f]/.test(t))
  )];
}

function cleanLinkedIds(ids) {
  if (!Array.isArray(ids)) return [];
  return [...new Set(ids.filter(id => typeof id === 'string' && id.trim()).map(id => id.trim()))].slice(0, 50);
}

export function createTask(input = {}) {
  const title = typeof input.title === 'string' && input.title.trim() ? input.title.trim().slice(0, 200) : 'Untitled task';
  const status = typeof input.status === 'string' && input.status.trim() ? input.status.trim().slice(0, 80) : 'Not started';
  const start = validateDate(input.start || '', 'Start date');
  const end = validateDate(input.end || '', 'End date');
  if (end && !start) throw new Error('An end date requires a start date.');
  if (end && end < start) throw new Error('The end date must be on or after the start date.');
  const rawFolder = typeof input.folder === 'string' ? input.folder.trim() : '';
  if (rawFolder) portablePath(rawFolder);
  const folder = rawFolder;
  const updatedAt = Number.isFinite(Number(input.updatedAt)) ? Number(input.updatedAt) : Date.now();
  const base = {
    id: typeof input.id === 'string' && input.id.trim() ? input.id.trim() : crypto.randomUUID(),
    title,
    status,
    start,
    end,
    folder,
    tags: cleanTags(input.tags),
    linkedNoteIds: cleanLinkedIds(input.linkedNoteIds),
    notes: typeof input.notes === 'string' ? input.notes.slice(0, 4000) : '',
    updatedAt,
  };
  return input.deleted === true ? { ...base, deleted: true, notes: '', linkedNoteIds: [], tags: [] } : base;
}

export function validateTasks(list = []) {
  if (!Array.isArray(list)) throw new Error('Tasks must be a list.');
  if (list.length > MAX_TASKS_PER_VAULT) throw new Error('Vault exceeds the supported number of tasks.');
  const seen = new Set();
  return list.map(item => {
    if (!item || typeof item !== 'object') throw new Error('Invalid task entry.');
    if (typeof item.id !== 'string' || !item.id.trim() || item.id.length > 100) throw new Error('Invalid task ID.');
    if (seen.has(item.id)) throw new Error(`Duplicate task ID: ${item.id}.`);
    seen.add(item.id);
    if (item.deleted === true) {
      return {
        id: item.id,
        title: typeof item.title === 'string' ? item.title.slice(0, 200) : '',
        status: 'Done',
        start: '',
        end: '',
        folder: '',
        tags: [],
        linkedNoteIds: [],
        notes: '',
        updatedAt: Number.isFinite(Number(item.updatedAt)) ? Number(item.updatedAt) : Date.now(),
        deleted: true,
      };
    }
    return createTask(item);
  });
}

export function queryTasks(tasks = [], { folder = null, tag = '', query = '', sortBy = 'updated', statuses = NOTE_STATUSES } = {}) {
  const topic = String(tag || '').replace(/^#/, '').toLocaleLowerCase();
  const q = String(query || '').trim().toLocaleLowerCase();
  const filtered = (tasks || []).filter(task => {
    if (!task || task.deleted) return false;
    if (folder !== null) {
      const f = task.folder || '';
      if (folder === '' ? f !== '' : (f !== folder && !f.startsWith(`${folder}/`))) return false;
    }
    if (topic && !(task.tags || []).includes(topic)) return false;
    if (q) {
      const hay = [task.title, task.folder, task.status, statusLabel(task.status), task.notes, ...(task.tags || []).map(t => `#${t}`)].join(' ').toLocaleLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const byTitle = (a, b) => a.title.localeCompare(b.title);
  return filtered.sort((a, b) => {
    if (sortBy === 'title') return byTitle(a, b);
    if (sortBy === 'status') return statuses.indexOf(a.status) - statuses.indexOf(b.status) || byTitle(a, b);
    if (sortBy === 'start') return (a.start || '9999-99-99').localeCompare(b.start || '9999-99-99') || byTitle(a, b);
    return (b.updatedAt || 0) - (a.updatedAt || 0) || byTitle(a, b);
  });
}

export function mergeTasks(base = [], left = [], right = []) {
  const byId = list => new Map((list || []).map(item => [item.id, item]));
  const baseMap = byId(base);
  const leftMap = byId(left);
  const rightMap = byId(right);
  const ids = new Set([...leftMap.keys(), ...rightMap.keys()]);
  const same = (a, b) => Boolean(a && b) && JSON.stringify({ ...a, updatedAt: 0 }) === JSON.stringify({ ...b, updatedAt: 0 });
  const merged = [];
  for (const id of ids) {
    const b = baseMap.get(id);
    const l = leftMap.get(id);
    const r = rightMap.get(id);
    if (l && !r) { if (!b || !same(l, b)) merged.push(l); continue; }
    if (!l && r) { if (!b || !same(r, b)) merged.push(r); continue; }
    if (same(l, r) || (b && same(l, b))) { merged.push(r); continue; }
    if (b && same(r, b)) { merged.push(l); continue; }
    merged.push((l.updatedAt || 0) >= (r.updatedAt || 0) ? l : r);
  }
  return merged;
}
