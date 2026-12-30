import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isCanvasMarkdown,
  parseCanvasMarkdown,
  serializeCanvasMarkdown,
  createBlankCanvasData,
  fixedHandleCount,
  resolveEndpoint,
  buildEdgeGeometry,
  rectsOverlap,
  CANVAS_SHAPES,
  SNAP_PORTS,
} from '../src/canvas-model.js';
import { withProperties, readProperties } from '../src/collections.js';
import { buildGraph } from '../src/graph.js';

test('isCanvasMarkdown detects skrih-canvas fenced blocks and ignores plain markdown', () => {
  const blank = serializeCanvasMarkdown(createBlankCanvasData('Architecture'), { title: 'Architecture', notes: [] });
  assert.equal(isCanvasMarkdown(blank), true);
  assert.equal(isCanvasMarkdown('# Normal note\n\nJust text.'), false);
  assert.equal(isCanvasMarkdown('```md\n```skrih-canvas\n{}\n```\n```'), false);
});

test('serializeCanvasMarkdown writes wikilinks for linked pages, preserves properties, and round-trips cleanly', () => {
  const vaultNotes = [
    { id: 'n-spec', title: 'OAuth & SSO Spec', folder: 'Architecture', content: '# OAuth', updatedAt: 1 },
    { id: 'n-sync', title: 'Offline Sync Engine', folder: 'Architecture', content: '# Sync', updatedAt: 1 },
  ];
  const data = {
    version: 1,
    viewport: { panX: 20, panY: 16, zoom: 0.9 },
    nodes: [
      { id: 'g1', type: 'group', x: 40, y: 40, w: 320, h: 240, title: 'Core Domain', badge: 'Domain', color: 'blue', body: '', linkedPageId: '', parentGroupId: '' },
      { id: 'c1', type: 'system', x: 60, y: 80, w: 220, h: 100, title: 'Auth Service', badge: 'Active', color: 'orange', body: 'PKCE', linkedPageId: 'n-spec', parentGroupId: 'g1' },
      { id: 'c2', type: 'shape-cylinder', x: 380, y: 120, w: 180, h: 100, title: 'Sync Store', badge: '', color: 'sage', body: 'IndexedDB', linkedPageId: 'n-sync', parentGroupId: '' },
    ],
    edges: [
      {
        id: 'e1',
        from: { nodeId: 'c1', side: 'right', t: 0.5 },
        to: { nodeId: 'c2', side: 'left', t: 0.5 },
        label: 'Syncs',
        routing: 'curved',
        lineStyle: 'dashed',
        width: 2,
        startHead: 'none',
        endHead: 'arrow',
        color: 'orange',
        waypoints: [{ x: 320, y: 90 }, null],
      },
    ],
  };

  const existingWithProps = withProperties('# Old', { status: 'Doing', start: '2026-05-01', end: '2026-05-10' });
  const md = serializeCanvasMarkdown(data, { title: 'System Map', notes: vaultNotes, existingContent: existingWithProps });

  // Preserves Skrih task properties
  const props = readProperties(md);
  assert.deepEqual({ status: props.status, start: props.start, end: props.end }, { status: 'Doing', start: '2026-05-01', end: '2026-05-10' });
  // Emits standard wikilinks so Skrih's graph & backlinks automatically connect the canvas to linked notes
  assert.match(md, /\[\[Architecture\/OAuth & SSO Spec\|OAuth & SSO Spec\]\]/);
  assert.match(md, /\[\[Architecture\/Offline Sync Engine\|Offline Sync Engine\]\]/);
  const graph = buildGraph([
    ...vaultNotes,
    { id: 'canvas-1', title: 'System Map', folder: '', content: md, updatedAt: 2 },
  ]);
  const outgoing = graph.edges.filter(e => e.source === 'canvas-1').map(e => e.target).sort();
  assert.deepEqual(outgoing, ['n-spec', 'n-sync']);

  // Round-trip parse
  const parsed = parseCanvasMarkdown(md);
  assert.equal(parsed.error, null);
  assert.equal(parsed.data.nodes.length, 3);
  assert.equal(parsed.data.nodes[1].parentGroupId, 'g1');
  assert.equal(parsed.data.nodes[1].linkedPageId, 'n-spec');
  assert.equal(parsed.data.edges.length, 1);
  assert.deepEqual(parsed.data.edges[0].waypoints, [{ x: 320, y: 90 }, null]);
});

