import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import * as core from '../src/core.js';
import * as cloud from '../src/cloud.js';
import { exportMarkdown } from '../desktop/files.js';
import { syncLinkedFolders } from '../desktop/linked-folders.js';
import * as markdown from '../src/markdown.js';

let images = {};
try { images = await import('../src/images.js'); } catch {}

// Minimal valid 1x1 PNG, JPEG, WebP, and GIF byte headers for magic-byte checks.
const PNG_BYTES = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const JPEG_BYTES = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const WEBP_BYTES = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0x04, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
const GIF_BYTES = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00]);
const PNG_DATA = `data:image/png;base64,${Buffer.from(PNG_BYTES).toString('base64')}`;
const JPEG_DATA = `data:image/jpeg;base64,${Buffer.from(JPEG_BYTES).toString('base64')}`;
const WEBP_DATA = `data:image/webp;base64,${Buffer.from(WEBP_BYTES).toString('base64')}`;
const GIF_DATA = `data:image/gif;base64,${Buffer.from(GIF_BYTES).toString('base64')}`;

test('validateImagePath accepts hidden .images paths alongside vault root or nested folders and rejects unsafe paths', () => {
  assert.equal(typeof images.validateImagePath, 'function', 'validateImagePath must exist');
  assert.equal(images.validateImagePath('.images/photo.png'), '.images/photo.png');
  assert.equal(images.validateImagePath('Projects/.images/shot-1.webp'), 'Projects/.images/shot-1.webp');
  assert.equal(images.validateImagePath('Projects/Design/.images/diagram.jpeg'), 'Projects/Design/.images/diagram.jpeg');
  assert.equal(images.imageFolder('.images/photo.png'), '');
  assert.equal(images.imageFolder('Projects/Design/.images/diagram.jpeg'), 'Projects/Design');
  assert.equal(images.imageFilename('Projects/Design/.images/diagram.jpeg'), 'diagram.jpeg');

  for (const bad of [
    '',
    'photo.png',
    'images/photo.png',
    '.images/',
    '.images/sub/photo.png',
    '.images/photo.svg',
    '.images/photo.html',
    '../.images/photo.png',
    'Projects/../.images/photo.png',
    '.images/CON.png',
    '.images/.hidden.png',
    'Projects/.other/.images/photo.png',
  ]) {
    assert.throws(() => images.validateImagePath(bad), /image|path|name|unsafe|folder/i, `should reject ${bad}`);
  }
});

