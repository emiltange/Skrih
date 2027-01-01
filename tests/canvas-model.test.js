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
  CANVAS_SHAPE_LIBRARIES,
  SNAP_PORTS,
  autoLayoutNodes,
  shouldApplyExternalCanvasUpdate,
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

test('CANVAS_SHAPE_LIBRARIES exposes General, Misc, and Advanced draw.io libraries with unique IDs', () => {
  assert.deepEqual(CANVAS_SHAPE_LIBRARIES.map(l => l.id), ['general', 'misc', 'advanced']);
  const seen = new Set();
  for (const lib of CANVAS_SHAPE_LIBRARIES) {
    assert.ok(lib.items.length >= 10, `${lib.id} should contain draw.io shapes`);
    for (const item of lib.items) {
      assert.ok(!seen.has(item.id), `duplicate library shape id: ${item.id}`);
      seen.add(item.id);
      assert.ok(item.label && item.svg, `shape ${item.id} must have label and svg`);
    }
  }
});

test('sanitizeNode preserves fill, stroke, shadow, zIndex, table, and freehand points cleanly', () => {
  const data = {
    version: 1,
    viewport: { panX: 0, panY: 0, zoom: 1 },
    nodes: [
      {
        id: 't1', type: 'shape-table-header', x: 40, y: 40, w: 280, h: 120, title: 'Table', badge: '', color: 'blue', body: '', linkedPageId: '', parentGroupId: '',
        fill: '#ffffff', stroke: 'none', shadow: true, zIndex: 4,
        table: { rows: 2, cols: 2, headerRow: true, cells: [['A', 'B'], ['1', '2']] },
      },
      {
        id: 'f1', type: 'shape-freehand', x: 100, y: 100, w: 80, h: 40, title: 'Sketch', badge: '', color: 'orange', body: '', linkedPageId: '', parentGroupId: '',
        fill: 'none', strokeWidth: 2.5, points: [[0, 0.2], [0.5, 0.8], [1, 0.1]],
      },
    ],
    edges: [],
  };
  const md = serializeCanvasMarkdown(data, { title: 'DrawIO Test', notes: [] });
  const parsed = parseCanvasMarkdown(md);
  assert.equal(parsed.error, null);
  const [tbl, free] = parsed.data.nodes;
  assert.equal(tbl.fill, '#ffffff');
  assert.equal(tbl.stroke, 'none');
  assert.equal(tbl.shadow, true);
  assert.equal(tbl.zIndex, 4);
  assert.deepEqual(tbl.table, { rows: 2, cols: 2, headerRow: true, cells: [['A', 'B'], ['1', '2']] });
  assert.equal(free.fill, 'none');
  assert.equal(free.strokeWidth, 2.5);
  assert.deepEqual(free.points, [[0, 0.2], [0.5, 0.8], [1, 0.1]]);
});

test('autoLayoutNodes arranges nodes cleanly in horizontal, vertical, and grid modes even with cycles', () => {
  const nodes = [
    { id: 'a', type: 'system', x: 300, y: 300, w: 180, h: 80 },
    { id: 'b', type: 'system', x: 300, y: 300, w: 180, h: 80 },
    { id: 'c', type: 'system', x: 300, y: 300, w: 180, h: 80 },
  ];
  const edges = [
    { from: { nodeId: 'a' }, to: { nodeId: 'b' } },
    { from: { nodeId: 'b' }, to: { nodeId: 'c' } },
    { from: { nodeId: 'c' }, to: { nodeId: 'a' } },
  ];
  for (const mode of ['horizontal', 'vertical', 'grid']) {
    const out = autoLayoutNodes(nodes, edges, mode);
    assert.equal(out.length, 3);
    for (const c of out) {
      assert.equal(c.x % 20, 0);
      assert.equal(c.y % 20, 0);
    }
    const boxes = out.map(c => ({ x: c.x, y: c.y, w: 180, h: 80 }));
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        assert.equal(rectsOverlap(boxes[i], boxes[j]), false, `${mode} nodes ${i} and ${j} must not overlap`);
      }
    }
  }
});

test('shouldApplyExternalCanvasUpdate prevents stale updates and self-echoes from snapping moved boxes back', () => {
  const sigInitial = '{"nodes":[{"id":"n1","x":100,"y":100}],"edges":[]}';
  const sigDrag1 = '{"nodes":[{"id":"n1","x":240,"y":160}],"edges":[]}';
  const sigDrag2 = '{"nodes":[{"id":"n1","x":360,"y":220}],"edges":[]}';
  const sigRemote = '{"nodes":[{"id":"n1","x":500,"y":300}],"edges":[]}';
  const emitted = new Set([sigDrag1]);

  // Self-echo for drag 1 advances lastAppliedAt without re-rendering
  const echo = shouldApplyExternalCanvasUpdate({
    incomingUpdatedAt: 2000,
    lastAppliedAt: 1000,
    incomingSig: sigDrag1,
    recentEmittedSigs: emitted,
  });
  assert.deepEqual(echo, { apply: false, nextAppliedAt: 2000, isEcho: true });

  // Stale update while drag 2 is pending save never reverts the box
  const pending = shouldApplyExternalCanvasUpdate({
    hasPendingLocalSave: true,
    incomingUpdatedAt: 2500,
    lastAppliedAt: echo.nextAppliedAt,
    incomingSig: sigInitial,
    recentEmittedSigs: emitted,
  });
  assert.deepEqual(pending, { apply: false, nextAppliedAt: 2000, isEcho: false });

  // Stale renderChrome update with same updatedAt after drag 2 never reverts even when idle
  emitted.add(sigDrag2);
  const sameTs = shouldApplyExternalCanvasUpdate({
    incomingUpdatedAt: 2000,
    lastAppliedAt: echo.nextAppliedAt,
    incomingSig: sigInitial,
    recentEmittedSigs: emitted,
  });
  assert.deepEqual(sameTs, { apply: false, nextAppliedAt: 2000, isEcho: false });

  // Older timestamp while idle is ignored
  const older = shouldApplyExternalCanvasUpdate({
    incomingUpdatedAt: 1500,
    lastAppliedAt: 2000,
    incomingSig: sigInitial,
    recentEmittedSigs: emitted,
  });
  assert.deepEqual(older, { apply: false, nextAppliedAt: 2000, isEcho: false });

  // Newer genuine external update (e.g., cloud sync) while idle IS applied
  const remote = shouldApplyExternalCanvasUpdate({
    incomingUpdatedAt: 3000,
    lastAppliedAt: 2000,
    incomingSig: sigRemote,
    recentEmittedSigs: emitted,
  });
  assert.deepEqual(remote, { apply: true, nextAppliedAt: 3000, isEcho: false });
});