test('parseCanvasMarkdown reports malformed JSON without throwing', () => {
  const broken = '# Broken\n\n```skrih-canvas\n{ bad json\n```';
  const parsed = parseCanvasMarkdown(broken);
  assert.ok(parsed.error);
  assert.deepEqual(parsed.data.nodes, []);
  assert.deepEqual(parsed.data.edges, []);
});

test('fixedHandleCount scales cleanly with arrow chord length', () => {
  assert.equal(fixedHandleCount(80), 1);
  assert.equal(fixedHandleCount(149), 1);
  assert.equal(fixedHandleCount(150), 2);
  assert.equal(fixedHandleCount(339), 2);
  assert.equal(fixedHandleCount(340), 3);
  assert.equal(fixedHandleCount(539), 3);
  assert.equal(fixedHandleCount(540), 4);
  assert.equal(fixedHandleCount(900), 4);
});

test('resolveEndpoint handles snapped ports, Shift-free fractional points, and floating points', () => {
  const byId = new Map([['n1', { id: 'n1', x: 100, y: 200, w: 200, h: 100 }]]);
  assert.deepEqual(resolveEndpoint({ nodeId: 'n1', side: 'right', t: 0.5 }, byId), { x: 300, y: 250, side: 'right' });
  assert.deepEqual(resolveEndpoint({ nodeId: 'n1', side: 'top', rx: 0.25, ry: 0.1 }, byId), { x: 150, y: 210, side: 'top' });
  assert.deepEqual(resolveEndpoint({ x: 42, y: 84 }, byId), { x: 42, y: 84, side: 'free' });
});

test('buildEdgeGeometry keeps fixed handle count and prevents backward hook on curved free endpoints', () => {
  const a = { x: 100, y: 300, side: 'top' };
  const b = { x: 320, y: 180, side: 'free' };
  const edge = { routing: 'curved', label: 'Flow', waypoints: [] };
  const geom = buildEdgeGeometry(a, b, edge);

  // Medium arrow (~250px) -> fixed 2 handles
  assert.equal(geom.handles.length, 2);
  // Extract c2 from cubic Bezier "M ax ay C c1x c1y, c2x c2y, bx by": c2x must be < bx (pulls back toward a, no backward hook!)
  const match = /C\s+([-\d.]+)\s+([-\d.]+),\s+([-\d.]+)\s+([-\d.]+),\s+([-\d.]+)\s+([-\d.]+)/.exec(geom.d);
  assert.ok(match, 'curved path must be cubic Bezier');
  const c2x = Number(match[3]);
  assert.ok(c2x < b.x, `expected c2x (${c2x}) < b.x (${b.x}) to prevent backward hook`);

  // Moving 1 of the 2 fixed handles must NOT spawn extra handles
  const bent = buildEdgeGeometry(a, b, { ...edge, waypoints: [{ x: 140, y: 160 }, null] });
  assert.equal(bent.handles.length, 2);
  assert.equal(bent.handles[0].active, true);
  assert.equal(bent.handles[1].active, false);

  // Straight and orthogonal routing both produce valid SVG paths and fixed handle counts
  const straight = buildEdgeGeometry(a, b, { routing: 'straight', waypoints: [] });
  assert.match(straight.d, /^M /);
  assert.equal(straight.handles.length, 2);

  const ortho = buildEdgeGeometry(a, b, { routing: 'orthogonal', waypoints: [] });
  assert.match(ortho.d, /^M /);
  assert.equal(ortho.handles.length, 2);
});

test('catalog constants expose 20 Draw.io shapes, 16 snap ports (including top/bottom center), and overlap detection', () => {
  assert.equal(CANVAS_SHAPES.length, 20);
  assert.equal(SNAP_PORTS.length, 16);
  assert.ok(SNAP_PORTS.some(p => p.side === 'top' && p.t === 0.5));
  assert.ok(SNAP_PORTS.some(p => p.side === 'bottom' && p.t === 0.5));
  assert.equal(rectsOverlap({ x: 0, y: 0, w: 100, h: 100 }, { x: 80, y: 80, w: 50, h: 50 }), true);
  assert.equal(rectsOverlap({ x: 0, y: 0, w: 100, h: 100 }, { x: 120, y: 0, w: 50, h: 50 }), false);
});