test('safeImageData validates magic bytes and round-trips binary data for PNG, JPEG, WebP and GIF', () => {
  assert.equal(typeof images.safeImageData, 'function', 'safeImageData must exist');
  for (const [data, bytes, mime] of [
    [PNG_DATA, PNG_BYTES, 'image/png'],
    [JPEG_DATA, JPEG_BYTES, 'image/jpeg'],
    [WEBP_DATA, WEBP_BYTES, 'image/webp'],
    [GIF_DATA, GIF_BYTES, 'image/gif'],
  ]) {
    assert.equal(images.safeImageData(data), true, `accept ${mime}`);
    assert.deepEqual(images.imageDataToBytes(data), bytes);
    assert.equal(images.bytesToImageData(bytes, mime), data);
  }
  assert.equal(images.safeImageData('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), false);
  assert.equal(images.safeImageData('data:image/png;base64,aGVsbG8='), false);
  assert.equal(images.safeImageData('https://example.com/photo.png'), false);
  assert.equal(images.safeImageData('javascript:alert(1)'), false);
});

test('allocateImagePath creates unique safe filenames in the note folder .images directory and formats Markdown references', () => {
  assert.equal(typeof images.allocateImagePath, 'function', 'allocateImagePath must exist');
  const first = images.allocateImagePath('Projects', 'My Photo!.png', 'image/png', []);
  assert.equal(first.path, 'Projects/.images/My Photo!.png');
  assert.equal(first.relative, '.images/My Photo!.png');
  assert.equal(images.imageMarkdownReference(first.relative, 'My Photo!'), '![My Photo!](.images/My%20Photo!.png)');

  const second = images.allocateImagePath('Projects', 'My Photo!.png', 'image/png', [{ path: first.path, data: PNG_DATA, updatedAt: 1 }]);
  assert.equal(second.path, 'Projects/.images/My Photo!-2.png');
  assert.equal(second.relative, '.images/My Photo!-2.png');

  const root = images.allocateImagePath('', 'CON.png', 'image/png', []);
  assert.equal(root.path.startsWith('.images/'), true);
  assert.notEqual(root.filename.toLowerCase(), 'con.png');
  assert.equal(images.validateImagePath(root.path), root.path);
});

test('resolveImageReference resolves local .images references relative to the note and blocks external URLs and traversal', () => {
  assert.equal(typeof images.resolveImageReference, 'function', 'resolveImageReference must exist');
  const attachments = [
    { path: '.images/root.png', data: PNG_DATA, updatedAt: 1 },
    { path: 'Projects/.images/my photo.jpg', data: JPEG_DATA, updatedAt: 1 },
    { path: 'Projects/.images/deleted.png', data: '', updatedAt: 2, deleted: true },
  ];
  assert.equal(images.resolveImageReference('.images/root.png', attachments, { folder: '' })?.path, '.images/root.png');
  assert.equal(images.resolveImageReference('./.images/my%20photo.jpg', attachments, { folder: 'Projects' })?.path, 'Projects/.images/my photo.jpg');
  assert.equal(images.resolveImageReference('../.images/root.png', attachments, { folder: 'Projects' })?.path, '.images/root.png');
  assert.equal(images.resolveImageReference('/.images/root.png', attachments, { folder: 'Projects' })?.path, '.images/root.png');
  assert.equal(images.resolveImageReference('.images/deleted.png', attachments, { folder: 'Projects' }), null);
  assert.equal(images.resolveImageReference('.images/missing.png', attachments, { folder: 'Projects' }), null);
  assert.equal(images.resolveImageReference('https://tracker.example/pixel.png', attachments, { folder: '' }), null);
  assert.equal(images.resolveImageReference('//tracker.example/pixel.png', attachments, { folder: '' }), null);
  assert.equal(images.resolveImageReference(PNG_DATA, attachments, { folder: '' }), null);
  assert.equal(images.resolveImageReference('../../.images/root.png', attachments, { folder: 'Projects' }), null);
});

test('core validateSnapshot and mergeSnapshots preserve attachments, drop tombstoned data, and omit empty images arrays', () => {
  const plain = core.validateSnapshot({ notes: [], folders: [] });
  assert.deepEqual(plain, { notes: [], folders: [] });
  assert.equal(Object.hasOwn(plain, 'images'), false);

  const valid = core.validateSnapshot({
    notes: [],
    folders: ['Projects'],
    images: [
      { path: 'Projects/.images/a.png', data: PNG_DATA, updatedAt: 10 },
      { path: '.images/gone.png', data: PNG_DATA, updatedAt: 20, deleted: true },
    ],
  });
  assert.equal(valid.images.length, 2);
  assert.equal(valid.images.find(item => item.path === '.images/gone.png').data, '');

  assert.throws(() => core.validateSnapshot({
    notes: [],
    folders: [],
    images: [{ path: 'Projects/not-hidden/a.png', data: PNG_DATA, updatedAt: 1 }],
  }));
  assert.throws(() => core.validateSnapshot({
    notes: [],
    folders: [],
    images: [{ path: '.images/a.png', data: 'data:image/svg+xml;base64,PHN2Zz4=', updatedAt: 1 }],
  }));

  const base = { notes: [], folders: [], images: [{ path: '.images/keep.png', data: PNG_DATA, updatedAt: 1 }] };
  const local = { notes: [], folders: [], images: [{ path: '.images/keep.png', data: PNG_DATA, updatedAt: 1 }, { path: '.images/local.jpg', data: JPEG_DATA, updatedAt: 2 }] };
  const remote = { notes: [], folders: [], images: [{ path: '.images/keep.png', data: '', updatedAt: 3, deleted: true }, { path: '.images/remote.webp', data: WEBP_DATA, updatedAt: 4 }] };
  const merged = core.mergeSnapshots(base, local, remote);
  assert.equal(merged.images.find(item => item.path === '.images/keep.png')?.deleted, true);
  assert.equal(merged.images.find(item => item.path === '.images/local.jpg')?.data, JPEG_DATA);
  assert.equal(merged.images.find(item => item.path === '.images/remote.webp')?.data, WEBP_DATA);
});

test('desktop exportMarkdown writes hidden .images files alongside exported notes and detects differing image conflicts', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'skrih-export-img-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const snapshot = {
    notes: [{ id: 'n1', title: 'Photo Note', folder: 'Projects', content: '![Shot](.images/shot.png)', updatedAt: 1 }],
    folders: ['Projects'],
    images: [{ path: 'Projects/.images/shot.png', data: PNG_DATA, updatedAt: 1 }],
  };
  const count = await exportMarkdown(snapshot, root);
  assert.equal(count, 1);
  const exported = await fs.readFile(path.join(root, 'Projects', '.images', 'shot.png'));
  assert.deepEqual(new Uint8Array(exported), PNG_BYTES);

  // Re-exporting identical bytes succeeds without conflict.
  assert.equal(await exportMarkdown(snapshot, root), 1);

  // Differing existing image file triggers an export conflict and preserves existing bytes.
  await fs.writeFile(path.join(root, 'Projects', '.images', 'shot.png'), JPEG_BYTES);
  await assert.rejects(exportMarkdown(snapshot, root), /conflict|exist|overwrite/i);
  assert.deepEqual(new Uint8Array(await fs.readFile(path.join(root, 'Projects', '.images', 'shot.png'))), JPEG_BYTES);
});

