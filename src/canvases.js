import { portablePath } from './markdown-paths.js';
import { MAX_IMAGE_BYTES } from './images.js';

export const CANVASES_FOLDER = '.canvases';
const MAX_CANVASES_PER_VAULT = 2000;
const PNG_CHUNK_KEYWORD = 'skrih-canvas';
const RESERVED_NAME = /^(con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i;

const pathKey = value => value.normalize('NFC').toLowerCase();

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function isPngBytes(bytes) {
  return bytes instanceof Uint8Array && bytes.length >= 8
    && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
}

function decodeBase64(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function pngBytesToDataUrl(bytes) {
  if (!isPngBytes(bytes) || bytes.length > MAX_IMAGE_BYTES) throw new Error('Invalid PNG bytes for canvas.');
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:image/png;base64,${btoa(binary)}`;
}

export function safeCanvasPngData(value) {
  if (typeof value !== 'string' || value.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 32) return false;
  const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return false;
  try {
    const bytes = decodeBase64(match[1]);
    return bytes.length > 0 && bytes.length <= MAX_IMAGE_BYTES && isPngBytes(bytes);
  } catch { return false; }
}

export function canvasDataToBytes(data) {
  if (!safeCanvasPngData(data)) throw new Error('Invalid canvas PNG data.');
  return decodeBase64(data.slice(data.indexOf(',') + 1));
}

export function validateCanvasPath(value) {
  if (typeof value !== 'string' || !value || value.length > 520) throw new Error('Invalid canvas path.');
  portablePath(value);
  const parts = value.split('/');
  if (parts.length < 2 || parts.at(-2) !== CANVASES_FOLDER) throw new Error('Canvases must live inside a hidden .canvases folder.');
  const filename = parts.at(-1);
  if (filename.startsWith('.') || !/\.png$/i.test(filename)) throw new Error('Canvas files must be .png files inside .canvases.');
  for (const segment of parts.slice(0, -2)) {
    if (!segment.trim() || segment.startsWith('.')) throw new Error('Invalid folder path for canvas.');
  }
  return value;
}

export function isHiddenCanvasPath(value) {
  try { validateCanvasPath(value); return true; }
  catch { return false; }
}

export function canvasFolder(path) {
  validateCanvasPath(path);
  return path.split('/').slice(0, -2).join('/');
}

export function canvasFilename(path) {
  validateCanvasPath(path);
  return path.split('/').at(-1);
}

function slugStem(title) {
  let stem = String(title || 'canvas')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^a-z0-9\p{L}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'canvas';
  if (RESERVED_NAME.test(stem)) stem = `canvas-${stem}`;
  return stem;
}

export function allocateCanvasPath(folder = '', title = 'canvas', existingCanvases = [], excludeId = null) {
  const cleanFolder = typeof folder === 'string' ? folder.trim() : '';
  const stem = slugStem(title);
  const used = new Set(
    (existingCanvases || [])
      .filter(item => item && !item.deleted && item.id !== excludeId && typeof item.path === 'string')
      .map(item => pathKey(item.path))
  );
  for (let suffix = 1; suffix < 10000; suffix++) {
    const filename = suffix === 1 ? `${stem}.png` : `${stem}-${suffix}.png`;
    const relative = `${CANVASES_FOLDER}/${filename}`;
    const fullPath = cleanFolder ? `${cleanFolder}/${relative}` : relative;
    if (!used.has(pathKey(fullPath))) {
      validateCanvasPath(fullPath);
      return { path: fullPath, relative, filename };
    }
  }
  throw new Error('Too many canvases with the same name in this folder.');
}

export function canvasMarkdownReference(relativePath, title = 'Canvas') {
  const safeAlt = String(title || 'Canvas').replace(/[\r\n[\]]+/g, ' ').trim() || 'Canvas';
  const encoded = String(relativePath)
    .split('/')
    .map(part => encodeURIComponent(part).replace(/[()]/g, ch => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`))
    .join('/');
  return `![${safeAlt}](${encoded})`;
}

