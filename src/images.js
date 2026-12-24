import { portablePath } from './markdown-paths.js';

export const IMAGES_FOLDER = '.images';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_SOURCE_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_IMAGES_PER_VAULT = 5000;
const EXT_TO_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const MIME_TO_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
const RESERVED_NAME = /^(con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i;

const pathKey = value => value.normalize('NFC').toLowerCase();

function decodeBase64(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function encodeBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function matchesMagic(bytes, subtype) {
  if (subtype === 'png') {
    return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
      && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  }
  if (subtype === 'jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (subtype === 'webp') {
    return bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
      && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  }
  if (subtype === 'gif') {
    return bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38
      && (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61;
  }
  return false;
}

export function mimeForFilename(name) {
  const match = /\.([a-z0-9]+)$/i.exec(String(name || ''));
  return match ? EXT_TO_MIME[match[1].toLowerCase()] || null : null;
}

export function validateImagePath(value) {
  if (typeof value !== 'string' || !value || value.length > 520) throw new Error('Invalid image attachment path.');
  portablePath(value);
  const parts = value.split('/');
  if (parts.length < 2 || parts.at(-2) !== IMAGES_FOLDER) throw new Error('Image attachments must live inside a hidden .images folder.');
  const filename = parts.at(-1);
  if (filename.startsWith('.') || !mimeForFilename(filename)) throw new Error('Use a PNG, JPEG, WebP or GIF filename inside .images.');
  for (const segment of parts.slice(0, -2)) {
    if (!segment.trim() || segment.startsWith('.')) throw new Error('Invalid folder path for image attachment.');
  }
  return value;
}

export function isHiddenImagePath(value) {
  try { validateImagePath(value); return true; }
  catch { return false; }
}

export function imageFolder(path) {
  validateImagePath(path);
  return path.split('/').slice(0, -2).join('/');
}

export function imageFilename(path) {
  validateImagePath(path);
  return path.split('/').at(-1);
}

export function safeImageData(value) {
  if (typeof value !== 'string' || value.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 32) return false;
  const match = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return false;
  try {
    const bytes = decodeBase64(match[2]);
    return bytes.length > 0 && bytes.length <= MAX_IMAGE_BYTES && matchesMagic(bytes, match[1]);
  } catch { return false; }
}

export function imageDataToBytes(data) {
  if (!safeImageData(data)) throw new Error('Invalid image attachment data.');
  return decodeBase64(data.slice(data.indexOf(',') + 1));
}

export function bytesToImageData(bytes, mime) {
  const normalized = String(mime || '').toLowerCase();
  const ext = MIME_TO_EXT[normalized];
  if (!ext) throw new Error('Unsupported image format. Use PNG, JPEG, WebP or GIF.');
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const subtype = normalized.slice('image/'.length);
  if (!view.length || view.length > MAX_IMAGE_BYTES || !matchesMagic(view, subtype)) {
    throw new Error('Image data is invalid or exceeds the 5 MiB attachment limit.');
  }
  return `data:${normalized};base64,${encodeBase64(view)}`;
}

export function validateImages(list = []) {
  if (!Array.isArray(list) || list.length > MAX_IMAGES_PER_VAULT) {
    throw new Error('Invalid vault images: expected an array within supported limits.');
  }
  const seen = new Set();
  const validated = [];
  for (const item of list) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('Invalid image attachment entry.');
    const path = validateImagePath(item.path);
    const key = pathKey(path);
    if (seen.has(key)) throw new Error(`Duplicate image attachment path: ${path}`);
    seen.add(key);
    if (!Number.isSafeInteger(item.updatedAt) || item.updatedAt < 0 || (item.deleted !== undefined && typeof item.deleted !== 'boolean')) {
      throw new Error('Invalid image attachment timestamp or deletion marker.');
    }
    const deleted = item.deleted === true;
    const data = deleted ? '' : item.data;
    if (!deleted && !safeImageData(data)) throw new Error(`Invalid image attachment data for ${path}.`);
    validated.push({ path, data, updatedAt: item.updatedAt, ...(deleted ? { deleted: true } : {}) });
  }
  return validated.sort((a, b) => a.path.localeCompare(b.path));
}

function sanitizeImageStem(name) {
  const raw = String(name || '').replace(/^.*[/\\]/, '').replace(/\.[a-z0-9]+$/i, '');
  let stem = raw
    .replace(/[\\<>:"|?*\x00-\x1f\x7f]/g, '-')
    .replace(/^\.+/, '')
    .replace(/[. ]+$/, '')
    .trim();
  if (!stem || RESERVED_NAME.test(stem)) stem = `photo-${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}`;
  return stem.slice(0, 120);
}

export function allocateImagePath(folder = '', originalName = '', mime = 'image/png', existingImages = []) {
  const ext = MIME_TO_EXT[String(mime || '').toLowerCase()] || MIME_TO_EXT[mimeForFilename(originalName)] || 'png';
  const stem = sanitizeImageStem(originalName);
  const prefix = folder ? `${folder}/${IMAGES_FOLDER}` : IMAGES_FOLDER;
  const taken = new Set((existingImages || []).filter(item => !item.deleted).map(item => pathKey(item.path)));
  let filename = `${stem}.${ext}`;
  for (let n = 2; taken.has(pathKey(`${prefix}/${filename}`)); n++) {
    filename = `${stem.slice(0, 112)}-${n}.${ext}`;
  }
  const path = validateImagePath(`${prefix}/${filename}`);
  return { path, relative: `${IMAGES_FOLDER}/${filename}`, filename, alt: stem };
}

export function imageMarkdownReference(relativePath, alt = 'Image') {
  const safeAlt = String(alt || 'Image').replace(/[\r\n]/g, ' ').replace(/[\\[\]]/g, '\\$&').trim() || 'Image';
  const encoded = String(relativePath)
    .split('/')
    .map(part => encodeURIComponent(part).replace(/[()]/g, ch => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`))
    .join('/');
  return `![${safeAlt}](${encoded})`;
}

function normalizeImageHref(href, fromFolder = '') {
  const raw = String(href || '').trim();
  if (!raw || /[\u0000-\u001f\u007f\\]/.test(raw) || raw.startsWith('//') || /^[a-z][a-z\d+.-]*:/i.test(raw)) return null;
  let decoded;
  try { decoded = decodeURIComponent(raw); }
  catch { return null; }
  const segments = decoded.startsWith('/') ? [] : String(fromFolder || '').split('/').filter(Boolean);
  for (const part of decoded.replace(/^\/+/, '').split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (!segments.length) return null;
      segments.pop();
    } else segments.push(part);
  }
  const candidate = segments.join('/');
  return isHiddenImagePath(candidate) ? candidate : null;
}

export function isLocalImageReference(href, fromNote = {}) {
  return normalizeImageHref(href, fromNote?.folder || '') !== null;
}

export function resolveImageReference(href, images = [], fromNote = {}) {
  const resolvedPath = normalizeImageHref(href, fromNote?.folder || '');
  if (!resolvedPath || !Array.isArray(images) || !images.length) return null;
  const wanted = pathKey(resolvedPath);
  const found = images.find(item => !item.deleted && pathKey(item.path) === wanted);
  return found && safeImageData(found.data) ? found : null;
}

export function extractLocalImageHrefs(content) {
  let fence = null;
  const visible = String(content || '').split('\n').map(line => {
    const marker = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (marker) {
      if (!fence) fence = { ch: marker[1][0], len: marker[1].length };
      else if (marker[1][0] === fence.ch && marker[1].length >= fence.len) fence = null;
      return '';
    }
    return fence || /^(?: {4}|\t)/.test(line) ? '' : line.replace(/(`+)[\s\S]*?\1/g, '');
  }).join('\n');
  const refs = [];
  const pattern = /!\[(?:\\.|[^\]\\\n])*\]\((?:<((?:\\.|[^<>\\\n])*)>|((?:\\.|[^\s)\\])+))(?:\s+"[^"]*")?\)/g;
  for (const match of visible.matchAll(pattern)) {
    const href = (match[1] ?? match[2]).replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g, '$1');
    refs.push(href);
  }
  return refs;
}