test('desktop syncLinkedFolders writes attached images into hidden .images folders and removes tombstoned images', async t => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'skrih-link-img-'));
  const linked = path.join(base, 'linked');
  const userData = path.join(base, 'userData');
  await fs.mkdir(linked);
  await fs.mkdir(userData);
  t.after(() => fs.rm(base, { recursive: true, force: true }));

  const snapshot = {
    notes: [{ id: 'n1', title: 'Trip', folder: 'Trips', content: '![Beach](.images/beach.jpg)', updatedAt: 1 }],
    folders: ['Trips'],
    images: [{ path: 'Trips/.images/beach.jpg', data: JPEG_DATA, updatedAt: 1 }],
  };
  await syncLinkedFolders(snapshot, [{ folder: 'Trips', directory: linked }], userData);
  const written = await fs.readFile(path.join(linked, '.images', 'beach.jpg'));
  assert.deepEqual(new Uint8Array(written), JPEG_BYTES);

  // Deleting the image removes it from the linked directory on the next sync.
  const afterDelete = {
    ...snapshot,
    images: [{ path: 'Trips/.images/beach.jpg', data: '', updatedAt: 2, deleted: true }],
  };
  await syncLinkedFolders(afterDelete, [{ folder: 'Trips', directory: linked }], userData);
  await assert.rejects(fs.stat(path.join(linked, '.images', 'beach.jpg')), { code: 'ENOENT' });
});