function normalizeCanvasHref(href, fromFolder = '') {
  const raw = String(href || '').trim();
  if (!raw || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(raw)) return null;
  let cleaned = raw.split(/[?#]/)[0];
  try { cleaned = decodeURIComponent(cleaned); } catch { /* keep literal */ }
  cleaned = cleaned.replace(/\\/g, '/');
  const rooted = cleaned.startsWith('/');
  const baseParts = rooted || !fromFolder ? [] : fromFolder.split('/').filter(Boolean);
  const parts = [...baseParts];
  for (const segment of cleaned.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      if (!parts.length) return null;
      parts.pop();
    } else {
      parts.push(segment);
    }
  }
  const joined = parts.join('/');
  return isHiddenCanvasPath(joined) ? joined : null;
}

export function isLocalCanvasReference(href, fromNote = {}) {
  return normalizeCanvasHref(href, fromNote?.folder || '') !== null;
}

export function resolveCanvasReference(href, canvases = [], fromNote = {}) {
  const normalized = normalizeCanvasHref(href, fromNote?.folder || '');
  if (!normalized) return null;
  const key = pathKey(normalized);
  return (canvases || []).find(item => item && !item.deleted && typeof item.path === 'string' && pathKey(item.path) === key) || null;
}

export function embedCanvasChunkInPng(pngBytes, metaObject) {
  if (!isPngBytes(pngBytes)) throw new Error('Expected valid PNG bytes.');
  const enc = new TextEncoder();
  const keywordBytes = enc.encode(PNG_CHUNK_KEYWORD);
  const jsonBytes = enc.encode(JSON.stringify(metaObject));
  // iTXt data: keyword \0 compressionFlag(0) compressionMethod(0) languageTag("") \0 translatedKeyword("") \0 text(UTF-8)
  const payload = new Uint8Array(keywordBytes.length + 5 + jsonBytes.length);
  payload.set(keywordBytes, 0);
  payload[keywordBytes.length] = 0;
  payload[keywordBytes.length + 1] = 0;
  payload[keywordBytes.length + 2] = 0;
  payload[keywordBytes.length + 3] = 0;
  payload[keywordBytes.length + 4] = 0;
  payload.set(jsonBytes, keywordBytes.length + 5);

  const typeBytes = enc.encode('iTXt');
  const chunk = new Uint8Array(12 + payload.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, payload.length, false);
  chunk.set(typeBytes, 4);
  chunk.set(payload, 8);
  view.setUint32(8 + payload.length, crc32(chunk.subarray(4, 8 + payload.length)), false);

  // Strip any previous skrih-canvas iTXt chunk and insert right before IEND
  const parts = [pngBytes.subarray(0, 8)];
  let offset = 8;
  let inserted = false;
  const dv = new DataView(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength);
  while (offset + 12 <= pngBytes.length) {
    const len = dv.getUint32(offset, false);
    const chunkEnd = offset + 12 + len;
    if (chunkEnd > pngBytes.length) break;
    const type = String.fromCharCode(pngBytes[offset + 4], pngBytes[offset + 5], pngBytes[offset + 6], pngBytes[offset + 7]);
    if (type === 'iTXt') {
      const data = pngBytes.subarray(offset + 8, offset + 8 + len);
      const nul = data.indexOf(0);
      const kw = nul > 0 ? new TextDecoder().decode(data.subarray(0, nul)) : '';
      if (kw === PNG_CHUNK_KEYWORD) {
        offset = chunkEnd;
        continue;
      }
    }
    if (type === 'IEND' && !inserted) {
      parts.push(chunk);
      inserted = true;
    }
    parts.push(pngBytes.subarray(offset, chunkEnd));
    offset = chunkEnd;
  }
  if (!inserted) parts.push(chunk);
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) { out.set(p, pos); pos += p.length; }
  return out;
}