export async function readImageAttachment(file) {
  const mime = MIME_TO_EXT[file?.type?.toLowerCase()] ? file.type.toLowerCase() : mimeForFilename(file?.name);
  if (!mime || !MIME_TO_EXT[mime]) throw new Error('Choose a PNG, JPEG, WebP or GIF photo.');
  if (file.size > MAX_SOURCE_IMAGE_BYTES) throw new Error('Choose a photo up to 20 MiB.');
  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const subtype = mime.slice('image/'.length);
  if (!matchesMagic(rawBytes, subtype)) throw new Error('This file could not be verified as a valid PNG, JPEG, WebP or GIF photo.');
  if (rawBytes.length <= MAX_IMAGE_BYTES) {
    return { data: bytesToImageData(rawBytes, mime), mime, name: file.name || `photo.${MIME_TO_EXT[mime]}` };
  }
  if (mime === 'image/gif' || typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
    throw new Error('This photo exceeds the 5 MiB attachment limit. Choose a smaller image.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 48000000) throw new Error('Choose a photo smaller than 48 megapixels.');
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser could not resize the photo.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const encoded = canvas.toDataURL('image/jpeg', 0.85);
    if (!safeImageData(encoded)) throw new Error('The resized photo still exceeds 5 MiB. Choose a smaller image.');
    return { data: encoded, mime: 'image/jpeg', name: file.name || 'photo.jpg' };
  } finally { bitmap.close(); }
}
