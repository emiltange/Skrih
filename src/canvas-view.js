import { escapeHtml } from './markdown-model.js';
import {
  CANVAS_COLORS,
  EDGE_COLORS,
  CANVAS_SHAPES,
  CANVAS_SHAPE_LIBRARIES,
  SNAP_PORTS,
  buildEdgeGeometry,
  resolveEndpoint,
  rectsOverlap,
  autoLayoutNodes,
  shouldApplyExternalCanvasUpdate,
} from './canvas-model.js';

const h = escapeHtml;
const DWELL_MS = 1200;
const SCRATCHPAD_KEY = 'skrih-canvas-scratchpad-v1';

const LIB_ITEMS_BY_ID = (() => {
  const map = new Map();
  for (const lib of CANVAS_SHAPE_LIBRARIES) {
    for (const item of lib.items) map.set(item.id, item);
  }
  for (const s of CANVAS_SHAPES) {
    if (!map.has(s.id)) map.set(s.id, s);
  }
  return map;
})();

function readScratchpad() {
  try {
    const raw = localStorage.getItem(SCRATCHPAD_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 24) : [];
  } catch { return []; }
}

function writeScratchpad(items) {
  try { localStorage.setItem(SCRATCHPAD_KEY, JSON.stringify((items || []).slice(0, 24))); }
  catch { /* ignore storage quota errors */ }
}

function freehandPathD(points) {
  if (!Array.isArray(points) || points.length < 2) return '';
  const px = pt => Number((pt[0] * 100).toFixed(2));
  const py = pt => Number((pt[1] * 100).toFixed(2));
  let d = `M ${px(points[0])} ${py(points[0])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const mx = ((px(points[i]) + px(points[i + 1])) / 2).toFixed(2);
    const my = ((py(points[i]) + py(points[i + 1])) / 2).toFixed(2);
    d += ` Q ${px(points[i])} ${py(points[i])} ${mx} ${my}`;
  }
  const last = points[points.length - 1];
  d += ` L ${px(last)} ${py(last)}`;
  return d;
}

function shapeBackgroundSvg(type, fill, stroke, node = null) {
  const sw = node?.strokeWidth || 1.6;
  const effFill = fill === 'none' ? 'none' : fill;
  const effStroke = stroke === 'none' ? 'none' : stroke;
  const s = `stroke="${effStroke}" stroke-width="${sw}" fill="${effFill}" vector-effect="non-scaling-stroke"`;
  const ln = `stroke="${effStroke}" stroke-width="${sw}" fill="none" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"`;
  const wrap = inner => `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none">${inner}</svg>`;

  switch (type) {
    case 'shape-text':
    case 'shape-heading':
    case 'shape-bullets':
    case 'shape-numbered':
      return '';
    case 'shape-freehand':
      return wrap(`<path d="${freehandPathD(node?.points)}" stroke="${effStroke === 'none' ? 'var(--ink)' : effStroke}" stroke-width="${node?.strokeWidth || 2.5}" fill="none" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`);
    case 'shape-rect':
    case 'shape-square':
      return wrap(`<rect x="1" y="1" width="98" height="98" ${s}/>`);
    case 'shape-rounded':
      return wrap(`<rect x="1" y="1" width="98" height="98" rx="14" ${s}/>`);
    case 'shape-double-rect':
      return wrap(`<rect x="1" y="1" width="98" height="98" ${s}/><rect x="7" y="7" width="86" height="86" ${ln}/>`);
    case 'shape-double-rounded':
      return wrap(`<rect x="1" y="1" width="98" height="98" rx="14" ${s}/><rect x="7" y="7" width="86" height="86" rx="10" ${ln}/>`);
    case 'shape-ellipse':
    case 'shape-circle':
      return wrap(`<ellipse cx="50" cy="50" rx="49" ry="49" ${s}/>`);
    case 'shape-double-ellipse':
    case 'shape-double-circle':
      return wrap(`<ellipse cx="50" cy="50" rx="49" ry="49" ${s}/><ellipse cx="50" cy="50" rx="41" ry="41" ${ln}/>`);
    case 'shape-diamond':
    case 'shape-iso-diamond':
      return wrap(`<polygon points="50,2 98,50 50,98 2,50" ${s}/>`);
    case 'shape-para':
      return wrap(`<polygon points="16,2 98,2 84,98 2,98" ${s}/>`);
    case 'shape-trapezoid':
      return wrap(`<polygon points="18,2 82,2 98,98 2,98" ${s}/>`);
    case 'shape-hexagon':
      return wrap(`<polygon points="22,2 78,2 98,50 78,98 22,98 2,50" ${s}/>`);
    case 'shape-pentagon':
      return wrap(`<polygon points="2,2 98,2 98,68 50,98 2,68" ${s}/>`);
    case 'shape-card-cut':
      return wrap(`<polygon points="20,2 98,2 98,98 2,98 2,20" ${s}/>`);
    case 'shape-chevron':
      return wrap(`<polygon points="2,2 78,2 98,50 78,98 2,98 22,50" ${s}/>`);
    case 'shape-delay':
      return wrap(`<path d="M2,2 H64 A34,48 0 0 1 64,98 H2 Z" ${s}/>`);
    case 'shape-stored-data':
      return wrap(`<path d="M16,2 H96 Q78,50 96,98 H16 Q-2,50 16,2 Z" ${s}/>`);
    case 'shape-subprocess':
      return wrap(`<rect x="1" y="1" width="98" height="98" ${s}/><line x1="13" y1="1" x2="13" y2="99" ${ln}/><line x1="87" y1="1" x2="87" y2="99" ${ln}/>`);
    case 'shape-triangle':
      return wrap(`<polygon points="3,3 97,50 3,97" ${s}/>`);
    case 'shape-document':
      return wrap(`<path d="M2,2 H98 V82 Q74,66 50,82 T2,82 Z" ${s}/>`);
    case 'shape-note':
      return wrap(`<path d="M2,2 H78 L98,22 V98 H2 Z" ${s}/><polyline points="78,2 78,22 98,22" ${ln}/>`);
    case 'shape-wave':
      return wrap(`<path d="M2,16 Q26,2 50,16 T98,16 V84 Q74,98 50,84 T2,84 Z" ${s}/>`);
    case 'shape-cloud':
      return wrap(`<path d="M24,84 H76 A18,22 0 0 0 80,42 A26,28 0 0 0 30,30 A20,22 0 0 0 24,84 Z" ${s}/>`);
    case 'shape-cylinder':
      return wrap(`<path d="M3,18 V82 A47,15 0 0 0 97,82 V18 Z" ${s}/><ellipse cx="50" cy="18" rx="47" ry="15" ${s}/>`);
    case 'shape-cube':
      return wrap(`<polygon points="2,22 22,2 98,2 98,78 78,98 2,98" ${s}/><polyline points="2,22 78,22 98,2" ${ln}/><line x1="78" y1="22" x2="78" y2="98" ${ln}/>`);
    case 'shape-window':
      return wrap(`<rect x="1" y="1" width="98" height="98" rx="6" ${s}/><line x1="1" y1="22" x2="99" y2="22" ${ln}/>`);
    case 'shape-list':
      return wrap(`<rect x="1" y="1" width="98" height="98" rx="6" ${s}/><line x1="1" y1="26" x2="99" y2="26" ${ln}/><line x1="1" y1="51" x2="99" y2="51" ${ln}/><line x1="1" y1="75" x2="99" y2="75" ${ln}/>`);
    case 'shape-swimlane-h':
      return wrap(`<rect x="1" y="1" width="98" height="98" ${s}/><line x1="1" y1="34" x2="99" y2="34" ${ln}/><line x1="1" y1="67" x2="99" y2="67" ${ln}/>`);
    case 'shape-swimlane-v':
      return wrap(`<rect x="1" y="1" width="98" height="98" ${s}/><line x1="34" y1="1" x2="34" y2="99" ${ln}/><line x1="67" y1="1" x2="67" y2="99" ${ln}/>`);
    case 'shape-stack':
      return wrap(`<rect x="12" y="12" width="86" height="86" rx="6" ${s}/><rect x="2" y="2" width="86" height="86" rx="6" ${s}/>`);
    case 'shape-striped':
      return wrap(`<rect x="1" y="1" width="98" height="98" rx="6" ${s}/><g stroke="${effStroke}" stroke-width="1" opacity="0.28" vector-effect="non-scaling-stroke"><line x1="18" y1="99" x2="55" y2="1"/><line x1="40" y1="99" x2="77" y2="1"/><line x1="62" y1="99" x2="99" y2="1"/><line x1="1" y1="86" x2="33" y2="1"/></g>`);
    case 'shape-callout':
      return wrap(`<path d="M2,2 H98 V74 H58 L46,97 L40,74 H2 Z" ${s}/>`);
    case 'shape-callout-left':
      return wrap(`<path d="M2,2 H98 V74 H34 L16,97 V74 H2 Z" ${s}/>`);
    case 'shape-actor':
      return wrap(`<circle cx="50" cy="18" r="13" ${s}/><line x1="50" y1="31" x2="50" y2="64" ${ln}/><line x1="18" y1="44" x2="82" y2="44" ${ln}/><line x1="50" y1="64" x2="24" y2="96" ${ln}/><line x1="50" y1="64" x2="76" y2="96" ${ln}/>`);
    case 'shape-user':
      return wrap(`<circle cx="50" cy="24" r="18" ${s}/><path d="M12,96 C12,56 88,56 88,96 Z" ${s}/>`);
    case 'shape-gear':
      return wrap(`<circle cx="50" cy="50" r="34" ${s}/><circle cx="50" cy="50" r="16" fill="var(--card)" stroke="${effStroke}" stroke-width="${sw}" vector-effect="non-scaling-stroke"/><g stroke="${effStroke}" stroke-width="${sw * 2.2}" stroke-linecap="round" vector-effect="non-scaling-stroke"><line x1="50" y1="6" x2="50" y2="16"/><line x1="50" y1="84" x2="50" y2="94"/><line x1="6" y1="50" x2="16" y2="50"/><line x1="84" y1="50" x2="94" y2="50"/></g>`);
    case 'shape-bolt':
      return wrap(`<polygon points="56,2 14,54 46,54 40,98 86,44 54,44" ${s}/>`);
    case 'shape-brace-left':
      return wrap(`<path d="M84,4 C56,4 56,22 56,36 C56,44 46,50 20,50 C46,50 56,56 56,64 C56,78 56,96 84,96" ${ln}/>`);
    case 'shape-brace-right':
      return wrap(`<path d="M16,4 C44,4 44,22 44,36 C44,44 54,50 80,50 C54,50 44,56 44,64 C44,78 44,96 16,96" ${ln}/>`);
    case 'shape-hline':
      return wrap(`<line x1="0" y1="50" x2="100" y2="50" ${ln}/>`);
    case 'shape-vline':
      return wrap(`<line x1="50" y1="0" x2="50" y2="100" ${ln}/>`);
    case 'shape-loop-arrow':
      return wrap(`<path d="M82,36 A36,36 0 1 0 84,66" ${ln}/><polyline points="82,14 82,36 60,36" ${ln}/>`);
    case 'shape-zigzag':
      return wrap(`<polyline points="2,50 14,16 26,84 38,16 50,84 62,16 74,84 86,16 98,50" ${ln}/>`);
    case 'shape-plus':
      return wrap(`<polygon points="35,2 65,2 65,35 98,35 98,65 65,65 65,98 35,98 35,65 2,65 2,35 35,35" ${s}/>`);
    case 'shape-l-shape':
      return wrap(`<polygon points="2,2 34,2 34,68 98,68 98,98 2,98" ${s}/>`);
    case 'shape-t-shape':
      return wrap(`<polygon points="2,2 98,2 98,34 66,34 66,98 34,98 34,34 2,34" ${s}/>`);
    case 'shape-sum':
      return wrap(`<ellipse cx="50" cy="50" rx="48" ry="48" ${s}/><line x1="50" y1="2" x2="50" y2="98" ${ln}/><line x1="2" y1="50" x2="98" y2="50" ${ln}/>`);
    case 'shape-or':
      return wrap(`<ellipse cx="50" cy="50" rx="48" ry="48" ${s}/><line x1="16" y1="16" x2="84" y2="84" ${ln}/><line x1="84" y1="16" x2="16" y2="84" ${ln}/>`);
    case 'shape-hourglass':
      return wrap(`<polygon points="2,2 98,2 2,98 98,98" ${s}/>`);
    case 'shape-star':
      return wrap(`<polygon points="50,2 62,36 98,38 70,60 80,96 50,76 20,96 30,60 2,38 38,36" ${s}/>`);
    case 'shape-arrow-both':
      return wrap(`<polygon points="2,50 24,14 24,33 76,33 76,14 98,50 76,86 76,67 24,67 24,86" ${s}/>`);
    case 'shape-arrow-r':
      return wrap(`<polygon points="2,30 62,30 62,8 98,50 62,92 62,70 2,70" ${s}/>`);
    case 'shape-arrow-l':
      return wrap(`<polygon points="98,30 38,30 38,8 2,50 38,92 38,70 98,70" ${s}/>`);
    case 'shape-arrow-u':
      return wrap(`<polygon points="30,98 30,38 8,38 50,2 92,38 70,38 70,98" ${s}/>`);
    case 'shape-arrow-d':
      return wrap(`<polygon points="30,2 70,2 70,62 92,62 50,98 8,62 30,62" ${s}/>`);
    case 'shape-arrow-v':
      return wrap(`<polygon points="50,2 86,24 67,24 67,76 86,76 50,98 14,76 33,76 33,24 14,24" ${s}/>`);
    default: return '';
  }
}

function isSvgShape(type) {
  return typeof type === 'string' && type.startsWith('shape-');
}

function edgeColorValue(colorId) {
  return (EDGE_COLORS.find(c => c.id === colorId) || EDGE_COLORS[0]).value;
}

