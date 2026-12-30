import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANVASES_FOLDER,
  validateCanvasPath,
  isHiddenCanvasPath,
  allocateCanvasPath,
  canvasMarkdownReference,
  resolveCanvasReference,
  embedCanvasChunkInPng,
  extractCanvasChunkFromPng,
  validateCanvases,
} from '../src/canvases.js';

// Minimal valid 1x1 transparent PNG
const TINY_PNG_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);
const TINY_PNG_DATA = `data:image/png;base64,${Buffer.from(TINY_PNG_BYTES).toString('base64')}`;

test('validateCanvasPath accepts .canvases/*.png and rejects .images or non-png files', () => {
  assert.equal(CANVASES_FOLDER, '.canvases');
  assert.equal(validateCanvasPath('.canvases/arch.png'), '.canvases/arch.png');
  assert.equal(validateCanvasPath('Campaign/Elwynn/.canvases/ambush-map.png'), 'Campaign/Elwynn/.canvases/ambush-map.png');
  assert.equal(isHiddenCanvasPath('.canvases/arch.png'), true);
  assert.equal(isHiddenCanvasPath('.images/arch.png'), false);
  assert.throws(() => validateCanvasPath('.images/arch.png'));
  assert.throws(() => validateCanvasPath('.canvases/arch.jpg'));
  assert.throws(() => validateCanvasPath('arch.png'));
  assert.throws(() => validateCanvasPath('.hidden/.canvases/arch.png'));
});

test('allocateCanvasPath creates unique slugged paths inside .canvases/', () => {
  const first = allocateCanvasPath('Campaign', 'Elwynn Ambush Map', []);
  assert.equal(first.path, 'Campaign/.canvases/elwynn-ambush-map.png');
  assert.equal(first.relative, '.canvases/elwynn-ambush-map.png');
  const second = allocateCanvasPath('Campaign', 'Elwynn Ambush Map', [{ id: 'c1', path: first.path }]);
  assert.equal(second.path, 'Campaign/.canvases/elwynn-ambush-map-2.png');
  assert.equal(canvasMarkdownReference(first.relative, 'Elwynn Ambush Map'), '![Elwynn Ambush Map](.canvases/elwynn-ambush-map.png)');
});

test('embedCanvasChunkInPng and extractCanvasChunkFromPng round-trip UTF-8 JSON inside valid PNG bytes', () => {
  const meta = {
    id: 'c-123',
    title: 'Elwynn — Ambush Map',
    version: 1,
    viewport: { panX: 12, panY: 20, zoom: 1 },
    nodes: [{ id: 'n1', type: 'system', x: 40, y: 60, w: 200, h: 100, title: 'Inn', badge: '', color: 'orange', body: '', linkedPageId: '', parentGroupId: '' }],
    edges: [],
  };
  const withChunk = embedCanvasChunkInPng(TINY_PNG_BYTES, meta);
  // Preserves 8-byte PNG signature
  assert.deepEqual([...withChunk.slice(0, 8)], [...TINY_PNG_BYTES.slice(0, 8)]);
  const extracted = extractCanvasChunkFromPng(withChunk);
  assert.deepEqual(extracted, meta);
  assert.equal(extractCanvasChunkFromPng(TINY_PNG_BYTES), null);
});

test('resolveCanvasReference resolves relative and root-relative .canvases/*.png links', () => {
  const canvases = [
    { id: 'c1', title: 'Map', folder: 'Campaign', path: 'Campaign/.canvases/map.png', data: TINY_PNG_DATA, scene: { version: 1, viewport: { panX: 0, panY: 0, zoom: 1 }, nodes: [], edges: [] }, updatedAt: 1 },
    { id: 'c2', title: 'Root', folder: '', path: '.canvases/root.png', data: TINY_PNG_DATA, scene: { version: 1, viewport: { panX: 0, panY: 0, zoom: 1 }, nodes: [], edges: [] }, updatedAt: 1 },
  ];
  assert.equal(resolveCanvasReference('.canvases/map.png', canvases, { folder: 'Campaign' })?.id, 'c1');
  assert.equal(resolveCanvasReference('/.canvases/root.png', canvases, { folder: 'Campaign' })?.id, 'c2');
  assert.equal(resolveCanvasReference('../.canvases/root.png', canvases, { folder: 'Campaign' })?.id, 'c2');
  assert.equal(resolveCanvasReference('.images/photo.png', canvases, { folder: 'Campaign' }), null);
});

test('validateCanvases validates PNG magic bytes, paths, and tombstones', () => {
  const valid = validateCanvases([
    { id: 'c1', title: 'Arch', folder: '', path: '.canvases/arch.png', data: TINY_PNG_DATA, scene: { version: 1, nodes: [], edges: [] }, updatedAt: 5 },
    { id: 'c2', title: 'Gone', folder: '', path: '.canvases/gone.png', data: '', deleted: true, updatedAt: 6 },
  ]);
  assert.equal(valid.length, 2);
  assert.equal(valid[1].deleted, true);
  assert.equal(valid[1].data, '');
  assert.throws(() => validateCanvases([{ id: 'c1', title: 'Bad', folder: '', path: '.canvases/bad.png', data: 'data:image/png;base64,AAAA', updatedAt: 1 }]));
});