test('browser importMarkdownFiles imports hidden .images files alongside notes and exportMarkdownFolder writes them back', async t => {
  const mdFile = { name: 'Page.md', webkitRelativePath: 'Vault/Page.md', lastModified: 1000, text: async () => '![Pic](.images/pic.png)' };
  const imgFile = { name: 'pic.png', type: 'image/png', webkitRelativePath: 'Vault/.images/pic.png', lastModified: 1000, arrayBuffer: async () => PNG_BYTES.buffer.slice(PNG_BYTES.byteOffset, PNG_BYTES.byteOffset + PNG_BYTES.byteLength) };
  const imported = await cloud.importMarkdownFiles([mdFile, imgFile]);
  assert.equal(imported.notes.length, 1);
  assert.equal(imported.images?.length, 1);
  assert.equal(imported.images[0].path, 'Vault/.images/pic.png');
  assert.equal(imported.images[0].data, PNG_DATA);

  const makeDir = () => {
    const files = new Map();
    const folders = new Map();
    return {
      files, folders,
      async getDirectoryHandle(name, { create } = {}) {
        if (!folders.has(name)) {
          if (!create) throw new DOMException('Missing', 'NotFoundError');
          folders.set(name, makeDir());
        }
        return folders.get(name);
      },
      async getFileHandle(name, { create } = {}) {
        if (!files.has(name)) {
          if (!create) throw new DOMException('Missing', 'NotFoundError');
          files.set(name, new Uint8Array());
        }
        return {
          getFile: async () => {
            const value = files.get(name);
            const bytes = value instanceof Uint8Array ? value : new TextEncoder().encode(String(value));
            return { size: bytes.byteLength, text: async () => new TextDecoder().decode(bytes), arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
          },
          createWritable: async () => ({ write: async value => { files.set(name, value); }, close: async () => {} }),
        };
      },
    };
  };
  const root = makeDir();
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'showDirectoryPicker');
  Object.defineProperty(globalThis, 'showDirectoryPicker', { configurable: true, writable: true, value: async () => root });
  t.after(() => prev ? Object.defineProperty(globalThis, 'showDirectoryPicker', prev) : delete globalThis.showDirectoryPicker);

  await cloud.exportMarkdownFolder(imported);
  const exportedImg = root.folders.get('Vault')?.folders.get('.images')?.files.get('pic.png');
  assert.deepEqual(exportedImg, PNG_BYTES);
});

test('markdown image rendering allows attached .images photos without untrusted src, flags missing attachments, and keeps remote images blocked', () => {
  assert.equal(typeof markdown.imageMarkup, 'function', 'imageMarkup must exist');
  assert.equal(typeof markdown.hydrateVaultImages, 'function', 'hydrateVaultImages must exist');
  const attachments = [{ path: 'Projects/.images/shot.png', data: PNG_DATA, updatedAt: 1 }];
  const attached = markdown.imageMarkup('.images/shot.png', 'My shot', 'Trip', attachments, { folder: 'Projects' });
  assert.match(attached, /^<img\b/);
  assert.match(attached, /data-vault-image="Projects\/\.images\/shot\.png"/);
  assert.match(attached, /loading="lazy"/);
  assert.match(attached, /decoding="async"/);
  assert.doesNotMatch(attached, /\bsrc=/i, 'raw HTML must not carry src before sanitization/hydration');

  const missing = markdown.imageMarkup('.images/gone.png', 'Missing', '', attachments, { folder: 'Projects' });
  assert.match(missing, /missing-image/);
  assert.doesNotMatch(missing, /<img\b/i);

  const remote = markdown.imageMarkup('https://tracker.example/pixel.png', 'Tracker', '', attachments, { folder: 'Projects' });
  assert.match(remote, /blocked for privacy/);
  assert.doesNotMatch(remote, /<img\b/i);

  let removed = false;
  const validNode = { dataset: { vaultImage: 'Projects/.images/shot.png' }, src: '', remove() { removed = true; } };
  let spoofRemoved = false;
  const spoofNode = { dataset: { vaultImage: 'Projects/.images/unknown.png' }, src: '', remove() { spoofRemoved = true; } };
  markdown.hydrateVaultImages({ querySelectorAll: () => [validNode, spoofNode] }, attachments);
  assert.equal(validNode.src, PNG_DATA);
  assert.equal(removed, false);
  assert.equal(spoofRemoved, true);
});