export function extractCanvasChunkFromPng(pngBytes) {
  if (!isPngBytes(pngBytes)) return null;
  const dv = new DataView(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength);
  let offset = 8;
  const dec = new TextDecoder();
  while (offset + 12 <= pngBytes.length) {
    const len = dv.getUint32(offset, false);
    const chunkEnd = offset + 12 + len;
    if (chunkEnd > pngBytes.length) break;
    const type = String.fromCharCode(pngBytes[offset + 4], pngBytes[offset + 5], pngBytes[offset + 6], pngBytes[offset + 7]);
    if (type === 'iTXt') {
      const data = pngBytes.subarray(offset + 8, offset + 8 + len);
      const kwEnd = data.indexOf(0);
      if (kwEnd > 0 && dec.decode(data.subarray(0, kwEnd)) === PNG_CHUNK_KEYWORD) {
        let p = kwEnd + 3; // skip \0, compressionFlag, compressionMethod
        const langEnd = data.indexOf(0, p);
        if (langEnd < 0) return null;
        p = langEnd + 1;
        const transEnd = data.indexOf(0, p);
        if (transEnd < 0) return null;
        const text = dec.decode(data.subarray(transEnd + 1));
        try { return JSON.parse(text); } catch { return null; }
      }
    }
    offset = chunkEnd;
  }
  return null;
}

export function validateCanvases(list = []) {
  if (!Array.isArray(list)) throw new Error('Canvases must be a list.');
  if (list.length > MAX_CANVASES_PER_VAULT) throw new Error('Vault exceeds the supported number of canvases.');
  const seenIds = new Set();
  const seenPaths = new Set();
  return list.map(item => {
    if (!item || typeof item !== 'object') throw new Error('Invalid canvas entry.');
    if (typeof item.id !== 'string' || !item.id.trim() || item.id.length > 100) throw new Error('Invalid canvas ID.');
    if (seenIds.has(item.id)) throw new Error(`Duplicate canvas ID: ${item.id}.`);
    seenIds.add(item.id);
    const path = validateCanvasPath(item.path);
    const key = pathKey(path);
    if (seenPaths.has(key)) throw new Error(`Duplicate canvas path: ${path}.`);
    seenPaths.add(key);
    const folder = canvasFolder(path);
    const title = typeof item.title === 'string' && item.title.trim() ? item.title.trim().slice(0, 200) : canvasFilename(path).replace(/\.png$/i, '');
    const updatedAt = Number.isFinite(Number(item.updatedAt)) ? Number(item.updatedAt) : Date.now();
    const deleted = item.deleted === true;
    if (deleted) {
      return { id: item.id, title, folder, path, data: '', scene: { version: 1, viewport: { panX: 24, panY: 24, zoom: 1 }, nodes: [], edges: [] }, updatedAt, deleted: true };
    }
    if (!safeCanvasPngData(item.data)) throw new Error(`Invalid PNG data for canvas ${path}.`);
    const scene = item.scene && typeof item.scene === 'object' ? item.scene : { version: 1, viewport: { panX: 24, panY: 24, zoom: 1 }, nodes: [], edges: [] };
    return { id: item.id, title, folder, path, data: item.data, scene, updatedAt };
  });
}

export function mergeCanvases(base = [], left = [], right = []) {
  const byId = list => new Map((list || []).map(item => [item.id, item]));
  const baseMap = byId(base);
  const leftMap = byId(left);
  const rightMap = byId(right);
  const ids = new Set([...leftMap.keys(), ...rightMap.keys()]);
  const merged = [];
  const same = (a, b) => Boolean(a && b) && a.path === b.path && a.title === b.title && Boolean(a.deleted) === Boolean(b.deleted) && a.data === b.data && JSON.stringify(a.scene || {}) === JSON.stringify(b.scene || {});
  for (const id of ids) {
    const b = baseMap.get(id);
    const l = leftMap.get(id);
    const r = rightMap.get(id);
    if (l && !r) { if (!b || !same(l, b)) merged.push(l); continue; }
    if (!l && r) { if (!b || !same(r, b)) merged.push(r); continue; }
    if (same(l, r) || (b && same(l, b))) { merged.push(r); continue; }
    if (b && same(r, b)) { merged.push(l); continue; }
    if (l.deleted || r.deleted) {
      merged.push((l.updatedAt || 0) >= (r.updatedAt || 0) ? l : r);
      continue;
    }
    // Keep both on concurrent offline edit: remote keeps ID, local becomes a conflict copy with unique .canvases/ path
    merged.push(r);
    const alloc = allocateCanvasPath(l.folder, `${l.title} conflict`, [...merged, ...(left || []), ...(right || [])]);
    merged.push({ ...l, id: crypto.randomUUID(), title: `${l.title} (conflict)`, path: alloc.path, updatedAt: Date.now() });
  }
  return merged;
}