export function mountCanvasEditor(container, initialOptions) {
  let opts = { ...initialOptions };
  let destroyed = false;
  let saveTimer = null;
  let toastTimer = null;

  const state = {
    nodes: structuredClone(opts.data?.nodes || []),
    edges: structuredClone(opts.data?.edges || []),
    panX: opts.data?.viewport?.panX ?? 24,
    panY: opts.data?.viewport?.panY ?? 24,
    zoom: opts.data?.viewport?.zoom ?? 1,
    snap: true,
    shiftDown: false,
    vaultQuery: '',
    shapeQuery: '',
    selectedNode: null,
    selectedEdge: null,
    leftWidth: 244,
    rightWidth: 256,
    leftCollapsed: false,
    rightCollapsed: false,
    drawMode: false,
    defaultRouting: 'orthogonal',
    defaultEdgeStyle: { lineStyle: 'solid', startHead: 'none', endHead: 'arrow' },
    defaultStroke: 'orange',
    scratchpad: readScratchpad(),
  };

  let dwell = { timer: null, ready: false, groupId: null, cardIds: [] };
  const undoStack = [];
  const redoStack = [];
  let isInteracting = false;
  const cleanups = [];

  function snapshotScene() {
    return JSON.stringify({ nodes: state.nodes, edges: state.edges });
  }
  function pushHistory() {
    if (opts.readOnly) return;
    const snap = snapshotScene();
    if (undoStack[undoStack.length - 1] === snap) return;
    undoStack.push(snap);
    if (undoStack.length > 60) undoStack.shift();
    redoStack.length = 0;
  }
  function undo() {
    if (opts.readOnly || !undoStack.length) return;
    redoStack.push(snapshotScene());
    const prev = JSON.parse(undoStack.pop());
    state.nodes = prev.nodes;
    state.edges = prev.edges;
    state.selectedNode = null;
    state.selectedEdge = null;
    render();
    emitChange();
    showToast('Undid last canvas edit');
  }
  function redo() {
    if (opts.readOnly || !redoStack.length) return;
    undoStack.push(snapshotScene());
    const next = JSON.parse(redoStack.pop());
    state.nodes = next.nodes;
    state.edges = next.edges;
    state.selectedNode = null;
    state.selectedEdge = null;
    render();
    emitChange();
    showToast('Redid canvas edit');
  }
  const listen = (target, type, handler, options) => {
    target.addEventListener(type, handler, options);
    cleanups.push(() => target.removeEventListener(type, handler, options));
  };

  const q = (sel, root = container) => root.querySelector(sel);
  const isDark = () => document.documentElement.dataset.theme === 'dark';
  const snapVal = v => (state.snap ? Math.round(v / 20) * 20 : Math.round(v));
  const nextId = prefix => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

  function nodeColorStyle(colorKey) {
    const c = CANVAS_COLORS[colorKey] || CANVAS_COLORS.neutral;
    const dark = isDark();
    return {
      bg: dark ? (c.darkBg || 'var(--card)') : c.bg,
      border: c.border,
      badgeBg: dark ? `color-mix(in srgb, ${c.border} 22%, var(--card))` : c.badgeBg,
      badgeText: dark ? 'var(--ink)' : c.badgeText,
    };
  }

  function resolveNodeStyle(node) {
    const base = nodeColorStyle(node.color);
    const dark = isDark();
    let bg = base.bg;
    let fillNone = false;
    if (node.fill === 'none') { bg = 'none'; fillNone = true; }
    else if (node.fill && CANVAS_COLORS[node.fill]) bg = dark ? (CANVAS_COLORS[node.fill].darkBg || 'var(--card)') : CANVAS_COLORS[node.fill].bg;
    else if (node.fill) bg = node.fill;

    let border = base.border;
    let strokeNone = false;
    if (node.stroke === 'none') { border = 'none'; strokeNone = true; }
    else if (node.stroke && CANVAS_COLORS[node.stroke]) border = CANVAS_COLORS[node.stroke].border;
    else if (node.stroke) border = node.stroke;

    return { ...base, bg, border, fillNone, strokeNone };
  }

  let pendingPayload = null;
  let lastAppliedAt = Number(opts.updatedAt) || 0;
  const recentEmittedSigs = new Set();
  const recentEmittedQueue = [];

  function recordEmittedSig(sig) {
    if (!sig) return;
    recentEmittedSigs.add(sig);
    recentEmittedQueue.push(sig);
    while (recentEmittedQueue.length > 24) {
      const oldest = recentEmittedQueue.shift();
      if (!recentEmittedQueue.includes(oldest)) recentEmittedSigs.delete(oldest);
    }
  }

  function flushPendingChange() {
    if (opts.readOnly || saveTimer == null || !pendingPayload) return;
    clearTimeout(saveTimer);
    saveTimer = null;
    const toSend = pendingPayload;
    pendingPayload = null;
    opts.onChange?.(toSend);
  }

  function emitChange(immediate = false) {
    if (opts.readOnly || destroyed) return;
    const payload = {
      version: 1,
      viewport: { panX: Math.round(state.panX), panY: Math.round(state.panY), zoom: Number(state.zoom.toFixed(2)) },
      nodes: structuredClone(state.nodes),
      edges: structuredClone(state.edges),
    };
    const sig = JSON.stringify({ nodes: payload.nodes, edges: payload.edges });
    lastEmittedScene = sig;
    recordEmittedSig(sig);
    clearTimeout(saveTimer);
    saveTimer = null;
    if (immediate) {
      pendingPayload = null;
      opts.onChange?.(payload);
    } else {
      pendingPayload = payload;
      saveTimer = setTimeout(() => {
        saveTimer = null;
        const toSend = pendingPayload;
        pendingPayload = null;
        if (!destroyed && toSend) opts.onChange?.(toSend);
      }, 220);
    }
  }

  function showToast(msg) {
    const el = q('[data-canvas-toast]');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (el.isConnected) el.hidden = true; }, 3500);
  }

  // Render static studio shell once
  if (opts.error) {
    container.innerHTML = `<div class="fb-state" style="padding: 32px; max-width: 520px; margin: 24px auto;">
      <p class="fb-error" role="alert">${h(opts.error)}</p>
      <p class="fb-body">Your Markdown source is untouched. Switch to Markdown mode to inspect or repair the <code>skrih-canvas</code> block.</p>
      <button type="button" class="fb-btn fb-btn--secondary" data-canvas-open-md>Open Markdown</button>
    </div>`;
    q('[data-canvas-open-md]')?.addEventListener('click', () => opts.onOpenMarkdown?.());
    return {
      update(next) { opts = { ...opts, ...next }; },
      destroy() { destroyed = true; container.innerHTML = ''; },
    };
  }

  container.innerHTML = `
    <div class="canvas-studio" data-canvas-studio>
      <aside class="canvas-pane" data-canvas-left style="width: ${state.leftWidth}px;" aria-label="Canvas elements">
        <div class="canvas-pane-head">
          <span class="canvas-pane-title">Elements</span>
          <button type="button" class="canvas-pane-min" data-canvas-min-left title="Minimize left sidebar">«</button>
        </div>
        <input type="search" class="canvas-vault-search" data-canvas-shape-search placeholder="Search shapes…" aria-label="Search shapes" />

        <details class="canvas-lib-section" open>
          <summary class="canvas-lib-summary">
            <span>Scratchpad</span>
            <button type="button" class="canvas-lib-pin-btn" data-canvas-pin-selected title="Pin selected node to Scratchpad">+ Pin</button>
          </summary>
          <div class="canvas-scratchpad-drop" data-canvas-scratchpad-drop>
            <span class="canvas-scratchpad-hint">Drag elements here</span>
          </div>
        </details>

        <details class="canvas-lib-section" open>
          <summary class="canvas-lib-summary"><span>Cards</span></summary>
          <div class="canvas-palette-grid" data-canvas-palette>
            <button type="button" draggable="true" data-add="system" class="canvas-palette-item"><strong>System card</strong><small>LeanIX fact box</small></button>
            <button type="button" draggable="true" data-add="group" class="canvas-palette-item"><strong>Domain zone</strong><small>Hold to attach</small></button>
            <button type="button" draggable="true" data-add="sticky" class="canvas-palette-item"><strong>Sticky note</strong><small>Quick idea</small></button>
            <button type="button" draggable="true" data-add="process" class="canvas-palette-item"><strong>Process box</strong><small>Flow step</small></button>
            <button type="button" draggable="true" data-add="free-arrow" class="canvas-palette-item"><strong>Arrow / Line</strong><small>Draggable</small></button>
          </div>
        </details>

        <div class="canvas-libraries-host" data-canvas-libraries></div>

        <button type="button" class="canvas-more-shapes-btn" data-canvas-more-shapes>
          <span>Quick shapes</span>
          <span>20 ▸</span>
        </button>

        <details class="canvas-lib-section canvas-vault-section" open>
          <summary class="canvas-lib-summary">
            <span>Vault Pages</span>
            <span class="context-mode-badge" data-canvas-vault-count>0</span>
          </summary>
          <input type="search" class="canvas-vault-search" data-canvas-vault-search placeholder="Search pages, folders, #tags…" aria-label="Search vault pages" />
          <div class="canvas-vault-list" data-canvas-vault-list></div>
        </details>
      </aside>
      <div class="canvas-resizer" data-canvas-resizer-left title="Drag to resize left panel"></div>

      <div class="canvas-board-wrap">
        <div class="canvas-topbar" data-canvas-topbar role="toolbar" aria-label="Canvas tools">
          <button type="button" class="canvas-tool-btn" data-canvas-toggle-left title="Toggle left panel">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/></svg>
          </button>
          <span class="canvas-tool-sep"></span>
          <button type="button" class="canvas-tool-btn canvas-tool-btn--zoom" data-canvas-zoom-menu-btn title="Zoom presets">
            <span data-canvas-zoom-readout>100%</span>
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <button type="button" class="canvas-tool-btn" data-canvas-zoom-in title="Zoom in">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.6" y2="16.6"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
          </button>
          <button type="button" class="canvas-tool-btn" data-canvas-zoom-out title="Zoom out">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.6" y2="16.6"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
          </button>
          <span class="canvas-tool-sep"></span>
          <button type="button" class="canvas-tool-btn" data-canvas-undo title="Undo (Ctrl+Z)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>
          </button>
          <button type="button" class="canvas-tool-btn" data-canvas-redo title="Redo (Ctrl+Y)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>
          </button>
          <span class="canvas-tool-sep"></span>
          <button type="button" class="canvas-tool-btn canvas-tool-btn--danger" data-canvas-delete title="Delete selected (Del)" disabled>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6M9 6V4h6v2"/></svg>
          </button>
          <span class="canvas-tool-sep"></span>
          <button type="button" class="canvas-tool-btn" data-canvas-front title="Bring to front" disabled>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="4" width="12" height="12" rx="1.5" fill="currentColor" fill-opacity=".18"/><rect x="4" y="8" width="12" height="12" rx="1.5" stroke-dasharray="2.5 2"/></svg>
          </button>
          <button type="button" class="canvas-tool-btn" data-canvas-back title="Send to back" disabled>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="12" height="12" rx="1.5" fill="currentColor" fill-opacity=".18"/><rect x="8" y="4" width="12" height="12" rx="1.5" stroke-dasharray="2.5 2"/></svg>
          </button>
          <span class="canvas-tool-sep"></span>
          <button type="button" class="canvas-tool-btn canvas-tool-btn--color" data-canvas-fill-btn title="Fill color">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 11l-8-8-8.5 8.5a2.12 2.12 0 0 0 0 3l5 5a2.12 2.12 0 0 0 3 0L19 11z"/><path d="M2 13h15"/><path d="M21 17s-2 2.3-2 3.5a2 2 0 0 0 4 0c0-1.2-2-3.5-2-3.5z" fill="currentColor" stroke="none"/></svg>
            <span class="canvas-tool-swatch-bar" data-canvas-fill-bar style="background:#fbf0e5;"></span>
          </button>
          <button type="button" class="canvas-tool-btn canvas-tool-btn--color" data-canvas-stroke-btn title="Stroke color">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            <span class="canvas-tool-swatch-bar" data-canvas-stroke-bar style="background:#e0812b;"></span>
          </button>
          <button type="button" class="canvas-tool-btn" data-canvas-shadow-btn aria-pressed="false" title="Toggle drop shadow">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="12" height="12" rx="2"/><path d="M8 16v3a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-3" fill="currentColor" fill-opacity=".22"/></svg>
          </button>
          <span class="canvas-tool-sep"></span>
          <button type="button" class="canvas-tool-btn" data-canvas-conn-style-btn title="Connector line & arrowheads">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="20" y2="12"/><polyline points="15 7 20 12 15 17"/></svg>
          </button>
          <button type="button" class="canvas-tool-btn" data-canvas-conn-route-btn title="Connector routing (Straight / Elbow / Curved)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 18 12 18 12 6 20 6"/><polyline points="16 2.5 20 6 16 9.5"/></svg>
          </button>
          <span class="canvas-tool-sep"></span>
          <button type="button" class="canvas-tool-btn" data-canvas-insert-btn title="Quick insert">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </button>
          <button type="button" class="canvas-tool-btn" data-canvas-dock-shapes title="Shapes library">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8.5" cy="8.5" r="5"/><rect x="11" y="11" width="9.5" height="9.5" rx="1.5" fill="var(--card)"/></svg>
          </button>
          <button type="button" class="canvas-tool-btn" data-canvas-table-btn title="Insert table">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="9.5" x2="21" y2="9.5"/><line x1="3" y1="14.5" x2="21" y2="14.5"/><line x1="9" y1="4" x2="9" y2="20"/><line x1="15" y1="4" x2="15" y2="20"/></svg>
          </button>
          <span class="canvas-tool-sep"></span>
          <button type="button" class="canvas-tool-btn" data-canvas-draw-btn aria-pressed="false" title="Freehand sketch tool (Esc to exit)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19c3-1 3-6 7-5s2 5 5 4 4-6 4-6"/><path d="M14 4l6 6-5 5-6-6 5-5z"/></svg>
          </button>
          <button type="button" class="canvas-tool-btn" data-canvas-arrange-btn title="Auto-layout & arrange">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="9" width="6" height="6" rx="1"/><rect x="15" y="4" width="6" height="6" rx="1"/><rect x="15" y="14" width="6" height="6" rx="1"/><path d="M9 12h3V7h3M12 12v5h3"/></svg>
          </button>
          <button type="button" class="canvas-tool-btn canvas-tool-btn--fit" data-canvas-zoom-fit title="Fit board to view">Fit</button>
        </div>

        <div class="canvas-toolbar-popover" data-canvas-tool-popover hidden></div>

        <button type="button" class="canvas-expand-btn canvas-expand-btn--left" data-canvas-expand-left hidden>» Elements</button>
        <button type="button" class="canvas-expand-btn canvas-expand-btn--right" data-canvas-expand-right hidden>Inspector «</button>
        <div class="canvas-status-toast" data-canvas-toast hidden role="status"></div>

        <div class="canvas-shapes-popover" data-canvas-shapes-popover hidden>
          <div class="canvas-pane-head" style="padding-bottom: 4px;">
            <span class="canvas-pane-title">Quick shapes</span>
            <span class="context-mode-badge">Click or drag</span>
          </div>
          <div class="canvas-shapes-grid" data-canvas-shapes-grid></div>
        </div>

        <div class="canvas-viewport" data-canvas-viewport>
          <div class="canvas-world" data-canvas-world>
            <svg class="canvas-edges-layer" data-canvas-edges-svg>
              <defs data-canvas-arrow-defs></defs>
              <g data-canvas-edges-group></g>
              <path data-canvas-draft-edge fill="none" stroke="var(--orange)" stroke-width="2" stroke-dasharray="5 4" hidden></path>
            </svg>
            <div data-canvas-labels-layer></div>
            <div data-canvas-nodes-layer></div>
            <svg class="canvas-edges-layer canvas-handles-layer" data-canvas-handles-svg>
              <g data-canvas-handles-group></g>
            </svg>
          </div>

          <div class="canvas-dock canvas-dock--slim" data-canvas-hint-pill hidden></div>
        </div>
      </div>

      <div class="canvas-resizer" data-canvas-resizer-right title="Drag to resize inspector"></div>
      <aside class="canvas-pane" data-canvas-right style="width: ${state.rightWidth}px;" aria-label="Canvas inspector">
        <div class="canvas-pane-head">
          <span class="canvas-pane-title" data-canvas-insp-kind>Board</span>
          <button type="button" class="canvas-pane-min" data-canvas-min-right title="Minimize right sidebar">»</button>
        </div>
        <div data-canvas-insp-body style="display: flex; flex-direction: column; gap: 10px;"></div>
      </aside>

      <div class="canvas-ctx-menu" data-canvas-ctx-menu role="menu" hidden></div>
    </div>
  `;

  // Inject SVG shape background helper rule once
  if (!document.getElementById('skrih-canvas-shape-svg-style')) {
    const st = document.createElement('style');
    st.id = 'skrih-canvas-shape-svg-style';
    st.textContent = '.canvas-shape-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;}';
    document.head.append(st);
  }

  const viewportEl = q('[data-canvas-viewport]');
  const worldEl = q('[data-canvas-world]');
  const edgesGroup = q('[data-canvas-edges-group]');
  const handlesGroup = q('[data-canvas-handles-group]');
  const labelsLayer = q('[data-canvas-labels-layer]');
  const nodesLayer = q('[data-canvas-nodes-layer]');
  const draftEdge = q('[data-canvas-draft-edge]');
  const ctxMenu = q('[data-canvas-ctx-menu]');
  const shapesPopover = q('[data-canvas-shapes-popover]');
  const toolPopover = q('[data-canvas-tool-popover]');
  const zoomReadoutEl = q('[data-canvas-zoom-readout]');
  const hintPillEl = q('[data-canvas-hint-pill]');
  let activeToolPopoverKey = null;

  const nodeEls = new Map();
  const edgeEls = new Map();
  let lastSpawnedId = null;
  let lastEmittedScene = '';
  let lastThemeKey = '';
  let prevSelectedEdge = state.selectedEdge;
  let liveSyncRaf = null;
  let pendingMovedIds = null;
  let panRaf = null;
  let wheelZoomRaf = null;
  let wheelZoomTarget = null;
  let cameraAnimRaf = null;
  let settleAnimRaf = null;
  let activeSettleFinish = null;

  const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const isStandardMotion = () => document.documentElement.dataset.motion === 'standard';
  const currentThemeKey = () => `${document.documentElement.dataset.theme || ''}:${document.documentElement.dataset.scheme || ''}`;

  function cancelCameraAnim() {
    if (cameraAnimRaf != null) {
      cancelAnimationFrame(cameraAnimRaf);
      cameraAnimRaf = null;
    }
    if (wheelZoomRaf != null) {
      cancelAnimationFrame(wheelZoomRaf);
      wheelZoomRaf = null;
    }
    wheelZoomTarget = null;
    viewportEl.classList.remove('is-animating-camera');
  }

  function cancelSettleAnim(commit = true) {
    if (settleAnimRaf != null) {
      cancelAnimationFrame(settleAnimRaf);
      settleAnimRaf = null;
    }
    const finish = activeSettleFinish;
    activeSettleFinish = null;
    if (commit && finish) finish();
  }

  function vaultNotes() {
    return (opts.notes || []).filter(n => !n.deleted && n.id !== opts.currentNoteId);
  }

  function closeContextMenu() { ctxMenu.hidden = true; }
  function closeShapesPopover() { shapesPopover.hidden = true; }
  function closeToolPopover() { toolPopover.hidden = true; activeToolPopoverKey = null; }

  function openContextMenu(x, y, items) {
    ctxMenu.innerHTML = '';
    for (const item of items) {
      if (item.sep) {
        const hr = document.createElement('hr');
        hr.className = 'canvas-ctx-sep';
        hr.setAttribute('aria-hidden', 'true');
        ctxMenu.append(hr);
      } else if (item.heading) {
        const hd = document.createElement('div');
        hd.className = 'canvas-ctx-heading';
        hd.textContent = item.heading;
        ctxMenu.append(hd);
      } else {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `canvas-ctx-item ${item.danger ? 'is-danger' : ''}`;
        btn.setAttribute('role', 'menuitem');
        btn.innerHTML = `<span>${h(item.label)}</span>${item.hint ? `<small style="color: var(--text-3);">${h(item.hint)}</small>` : ''}`;
        btn.addEventListener('click', () => { closeContextMenu(); item.action(); });
        ctxMenu.append(btn);
      }
    }
    ctxMenu.hidden = false;
    const w = ctxMenu.offsetWidth || 200;
    const ht = ctxMenu.offsetHeight || 220;
    ctxMenu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - w - 8))}px`;
    ctxMenu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - ht - 8))}px`;
  }

  function applySidebarSizes() {
    const left = q('[data-canvas-left]');
    const right = q('[data-canvas-right]');
    const leftRes = q('[data-canvas-resizer-left]');
    const rightRes = q('[data-canvas-resizer-right]');
    left.hidden = state.leftCollapsed;
    leftRes.hidden = state.leftCollapsed;
    q('[data-canvas-expand-left]').hidden = !state.leftCollapsed;
    right.hidden = state.rightCollapsed;
    rightRes.hidden = state.rightCollapsed;
    q('[data-canvas-expand-right]').hidden = !state.rightCollapsed;
    left.style.width = `${state.leftWidth}px`;
    right.style.width = `${state.rightWidth}px`;
    left.classList.toggle('is-narrow', state.leftWidth < 215);
  }

  function clientToWorld(clientX, clientY) {
    const rect = viewportEl.getBoundingClientRect();
    return {
      x: (clientX - rect.left - state.panX) / state.zoom,
      y: (clientY - rect.top - state.panY) / state.zoom,
    };
  }

  function applyTransform() {
    worldEl.style.transform = `translate3d(${state.panX}px, ${state.panY}px, 0) scale(${state.zoom})`;
    viewportEl.style.backgroundPosition = `${state.panX}px ${state.panY}px`;
    viewportEl.style.backgroundSize = `${20 * state.zoom}px ${20 * state.zoom}px`;
    if (zoomReadoutEl) zoomReadoutEl.textContent = `${Math.round(state.zoom * 100)}%`;
  }

  function animateCameraTo(targetPanX, targetPanY, targetZoom, durationMs = 300) {
    cancelCameraAnim();
    if (prefersReducedMotion()) {
      state.panX = targetPanX;
      state.panY = targetPanY;
      state.zoom = targetZoom;
      applyTransform();
      emitChange();
      return;
    }
    const startPanX = state.panX;
    const startPanY = state.panY;
    const startZoom = state.zoom;
    const startTime = performance.now();
    const power = isStandardMotion() ? 2.5 : 3;
    viewportEl.classList.add('is-animating-camera');

    const step = now => {
      if (destroyed) { cameraAnimRaf = null; return; }
      const rawT = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - rawT, power);
      state.panX = startPanX + (targetPanX - startPanX) * eased;
      state.panY = startPanY + (targetPanY - startPanY) * eased;
      state.zoom = startZoom + (targetZoom - startZoom) * eased;
      applyTransform();
      if (rawT < 1) {
        cameraAnimRaf = requestAnimationFrame(step);
      } else {
        cameraAnimRaf = null;
        viewportEl.classList.remove('is-animating-camera');
        emitChange();
      }
    };
    cameraAnimRaf = requestAnimationFrame(step);
  }

  function buildArrowDefs() {
    const defs = q('[data-canvas-arrow-defs]');
    const allColors = [...EDGE_COLORS, { id: 'selected', value: 'var(--orange)' }];
    let markup = '';
    for (const c of allColors) {
      markup += `
        <marker id="sk-mk-arrow-${c.id}" markerWidth="10" markerHeight="10" refX="8.5" refY="5" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1,1.5 L9,5 L1,8.5 Z" fill="${c.value}"/></marker>
        <marker id="sk-mk-open-${c.id}" markerWidth="10" markerHeight="10" refX="8.5" refY="5" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1.5,1.5 L8.5,5 L1.5,8.5" fill="none" stroke="${c.value}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker>
        <marker id="sk-mk-diamond-${c.id}" markerWidth="12" markerHeight="10" refX="10" refY="5" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1,5 L6,1.5 L11,5 L6,8.5 Z" fill="var(--card)" stroke="${c.value}" stroke-width="1.6"/></marker>
        <marker id="sk-mk-circle-${c.id}" markerWidth="9" markerHeight="9" refX="4.5" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="3" fill="var(--card)" stroke="${c.value}" stroke-width="1.6"/></marker>
      `;
    }
    defs.innerHTML = markup;
  }

  function renderShapesGrid() {
    const grid = q('[data-canvas-shapes-grid]');
    grid.innerHTML = '';
    for (const shape of CANVAS_SHAPES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.draggable = !opts.readOnly;
      btn.className = 'canvas-shape-tile';
      btn.title = `${shape.label} — click or drag onto canvas`;
      btn.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${shape.svg}</svg>`;
      btn.addEventListener('click', () => {
        if (opts.readOnly) return;
        addNode(shape.id);
        closeShapesPopover();
      });
      btn.addEventListener('dragstart', e => {
        if (opts.readOnly) { e.preventDefault(); return; }
        e.dataTransfer.setData('application/x-skrih-canvas-add', shape.id);
        e.dataTransfer.effectAllowed = 'copy';
        setTimeout(closeShapesPopover, 0);
      });
      grid.append(btn);
    }
  }

  function toggleShapesPopover(anchorEl) {
    closeToolPopover();
    if (!shapesPopover.hidden) { closeShapesPopover(); return; }
    const stageRect = q('.canvas-board-wrap').getBoundingClientRect();
    const anchorRect = anchorEl.getBoundingClientRect();
    shapesPopover.hidden = false;
    const popW = shapesPopover.offsetWidth || 224;
    const popH = shapesPopover.offsetHeight || 240;
    const isTopbar = anchorEl.hasAttribute('data-canvas-dock-shapes');
    const left = isTopbar
      ? Math.max(8, Math.min(anchorRect.left - stageRect.left, stageRect.width - popW - 8))
      : 10;
    const top = isTopbar
      ? Math.max(8, anchorRect.bottom - stageRect.top + 6)
      : Math.max(8, Math.min(anchorRect.top - stageRect.top, stageRect.height - popH - 8));
    shapesPopover.style.left = `${left}px`;
    shapesPopover.style.top = `${top}px`;
  }

  function renderShapeLibraries() {
    const host = q('[data-canvas-libraries]');
    if (!host) return;
    const query = state.shapeQuery.trim().toLowerCase();
    host.innerHTML = '';
    for (const lib of CANVAS_SHAPE_LIBRARIES) {
      const items = query
        ? lib.items.filter(it => it.label.toLowerCase().includes(query) || it.id.toLowerCase().includes(query))
        : lib.items;
      if (query && !items.length) continue;
      const details = document.createElement('details');
      details.className = 'canvas-lib-section';
      if (query || lib.defaultOpen) details.open = true;
      const summary = document.createElement('summary');
      summary.className = 'canvas-lib-summary';
      summary.innerHTML = `<span>${h(lib.label)}</span><span class="context-mode-badge">${items.length}</span>`;
      const grid = document.createElement('div');
      grid.className = 'canvas-lib-grid';
      for (const item of items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.draggable = !opts.readOnly;
        btn.className = 'canvas-shape-tile canvas-lib-tile';
        btn.title = `${item.label} — click or drag onto canvas or Scratchpad`;
        btn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${item.svg}</svg>`;
        btn.addEventListener('click', () => { if (!opts.readOnly) addNode(item.id); });
        btn.addEventListener('dragstart', e => {
          if (opts.readOnly) { e.preventDefault(); return; }
          e.dataTransfer.setData('application/x-skrih-canvas-add', item.id);
          e.dataTransfer.effectAllowed = 'copy';
        });
        grid.append(btn);
      }
      details.append(summary, grid);
      host.append(details);
    }
  }

  function renderScratchpad() {
    const drop = q('[data-canvas-scratchpad-drop]');
    if (!drop) return;
    drop.innerHTML = '';
    if (!state.scratchpad.length) {
      drop.innerHTML = '<span class="canvas-scratchpad-hint">Drag elements here</span>';
      return;
    }
    const grid = document.createElement('div');
    grid.className = 'canvas-lib-grid';
    state.scratchpad.forEach((entry, idx) => {
      const itemWrap = document.createElement('div');
      itemWrap.className = 'canvas-scratch-item';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.draggable = !opts.readOnly;
      btn.className = 'canvas-shape-tile canvas-lib-tile';
      btn.title = `${entry.label || entry.type} — click or drag to add`;
      const meta = LIB_ITEMS_BY_ID.get(entry.type);
      if (meta?.svg) {
        btn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${meta.svg}</svg>`;
      } else {
        btn.innerHTML = `<span class="canvas-scratch-label">${h((entry.label || entry.type).slice(0, 4))}</span>`;
      }
      btn.addEventListener('click', () => {
        if (opts.readOnly) return;
        addNode(entry.type, entry.template || {});
      });
      btn.addEventListener('dragstart', e => {
        if (opts.readOnly) { e.preventDefault(); return; }
        e.dataTransfer.setData('application/x-skrih-canvas-scratch', String(idx));
        e.dataTransfer.effectAllowed = 'copy';
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'canvas-scratch-del';
      del.title = 'Remove from Scratchpad';
      del.textContent = '×';
      del.addEventListener('click', e => {
        e.stopPropagation();
        state.scratchpad.splice(idx, 1);
        writeScratchpad(state.scratchpad);
        renderScratchpad();
      });
      itemWrap.append(btn, del);
      grid.append(itemWrap);
    });
    drop.append(grid);
  }

  function makeTableData(rows = 3, cols = 3, headerRow = true) {
    const cells = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        row.push(headerRow && r === 0 ? `Col ${c + 1}` : '');
      }
      cells.push(row);
    }
    return { rows, cols, headerRow, cells };
  }

  function bringToFront() {
    if (opts.readOnly || !state.selectedNode) return;
    const node = state.nodes.find(n => n.id === state.selectedNode);
    if (!node) return;
    pushHistory();
    const maxZ = state.nodes.reduce((m, n) => Math.max(m, n.zIndex ?? 0), 0);
    node.zIndex = maxZ + 1;
    renderNodes();
    emitChange();
  }

  function sendToBack() {
    if (opts.readOnly || !state.selectedNode) return;
    const node = state.nodes.find(n => n.id === state.selectedNode);
    if (!node) return;
    pushHistory();
    const minZ = state.nodes.reduce((m, n) => Math.min(m, n.zIndex ?? 0), 0);
    node.zIndex = minZ - 1;
    renderNodes();
    emitChange();
  }

  function syncToolbarState() {
    const node = state.nodes.find(n => n.id === state.selectedNode);
    const edge = state.edges.find(e => e.id === state.selectedEdge);
    const hasSel = Boolean(node || edge);
    const delBtn = q('[data-canvas-delete]');
    if (delBtn) delBtn.disabled = opts.readOnly || !hasSel;
    const frontBtn = q('[data-canvas-front]');
    if (frontBtn) frontBtn.disabled = opts.readOnly || !node;
    const backBtn = q('[data-canvas-back]');
    if (backBtn) backBtn.disabled = opts.readOnly || !node;
    const shadowBtn = q('[data-canvas-shadow-btn]');
    if (shadowBtn) {
      shadowBtn.setAttribute('aria-pressed', String(Boolean(node?.shadow)));
      shadowBtn.disabled = opts.readOnly || !node;
    }
    const fillBar = q('[data-canvas-fill-bar]');
    const strokeBar = q('[data-canvas-stroke-bar]');
    if (node) {
      const st = resolveNodeStyle(node);
      if (fillBar) fillBar.style.background = st.fillNone ? 'transparent' : st.bg;
      if (strokeBar) strokeBar.style.background = st.strokeNone ? 'transparent' : st.border;
    } else if (edge) {
      if (strokeBar) strokeBar.style.background = edgeColorValue(edge.color);
    }
    const drawBtn = q('[data-canvas-draw-btn]');
    if (drawBtn) drawBtn.setAttribute('aria-pressed', String(state.drawMode));
    viewportEl.classList.toggle('is-drawing', state.drawMode);
    if (hintPillEl) {
      hintPillEl.hidden = !state.drawMode;
      if (state.drawMode) hintPillEl.innerHTML = '<span>Freehand sketch · Drag to draw · <strong>Esc</strong> to exit</span>';
    }
  }

  function renderVaultList() {
    const list = q('[data-canvas-vault-list]');
    const all = vaultNotes();
    const query = state.vaultQuery.trim().toLowerCase();
    const filtered = all.filter(n => !query || `${n.title}\n${n.folder}\n${n.content}`.toLowerCase().includes(query));
    q('[data-canvas-vault-count]').textContent = query ? `${filtered.length}/${all.length}` : `${all.length}`;
    list.innerHTML = '';
    if (!filtered.length) {
      list.innerHTML = `<p class="folder-empty" style="text-align: center;">${query ? `No pages match “${h(state.vaultQuery)}”` : 'No other pages in this vault yet.'}</p>`;
      return;
    }
    for (const page of filtered.slice(0, 60)) {
      const card = document.createElement('div');
      card.className = 'canvas-vault-item';
      card.draggable = !opts.readOnly;
      card.innerHTML = `
        <div class="canvas-vault-item-text">
          <div class="canvas-vault-item-title">${h(page.title)}</div>
          <div class="canvas-vault-item-meta">${h(page.folder || 'Vault root')}</div>
        </div>
        ${opts.readOnly ? '' : '<button type="button" class="canvas-vault-add" title="Add linked card">+</button>'}
      `;
      card.addEventListener('dragstart', e => {
        if (opts.readOnly) { e.preventDefault(); return; }
        e.dataTransfer.setData('application/x-skrih-canvas-page', page.id);
        e.dataTransfer.effectAllowed = 'copy';
      });
      card.querySelector('.canvas-vault-add')?.addEventListener('click', e => {
        e.stopPropagation();
        addPageReference(page);
      });
      list.append(card);
    }
  }

  function addFreeArrow(worldX, worldY, preset = {}) {
    if (opts.readOnly) return null;
    pushHistory();
    const x = worldX ?? snapVal((260 - state.panX) / state.zoom);
    const y = worldY ?? snapVal((180 - state.panY) / state.zoom);
    const edge = {
      id: nextId('e'),
      from: { x: snapVal(x - 80), y: snapVal(y) },
      to: { x: snapVal(x + 80), y: snapVal(y) },
      label: '',
      routing: preset.routing || state.defaultRouting || 'straight',
      lineStyle: preset.lineStyle || state.defaultEdgeStyle.lineStyle || 'solid',
      width: preset.width || 2,
      startHead: preset.startHead ?? state.defaultEdgeStyle.startHead ?? 'none',
      endHead: preset.endHead ?? state.defaultEdgeStyle.endHead ?? 'arrow',
      color: preset.color || 'orange',
      waypoints: [],
    };
    state.edges.push(edge);
    state.selectedEdge = edge.id;
    state.selectedNode = null;
    render();
    emitChange();
    showToast('Added arrow — drag endpoints onto snap points or hold Shift for free placement');
    return edge;
  }

  function addNode(type, custom = {}) {
    if (opts.readOnly) return null;
    if (type === 'free-arrow') return addFreeArrow(custom.x, custom.y, { routing: 'straight', lineStyle: 'solid', endHead: 'arrow' });
    if (type === 'free-arrow-curved') return addFreeArrow(custom.x, custom.y, { routing: 'curved', lineStyle: 'solid', endHead: 'arrow' });
    if (type === 'free-arrow-elbow') return addFreeArrow(custom.x, custom.y, { routing: 'orthogonal', lineStyle: 'solid', endHead: 'arrow' });
    if (type === 'free-line-dashed') return addFreeArrow(custom.x, custom.y, { routing: 'straight', lineStyle: 'dashed', endHead: 'none' });
    if (type === 'free-line-dotted') return addFreeArrow(custom.x, custom.y, { routing: 'straight', lineStyle: 'dotted', endHead: 'none' });
    pushHistory();
    const defaults = {
      system:               { w: 224, h: 100, title: 'New Application', badge: 'Active', color: 'orange', body: 'Describe owner, API or capability…' },
      group:                { w: 320, h: 240, title: 'New Domain Zone', badge: 'Domain', color: 'blue',   body: '' },
      sticky:               { w: 214, h: 104, title: 'Idea note',       badge: 'Idea',   color: 'amber',  body: 'Double-click to edit or drop a page to link.' },
      process:              { w: 198, h: 88,  title: 'Process Step',    badge: 'Step',   color: 'neutral', body: 'Action or workflow stage.' },
      reference:            { w: 248, h: 108, title: 'Linked Page',     badge: 'Page',   color: 'neutral', body: '' },
      'shape-text':         { w: 180, h: 56,  title: 'Text note',       badge: '',       color: 'neutral', body: '' },
      'shape-heading':      { w: 220, h: 72,  title: 'Section Heading', badge: '',       color: 'neutral', body: 'Add supporting details here.' },
      'shape-bullets':      { w: 196, h: 88,  title: 'Key points',      badge: '',       color: 'neutral', body: '• Item one\n• Item two\n• Item three' },
      'shape-numbered':     { w: 196, h: 88,  title: 'Steps',           badge: '',       color: 'neutral', body: '1. First step\n2. Second step\n3. Third step' },
      'shape-rect':         { w: 168, h: 84,  title: 'Rectangle',       badge: '',       color: 'neutral', body: '' },
      'shape-square':       { w: 112, h: 112, title: 'Square',          badge: '',       color: 'neutral', body: '' },
      'shape-rounded':      { w: 168, h: 84,  title: 'Rounded',         badge: '',       color: 'orange',  body: '' },
      'shape-double-rect':  { w: 172, h: 88,  title: 'Double Box',      badge: '',       color: 'neutral', body: '' },
      'shape-double-rounded': { w: 172, h: 88, title: 'Double Card',    badge: '',       color: 'orange',  body: '' },
      'shape-ellipse':      { w: 160, h: 96,  title: 'Ellipse',         badge: '',       color: 'blue',    body: '' },
      'shape-circle':       { w: 112, h: 112, title: 'Circle',          badge: '',       color: 'blue',    body: '' },
      'shape-double-ellipse': { w: 164, h: 98, title: 'Event',          badge: '',       color: 'blue',    body: '' },
      'shape-double-circle':  { w: 114, h: 114, title: 'End',           badge: '',       color: 'rose',    body: '' },
      'shape-diamond':      { w: 152, h: 116, title: 'Decision?',       badge: '',       color: 'amber',   body: '' },
      'shape-iso-diamond':  { w: 160, h: 96,  title: 'Node',            badge: '',       color: 'sage',    body: '' },
      'shape-para':         { w: 176, h: 84,  title: 'Input / Output',  badge: '',       color: 'sage',    body: '' },
      'shape-trapezoid':    { w: 176, h: 84,  title: 'Manual Op',       badge: '',       color: 'amber',   body: '' },
      'shape-hexagon':      { w: 172, h: 96,  title: 'Service',         badge: '',       color: 'blue',    body: '' },
      'shape-pentagon':     { w: 152, h: 108, title: 'Off-Page',        badge: '',       color: 'blue',    body: '' },
      'shape-card-cut':     { w: 164, h: 96,  title: 'Cut Card',        badge: '',       color: 'amber',   body: '' },
      'shape-chevron':      { w: 180, h: 78,  title: 'Phase',           badge: '',       color: 'orange',  body: '' },
      'shape-delay':        { w: 168, h: 86,  title: 'Delay',           badge: '',       color: 'rose',    body: '' },
      'shape-stored-data':  { w: 172, h: 88,  title: 'Stored Data',     badge: '',       color: 'blue',    body: '' },
      'shape-subprocess':   { w: 176, h: 88,  title: 'Subprocess',      badge: '',       color: 'neutral', body: '' },
      'shape-triangle':     { w: 144, h: 112, title: 'Signal',          badge: '',       color: 'orange',  body: '' },
      'shape-document':     { w: 174, h: 96,  title: 'Document',        badge: '',       color: 'sage',    body: '' },
      'shape-note':         { w: 164, h: 116, title: 'Note',            badge: '',       color: 'amber',   body: 'Annotation' },
      'shape-wave':         { w: 174, h: 90,  title: 'Stream',          badge: '',       color: 'blue',    body: '' },
      'shape-cloud':        { w: 196, h: 108, title: 'Cloud',           badge: '',       color: 'blue',    body: '' },
      'shape-cylinder':     { w: 168, h: 104, title: 'Database',        badge: '',       color: 'blue',    body: '' },
      'shape-cube':         { w: 160, h: 120, title: 'Container',       badge: '',       color: 'blue',    body: '' },
      'shape-window':       { w: 220, h: 150, title: 'Window',          badge: '',       color: 'neutral', body: '' },
      'shape-list':         { w: 184, h: 140, title: 'List',            badge: '',       color: 'neutral', body: '' },
      'shape-swimlane-h':   { w: 320, h: 200, title: 'Swimlane',        badge: '',       color: 'neutral', body: '' },
      'shape-swimlane-v':   { w: 300, h: 220, title: 'Columns',         badge: '',       color: 'neutral', body: '' },
      'shape-stack':        { w: 180, h: 110, title: 'Stack',           badge: '',       color: 'sage',    body: '' },
      'shape-striped':      { w: 170, h: 88,  title: 'Zone',            badge: '',       color: 'blue',    body: '' },
      'shape-callout':      { w: 190, h: 98,  title: 'Callout',         badge: '',       color: 'amber',   body: 'Annotation' },
      'shape-callout-left': { w: 190, h: 98,  title: 'Comment',         badge: '',       color: 'amber',   body: 'Note' },
      'shape-actor':        { w: 92,  h: 124, title: 'Actor',           badge: '',       color: 'neutral', body: '' },
      'shape-user':         { w: 108, h: 118, title: 'User',            badge: '',       color: 'blue',    body: '' },
      'shape-gear':         { w: 110, h: 110, title: 'Engine',          badge: '',       color: 'orange',  body: '' },
      'shape-bolt':         { w: 116, h: 120, title: 'Event',           badge: '',       color: 'amber',   body: '' },
      'shape-brace-left':   { w: 60,  h: 140, title: '',                badge: '',       color: 'neutral', body: '' },
      'shape-brace-right':  { w: 60,  h: 140, title: '',                badge: '',       color: 'neutral', body: '' },
      'shape-hline':        { w: 180, h: 24,  title: '',                badge: '',       color: 'neutral', body: '' },
      'shape-vline':        { w: 24,  h: 160, title: '',                badge: '',       color: 'neutral', body: '' },
      'shape-loop-arrow':   { w: 104, h: 104, title: 'Loop',            badge: '',       color: 'sage',    body: '' },
      'shape-zigzag':       { w: 160, h: 48,  title: '',                badge: '',       color: 'orange',  body: '' },
      'shape-plus':         { w: 104, h: 104, title: '',                badge: '',       color: 'sage',    body: '' },
      'shape-l-shape':      { w: 140, h: 120, title: '',                badge: '',       color: 'neutral', body: '' },
      'shape-t-shape':      { w: 140, h: 120, title: '',                badge: '',       color: 'neutral', body: '' },
      'shape-sum':          { w: 96,  h: 96,  title: '',                badge: '',       color: 'neutral', body: '' },
      'shape-or':           { w: 96,  h: 96,  title: '',                badge: '',       color: 'neutral', body: '' },
      'shape-hourglass':    { w: 100, h: 112, title: '',                badge: '',       color: 'amber',   body: '' },
      'shape-star':         { w: 118, h: 114, title: 'Highlight',       badge: '',       color: 'amber',   body: '' },
      'shape-arrow-both':   { w: 180, h: 74,  title: 'Bidirectional',   badge: '',       color: 'orange',  body: '' },
      'shape-arrow-r':      { w: 176, h: 74,  title: 'Flow →',          badge: '',       color: 'sage',    body: '' },
      'shape-arrow-l':      { w: 176, h: 74,  title: '← Flow',          badge: '',       color: 'blue',    body: '' },
      'shape-arrow-u':      { w: 90,  h: 150, title: '',                badge: '',       color: 'sage',    body: '' },
      'shape-arrow-d':      { w: 90,  h: 150, title: '',                badge: '',       color: 'blue',    body: '' },
      'shape-arrow-v':      { w: 90,  h: 150, title: '',                badge: '',       color: 'orange',  body: '' },
      'shape-table':        { w: 300, h: 140, title: 'Table',           badge: '',       color: 'neutral', body: '', table: makeTableData(3, 3, false) },
      'shape-table-header': { w: 300, h: 140, title: 'Table',           badge: '',       color: 'blue',    body: '', table: makeTableData(3, 3, true) },
      'shape-freehand':     { w: 120, h: 80,  title: 'Sketch',          badge: '',       color: 'orange',  body: '', fill: 'none', strokeWidth: 2.5 },
    };
    const base = defaults[type] || defaults.sticky;
    const offset = (state.nodes.length % 5) * 24;
    const node = {
      id: nextId('n'),
      type,
      x: snapVal((180 - state.panX) / state.zoom + offset),
      y: snapVal((110 - state.panY) / state.zoom + offset),
      linkedPageId: '',
      parentGroupId: '',
      ...base,
      ...custom,
    };
    if ((type === 'shape-table' || type === 'shape-table-header') && !node.table) {
      node.table = makeTableData(3, 3, type === 'shape-table-header');
    }
    state.nodes.push(node);
    state.selectedNode = node.id;
    state.selectedEdge = null;
    lastSpawnedId = node.id;
    render();
    emitChange();
    return node;
  }

  function addPageReference(page, pos = {}) {
    const snippet = String(page.content || '').replace(/```[\s\S]*?```/g, '').replace(/[#*_`[\]]/g, '').trim().slice(0, 110);
    return addNode('reference', {
      title: page.title,
      badge: page.folder || 'Page',
      color: 'neutral',
      body: snippet || 'Linked Skrih page',
      linkedPageId: page.id,
      ...pos,
    });
  }

  function deleteSelected() {
    if (opts.readOnly) return;
    if (state.selectedNode) {
      pushHistory();
      const id = state.selectedNode;
      state.nodes = state.nodes.filter(n => n.id !== id);
      for (const n of state.nodes) if (n.parentGroupId === id) n.parentGroupId = '';
      state.edges = state.edges.filter(e => e.from.nodeId !== id && e.to.nodeId !== id);
      state.selectedNode = null;
      render();
      emitChange();
    } else if (state.selectedEdge) {
      pushHistory();
      state.edges = state.edges.filter(e => e.id !== state.selectedEdge);
      state.selectedEdge = null;
      render();
      emitChange();
    }
  }

  function findNearestPort(worldPt, excludeNodeId = null) {
    let best = null;
    const maxDist = 22 / state.zoom;
    for (const node of state.nodes) {
      if (node.id === excludeNodeId) continue;
      for (const p of SNAP_PORTS) {
        const pos = resolveEndpoint({ nodeId: node.id, side: p.side, t: p.t }, new Map([[node.id, node]]));
        const d = Math.hypot(worldPt.x - pos.x, worldPt.y - pos.y);
        if (d < maxDist && (!best || d < best.dist)) {
          best = { nodeId: node.id, side: p.side, t: p.t, x: pos.x, y: pos.y, dist: d };
        }
      }
    }
    return best;
  }

  function clearSnapHighlights() {
    container.querySelectorAll('.canvas-port.is-snap-active').forEach(el => el.classList.remove('is-snap-active'));
  }

  function computeDropEndpoint(worldPt, shiftKey, excludeNodeId = null) {
    if (!shiftKey) {
      const snap = findNearestPort(worldPt, excludeNodeId);
      if (snap) return { nodeId: snap.nodeId, side: snap.side, t: snap.t };
    } else {
      const hitNode = [...state.nodes].reverse().find(n =>
        n.id !== excludeNodeId &&
        worldPt.x >= n.x && worldPt.x <= n.x + n.w &&
        worldPt.y >= n.y && worldPt.y <= n.y + n.h
      );
      if (hitNode) {
        const rx = Math.max(0, Math.min(1, (worldPt.x - hitNode.x) / hitNode.w));
        const ry = Math.max(0, Math.min(1, (worldPt.y - hitNode.y) / hitNode.h));
        const side = Math.min(rx, 1 - rx) < Math.min(ry, 1 - ry) ? (rx < 0.5 ? 'left' : 'right') : (ry < 0.5 ? 'top' : 'bottom');
        return { nodeId: hitNode.id, side, rx, ry };
      }
    }
    return { x: shiftKey ? Math.round(worldPt.x) : snapVal(worldPt.x), y: shiftKey ? Math.round(worldPt.y) : snapVal(worldPt.y) };
  }

  function startInlineEdgeEdit(edge) {
    if (opts.readOnly) return;
    const byId = new Map(state.nodes.map(n => [n.id, n]));
    const { mid } = buildEdgeGeometry(resolveEndpoint(edge.from, byId), resolveEndpoint(edge.to, byId), edge);
    q('.canvas-edge-inline-input', labelsLayer)?.remove();
    const input = document.createElement('input');
    input.type = 'text';
    input.value = edge.label || '';
    input.placeholder = 'Arrow label…';
    input.className = 'canvas-edge-inline-input';
    input.style.left = `${mid.x}px`;
    input.style.top = `${mid.y}px`;
    let done = false;
    const commit = save => {
      if (done) return;
      done = true;
      if (save) {
        edge.label = input.value.trim();
        emitChange();
      }
      input.remove();
      render();
    };
    input.addEventListener('pointerdown', e => e.stopPropagation());
    input.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter' && !e.isComposing) commit(true);
      if (e.key === 'Escape') commit(false);
    });
    input.addEventListener('blur', () => commit(true));
    labelsLayer.append(input);
    input.focus();
    input.select();
  }

  function openEdgeContextMenu(x, y, edge) {
    if (opts.readOnly) return;
    openContextMenu(x, y, [
      { heading: 'Arrow options' },
      { label: 'Edit arrow text', hint: 'Double-click', action: () => startInlineEdgeEdit(edge) },
      { sep: true },
      { heading: 'Routing' },
      { label: `${edge.routing === 'straight' ? '✓ ' : ''}Straight`, action: () => { edge.routing = 'straight'; render(); emitChange(); } },
      { label: `${edge.routing === 'orthogonal' ? '✓ ' : ''}Orthogonal (Elbow)`, action: () => { edge.routing = 'orthogonal'; render(); emitChange(); } },
      { label: `${edge.routing === 'curved' ? '✓ ' : ''}Curved (Bezier)`, action: () => { edge.routing = 'curved'; render(); emitChange(); } },
      { sep: true },
      { label: 'Reverse direction', action: () => { [edge.from, edge.to] = [edge.to, edge.from]; edge.waypoints = (edge.waypoints || []).slice().reverse(); render(); emitChange(); } },
      { label: 'Reset bend points', action: () => { edge.waypoints = []; render(); emitChange(); } },
      { sep: true },
      { label: 'Remove arrow', danger: true, action: () => { state.edges = state.edges.filter(e => e.id !== edge.id); state.selectedEdge = null; render(); emitChange(); } },
    ]);
  }

  function openNodeContextMenu(x, y, node) {
    if (opts.readOnly) return;
    const parentGroup = node.parentGroupId ? state.nodes.find(g => g.id === node.parentGroupId) : null;
    const pages = vaultNotes().slice(0, 5);
    const items = [
      { heading: node.title || node.type },
      { label: 'Edit in Inspector', action: () => {
        if (state.rightCollapsed) { state.rightCollapsed = false; applySidebarSizes(); }
        state.selectedNode = node.id; state.selectedEdge = null; render();
        q('[data-insp-title]')?.focus();
      } },
      { label: 'Duplicate', action: () => {
        addNode(node.type, {
          x: node.x + 28, y: node.y + 28, w: node.w, h: node.h,
          title: node.title, badge: node.badge, color: node.color, body: node.body,
          linkedPageId: node.linkedPageId || '', parentGroupId: '',
        });
      } },
    ];
    if (pages.length) {
      items.push({ sep: true }, { heading: 'Link Skrih Page' });
      for (const p of pages) {
        items.push({
          label: `${node.linkedPageId === p.id ? '✓ ' : ''}${p.title}`,
          hint: p.folder || 'Root',
          action: () => { node.linkedPageId = p.id; render(); emitChange(); showToast(`Linked “${p.title}”`); },
        });
      }
    }
    if (node.linkedPageId) items.push({ label: 'Unlink page', action: () => { node.linkedPageId = ''; render(); emitChange(); } });
    if (parentGroup) items.push({ sep: true }, { label: `Detach from “${parentGroup.title}”`, action: () => { node.parentGroupId = ''; render(); emitChange(); } });
    items.push({ sep: true }, { label: 'Remove', danger: true, action: () => { state.selectedNode = node.id; deleteSelected(); } });
    openContextMenu(x, y, items);
  }

  /* Hold-to-attach Domain dwell (~1.2s) */
  function clearDwellUI() {
    clearTimeout(dwell.timer);
    dwell = { timer: null, ready: false, groupId: null, cardIds: [] };
    container.querySelectorAll('.canvas-node.is-dwell-charging, .canvas-node.is-attach-ready').forEach(el => el.classList.remove('is-dwell-charging', 'is-attach-ready'));
    container.querySelectorAll('.canvas-attach-pill').forEach(el => el.remove());
  }

  function showDwellHighlight(groupId, cardIds, ready) {
    container.querySelectorAll('.canvas-node.is-dwell-charging, .canvas-node.is-attach-ready').forEach(el => el.classList.remove('is-dwell-charging', 'is-attach-ready'));
    container.querySelectorAll('.canvas-attach-pill').forEach(el => el.remove());
    const groupNode = state.nodes.find(n => n.id === groupId);
    const cls = ready ? 'is-attach-ready' : 'is-dwell-charging';
    for (const id of [groupId, ...cardIds]) q(`.canvas-node[data-id="${CSS.escape(id)}"]`)?.classList.add(cls);
    const groupEl = q(`.canvas-node[data-id="${CSS.escape(groupId)}"]`);
    if (groupEl) {
      const pill = document.createElement('div');
      pill.className = `canvas-attach-pill ${ready ? 'is-ready' : 'is-charging'}`;
      pill.textContent = ready
        ? `✓ Release to attach to ${groupNode?.title || 'Domain'}`
        : `Hold to attach to ${groupNode?.title || 'Domain'}…`;
      groupEl.append(pill);
    }
  }

  function updateDwellCandidate(draggedNode) {
    let groupId = null;
    let cardIds = [];
    if (draggedNode.type === 'group') {
      const overlapped = state.nodes.filter(n => n.id !== draggedNode.id && n.type !== 'group' && n.parentGroupId !== draggedNode.id && rectsOverlap(draggedNode, n));
      if (overlapped.length) { groupId = draggedNode.id; cardIds = overlapped.map(n => n.id); }
    } else {
      const group = state.nodes.find(g => g.type === 'group' && g.id !== draggedNode.parentGroupId && rectsOverlap(g, draggedNode));
      if (group) { groupId = group.id; cardIds = [draggedNode.id]; }
    }
    if (!groupId || !cardIds.length) { if (dwell.groupId) clearDwellUI(); return; }
    const sameSet = dwell.groupId === groupId && dwell.cardIds.length === cardIds.length && dwell.cardIds.every((id, i) => id === cardIds[i]);
    if (sameSet && dwell.ready) { showDwellHighlight(groupId, cardIds, true); return; }
    if (sameSet && dwell.timer) return;
    clearDwellUI();
    dwell = { timer: null, ready: false, groupId, cardIds };
    showDwellHighlight(groupId, cardIds, false);
    dwell.timer = setTimeout(() => {
      dwell.ready = true;
      showDwellHighlight(groupId, cardIds, true);
    }, DWELL_MS);
  }

  function renderEdges() {
    edgesGroup.innerHTML = '';
    handlesGroup.innerHTML = '';
    labelsLayer.innerHTML = '';
    edgeEls.clear();
    prevSelectedEdge = state.selectedEdge;
    const byId = new Map(state.nodes.map(n => [n.id, n]));

    for (const edge of state.edges) {
      edge.waypoints ||= [];
      const a = resolveEndpoint(edge.from, byId);
      const b = resolveEndpoint(edge.to, byId);
      const { d, mid, handles } = buildEdgeGeometry(a, b, edge);
      const selected = state.selectedEdge === edge.id;
      const colorId = selected ? 'selected' : (edge.color || 'default');
      const strokeCol = selected ? 'var(--orange)' : edgeColorValue(edge.color);
      const width = edge.width || 2;

      const edgeG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      edgeG.setAttribute('class', 'canvas-edge-group');

      const hit = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      hit.setAttribute('d', d);
      hit.setAttribute('class', 'canvas-edge-hit');
      hit.addEventListener('pointerdown', e => {
        if (e.button === 2) return;
        e.stopPropagation();
        closeContextMenu();
        state.selectedEdge = edge.id;
        state.selectedNode = null;
        render();
        if (opts.readOnly) return;
        const startClient = { x: e.clientX, y: e.clientY };
        const startPt = clientToWorld(e.clientX, e.clientY);
        const bothFree = !edge.from.nodeId && !edge.to.nodeId;
        if (bothFree) {
          const startFrom = { x: edge.from.x, y: edge.from.y };
          const startTo = { x: edge.to.x, y: edge.to.y };
          const startWps = edge.waypoints.map(p => (p ? { x: p.x, y: p.y } : null));
          const onMove = ev => {
            const pt = clientToWorld(ev.clientX, ev.clientY);
            const dx = pt.x - startPt.x, dy = pt.y - startPt.y;
            edge.from = { x: snapVal(startFrom.x + dx), y: snapVal(startFrom.y + dy) };
            edge.to = { x: snapVal(startTo.x + dx), y: snapVal(startTo.y + dy) };
            edge.waypoints = startWps.map(p => (p ? { x: snapVal(p.x + dx), y: snapVal(p.y + dy) } : null));
            renderEdges();
          };
          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            emitChange();
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        } else {
          let slotIdx = -1;
          const onMove = ev => {
            if (slotIdx === -1) {
              if (Math.hypot(ev.clientX - startClient.x, ev.clientY - startClient.y) < 5) return;
              let nearest = handles[0], bestDist = Infinity;
              for (const hdl of handles) {
                const dist = Math.hypot(hdl.x - startPt.x, hdl.y - startPt.y);
                if (dist < bestDist) { bestDist = dist; nearest = hdl; }
              }
              if (!nearest) return;
              while (edge.waypoints.length < nearest.count) edge.waypoints.push(null);
              slotIdx = nearest.slotIndex;
            }
            const wpt = clientToWorld(ev.clientX, ev.clientY);
            edge.waypoints[slotIdx] = {
              x: ev.shiftKey ? Math.round(wpt.x) : snapVal(wpt.x),
              y: ev.shiftKey ? Math.round(wpt.y) : snapVal(wpt.y),
            };
            renderEdges();
          };
          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            if (slotIdx !== -1) { render(); emitChange(); }
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        }
      });
      hit.addEventListener('dblclick', e => { e.stopPropagation(); startInlineEdgeEdit(edge); });
      hit.addEventListener('contextmenu', e => {
        e.preventDefault(); e.stopPropagation();
        state.selectedEdge = edge.id; state.selectedNode = null; render();
        openEdgeContextMenu(e.clientX, e.clientY, edge);
      });

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', 'canvas-edge-path');
      path.setAttribute('stroke', strokeCol);
      path.setAttribute('stroke-width', String(selected ? Math.max(2.6, width + 0.6) : width));
      if (edge.lineStyle === 'dashed') path.setAttribute('stroke-dasharray', '7 5');
      if (edge.lineStyle === 'dotted') path.setAttribute('stroke-dasharray', '2 5');
      path.setAttribute('stroke-linecap', edge.lineStyle === 'dotted' ? 'round' : 'butt');
      if (edge.startHead && edge.startHead !== 'none') path.setAttribute('marker-start', `url(#sk-mk-${edge.startHead}-${colorId})`);
      if (edge.endHead && edge.endHead !== 'none') path.setAttribute('marker-end', `url(#sk-mk-${edge.endHead}-${colorId})`);

      edgeG.append(hit, path);
      edgesGroup.append(edgeG);

      if (selected && !opts.readOnly) {
        for (const hdl of handles) {
          const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          dot.setAttribute('cx', hdl.x);
          dot.setAttribute('cy', hdl.y);
          if (hdl.active) {
            dot.setAttribute('r', '5.8');
            dot.setAttribute('fill', 'var(--orange)');
            dot.setAttribute('stroke', 'var(--card)');
            dot.setAttribute('stroke-width', '2');
            dot.setAttribute('class', 'canvas-edge-handle');
          } else {
            dot.setAttribute('r', '5.5');
            dot.setAttribute('fill', 'var(--card)');
            dot.setAttribute('stroke', 'var(--orange)');
            dot.setAttribute('stroke-width', '2');
            dot.setAttribute('stroke-dasharray', '2.5 2');
            dot.setAttribute('class', 'canvas-edge-ghost');
          }
          const titleEl = document.createElementNS('http://www.w3.org/2000/svg', 'title');
          titleEl.textContent = hdl.active
            ? `Bend point ${hdl.slotIndex + 1}/${hdl.count} — drag to move, double-click to reset`
            : `Bend point ${hdl.slotIndex + 1}/${hdl.count} — drag to bend arrow`;
          dot.append(titleEl);
          dot.addEventListener('pointerdown', e => {
            e.stopPropagation();
            while (edge.waypoints.length < hdl.count) edge.waypoints.push(null);
            edge.waypoints[hdl.slotIndex] = { x: Math.round(hdl.x), y: Math.round(hdl.y) };
            const onMove = ev => {
              const wpt = clientToWorld(ev.clientX, ev.clientY);
              edge.waypoints[hdl.slotIndex] = {
                x: ev.shiftKey ? Math.round(wpt.x) : snapVal(wpt.x),
                y: ev.shiftKey ? Math.round(wpt.y) : snapVal(wpt.y),
              };
              renderEdges();
            };
            const onUp = () => {
              window.removeEventListener('pointermove', onMove);
              window.removeEventListener('pointerup', onUp);
              render();
              emitChange();
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
          });
          if (hdl.active) {
            dot.addEventListener('dblclick', e => {
              e.stopPropagation();
              edge.waypoints[hdl.slotIndex] = null;
              if (!edge.waypoints.some(Boolean)) edge.waypoints = [];
              render();
              emitChange();
            });
          }
          handlesGroup.append(dot);
        }

        for (const which of ['from', 'to']) {
          const pt = which === 'from' ? a : b;
          const handle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          handle.setAttribute('cx', pt.x);
          handle.setAttribute('cy', pt.y);
          handle.setAttribute('r', '6');
          handle.setAttribute('fill', 'var(--card)');
          handle.setAttribute('stroke', 'var(--orange)');
          handle.setAttribute('stroke-width', '2.5');
          handle.setAttribute('class', 'canvas-edge-handle');
          handle.addEventListener('pointerdown', e => {
            e.stopPropagation();
            viewportEl.classList.add('is-connecting');
            const onMove = ev => {
              const wpt = clientToWorld(ev.clientX, ev.clientY);
              clearSnapHighlights();
              if (!ev.shiftKey) {
                const snap = findNearestPort(wpt);
                if (snap) {
                  q(`.canvas-node[data-id="${CSS.escape(snap.nodeId)}"] .canvas-port[data-side="${snap.side}"][data-t="${snap.t}"]`)?.classList.add('is-snap-active');
                  edge[which] = { nodeId: snap.nodeId, side: snap.side, t: snap.t };
                } else {
                  edge[which] = { x: wpt.x, y: wpt.y };
                }
              } else {
                edge[which] = { x: wpt.x, y: wpt.y };
              }
              renderEdges();
            };
            const onUp = ev => {
              window.removeEventListener('pointermove', onMove);
              window.removeEventListener('pointerup', onUp);
              viewportEl.classList.remove('is-connecting');
              clearSnapHighlights();
              const wpt = clientToWorld(ev.clientX, ev.clientY);
              edge[which] = computeDropEndpoint(wpt, ev.shiftKey);
              render();
              emitChange();
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
          });
          handlesGroup.append(handle);
        }
      }

      let labelEl = null;
      if (edge.label) {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = `canvas-edge-label ${selected ? 'is-selected' : ''}`;
        pill.style.left = `${mid.x}px`;
        pill.style.top = `${mid.y}px`;
        pill.title = 'Double-click to edit label';
        pill.textContent = edge.label;
        pill.addEventListener('pointerdown', e => {
          if (e.button === 2) return;
          e.stopPropagation();
          state.selectedEdge = edge.id; state.selectedNode = null; render();
        });
        pill.addEventListener('dblclick', e => { e.stopPropagation(); startInlineEdgeEdit(edge); });
        pill.addEventListener('contextmenu', e => {
          e.preventDefault(); e.stopPropagation();
          state.selectedEdge = edge.id; state.selectedNode = null; render();
          openEdgeContextMenu(e.clientX, e.clientY, edge);
        });
        labelsLayer.append(pill);
        labelEl = pill;
      }
      edgeEls.set(edge.id, { edge, hit, path, labelEl });
    }
  }

  function updateEdgesLive() {
    if (state.selectedEdge || edgeEls.size !== state.edges.length) {
      renderEdges();
      return;
    }
    const byId = new Map(state.nodes.map(n => [n.id, n]));
    for (const entry of edgeEls.values()) {
      const a = resolveEndpoint(entry.edge.from, byId);
      const b = resolveEndpoint(entry.edge.to, byId);
      const { d, mid } = buildEdgeGeometry(a, b, entry.edge);
      entry.hit.setAttribute('d', d);
      entry.path.setAttribute('d', d);
      if (entry.labelEl) {
        entry.labelEl.style.left = `${mid.x}px`;
        entry.labelEl.style.top = `${mid.y}px`;
      }
    }
  }

  function syncSelectionUI() {
    for (const [id, el] of nodeEls.entries()) {
      el.classList.toggle('is-selected', id === state.selectedNode);
    }
    if (prevSelectedEdge !== state.selectedEdge) {
      renderEdges();
    }
    renderInspector();
    syncToolbarState();
  }

  function patchNodeVisuals(node) {
    const el = nodeEls.get(node.id);
    if (!el) return;
    el.classList.toggle('has-shadow', Boolean(node.shadow));
    const titleEl = el.querySelector('.canvas-node-title');
    if (titleEl) titleEl.textContent = node.title;

    const isTable = node.type === 'shape-table' || node.type === 'shape-table-header';
    const isFreehand = node.type === 'shape-freehand';
    if (!isTable && !isFreehand) {
      const hasBodyEl = Boolean(el.querySelector('.canvas-node-body'));
      const wantsBodyEl = node.type !== 'group' && Boolean(node.body);
      if (hasBodyEl !== wantsBodyEl) {
        renderNodes();
        return;
      }
      if (wantsBodyEl) {
        el.querySelector('.canvas-node-body').textContent = node.body;
      }
    }

    const pal = resolveNodeStyle(node);
    if (isTable) {
      el.style.borderColor = pal.strokeNone ? 'transparent' : pal.border;
      el.style.background = pal.fillNone ? 'transparent' : pal.bg;
      el.style.setProperty('--table-header-bg', `color-mix(in srgb, ${pal.strokeNone ? 'var(--line-strong)' : pal.border} 18%, var(--card))`);
    } else if (isSvgShape(node.type)) {
      const svg = el.querySelector('.canvas-shape-svg');
      if (svg) {
        const effFill = pal.fillNone ? 'none' : pal.bg;
        const effStroke = pal.strokeNone ? 'none' : pal.border;
        svg.querySelectorAll('[fill]:not([fill="none"])').forEach(shapeEl => {
          if (shapeEl.getAttribute('fill') !== 'var(--card)') shapeEl.setAttribute('fill', effFill);
        });
        svg.querySelectorAll('[stroke]').forEach(shapeEl => shapeEl.setAttribute('stroke', effStroke));
      }
    } else {
      el.style.border = pal.strokeNone
        ? '1.5px solid transparent'
        : node.type === 'group' ? `1.5px dashed ${pal.border}` : `1.5px solid ${pal.border}`;
      el.style.background = pal.fillNone
        ? 'transparent'
        : node.type === 'group' ? `color-mix(in srgb, ${pal.border} 7%, transparent)` : pal.bg;
      const badgeEl = el.querySelector('.canvas-node-badge');
      if (badgeEl) {
        badgeEl.style.background = pal.badgeBg;
        badgeEl.style.color = pal.badgeText;
      }
    }
    syncToolbarState();
  }

  function renderPortElements() {
    if (opts.readOnly) return '';
    return SNAP_PORTS.map(p => {
      let style = '';
      if (p.side === 'top')    style = `left:${p.t * 100}%;top:0%;`;
      if (p.side === 'bottom') style = `left:${p.t * 100}%;top:100%;`;
      if (p.side === 'left')   style = `left:0%;top:${p.t * 100}%;`;
      if (p.side === 'right')  style = `left:100%;top:${p.t * 100}%;`;
      return `<span class="canvas-port" data-side="${p.side}" data-t="${p.t}" style="${style}" title="Drag to connect (hold Shift for free placement)"></span>`;
    }).join('');
  }

  function scheduleLiveSync(movedIds = null) {
    if (movedIds === null) {
      pendingMovedIds = null;
    } else if (pendingMovedIds !== null) {
      // merge movedIds into existing pending set
      for (const id of movedIds) pendingMovedIds.add(id);
    } else {
      pendingMovedIds = new Set(movedIds);
    }
    if (liveSyncRaf != null) return;
    liveSyncRaf = requestAnimationFrame(() => {
      liveSyncRaf = null;
      const ids = pendingMovedIds;
      pendingMovedIds = null;
      syncLivePositions(ids);
    });
  }

  function syncLivePositions(movedIds = null) {
    if (movedIds) {
      const byId = new Map(state.nodes.map(n => [n.id, n]));
      for (const id of movedIds) {
        const node = byId.get(id);
        const el = nodeEls.get(id);
        if (!node || !el) continue;
        el.style.left = `${node.x}px`;
        el.style.top = `${node.y}px`;
        el.style.width = `${node.w}px`;
        el.style.height = `${node.h}px`;
      }
    } else {
      for (const node of state.nodes) {
        const el = nodeEls.get(node.id);
        if (!el) continue;
        el.style.left = `${node.x}px`;
        el.style.top = `${node.y}px`;
        el.style.width = `${node.w}px`;
        el.style.height = `${node.h}px`;
      }
    }
    updateEdgesLive();
  }

  function renderNodes() {
    nodesLayer.innerHTML = '';
    nodeEls.clear();
    const ordered = state.nodes
      .map((n, idx) => ({ n, idx }))
      .sort((a, b) => ((a.n.type === 'group' ? 0 : 1) - (b.n.type === 'group' ? 0 : 1)) || ((a.n.zIndex ?? 0) - (b.n.zIndex ?? 0)) || (a.idx - b.idx))
      .map(entry => entry.n);
    const groupsById = new Map(state.nodes.filter(n => n.type === 'group').map(g => [g.id, g]));
    const pagesById = new Map(vaultNotes().map(p => [p.id, p]));

    for (const node of ordered) {
      const el = document.createElement('div');
      const selected = state.selectedNode === node.id;
      const spawning = node.id === lastSpawnedId;
      const pal = resolveNodeStyle(node);
      const linkedPage = node.linkedPageId ? pagesById.get(node.linkedPageId) : null;
      const parentGroup = node.parentGroupId ? groupsById.get(node.parentGroupId) : null;
      const attachedCount = node.type === 'group' ? state.nodes.filter(n => n.parentGroupId === node.id).length : 0;
      const svgShape = isSvgShape(node.type);
      const isTable = node.type === 'shape-table' || node.type === 'shape-table-header';
      const isFreehand = node.type === 'shape-freehand';

      el.className = `canvas-node type-${node.type} ${svgShape ? 'is-shape-node' : ''} ${isTable ? 'is-table-node' : ''} ${node.shadow ? 'has-shadow' : ''} ${selected ? 'is-selected' : ''} ${spawning ? 'is-spawning' : ''}`;
      if (spawning) {
        lastSpawnedId = null;
        el.addEventListener('animationend', () => el.classList.remove('is-spawning'), { once: true });
      }
      el.dataset.id = node.id;
      el.style.left = `${node.x}px`;
      el.style.top = `${node.y}px`;
      el.style.width = `${node.w}px`;
      el.style.height = `${node.h}px`;

      if (isTable) {
        const tbl = node.table || makeTableData(3, 3, node.type === 'shape-table-header');
        node.table = tbl;
        el.style.border = pal.strokeNone ? '1.5px solid transparent' : `1.5px solid ${pal.border}`;
        el.style.background = pal.fillNone ? 'transparent' : pal.bg;
        el.style.setProperty('--table-header-bg', `color-mix(in srgb, ${pal.strokeNone ? 'var(--line-strong)' : pal.border} 18%, var(--card))`);
        const rowsHtml = tbl.cells.map((row, r) => {
          const tag = tbl.headerRow && r === 0 ? 'th' : 'td';
          return `<tr>${row.map((val, c) => `<${tag} data-cell-r="${r}" data-cell-c="${c}">${h(val)}</${tag}>`).join('')}</tr>`;
        }).join('');
        el.innerHTML = `
          <table class="canvas-table-grid"><tbody>${rowsHtml}</tbody></table>
          ${renderPortElements()}
          ${opts.readOnly ? '' : '<span class="canvas-resize" title="Drag to resize"></span>'}
        `;
        el.querySelectorAll('td, th').forEach(cell => {
          cell.addEventListener('dblclick', ev => {
            ev.stopPropagation();
            if (opts.readOnly) return;
            pushHistory();
            const r = Number(cell.dataset.cellR);
            const c = Number(cell.dataset.cellC);
            const prev = tbl.cells[r]?.[c] ?? '';
            cell.contentEditable = 'true';
            cell.focus();
            const range = document.createRange();
            range.selectNodeContents(cell);
            const sel = window.getSelection();
            sel?.removeAllRanges();
            sel?.addRange(range);
            const finish = save => {
              cell.contentEditable = 'false';
              if (save) {
                tbl.cells[r][c] = cell.textContent.slice(0, 140);
                emitChange();
              } else {
                cell.textContent = prev;
              }
            };
            const stopPtr = pe => pe.stopPropagation();
            cell.addEventListener('pointerdown', stopPtr);
            cell.addEventListener('keydown', ke => {
              ke.stopPropagation();
              if (ke.key === 'Enter' && !ke.isComposing) { ke.preventDefault(); finish(true); }
              if (ke.key === 'Escape') { ke.preventDefault(); finish(false); }
            });
            cell.addEventListener('blur', () => {
              cell.removeEventListener('pointerdown', stopPtr);
              finish(true);
            }, { once: true });
          });
        });
      } else if (isFreehand) {
        el.style.background = 'transparent';
        el.style.border = 'none';
        el.innerHTML = `
          ${shapeBackgroundSvg(node.type, 'none', pal.border, node)}
          ${renderPortElements()}
          ${opts.readOnly ? '' : '<span class="canvas-resize" title="Drag to resize"></span>'}
        `;
      } else if (svgShape) {
        el.style.background = 'transparent';
        el.style.border = 'none';
        const showLabel = !['shape-hline', 'shape-vline', 'shape-brace-left', 'shape-brace-right', 'shape-zigzag'].includes(node.type);
        const pad = node.type === 'shape-diamond' ? '16px 22px' : (node.type === 'shape-callout' || node.type === 'shape-callout-left') ? '8px 12px 24px' : (node.type === 'shape-actor' || node.type === 'shape-user') ? '0 4px 4px' : '8px 14px';
        const alignStyle = (node.type === 'shape-actor' || node.type === 'shape-user') ? 'justify-content:flex-end;' : '';
        el.innerHTML = `
          ${shapeBackgroundSvg(node.type, pal.bg, pal.border, node)}
          ${showLabel ? `<div class="canvas-shape-content" style="padding: ${pad}; ${alignStyle}">
            <div class="canvas-node-title" style="white-space: normal; ${node.type === 'shape-heading' ? 'font-size:.95rem;font-weight:750;' : ''}">${h(node.title)}</div>
            ${node.body ? `<p class="canvas-node-body" style="margin-top: 2px; white-space: pre-line;">${h(node.body)}</p>` : ''}
            ${linkedPage ? `<button type="button" class="canvas-node-link-pill" data-open-linked>${h(linkedPage.title)} ↗</button>` : ''}
          </div>` : ''}
          ${renderPortElements()}
          ${opts.readOnly ? '' : '<span class="canvas-resize" title="Drag to resize"></span>'}
        `;
      } else {
        el.style.borderRadius = node.type === 'process' ? '18px' : '14px';
        el.style.border = pal.strokeNone
          ? '1.5px solid transparent'
          : node.type === 'group' ? `1.5px dashed ${pal.border}` : `1.5px solid ${pal.border}`;
        el.style.background = pal.fillNone
          ? 'transparent'
          : node.type === 'group' ? `color-mix(in srgb, ${pal.border} 7%, transparent)` : pal.bg;
        el.style.boxShadow = node.type === 'group' ? 'none' : '0 2px 10px rgb(0 0 0 / .05)';
        el.style.padding = '10px 12px';
        el.innerHTML = `
          <div class="canvas-node-head">
            <span class="canvas-node-title">${h(node.title)}</span>
            <span style="display: inline-flex; align-items: center; gap: 4px; flex: 0 0 auto;">
              ${node.type === 'group' && attachedCount ? `<span class="canvas-node-count">${attachedCount}</span>` : ''}
              ${parentGroup ? `<span class="canvas-node-parent-dot" style="background: ${CANVAS_COLORS[parentGroup.color]?.border || 'var(--orange)'};" title="Attached to ${h(parentGroup.title)}"></span>` : ''}
              ${node.badge ? `<span class="canvas-node-badge" style="background: ${pal.badgeBg}; color: ${pal.badgeText};">${h(node.badge)}</span>` : ''}
            </span>
          </div>
          ${node.type !== 'group' && node.body ? `<p class="canvas-node-body">${h(node.body)}</p>` : ''}
          ${linkedPage ? `<button type="button" class="canvas-node-link-btn" data-open-linked><span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${h(linkedPage.title)}</span><span>Open ↗</span></button>` : ''}
          ${renderPortElements()}
          ${opts.readOnly ? '' : '<span class="canvas-resize" title="Drag to resize"></span>'}
        `;
      }

      el.querySelector('[data-open-linked]')?.addEventListener('pointerdown', e => e.stopPropagation());
      el.querySelector('[data-open-linked]')?.addEventListener('click', e => {
        e.stopPropagation();
        if (linkedPage) opts.onOpenNote?.(linkedPage.id);
      });

      // Drop a Vault Page onto any card/shape to link it
      el.addEventListener('dragover', e => {
        if (opts.readOnly) return;
        if (e.dataTransfer.types.includes('application/x-skrih-canvas-page')) {
          e.preventDefault(); e.stopPropagation();
          el.classList.add('is-page-drop-target');
        }
      });
      el.addEventListener('dragleave', () => el.classList.remove('is-page-drop-target'));
      el.addEventListener('drop', e => {
        el.classList.remove('is-page-drop-target');
        if (opts.readOnly) return;
        const pageId = e.dataTransfer.getData('application/x-skrih-canvas-page');
        if (!pageId) return;
        e.preventDefault(); e.stopPropagation();
        const page = pagesById.get(pageId);
        if (!page) return;
        node.linkedPageId = page.id;
        state.selectedNode = node.id; state.selectedEdge = null;
        render();
        emitChange();
        showToast(`Linked “${page.title}” to “${node.title}”`);
      });

      el.addEventListener('contextmenu', e => {
        e.preventDefault(); e.stopPropagation();
        state.selectedNode = node.id; state.selectedEdge = null; render();
        openNodeContextMenu(e.clientX, e.clientY, node);
      });

      el.addEventListener('pointerdown', e => {
        if (e.button === 2 || e.target.closest('.canvas-port') || e.target.closest('.canvas-resize') || e.target.closest('[data-open-linked]')) return;
        e.stopPropagation();
        closeContextMenu();
        cancelCameraAnim();
        cancelSettleAnim(true);
        if (state.selectedNode !== node.id || state.selectedEdge !== null) {
          state.selectedNode = node.id;
          state.selectedEdge = null;
          syncSelectionUI();
        }
        if (opts.readOnly) return;
        const startClient = { x: e.clientX, y: e.clientY };
        const startPos = { x: node.x, y: node.y };
        const attachedChildren = node.type === 'group'
          ? state.nodes.filter(n => n.parentGroupId === node.id).map(n => ({ node: n, x: n.x, y: n.y }))
          : [];
        const movedIds = [node.id, ...attachedChildren.map(c => c.node.id)];
        let moved = false;

        const onMove = ev => {
          const dx = (ev.clientX - startClient.x) / state.zoom;
          const dy = (ev.clientY - startClient.y) / state.zoom;
          if (!moved && Math.hypot(dx, dy) > 3) {
            moved = true;
            isInteracting = true;
            pushHistory();
            el.classList.add('is-dragging');
          }
          if (!moved) return;
          node.x = startPos.x + dx;
          node.y = startPos.y + dy;
          for (const c of attachedChildren) { c.node.x = c.x + dx; c.node.y = c.y + dy; }
          scheduleLiveSync(movedIds);
          updateDwellCandidate(node);
        };

        const onUp = ev => {
          isInteracting = false;
          el.classList.remove('is-dragging');
          if (liveSyncRaf != null) {
            cancelAnimationFrame(liveSyncRaf);
            liveSyncRaf = null;
            pendingMovedIds = null;
          }
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          let structureChanged = false;
          if (dwell.ready && dwell.groupId && dwell.cardIds.length) {
            const targetGroup = state.nodes.find(n => n.id === dwell.groupId);
            for (const cid of dwell.cardIds) { const child = state.nodes.find(n => n.id === cid); if (child) child.parentGroupId = dwell.groupId; }
            showToast(`Attached to “${targetGroup?.title || 'Domain'}”`);
            structureChanged = true;
          } else if (moved && node.type !== 'group' && node.parentGroupId) {
            const currentParent = state.nodes.find(g => g.id === node.parentGroupId);
            if (currentParent && !rectsOverlap(currentParent, node)) { node.parentGroupId = ''; showToast(`Detached from “${currentParent.title}”`); structureChanged = true; }
          }
          clearDwellUI();
          if (!moved) {
            if (structureChanged) { render(); emitChange(); }
            return;
          }
          const targetX = ev.shiftKey ? Math.round(node.x) : snapVal(node.x);
          const targetY = ev.shiftKey ? Math.round(node.y) : snapVal(node.y);
          const childTargets = attachedChildren.map(c => ({
            node: c.node,
            fromX: c.node.x,
            fromY: c.node.y,
            toX: c.x + (targetX - startPos.x),
            toY: c.y + (targetY - startPos.y),
          }));
          const finishSettle = () => {
            node.x = targetX;
            node.y = targetY;
            for (const c of childTargets) { c.node.x = c.toX; c.node.y = c.toY; }
            if (structureChanged) render();
            else syncLivePositions(movedIds);
            emitChange();
          };
          if ((Math.abs(targetX - node.x) > 0.5 || Math.abs(targetY - node.y) > 0.5) && !prefersReducedMotion()) {
            const fromX = node.x;
            const fromY = node.y;
            const startTime = performance.now();
            const duration = isStandardMotion() ? 160 : 210;
            const overshoot = isStandardMotion() ? 0 : 0.08;
            activeSettleFinish = finishSettle;
            const tick = now => {
              if (destroyed) { settleAnimRaf = null; activeSettleFinish = null; return; }
              const rawT = Math.min(1, (now - startTime) / duration);
              let progress;
              if (overshoot > 0) {
                const inv = 1 - rawT;
                progress = 1 - Math.pow(inv, 3) + Math.sin(rawT * Math.PI) * overshoot * inv;
              } else {
                progress = 1 - Math.pow(1 - rawT, 2.6);
              }
              node.x = fromX + (targetX - fromX) * progress;
              node.y = fromY + (targetY - fromY) * progress;
              for (const c of childTargets) {
                c.node.x = c.fromX + (c.toX - c.fromX) * progress;
                c.node.y = c.fromY + (c.toY - c.fromY) * progress;
              }
              syncLivePositions(movedIds);
              if (rawT < 1) {
                settleAnimRaf = requestAnimationFrame(tick);
              } else {
                settleAnimRaf = null;
                activeSettleFinish = null;
                finishSettle();
              }
            };
            settleAnimRaf = requestAnimationFrame(tick);
          } else {
            finishSettle();
          }
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });

      el.addEventListener('dblclick', e => {
        if (e.target.closest('td, th')) return;
        e.stopPropagation();
        if (opts.readOnly) return;
        const titleEl = el.querySelector('.canvas-node-title');
        if (!titleEl) return;
        pushHistory();
        const prev = node.title;
        titleEl.contentEditable = 'true';
        titleEl.focus();
        const range = document.createRange();
        range.selectNodeContents(titleEl);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        const finish = save => {
          titleEl.contentEditable = 'false';
          if (save) {
            node.title = titleEl.textContent.trim() || prev;
            emitChange();
          }
          render();
        };
        titleEl.addEventListener('pointerdown', ev => ev.stopPropagation());
        titleEl.addEventListener('keydown', ev => {
          ev.stopPropagation();
          if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); finish(true); }
          if (ev.key === 'Escape') { ev.preventDefault(); finish(false); }
        });
        titleEl.addEventListener('blur', () => finish(true), { once: true });
      });

      el.querySelector('.canvas-resize')?.addEventListener('pointerdown', e => {
        e.stopPropagation();
        if (opts.readOnly) return;
        cancelCameraAnim();
        cancelSettleAnim(true);
        isInteracting = true;
        pushHistory();
        const start = { x: e.clientX, y: e.clientY, w: node.w, h: node.h };
        const onMove = ev => {
          node.w = Math.max(110, start.w + (ev.clientX - start.x) / state.zoom);
          node.h = Math.max(50, start.h + (ev.clientY - start.y) / state.zoom);
          scheduleLiveSync([node.id]);
        };
        const onUp = ev => {
          isInteracting = false;
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          if (!ev.shiftKey) {
            node.w = Math.max(110, snapVal(node.w));
            node.h = Math.max(50, snapVal(node.h));
          } else {
            node.w = Math.max(110, Math.round(node.w));
            node.h = Math.max(50, Math.round(node.h));
          }
          syncLivePositions([node.id]);
          emitChange();
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });

      el.querySelectorAll('.canvas-port').forEach(port => {
        port.addEventListener('pointerdown', e => {
          e.stopPropagation();
          if (opts.readOnly) return;
          const fromObj = { nodeId: node.id, side: port.dataset.side, t: Number(port.dataset.t) };
          const startPt = resolveEndpoint(fromObj, new Map([[node.id, node]]));
          viewportEl.classList.add('is-connecting');
          draftEdge.removeAttribute('hidden');

          const onMove = ev => {
            const wpt = clientToWorld(ev.clientX, ev.clientY);
            clearSnapHighlights();
            let endPt = wpt;
            if (!ev.shiftKey) {
              const snap = findNearestPort(wpt, node.id);
              if (snap) {
                endPt = { x: snap.x, y: snap.y };
                q(`.canvas-node[data-id="${CSS.escape(snap.nodeId)}"] .canvas-port[data-side="${snap.side}"][data-t="${snap.t}"]`)?.classList.add('is-snap-active');
              }
            }
            draftEdge.setAttribute('d', `M ${startPt.x} ${startPt.y} L ${endPt.x} ${endPt.y}`);
          };
          const onUp = ev => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            viewportEl.classList.remove('is-connecting');
            clearSnapHighlights();
            draftEdge.setAttribute('hidden', '');
            const wpt = clientToWorld(ev.clientX, ev.clientY);
            if (Math.hypot(wpt.x - startPt.x, wpt.y - startPt.y) < 12) return;
            const created = {
              id: nextId('e'),
              from: fromObj,
              to: computeDropEndpoint(wpt, ev.shiftKey, node.id),
              label: '',
              routing: 'orthogonal',
              lineStyle: 'solid',
              width: 2,
              startHead: 'none',
              endHead: 'arrow',
              color: 'default',
              waypoints: [],
            };
            state.edges.push(created);
            state.selectedEdge = created.id; state.selectedNode = null;
            render();
            emitChange();
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        });
      });

      nodeEls.set(node.id, el);
      nodesLayer.append(el);
    }
  }

  function renderInspector() {
    const body = q('[data-canvas-insp-body]');
    const kind = q('[data-canvas-insp-kind]');
    const delBtn = q('[data-canvas-delete]');
    const node = state.nodes.find(n => n.id === state.selectedNode);
    const edge = state.edges.find(e => e.id === state.selectedEdge);
    delBtn.hidden = opts.readOnly || (!node && !edge);

    if (node) {
      kind.textContent = node.type.replace('shape-', '');
      const parentGroup = node.parentGroupId ? state.nodes.find(g => g.id === node.parentGroupId) : null;
      const pages = vaultNotes();
      const ro = opts.readOnly ? 'disabled' : '';
      const isTable = node.type === 'shape-table' || node.type === 'shape-table-header';
      body.innerHTML = `
        <label class="canvas-insp-field">
          <span class="canvas-insp-label">Title</span>
          <input data-insp-title type="text" class="canvas-insp-input" value="${h(node.title)}" ${ro} />
        </label>
        ${!isSvgShape(node.type) ? `
        <label class="canvas-insp-field">
          <span class="canvas-insp-label">Badge / Lifecycle</span>
          <input data-insp-badge type="text" class="canvas-insp-input" value="${h(node.badge || '')}" placeholder="Active, Plan, Domain…" ${ro} />
        </label>` : ''}
        ${isTable ? `
        <div class="canvas-insp-field">
          <span class="canvas-insp-label">Table structure</span>
          <div class="canvas-insp-row">
            <button type="button" class="canvas-insp-btn" data-table-add-row ${ro}>+ Row</button>
            <button type="button" class="canvas-insp-btn" data-table-del-row ${ro}>− Row</button>
          </div>
          <div class="canvas-insp-row">
            <button type="button" class="canvas-insp-btn" data-table-add-col ${ro}>+ Col</button>
            <button type="button" class="canvas-insp-btn" data-table-del-col ${ro}>− Col</button>
          </div>
          <label style="display:flex;align-items:center;gap:6px;font-size:.6875rem;color:var(--text-2);cursor:pointer;margin-top:2px;">
            <input type="checkbox" data-table-header-toggle ${node.table?.headerRow ? 'checked' : ''} ${ro} />
            Header row
          </label>
        </div>` : ''}
        <label class="canvas-insp-field">
          <span class="canvas-insp-label">Linked Skrih Page</span>
          <select data-insp-page class="canvas-insp-select" ${ro}>
            <option value="">None (unlinked)</option>
            ${pages.map(p => `<option value="${h(p.id)}" ${node.linkedPageId === p.id ? 'selected' : ''}>${h(p.folder ? `${p.folder} / ${p.title}` : p.title)}</option>`).join('')}
          </select>
        </label>
        ${node.linkedPageId ? `<button type="button" class="canvas-insp-btn canvas-insp-btn--accent" data-insp-open-page>Open Linked Page ↗</button>` : ''}
        ${node.type !== 'group' && !isTable && node.type !== 'shape-freehand' ? `
        <div class="canvas-insp-field">
          <span class="canvas-insp-label">Domain attachment</span>
          <div class="canvas-insp-row" style="align-items: center;">
            <span style="flex:1; font-size:.6875rem; color: var(--text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${parentGroup ? h(parentGroup.title) : 'Not attached (hold over domain ~1.2s)'}</span>
            ${parentGroup && !opts.readOnly ? '<button type="button" class="canvas-insp-btn" style="flex:0 0 auto;" data-insp-detach>Detach</button>' : ''}
          </div>
        </div>
        <label class="canvas-insp-field">
          <span class="canvas-insp-label">Notes</span>
          <textarea data-insp-body rows="3" class="canvas-insp-textarea" ${ro}>${h(node.body || '')}</textarea>
        </label>` : ''}
        <div class="canvas-insp-field">
          <span class="canvas-insp-label">Color</span>
          <div class="canvas-insp-swatches">
            ${Object.entries(CANVAS_COLORS).map(([key, val]) => `<button type="button" data-insp-color="${key}" title="${val.label}" class="canvas-insp-swatch ${node.color === key ? 'is-active' : ''}" style="background: ${val.border};" ${ro}></button>`).join('')}
          </div>
        </div>
        <div class="canvas-insp-field">
          <span class="canvas-insp-label">Fill & Stroke</span>
          <div class="canvas-insp-row">
            <button type="button" class="canvas-insp-btn" data-insp-fill-none ${ro}>${node.fill === 'none' ? 'Restore Fill' : 'No Fill'}</button>
            <button type="button" class="canvas-insp-btn" data-insp-stroke-none ${ro}>${node.stroke === 'none' ? 'Restore Line' : 'No Border'}</button>
          </div>
          <label style="display:flex;align-items:center;gap:6px;font-size:.6875rem;color:var(--text-2);cursor:pointer;margin-top:2px;">
            <input type="checkbox" data-insp-shadow ${node.shadow ? 'checked' : ''} ${ro} />
            Drop shadow
          </label>
        </div>
        ${opts.readOnly ? '' : `
        <div class="canvas-insp-row">
          <button type="button" class="canvas-insp-btn" data-insp-front>Front</button>
          <button type="button" class="canvas-insp-btn" data-insp-back>Back</button>
        </div>
        <button type="button" class="canvas-insp-btn canvas-insp-btn--danger" data-insp-delete>Remove</button>`}
      `;
      q('[data-insp-title]', body)?.addEventListener('input', e => { node.title = e.target.value; patchNodeVisuals(node); emitChange(); });
      q('[data-insp-badge]', body)?.addEventListener('input', e => {
        node.badge = e.target.value;
        const badgeEl = nodeEls.get(node.id)?.querySelector('.canvas-node-badge');
        if (badgeEl && node.badge) badgeEl.textContent = node.badge;
        else renderNodes();
        emitChange();
      });
      q('[data-insp-body]', body)?.addEventListener('input', e => {
        node.body = e.target.value;
        const bodyEl = nodeEls.get(node.id)?.querySelector('.canvas-node-body');
        if (bodyEl && node.body) bodyEl.textContent = node.body;
        else renderNodes();
        emitChange();
      });
      q('[data-insp-page]', body)?.addEventListener('change', e => { node.linkedPageId = e.target.value; render(); emitChange(); });
      q('[data-insp-open-page]', body)?.addEventListener('click', () => opts.onOpenNote?.(node.linkedPageId));
      q('[data-insp-detach]', body)?.addEventListener('click', () => { node.parentGroupId = ''; render(); emitChange(); });
      body.querySelectorAll('[data-insp-color]').forEach(btn => btn.addEventListener('click', () => {
        node.color = btn.dataset.inspColor;
        delete node.fill;
        delete node.stroke;
        body.querySelectorAll('[data-insp-color]').forEach(b => b.classList.toggle('is-active', b === btn));
        patchNodeVisuals(node);
        emitChange();
      }));
      q('[data-insp-fill-none]', body)?.addEventListener('click', () => {
        pushHistory();
        if (node.fill === 'none') delete node.fill; else node.fill = 'none';
        patchNodeVisuals(node); renderInspector(); emitChange();
      });
      q('[data-insp-stroke-none]', body)?.addEventListener('click', () => {
        pushHistory();
        if (node.stroke === 'none') delete node.stroke; else node.stroke = 'none';
        patchNodeVisuals(node); renderInspector(); emitChange();
      });
      q('[data-insp-shadow]', body)?.addEventListener('change', e => {
        pushHistory();
        if (e.target.checked) node.shadow = true; else delete node.shadow;
        patchNodeVisuals(node); emitChange();
      });
      q('[data-insp-front]', body)?.addEventListener('click', bringToFront);
      q('[data-insp-back]', body)?.addEventListener('click', sendToBack);
      q('[data-table-add-row]', body)?.addEventListener('click', () => {
        if (!node.table || node.table.rows >= 12) return;
        pushHistory();
        node.table.rows += 1;
        node.table.cells.push(new Array(node.table.cols).fill(''));
        node.h = Math.max(node.h, node.table.rows * 34);
        renderNodes(); renderEdges(); emitChange();
      });
      q('[data-table-del-row]', body)?.addEventListener('click', () => {
        if (!node.table || node.table.rows <= 1) return;
        pushHistory();
        node.table.rows -= 1;
        node.table.cells.pop();
        renderNodes(); renderEdges(); emitChange();
      });
      q('[data-table-add-col]', body)?.addEventListener('click', () => {
        if (!node.table || node.table.cols >= 10) return;
        pushHistory();
        node.table.cols += 1;
        node.table.cells.forEach((row, r) => row.push(node.table.headerRow && r === 0 ? `Col ${node.table.cols}` : ''));
        node.w = Math.max(node.w, node.table.cols * 88);
        renderNodes(); renderEdges(); emitChange();
      });
      q('[data-table-del-col]', body)?.addEventListener('click', () => {
        if (!node.table || node.table.cols <= 1) return;
        pushHistory();
        node.table.cols -= 1;
        node.table.cells.forEach(row => row.pop());
        renderNodes(); renderEdges(); emitChange();
      });
      q('[data-table-header-toggle]', body)?.addEventListener('change', e => {
        if (!node.table) return;
        pushHistory();
        node.table.headerRow = e.target.checked;
        renderNodes(); emitChange();
      });
      q('[data-insp-delete]', body)?.addEventListener('click', deleteSelected);
      return;
    }

    if (edge) {
      kind.textContent = 'Arrow';
      const ro = opts.readOnly ? 'disabled' : '';
      const seg = (prop, val, label, active) => `<button type="button" data-edge-prop="${prop}" data-edge-val="${val}" class="${active ? 'is-active' : ''}" ${ro}>${label}</button>`;
      body.innerHTML = `
        <label class="canvas-insp-field">
          <span class="canvas-insp-label">Arrow label (or double-click arrow)</span>
          <input data-edge-label type="text" class="canvas-insp-input" value="${h(edge.label || '')}" placeholder="e.g. OAuth PKCE, Syncs…" ${ro} />
        </label>
        <div class="canvas-insp-field">
          <span class="canvas-insp-label">Routing</span>
          <div class="canvas-insp-seg">
            ${seg('routing', 'straight', 'Straight', edge.routing === 'straight')}
            ${seg('routing', 'orthogonal', 'Elbow', edge.routing === 'orthogonal')}
            ${seg('routing', 'curved', 'Curved', edge.routing === 'curved')}
          </div>
        </div>
        <div class="canvas-insp-field">
          <span class="canvas-insp-label">Line style</span>
          <div class="canvas-insp-seg">
            ${seg('lineStyle', 'solid', 'Solid', (edge.lineStyle || 'solid') === 'solid')}
            ${seg('lineStyle', 'dashed', 'Dashed', edge.lineStyle === 'dashed')}
            ${seg('lineStyle', 'dotted', 'Dotted', edge.lineStyle === 'dotted')}
          </div>
        </div>
        <div class="canvas-insp-field">
          <span class="canvas-insp-label">Thickness</span>
          <div class="canvas-insp-seg">
            ${seg('width', '1.5', 'Thin', (edge.width || 2) === 1.5)}
            ${seg('width', '2', 'Medium', (edge.width || 2) === 2)}
            ${seg('width', '3.5', 'Bold', (edge.width || 2) === 3.5)}
          </div>
        </div>
        <div class="canvas-insp-row">
          <label class="canvas-insp-field" style="flex:1;">
            <span class="canvas-insp-label">Start head</span>
            <select data-edge-start class="canvas-insp-select" ${ro}>
              ${[['none', 'None'], ['arrow', 'Arrow'], ['open', 'Open'], ['diamond', 'Diamond'], ['circle', 'Dot']].map(([v, l]) => `<option value="${v}" ${(edge.startHead || 'none') === v ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </label>
          <label class="canvas-insp-field" style="flex:1;">
            <span class="canvas-insp-label">End head</span>
            <select data-edge-end class="canvas-insp-select" ${ro}>
              ${[['none', 'None'], ['arrow', 'Arrow'], ['open', 'Open'], ['diamond', 'Diamond'], ['circle', 'Dot']].map(([v, l]) => `<option value="${v}" ${(edge.endHead || 'arrow') === v ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </label>
        </div>
        <div class="canvas-insp-field">
          <span class="canvas-insp-label">Arrow color</span>
          <div class="canvas-insp-swatches">
            ${EDGE_COLORS.map(c => `<button type="button" data-edge-color="${c.id}" title="${c.label}" class="canvas-insp-swatch ${(edge.color || 'default') === c.id ? 'is-active' : ''}" style="background: ${c.hex};" ${ro}></button>`).join('')}
          </div>
        </div>
        ${opts.readOnly ? '' : `
        <div class="canvas-insp-row">
          <button type="button" class="canvas-insp-btn" data-edge-reverse>Reverse ↔</button>
          <button type="button" class="canvas-insp-btn" data-edge-reset-bends>Reset bends</button>
        </div>
        <button type="button" class="canvas-insp-btn canvas-insp-btn--danger" data-edge-delete>Delete arrow</button>`}
      `;
      q('[data-edge-label]', body)?.addEventListener('input', e => { edge.label = e.target.value; renderEdges(); emitChange(); });
      body.querySelectorAll('[data-edge-prop]').forEach(btn => btn.addEventListener('click', () => {
        const prop = btn.dataset.edgeProp;
        edge[prop] = prop === 'width' ? Number(btn.dataset.edgeVal) : btn.dataset.edgeVal;
        render(); emitChange();
      }));
      q('[data-edge-start]', body)?.addEventListener('change', e => { edge.startHead = e.target.value; renderEdges(); emitChange(); });
      q('[data-edge-end]', body)?.addEventListener('change', e => { edge.endHead = e.target.value; renderEdges(); emitChange(); });
      body.querySelectorAll('[data-edge-color]').forEach(btn => btn.addEventListener('click', () => { edge.color = btn.dataset.edgeColor; render(); emitChange(); }));
      q('[data-edge-reverse]', body)?.addEventListener('click', () => { [edge.from, edge.to] = [edge.to, edge.from]; edge.waypoints = (edge.waypoints || []).slice().reverse(); render(); emitChange(); });
      q('[data-edge-reset-bends]', body)?.addEventListener('click', () => { edge.waypoints = []; render(); emitChange(); });
      q('[data-edge-delete]', body)?.addEventListener('click', deleteSelected);
      return;
    }

    kind.textContent = 'Board';
    body.innerHTML = `
      <div style="padding: 10px; border-radius: 10px; border: 1px solid var(--line-soft); background: var(--card); font-size: .6875rem; color: var(--text-2); display: flex; flex-direction: column; gap: 4px;">
        <strong style="color: var(--ink);">Canvas summary</strong>
        <span>${state.nodes.length} items · ${state.edges.length} arrows</span>
        <span>${state.nodes.filter(n => n.linkedPageId).length} linked Skrih pages</span>
      </div>
      <label style="display: flex; align-items: center; gap: 6px; font-size: .6875rem; color: var(--text-2); cursor: pointer;">
        <input type="checkbox" data-canvas-snap-toggle ${state.snap ? 'checked' : ''} />
        Snap to 20px grid
      </label>
      <div style="padding: 10px; border-radius: 10px; border: 1px solid var(--line-soft); background: var(--card); font-size: .625rem; line-height: 1.55; color: var(--text-3);">
        <strong style="color: var(--ink); display: block; margin-bottom: 4px;">Tips</strong>
        • Drag from any of the 14 snap dots on a card to connect arrows (hold <strong>Shift</strong> for free placement).<br/>
        • Double-click an arrow to add a label, or drag its bend dots to reshape.<br/>
        • Hold a card or Domain over another for ~1.2s until it glows to attach.<br/>
        • Drop a Vault Page onto any card to link it.
      </div>
    `;
    q('[data-canvas-snap-toggle]', body)?.addEventListener('change', e => { state.snap = e.target.checked; });
  }

  function fitToView() {
    if (!state.nodes.length) { animateCameraTo(24, 24, 1, 340); return; }
    const rect = viewportEl.getBoundingClientRect();
    const minX = Math.min(...state.nodes.map(n => n.x)) - 36;
    const minY = Math.min(...state.nodes.map(n => n.y)) - 36;
    const maxX = Math.max(...state.nodes.map(n => n.x + n.w)) + 36;
    const maxY = Math.max(...state.nodes.map(n => n.y + n.h)) + 48;
    const targetZoom = Math.max(0.45, Math.min(1.15, Math.min(rect.width / Math.max(1, maxX - minX), rect.height / Math.max(1, maxY - minY))));
    const targetPanX = (rect.width - (maxX - minX) * targetZoom) / 2 - minX * targetZoom;
    const targetPanY = (rect.height - (maxY - minY) * targetZoom) / 2 - minY * targetZoom;
    animateCameraTo(targetPanX, targetPanY, targetZoom, 340);
  }

  function render() {
    applySidebarSizes();
    applyTransform();
    renderNodes();
    renderEdges();
    renderInspector();
    syncToolbarState();
  }

  // Palette drag & click
  container.querySelectorAll('[data-canvas-palette] [data-add]').forEach(btn => {
    btn.addEventListener('click', () => addNode(btn.dataset.add));
    btn.addEventListener('dragstart', e => {
      if (opts.readOnly) { e.preventDefault(); return; }
      e.dataTransfer.setData('application/x-skrih-canvas-add', btn.dataset.add);
      e.dataTransfer.effectAllowed = 'copy';
    });
  });

  // Board drop target
  viewportEl.addEventListener('dragover', e => {
    if (opts.readOnly) return;
    if (e.dataTransfer.types.includes('application/x-skrih-canvas-add') || e.dataTransfer.types.includes('application/x-skrih-canvas-page') || e.dataTransfer.types.includes('application/x-skrih-canvas-scratch')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      viewportEl.classList.add('is-board-drop');
    }
  });
  viewportEl.addEventListener('dragleave', e => { if (!viewportEl.contains(e.relatedTarget)) viewportEl.classList.remove('is-board-drop'); });
  viewportEl.addEventListener('drop', e => {
    viewportEl.classList.remove('is-board-drop');
    if (opts.readOnly) return;
    const addType = e.dataTransfer.getData('application/x-skrih-canvas-add');
    const pageId = e.dataTransfer.getData('application/x-skrih-canvas-page');
    const scratchIdx = e.dataTransfer.getData('application/x-skrih-canvas-scratch');
    if (!addType && !pageId && scratchIdx === '') return;
    e.preventDefault();
    const pt = clientToWorld(e.clientX, e.clientY);
    if (scratchIdx !== '') {
      const entry = state.scratchpad[Number(scratchIdx)];
      if (entry) addNode(entry.type, { ...(entry.template || {}), x: snapVal(pt.x - 80), y: snapVal(pt.y - 45) });
    } else if (addType?.startsWith('free-')) {
      addNode(addType, { x: snapVal(pt.x), y: snapVal(pt.y) });
    } else if (addType) {
      addNode(addType, { x: snapVal(pt.x - 90), y: snapVal(pt.y - 45) });
    } else if (pageId) {
      const page = vaultNotes().find(p => p.id === pageId);
      if (page) addPageReference(page, { x: snapVal(pt.x - 110), y: snapVal(pt.y - 50) });
    }
  });

  // Scratchpad drop target & pin button
  const scratchDrop = q('[data-canvas-scratchpad-drop]');
  scratchDrop?.addEventListener('dragover', e => {
    if (opts.readOnly) return;
    if (e.dataTransfer.types.includes('application/x-skrih-canvas-add')) {
      e.preventDefault();
      scratchDrop.classList.add('is-dragover');
    }
  });
  scratchDrop?.addEventListener('dragleave', () => scratchDrop.classList.remove('is-dragover'));
  scratchDrop?.addEventListener('drop', e => {
    scratchDrop.classList.remove('is-dragover');
    if (opts.readOnly) return;
    const type = e.dataTransfer.getData('application/x-skrih-canvas-add');
    if (!type) return;
    e.preventDefault();
    const meta = LIB_ITEMS_BY_ID.get(type);
    state.scratchpad.push({ type, label: meta?.label || type, template: {} });
    writeScratchpad(state.scratchpad);
    renderScratchpad();
    showToast(`Pinned “${meta?.label || type}” to Scratchpad`);
  });
  q('[data-canvas-pin-selected]')?.addEventListener('click', e => {
    e.preventDefault(); e.stopPropagation();
    const node = state.nodes.find(n => n.id === state.selectedNode);
    if (!node) { showToast('Select a card or shape on the canvas first to pin it'); return; }
    state.scratchpad.push({
      type: node.type,
      label: node.title || node.type,
      template: {
        title: node.title, badge: node.badge, color: node.color, body: node.body,
        w: node.w, h: node.h,
        ...(node.fill ? { fill: node.fill } : {}),
        ...(node.stroke ? { stroke: node.stroke } : {}),
        ...(node.shadow ? { shadow: true } : {}),
        ...(node.table ? { table: structuredClone(node.table) } : {}),
        ...(node.points ? { points: structuredClone(node.points) } : {}),
      },
    });
    writeScratchpad(state.scratchpad);
    renderScratchpad();
    showToast(`Pinned “${node.title}” to Scratchpad`);
  });

  // Board pan, freehand sketch & right-click context menu
  viewportEl.addEventListener('pointerdown', e => {
    if (e.button === 2 || e.target.closest('.canvas-node') || e.target.closest('.canvas-edge-label') || e.target.closest('.canvas-dock') || e.target.closest('.canvas-edge-handle') || e.target.closest('.canvas-edge-ghost')) return;
    closeContextMenu();
    closeShapesPopover();
    closeToolPopover();
    cancelCameraAnim();
    cancelSettleAnim(true);

    if (state.drawMode && !opts.readOnly) {
      e.preventDefault();
      const rawPts = [clientToWorld(e.clientX, e.clientY)];
      const strokeCol = CANVAS_COLORS[state.defaultStroke]?.border || 'var(--orange)';
      draftEdge.removeAttribute('hidden');
      draftEdge.setAttribute('stroke', strokeCol);
      draftEdge.setAttribute('stroke-width', '2.5');
      draftEdge.setAttribute('stroke-dasharray', 'none');
      draftEdge.setAttribute('stroke-linecap', 'round');
      draftEdge.setAttribute('d', `M ${rawPts[0].x} ${rawPts[0].y}`);
      const onDrawMove = ev => {
        const pt = clientToWorld(ev.clientX, ev.clientY);
        const last = rawPts[rawPts.length - 1];
        if (Math.hypot(pt.x - last.x, pt.y - last.y) < 3) return;
        rawPts.push(pt);
        let d = `M ${rawPts[0].x} ${rawPts[0].y}`;
        for (let i = 1; i < rawPts.length; i++) d += ` L ${rawPts[i].x} ${rawPts[i].y}`;
        draftEdge.setAttribute('d', d);
      };
      const onDrawUp = () => {
        window.removeEventListener('pointermove', onDrawMove);
        window.removeEventListener('pointerup', onDrawUp);
        window.removeEventListener('pointercancel', onDrawUp);
        draftEdge.setAttribute('hidden', '');
        draftEdge.setAttribute('stroke-dasharray', '5 4');
        draftEdge.setAttribute('stroke-width', '2');
        draftEdge.setAttribute('stroke', 'var(--orange)');
        if (rawPts.length < 2) return;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const p of rawPts) {
          if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
        }
        const pad = 10;
        const x = minX - pad;
        const y = minY - pad;
        const w = Math.max(24, maxX - minX + pad * 2);
        const hBox = Math.max(24, maxY - minY + pad * 2);
        const norm = rawPts.map(p => [Number(((p.x - x) / w).toFixed(4)), Number(((p.y - y) / hBox).toFixed(4))]);
        addNode('shape-freehand', { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(hBox), color: state.defaultStroke, fill: 'none', points: norm });
      };
      window.addEventListener('pointermove', onDrawMove);
      window.addEventListener('pointerup', onDrawUp);
      window.addEventListener('pointercancel', onDrawUp);
      return;
    }

    if (state.selectedNode !== null || state.selectedEdge !== null) {
      state.selectedNode = null;
      state.selectedEdge = null;
      syncSelectionUI();
    }
    viewportEl.classList.add('is-panning');
    const start = { x: e.clientX, y: e.clientY, panX: state.panX, panY: state.panY };
    let panned = false;
    const onMove = ev => {
      const dx = ev.clientX - start.x;
      const dy = ev.clientY - start.y;
      if (!panned && Math.hypot(dx, dy) > 2) {
        panned = true;
        isInteracting = true;
      }
      if (!panned) return;
      state.panX = start.panX + dx;
      state.panY = start.panY + dy;
      if (panRaf == null) {
        panRaf = requestAnimationFrame(() => { panRaf = null; applyTransform(); });
      }
    };
    const onUp = () => {
      isInteracting = false;
      viewportEl.classList.remove('is-panning');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (panRaf != null) { cancelAnimationFrame(panRaf); panRaf = null; applyTransform(); }
      if (panned) emitChange();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });

  viewportEl.addEventListener('contextmenu', e => {
    if (e.target.closest('.canvas-node') || e.target.closest('.canvas-edge-label')) return;
    e.preventDefault();
    if (opts.readOnly) return;
    const pt = clientToWorld(e.clientX, e.clientY);
    openContextMenu(e.clientX, e.clientY, [
      { heading: 'Add here' },
      { label: 'System card', action: () => addNode('system', { x: snapVal(pt.x - 100), y: snapVal(pt.y - 45) }) },
      { label: 'Domain zone', action: () => addNode('group', { x: snapVal(pt.x - 140), y: snapVal(pt.y - 100) }) },
      { label: 'Sticky note', action: () => addNode('sticky', { x: snapVal(pt.x - 100), y: snapVal(pt.y - 45) }) },
      { label: 'Draggable arrow', action: () => addFreeArrow(snapVal(pt.x), snapVal(pt.y)) },
      { sep: true },
      { label: 'Fit to view', action: fitToView },
    ]);
  });

  viewportEl.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      if (cameraAnimRaf != null) {
        cancelAnimationFrame(cameraAnimRaf);
        cameraAnimRaf = null;
        viewportEl.classList.remove('is-animating-camera');
      }
      const factor = Math.exp(-e.deltaY * 0.006);
      const rect = viewportEl.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const baseZoom = wheelZoomTarget ? wheelZoomTarget.zoom : state.zoom;
      const nextZoom = Math.max(0.25, Math.min(2.5, baseZoom * factor));
      if (prefersReducedMotion()) {
        state.panX = mx - (mx - state.panX) * (nextZoom / state.zoom);
        state.panY = my - (my - state.panY) * (nextZoom / state.zoom);
        state.zoom = nextZoom;
        applyTransform();
        emitChange();
        return;
      }
      wheelZoomTarget = { zoom: nextZoom, mx, my };
      if (wheelZoomRaf == null) {
        let lastTime = performance.now();
        viewportEl.classList.add('is-animating-camera');
        const step = now => {
          if (destroyed || !wheelZoomTarget) {
            wheelZoomRaf = null;
            viewportEl.classList.remove('is-animating-camera');
            return;
          }
          const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
          lastTime = now;
          const alpha = 1 - Math.exp(-dt * 22);
          const { zoom: targetZoom, mx: focalX, my: focalY } = wheelZoomTarget;
          const diff = targetZoom - state.zoom;
          const stepped = Math.abs(diff) < 0.0015 ? targetZoom : state.zoom + diff * alpha;
          state.panX = focalX - (focalX - state.panX) * (stepped / state.zoom);
          state.panY = focalY - (focalY - state.panY) * (stepped / state.zoom);
          state.zoom = stepped;
          applyTransform();
          if (stepped !== targetZoom) {
            wheelZoomRaf = requestAnimationFrame(step);
          } else {
            wheelZoomRaf = null;
            wheelZoomTarget = null;
            viewportEl.classList.remove('is-animating-camera');
            emitChange();
          }
        };
        wheelZoomRaf = requestAnimationFrame(step);
      }
    } else {
      cancelCameraAnim();
      // Two-finger trackpad scroll pans smoothly in both axes (coalesced per frame)
      state.panX -= e.deltaX;
      state.panY -= e.deltaY;
      if (panRaf == null) {
        panRaf = requestAnimationFrame(() => {
          panRaf = null;
          applyTransform();
          emitChange();
        });
      }
    }
  }, { passive: false });

  // Sidebar resize + minimize/expand
  function bindResizer(el, side) {
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      el.classList.add('is-dragging');
      const startX = e.clientX;
      const startW = side === 'left' ? state.leftWidth : state.rightWidth;
      const onMove = ev => {
        const dx = ev.clientX - startX;
        if (side === 'left') state.leftWidth = Math.max(150, Math.min(340, startW + dx));
        else state.rightWidth = Math.max(190, Math.min(360, startW - dx));
        applySidebarSizes();
      };
      const onUp = () => {
        el.classList.remove('is-dragging');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  }
  bindResizer(q('[data-canvas-resizer-left]'), 'left');
  bindResizer(q('[data-canvas-resizer-right]'), 'right');

  function openToolPopover(key, anchorEl, renderContent) {
    closeContextMenu();
    closeShapesPopover();
    if (activeToolPopoverKey === key && !toolPopover.hidden) { closeToolPopover(); return; }
    activeToolPopoverKey = key;
    toolPopover.innerHTML = '';
    renderContent(toolPopover);
    toolPopover.hidden = false;
    const stageRect = q('.canvas-board-wrap').getBoundingClientRect();
    const anchorRect = anchorEl.getBoundingClientRect();
    const popW = toolPopover.offsetWidth || 180;
    const left = Math.max(8, Math.min(anchorRect.left - stageRect.left, stageRect.width - popW - 8));
    const top = Math.max(8, anchorRect.bottom - stageRect.top + 6);
    toolPopover.style.left = `${left}px`;
    toolPopover.style.top = `${top}px`;
  }

  function applyAutoLayout(mode) {
    if (opts.readOnly) return;
    const coords = autoLayoutNodes(state.nodes, state.edges, mode);
    if (!coords.length) return;
    pushHistory();
    const byId = new Map(state.nodes.map(n => [n.id, n]));
    for (const c of coords) {
      const node = byId.get(c.id);
      if (node) { node.x = c.x; node.y = c.y; }
    }
    syncLivePositions();
    fitToView();
    emitChange();
    showToast(`Arranged canvas (${mode})`);
  }

  q('[data-canvas-toggle-left]').addEventListener('click', () => { state.leftCollapsed = !state.leftCollapsed; applySidebarSizes(); });
  q('[data-canvas-min-left]').addEventListener('click', () => { state.leftCollapsed = true; applySidebarSizes(); });
  q('[data-canvas-expand-left]').addEventListener('click', () => { state.leftCollapsed = false; applySidebarSizes(); });
  q('[data-canvas-min-right]').addEventListener('click', () => { state.rightCollapsed = true; applySidebarSizes(); });
  q('[data-canvas-expand-right]').addEventListener('click', () => { state.rightCollapsed = false; applySidebarSizes(); });

  q('[data-canvas-shape-search]')?.addEventListener('input', e => { state.shapeQuery = e.target.value; renderShapeLibraries(); });
  q('[data-canvas-more-shapes]').addEventListener('click', e => { e.stopPropagation(); toggleShapesPopover(e.currentTarget); });
  q('[data-canvas-dock-shapes]').addEventListener('click', e => { e.stopPropagation(); toggleShapesPopover(e.currentTarget); });
  q('[data-canvas-vault-search]').addEventListener('input', e => { state.vaultQuery = e.target.value; renderVaultList(); });

  q('[data-canvas-zoom-menu-btn]').addEventListener('click', e => {
    e.stopPropagation();
    openToolPopover('zoom', e.currentTarget, pop => {
      for (const pct of [50, 75, 100, 125, 150, 200]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'canvas-ctx-item';
        b.textContent = `${pct}%`;
        b.addEventListener('click', () => {
          const rect = viewportEl.getBoundingClientRect();
          const targetZoom = pct / 100;
          const cx = rect.width / 2, cy = rect.height / 2;
          animateCameraTo(cx - (cx - state.panX) * (targetZoom / state.zoom), cy - (cy - state.panY) * (targetZoom / state.zoom), targetZoom, 240);
          closeToolPopover();
        });
        pop.append(b);
      }
      const hr = document.createElement('hr'); hr.className = 'canvas-ctx-sep'; pop.append(hr);
      const fitBtn = document.createElement('button');
      fitBtn.type = 'button'; fitBtn.className = 'canvas-ctx-item'; fitBtn.textContent = 'Fit to view';
      fitBtn.addEventListener('click', () => { fitToView(); closeToolPopover(); });
      pop.append(fitBtn);
    });
  });

  q('[data-canvas-front]').addEventListener('click', bringToFront);
  q('[data-canvas-back]').addEventListener('click', sendToBack);
  q('[data-canvas-shadow-btn]').addEventListener('click', () => {
    const node = state.nodes.find(n => n.id === state.selectedNode);
    if (!node || opts.readOnly) return;
    pushHistory();
    if (node.shadow) delete node.shadow; else node.shadow = true;
    patchNodeVisuals(node);
    renderInspector();
    emitChange();
  });

  q('[data-canvas-fill-btn]').addEventListener('click', e => {
    e.stopPropagation();
    const node = state.nodes.find(n => n.id === state.selectedNode);
    if (!node || opts.readOnly) { showToast('Select a card or shape first to set its fill'); return; }
    openToolPopover('fill', e.currentTarget, pop => {
      const heading = document.createElement('div'); heading.className = 'canvas-ctx-heading'; heading.textContent = 'Fill color'; pop.append(heading);
      const row = document.createElement('div'); row.className = 'canvas-insp-swatches'; row.style.padding = '4px 6px';
      const autoBtn = document.createElement('button'); autoBtn.type = 'button'; autoBtn.className = 'canvas-ctx-item'; autoBtn.textContent = 'Auto (theme)';
      autoBtn.addEventListener('click', () => { pushHistory(); delete node.fill; patchNodeVisuals(node); renderInspector(); emitChange(); closeToolPopover(); });
      const noneBtn = document.createElement('button'); noneBtn.type = 'button'; noneBtn.className = 'canvas-ctx-item'; noneBtn.textContent = 'Transparent (none)';
      noneBtn.addEventListener('click', () => { pushHistory(); node.fill = 'none'; patchNodeVisuals(node); renderInspector(); emitChange(); closeToolPopover(); });
      for (const [key, val] of Object.entries(CANVAS_COLORS)) {
        const sw = document.createElement('button');
        sw.type = 'button'; sw.className = `canvas-insp-swatch ${node.fill === key ? 'is-active' : ''}`;
        sw.style.background = val.bg; sw.style.borderColor = val.border; sw.title = val.label;
        sw.addEventListener('click', () => { pushHistory(); node.fill = key; patchNodeVisuals(node); renderInspector(); emitChange(); closeToolPopover(); });
        row.append(sw);
      }
      pop.append(row, autoBtn, noneBtn);
    });
  });

  q('[data-canvas-stroke-btn]').addEventListener('click', e => {
    e.stopPropagation();
    const node = state.nodes.find(n => n.id === state.selectedNode);
    const edge = state.edges.find(ed => ed.id === state.selectedEdge);
    openToolPopover('stroke', e.currentTarget, pop => {
      const heading = document.createElement('div'); heading.className = 'canvas-ctx-heading'; heading.textContent = 'Stroke / Line color'; pop.append(heading);
      const row = document.createElement('div'); row.className = 'canvas-insp-swatches'; row.style.padding = '4px 6px';
      for (const [key, val] of Object.entries(CANVAS_COLORS)) {
        const sw = document.createElement('button');
        sw.type = 'button'; sw.className = 'canvas-insp-swatch';
        sw.style.background = val.border; sw.title = val.label;
        sw.addEventListener('click', () => {
          state.defaultStroke = key;
          if (node && !opts.readOnly) { pushHistory(); node.stroke = key; patchNodeVisuals(node); renderInspector(); emitChange(); }
          else if (edge && !opts.readOnly) { pushHistory(); edge.color = key === 'neutral' ? 'default' : key; renderEdges(); renderInspector(); emitChange(); }
          closeToolPopover();
        });
        row.append(sw);
      }
      pop.append(row);
      if (node && !opts.readOnly) {
        const noneBtn = document.createElement('button'); noneBtn.type = 'button'; noneBtn.className = 'canvas-ctx-item'; noneBtn.textContent = 'No border (none)';
        noneBtn.addEventListener('click', () => { pushHistory(); node.stroke = 'none'; patchNodeVisuals(node); renderInspector(); emitChange(); closeToolPopover(); });
        pop.append(noneBtn);
      }
    });
  });

  q('[data-canvas-conn-style-btn]').addEventListener('click', e => {
    e.stopPropagation();
    const edge = state.edges.find(ed => ed.id === state.selectedEdge);
    openToolPopover('conn-style', e.currentTarget, pop => {
      const presets = [
        { label: '→ Solid Arrow', lineStyle: 'solid', startHead: 'none', endHead: 'arrow' },
        { label: '↔ Bi-Arrow', lineStyle: 'solid', startHead: 'arrow', endHead: 'arrow' },
        { label: '— Plain Line', lineStyle: 'solid', startHead: 'none', endHead: 'none' },
        { label: '⇢ Dashed Arrow', lineStyle: 'dashed', startHead: 'none', endHead: 'arrow' },
        { label: '⋯ Dotted Arrow', lineStyle: 'dotted', startHead: 'none', endHead: 'arrow' },
      ];
      for (const p of presets) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'canvas-ctx-item'; b.textContent = p.label;
        b.addEventListener('click', () => {
          state.defaultEdgeStyle = { lineStyle: p.lineStyle, startHead: p.startHead, endHead: p.endHead };
          if (edge && !opts.readOnly) { pushHistory(); Object.assign(edge, state.defaultEdgeStyle); renderEdges(); renderInspector(); emitChange(); }
          else showToast(`Default connector: ${p.label}`);
          closeToolPopover();
        });
        pop.append(b);
      }
    });
  });

  q('[data-canvas-conn-route-btn]').addEventListener('click', e => {
    e.stopPropagation();
    const edge = state.edges.find(ed => ed.id === state.selectedEdge);
    openToolPopover('conn-route', e.currentTarget, pop => {
      for (const [val, label] of [['straight', 'Straight'], ['orthogonal', 'Elbow'], ['curved', 'Curved']]) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'canvas-ctx-item'; b.textContent = label;
        b.addEventListener('click', () => {
          state.defaultRouting = val;
          if (edge && !opts.readOnly) { pushHistory(); edge.routing = val; renderEdges(); renderInspector(); emitChange(); }
          else showToast(`Default routing: ${label}`);
          closeToolPopover();
        });
        pop.append(b);
      }
    });
  });

  q('[data-canvas-insert-btn]').addEventListener('click', e => {
    e.stopPropagation();
    openToolPopover('insert', e.currentTarget, pop => {
      for (const [type, label] of [['system', 'System card'], ['group', 'Domain zone'], ['sticky', 'Sticky note'], ['process', 'Process box'], ['shape-text', 'Text label'], ['free-arrow', 'Draggable arrow']]) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'canvas-ctx-item'; b.textContent = label;
        b.addEventListener('click', () => { addNode(type); closeToolPopover(); });
        pop.append(b);
      }
    });
  });

  q('[data-canvas-table-btn]').addEventListener('click', e => {
    e.stopPropagation();
    if (opts.readOnly) return;
    openToolPopover('table', e.currentTarget, pop => {
      const wrap = document.createElement('div'); wrap.className = 'canvas-table-picker';
      const label = document.createElement('div'); label.className = 'canvas-table-picker-label'; label.textContent = '3 × 3 Table';
      const grid = document.createElement('div'); grid.className = 'canvas-table-picker-grid';
      const cells = [];
      const highlight = (maxR, maxC) => {
        label.textContent = `${maxR} × ${maxC} Table`;
        cells.forEach(c => c.classList.toggle('is-active', Number(c.dataset.r) <= maxR && Number(c.dataset.c) <= maxC));
      };
      for (let r = 1; r <= 5; r++) {
        for (let c = 1; c <= 5; c++) {
          const cell = document.createElement('button');
          cell.type = 'button'; cell.className = 'canvas-table-picker-cell';
          cell.dataset.r = String(r); cell.dataset.c = String(c);
          cell.setAttribute('aria-label', `Insert ${r} by ${c} table`);
          cell.addEventListener('mouseenter', () => highlight(r, c));
          cell.addEventListener('focus', () => highlight(r, c));
          cell.addEventListener('click', () => {
            addNode('shape-table-header', { w: Math.max(240, c * 96), h: Math.max(120, r * 38), table: makeTableData(r, c, true) });
            closeToolPopover();
          });
          cells.push(cell);
          grid.append(cell);
        }
      }
      highlight(3, 3);
      wrap.append(label, grid);
      pop.append(wrap);
    });
  });

  q('[data-canvas-draw-btn]').addEventListener('click', () => {
    if (opts.readOnly) return;
    state.drawMode = !state.drawMode;
    syncToolbarState();
    if (state.drawMode) showToast('Freehand sketch enabled — drag on canvas to draw (Esc to exit)');
  });

  q('[data-canvas-arrange-btn]').addEventListener('click', e => {
    e.stopPropagation();
    openToolPopover('arrange', e.currentTarget, pop => {
      const heading = document.createElement('div'); heading.className = 'canvas-ctx-heading'; heading.textContent = 'Auto-layout'; pop.append(heading);
      for (const [mode, label] of [['horizontal', 'Horizontal Flow →'], ['vertical', 'Vertical Tree ↓'], ['grid', 'Clean Grid ⊞']]) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'canvas-ctx-item'; b.textContent = label;
        b.addEventListener('click', () => { applyAutoLayout(mode); closeToolPopover(); });
        pop.append(b);
      }
      const hr = document.createElement('hr'); hr.className = 'canvas-ctx-sep'; pop.append(hr);
      const fit = document.createElement('button'); fit.type = 'button'; fit.className = 'canvas-ctx-item'; fit.textContent = 'Fit to view';
      fit.addEventListener('click', () => { fitToView(); closeToolPopover(); });
      const snap = document.createElement('button'); snap.type = 'button'; snap.className = 'canvas-ctx-item'; snap.textContent = state.snap ? '✓ Snap to 20px grid' : 'Snap to 20px grid';
      snap.addEventListener('click', () => { state.snap = !state.snap; showToast(state.snap ? 'Grid snap enabled' : 'Grid snap disabled'); closeToolPopover(); });
      pop.append(fit, snap);
    });
  });
  function zoomAroundCenter(delta) {
    const rect = viewportEl.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const baseZoom = wheelZoomTarget ? wheelZoomTarget.zoom : state.zoom;
    const nextZoom = Math.max(0.25, Math.min(2.5, baseZoom + delta));
    const targetPanX = cx - (cx - state.panX) * (nextZoom / state.zoom);
    const targetPanY = cy - (cy - state.panY) * (nextZoom / state.zoom);
    animateCameraTo(targetPanX, targetPanY, nextZoom, 240);
  }
  q('[data-canvas-undo]').addEventListener('click', undo);
  q('[data-canvas-redo]').addEventListener('click', redo);
  q('[data-canvas-zoom-in]').addEventListener('click', () => zoomAroundCenter(0.12));
  q('[data-canvas-zoom-out]').addEventListener('click', () => zoomAroundCenter(-0.12));
  q('[data-canvas-zoom-fit]').addEventListener('click', fitToView);
  q('[data-canvas-delete]').addEventListener('click', deleteSelected);

  // Global document listeners (cleaned up in destroy!)
  listen(document, 'pointerdown', e => {
    if (!ctxMenu.hidden && !ctxMenu.contains(e.target)) closeContextMenu();
    if (!shapesPopover.hidden && !shapesPopover.contains(e.target) && !e.target.closest('[data-canvas-more-shapes], [data-canvas-dock-shapes]')) closeShapesPopover();
    if (!toolPopover.hidden && !toolPopover.contains(e.target) && !e.target.closest('[data-canvas-topbar]')) closeToolPopover();
  });
  listen(window, 'keydown', e => {
    if (e.key === 'Shift') { state.shiftDown = true; viewportEl.classList.add('is-shift-free'); }
    if (e.key === 'Escape') {
      closeContextMenu();
      closeShapesPopover();
      closeToolPopover();
      if (state.drawMode) { state.drawMode = false; syncToolbarState(); }
    }
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if (typing) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
      return;
    }
    if (state.selectedNode && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && !opts.readOnly) {
      e.preventDefault();
      const node = state.nodes.find(n => n.id === state.selectedNode);
      if (!node) return;
      const step = e.shiftKey ? 2 : 20;
      pushHistory();
      const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
      const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
      node.x += dx;
      node.y += dy;
      if (node.type === 'group') {
        for (const child of state.nodes) if (child.parentGroupId === node.id) { child.x += dx; child.y += dy; }
      }
      syncLivePositions();
      emitChange();
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (state.selectedNode || state.selectedEdge) { e.preventDefault(); deleteSelected(); }
    }
  });
  listen(window, 'keyup', e => {
    if (e.key === 'Shift') { state.shiftDown = false; viewportEl.classList.remove('is-shift-free'); }
  });

  lastThemeKey = currentThemeKey();
  buildArrowDefs();
  renderShapesGrid();
  renderShapeLibraries();
  renderScratchpad();
  renderVaultList();
  render();

  return {
    update(next) {
      const prevReadOnly = opts.readOnly;
      const prevNotes = opts.notes;
      opts = { ...opts, ...next };
      const themeKey = currentThemeKey();
      const themeChanged = themeKey !== lastThemeKey;
      lastThemeKey = themeKey;

      const incomingSig = next.data ? JSON.stringify({ nodes: next.data.nodes || [], edges: next.data.edges || [] }) : '';
      const decision = shouldApplyExternalCanvasUpdate({
        isInteracting,
        isSettling: Boolean(settleAnimRaf),
        hasPendingLocalSave: Boolean(saveTimer != null || pendingPayload || opts.hasPendingSave?.()),
        incomingUpdatedAt: Number(next.updatedAt) || 0,
        lastAppliedAt,
        incomingSig,
        recentEmittedSigs,
      });
      lastAppliedAt = decision.nextAppliedAt;

      if (next.notes !== prevNotes) renderVaultList();

      if (decision.apply) {
        state.nodes = structuredClone(next.data.nodes || []);
        state.edges = structuredClone(next.data.edges || []);
        renderNodes();
        renderEdges();
      } else if (prevReadOnly !== opts.readOnly) {
        renderShapesGrid();
        render();
      } else if (themeChanged) {
        buildArrowDefs();
        for (const n of state.nodes) patchNodeVisuals(n);
        renderEdges();
      }
    },
    destroy() {
      cancelSettleAnim(true);
      flushPendingChange();
      destroyed = true;
      clearTimeout(saveTimer);
      clearTimeout(toastTimer);
      if (liveSyncRaf != null) { cancelAnimationFrame(liveSyncRaf); liveSyncRaf = null; }
      if (panRaf != null) { cancelAnimationFrame(panRaf); panRaf = null; }
      cancelCameraAnim();
      clearDwellUI();
      for (const fn of cleanups) fn();
      cleanups.length = 0;
      container.innerHTML = '';
    },
  };
}
