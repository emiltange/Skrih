import { escapeHtml } from './markdown-model.js';
import {
  CANVAS_COLORS,
  EDGE_COLORS,
  CANVAS_SHAPES,
  SNAP_PORTS,
  buildEdgeGeometry,
  resolveEndpoint,
  rectsOverlap,
} from './canvas-model.js';

const h = escapeHtml;
const DWELL_MS = 1200;

function shapeBackgroundSvg(type, fill, stroke) {
  const s = `stroke="${stroke}" stroke-width="1.6" fill="${fill}" vector-effect="non-scaling-stroke"`;
  switch (type) {
    case 'shape-text':       return '';
    case 'shape-rect':       return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><rect x="1" y="1" width="98" height="98" ${s}/></svg>`;
    case 'shape-rounded':    return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><rect x="1" y="1" width="98" height="98" rx="14" ${s}/></svg>`;
    case 'shape-ellipse':    return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><ellipse cx="50" cy="50" rx="49" ry="49" ${s}/></svg>`;
    case 'shape-diamond':    return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="50,2 98,50 50,98 2,50" ${s}/></svg>`;
    case 'shape-para':       return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="16,2 98,2 84,98 2,98" ${s}/></svg>`;
    case 'shape-trapezoid':  return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="18,2 82,2 98,98 2,98" ${s}/></svg>`;
    case 'shape-hexagon':    return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="22,2 78,2 98,50 78,98 22,98 2,50" ${s}/></svg>`;
    case 'shape-delay':      return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M2,2 H64 A34,48 0 0 1 64,98 H2 Z" ${s}/></svg>`;
    case 'shape-subprocess': return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><rect x="1" y="1" width="98" height="98" ${s}/><line x1="13" y1="1" x2="13" y2="99" stroke="${stroke}" stroke-width="1.6" vector-effect="non-scaling-stroke"/><line x1="87" y1="1" x2="87" y2="99" stroke="${stroke}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
    case 'shape-triangle':   return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="3,3 97,50 3,97" ${s}/></svg>`;
    case 'shape-document':   return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M2,2 H98 V82 Q74,66 50,82 T2,82 Z" ${s}/></svg>`;
    case 'shape-wave':       return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M2,16 Q26,2 50,16 T98,16 V84 Q74,98 50,84 T2,84 Z" ${s}/></svg>`;
    case 'shape-cloud':      return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M24,84 H76 A18,22 0 0 0 80,42 A26,28 0 0 0 30,30 A20,22 0 0 0 24,84 Z" ${s}/></svg>`;
    case 'shape-cylinder':   return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M3,18 V82 A47,15 0 0 0 97,82 V18 Z" ${s}/><ellipse cx="50" cy="18" rx="47" ry="15" ${s}/></svg>`;
    case 'shape-callout':    return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M2,2 H98 V74 H58 L46,97 L40,74 H2 Z" ${s}/></svg>`;
    case 'shape-arrow-both': return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="2,50 24,14 24,33 76,33 76,14 98,50 76,86 76,67 24,67 24,86" ${s}/></svg>`;
    case 'shape-arrow-r':    return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="2,30 62,30 62,8 98,50 62,92 62,70 2,70" ${s}/></svg>`;
    case 'shape-arrow-l':    return `<svg class="canvas-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="98,30 38,30 38,8 2,50 38,92 38,70 98,70" ${s}/></svg>`;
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
    selectedNode: null,
    selectedEdge: null,
    leftWidth: 236,
    rightWidth: 256,
    leftCollapsed: false,
    rightCollapsed: false,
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

  function emitChange(immediate = false) {
    if (opts.readOnly || destroyed) return;
    const payload = {
      version: 1,
      viewport: { panX: Math.round(state.panX), panY: Math.round(state.panY), zoom: Number(state.zoom.toFixed(2)) },
      nodes: structuredClone(state.nodes),
      edges: structuredClone(state.edges),
    };
    clearTimeout(saveTimer);
    if (immediate) {
      opts.onChange?.(payload);
    } else {
      saveTimer = setTimeout(() => { if (!destroyed) opts.onChange?.(payload); }, 220);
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
          <span class="canvas-pane-title">Add to Canvas</span>
          <button type="button" class="canvas-pane-min" data-canvas-min-left title="Minimize left sidebar">«</button>
        </div>
        <div class="canvas-palette-grid" data-canvas-palette>
          <button type="button" draggable="true" data-add="system" class="canvas-palette-item"><strong>System card</strong><small>LeanIX fact box</small></button>
          <button type="button" draggable="true" data-add="group" class="canvas-palette-item"><strong>Domain zone</strong><small>Hold to attach</small></button>
          <button type="button" draggable="true" data-add="sticky" class="canvas-palette-item"><strong>Sticky note</strong><small>Quick idea</small></button>
          <button type="button" draggable="true" data-add="process" class="canvas-palette-item"><strong>Process box</strong><small>Flow step</small></button>
          <button type="button" draggable="true" data-add="shape-diamond" class="canvas-palette-item"><strong>Decision</strong><small>Branch / gate</small></button>
          <button type="button" draggable="true" data-add="shape-cylinder" class="canvas-palette-item"><strong>Data store</strong><small>DB / vault</small></button>
          <button type="button" draggable="true" data-add="free-arrow" class="canvas-palette-item"><strong>Arrow / Line</strong><small>Draggable</small></button>
        </div>
        <button type="button" class="canvas-more-shapes-btn" data-canvas-more-shapes>
          <span>More shapes</span>
          <span>20 ▸</span>
        </button>
        <div class="canvas-vault-section">
          <div class="canvas-pane-head" style="padding-bottom: 4px; border-bottom: 0;">
            <span class="canvas-pane-title">Vault Pages</span>
            <span class="context-mode-badge" data-canvas-vault-count>0</span>
          </div>
          <input type="search" class="canvas-vault-search" data-canvas-vault-search placeholder="Search pages, folders, #tags…" aria-label="Search vault pages" />
          <div class="canvas-vault-list" data-canvas-vault-list></div>
        </div>
      </aside>
      <div class="canvas-resizer" data-canvas-resizer-left title="Drag to resize left panel (single column below 215px)"></div>

      <div class="canvas-board-wrap">
        <button type="button" class="canvas-expand-btn canvas-expand-btn--left" data-canvas-expand-left hidden>» Palette</button>
        <button type="button" class="canvas-expand-btn canvas-expand-btn--right" data-canvas-expand-right hidden>Inspector «</button>
        <div class="canvas-status-toast" data-canvas-toast hidden role="status"></div>

        <div class="canvas-shapes-popover" data-canvas-shapes-popover hidden>
          <div class="canvas-pane-head" style="padding-bottom: 4px;">
            <span class="canvas-pane-title">More shapes</span>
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

          <div class="canvas-dock">
            <button type="button" class="canvas-dock-btn canvas-dock-btn--round" data-canvas-undo title="Undo (Ctrl+Z)">↶</button>
            <button type="button" class="canvas-dock-btn canvas-dock-btn--round" data-canvas-redo title="Redo (Ctrl+Y)">↷</button>
            <span class="canvas-dock-sep"></span>
            <button type="button" class="canvas-dock-btn canvas-dock-btn--round" data-canvas-zoom-out title="Zoom out">−</button>
            <span class="canvas-dock-zoom" data-canvas-zoom-readout>100%</span>
            <button type="button" class="canvas-dock-btn canvas-dock-btn--round" data-canvas-zoom-in title="Zoom in">+</button>
            <span class="canvas-dock-sep"></span>
            <button type="button" class="canvas-dock-btn" data-canvas-zoom-fit title="Fit board to view">Fit</button>
            <button type="button" class="canvas-dock-btn canvas-dock-btn--accent" data-canvas-dock-shapes>+ Shapes</button>
            <button type="button" class="canvas-dock-btn canvas-dock-btn--danger" data-canvas-delete hidden>Delete</button>
          </div>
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

  function vaultNotes() {
    return (opts.notes || []).filter(n => !n.deleted && n.id !== opts.currentNoteId);
  }

  function closeContextMenu() { ctxMenu.hidden = true; }
  function closeShapesPopover() { shapesPopover.hidden = true; }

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
    worldEl.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
    viewportEl.style.backgroundPosition = `${state.panX}px ${state.panY}px`;
    viewportEl.style.backgroundSize = `${20 * state.zoom}px ${20 * state.zoom}px`;
    q('[data-canvas-zoom-readout]').textContent = `${Math.round(state.zoom * 100)}%`;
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
    if (!shapesPopover.hidden) { closeShapesPopover(); return; }
    const stageRect = q('.canvas-board-wrap').getBoundingClientRect();
    const anchorRect = anchorEl.getBoundingClientRect();
    shapesPopover.hidden = false;
    const popW = shapesPopover.offsetWidth || 224;
    const popH = shapesPopover.offsetHeight || 240;
    const isBottomDock = anchorEl.hasAttribute('data-canvas-dock-shapes');
    const left = isBottomDock
      ? Math.max(8, Math.min(anchorRect.left - stageRect.left - popW / 2 + anchorRect.width / 2, stageRect.width - popW - 8))
      : 10;
    const top = isBottomDock
      ? Math.max(8, anchorRect.top - stageRect.top - popH - 10)
      : Math.max(8, Math.min(anchorRect.top - stageRect.top, stageRect.height - popH - 8));
    shapesPopover.style.left = `${left}px`;
    shapesPopover.style.top = `${top}px`;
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

  function addFreeArrow(worldX, worldY) {
    if (opts.readOnly) return null;
    pushHistory();
    const x = worldX ?? snapVal((260 - state.panX) / state.zoom);
    const y = worldY ?? snapVal((180 - state.panY) / state.zoom);
    const edge = {
      id: nextId('e'),
      from: { x: snapVal(x - 80), y: snapVal(y) },
      to: { x: snapVal(x + 80), y: snapVal(y) },
      label: '',
      routing: 'straight',
      lineStyle: 'solid',
      width: 2,
      startHead: 'none',
      endHead: 'arrow',
      color: 'orange',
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
    if (type === 'free-arrow') return addFreeArrow(custom.x, custom.y);
    pushHistory();
    const defaults = {
      system:             { w: 224, h: 100, title: 'New Application', badge: 'Active', color: 'orange', body: 'Describe owner, API or capability…' },
      group:              { w: 320, h: 240, title: 'New Domain Zone', badge: 'Domain', color: 'blue',   body: '' },
      sticky:             { w: 214, h: 104, title: 'Idea note',       badge: 'Idea',   color: 'amber',  body: 'Double-click to edit or drop a page to link.' },
      process:            { w: 198, h: 88,  title: 'Process Step',    badge: 'Step',   color: 'neutral', body: 'Action or workflow stage.' },
      reference:          { w: 248, h: 108, title: 'Linked Page',     badge: 'Page',   color: 'neutral', body: '' },
      'shape-text':       { w: 180, h: 56,  title: 'Text note',       badge: '',       color: 'neutral', body: '' },
      'shape-rect':       { w: 168, h: 84,  title: 'Rectangle',       badge: '',       color: 'neutral', body: '' },
      'shape-rounded':    { w: 168, h: 84,  title: 'Rounded',         badge: '',       color: 'orange',  body: '' },
      'shape-ellipse':    { w: 160, h: 96,  title: 'Ellipse',         badge: '',       color: 'blue',    body: '' },
      'shape-diamond':    { w: 152, h: 116, title: 'Decision?',       badge: '',       color: 'amber',   body: '' },
      'shape-para':       { w: 176, h: 84,  title: 'Input / Output',  badge: '',       color: 'sage',    body: '' },
      'shape-trapezoid':  { w: 176, h: 84,  title: 'Manual Op',       badge: '',       color: 'amber',   body: '' },
      'shape-hexagon':    { w: 172, h: 96,  title: 'Service',         badge: '',       color: 'blue',    body: '' },
      'shape-delay':      { w: 168, h: 86,  title: 'Delay',           badge: '',       color: 'rose',    body: '' },
      'shape-subprocess': { w: 176, h: 88,  title: 'Subprocess',      badge: '',       color: 'neutral', body: '' },
      'shape-triangle':   { w: 144, h: 112, title: 'Signal',          badge: '',       color: 'orange',  body: '' },
      'shape-document':   { w: 174, h: 96,  title: 'Document',        badge: '',       color: 'sage',    body: '' },
      'shape-wave':       { w: 174, h: 90,  title: 'Stream',          badge: '',       color: 'blue',    body: '' },
      'shape-cloud':      { w: 196, h: 108, title: 'Cloud',           badge: '',       color: 'blue',    body: '' },
      'shape-cylinder':   { w: 168, h: 104, title: 'Database',        badge: '',       color: 'blue',    body: '' },
      'shape-callout':    { w: 190, h: 98,  title: 'Callout',         badge: '',       color: 'amber',   body: 'Annotation' },
      'shape-arrow-both': { w: 180, h: 74,  title: 'Bidirectional',   badge: '',       color: 'orange',  body: '' },
      'shape-arrow-r':    { w: 176, h: 74,  title: 'Flow →',          badge: '',       color: 'sage',    body: '' },
      'shape-arrow-l':    { w: 176, h: 74,  title: '← Flow',          badge: '',       color: 'blue',    body: '' },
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
    state.nodes.push(node);
    state.selectedNode = node.id;
    state.selectedEdge = null;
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
      }
    }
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

  function syncLivePositions() {
    for (const node of state.nodes) {
      const el = q(`.canvas-node[data-id="${CSS.escape(node.id)}"]`, nodesLayer);
      if (!el) continue;
      el.style.left = `${node.x}px`;
      el.style.top = `${node.y}px`;
      el.style.width = `${node.w}px`;
      el.style.height = `${node.h}px`;
    }
    renderEdges();
  }

  function renderNodes() {
    nodesLayer.innerHTML = '';
    const ordered = [...state.nodes].sort((a, b) => (a.type === 'group' ? 0 : 1) - (b.type === 'group' ? 0 : 1));
    const groupsById = new Map(state.nodes.filter(n => n.type === 'group').map(g => [g.id, g]));
    const pagesById = new Map(vaultNotes().map(p => [p.id, p]));

    for (const node of ordered) {
      const el = document.createElement('div');
      const selected = state.selectedNode === node.id;
      const pal = nodeColorStyle(node.color);
      const linkedPage = node.linkedPageId ? pagesById.get(node.linkedPageId) : null;
      const parentGroup = node.parentGroupId ? groupsById.get(node.parentGroupId) : null;
      const attachedCount = node.type === 'group' ? state.nodes.filter(n => n.parentGroupId === node.id).length : 0;
      const svgShape = isSvgShape(node.type);

      el.className = `canvas-node type-${node.type} ${svgShape ? 'is-shape-node' : ''} ${selected ? 'is-selected' : ''}`;
      el.dataset.id = node.id;
      el.style.left = `${node.x}px`;
      el.style.top = `${node.y}px`;
      el.style.width = `${node.w}px`;
      el.style.height = `${node.h}px`;

      if (svgShape) {
        el.style.background = 'transparent';
        el.style.border = 'none';
        const pad = node.type === 'shape-diamond' ? '16px 22px' : node.type === 'shape-callout' ? '8px 12px 24px' : '8px 14px';
        el.innerHTML = `
          ${shapeBackgroundSvg(node.type, pal.bg, pal.border)}
          <div class="canvas-shape-content" style="padding: ${pad};">
            <div class="canvas-node-title" style="white-space: normal;">${h(node.title)}</div>
            ${node.body ? `<p class="canvas-node-body" style="margin-top: 2px;">${h(node.body)}</p>` : ''}
            ${linkedPage ? `<button type="button" class="canvas-node-link-pill" data-open-linked>${h(linkedPage.title)} ↗</button>` : ''}
          </div>
          ${renderPortElements()}
          ${opts.readOnly ? '' : '<span class="canvas-resize" title="Drag to resize"></span>'}
        `;
      } else {
        el.style.borderRadius = node.type === 'process' ? '18px' : '14px';
        el.style.border = node.type === 'group' ? `1.5px dashed ${pal.border}` : `1.5px solid ${pal.border}`;
        el.style.background = node.type === 'group' ? `color-mix(in srgb, ${pal.border} 7%, transparent)` : pal.bg;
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
        state.selectedNode = node.id; state.selectedEdge = null; render();
        if (opts.readOnly) return;
        const startClient = { x: e.clientX, y: e.clientY };
        const startPos = { x: node.x, y: node.y };
        const attachedChildren = node.type === 'group'
          ? state.nodes.filter(n => n.parentGroupId === node.id).map(n => ({ node: n, x: n.x, y: n.y }))
          : [];
        let moved = false;

        const onMove = ev => {
          const dx = (ev.clientX - startClient.x) / state.zoom;
          const dy = (ev.clientY - startClient.y) / state.zoom;
          if (!moved && Math.hypot(dx, dy) > 3) {
            moved = true;
            isInteracting = true;
            pushHistory();
          }
          node.x = snapVal(startPos.x + dx);
          node.y = snapVal(startPos.y + dy);
          const deltaX = node.x - startPos.x, deltaY = node.y - startPos.y;
          for (const c of attachedChildren) { c.node.x = c.x + deltaX; c.node.y = c.y + deltaY; }
          syncLivePositions();
          if (moved) updateDwellCandidate(node);
        };

        const onUp = () => {
          isInteracting = false;
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          let changed = moved;
          if (dwell.ready && dwell.groupId && dwell.cardIds.length) {
            const targetGroup = state.nodes.find(n => n.id === dwell.groupId);
            for (const cid of dwell.cardIds) { const child = state.nodes.find(n => n.id === cid); if (child) child.parentGroupId = dwell.groupId; }
            showToast(`Attached to “${targetGroup?.title || 'Domain'}”`);
            changed = true;
          } else if (moved && node.type !== 'group' && node.parentGroupId) {
            const currentParent = state.nodes.find(g => g.id === node.parentGroupId);
            if (currentParent && !rectsOverlap(currentParent, node)) { node.parentGroupId = ''; showToast(`Detached from “${currentParent.title}”`); changed = true; }
          }
          clearDwellUI();
          if (changed) { render(); emitChange(); }
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });

      el.addEventListener('dblclick', e => {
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
        const start = { x: e.clientX, y: e.clientY, w: node.w, h: node.h };
        const onMove = ev => {
          node.w = Math.max(110, snapVal(start.w + (ev.clientX - start.x) / state.zoom));
          node.h = Math.max(50, snapVal(start.h + (ev.clientY - start.y) / state.zoom));
          syncLivePositions();
        };
        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          emitChange();
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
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
        <label class="canvas-insp-field">
          <span class="canvas-insp-label">Linked Skrih Page</span>
          <select data-insp-page class="canvas-insp-select" ${ro}>
            <option value="">None (unlinked)</option>
            ${pages.map(p => `<option value="${h(p.id)}" ${node.linkedPageId === p.id ? 'selected' : ''}>${h(p.folder ? `${p.folder} / ${p.title}` : p.title)}</option>`).join('')}
          </select>
        </label>
        ${node.linkedPageId ? `<button type="button" class="canvas-insp-btn canvas-insp-btn--accent" data-insp-open-page>Open Linked Page ↗</button>` : ''}
        ${node.type !== 'group' ? `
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
        ${opts.readOnly ? '' : '<button type="button" class="canvas-insp-btn canvas-insp-btn--danger" data-insp-delete>Remove</button>'}
      `;
      q('[data-insp-title]', body)?.addEventListener('input', e => { node.title = e.target.value; renderNodes(); emitChange(); });
      q('[data-insp-badge]', body)?.addEventListener('input', e => { node.badge = e.target.value; renderNodes(); emitChange(); });
      q('[data-insp-body]', body)?.addEventListener('input', e => { node.body = e.target.value; renderNodes(); emitChange(); });
      q('[data-insp-page]', body)?.addEventListener('change', e => { node.linkedPageId = e.target.value; render(); emitChange(); });
      q('[data-insp-open-page]', body)?.addEventListener('click', () => opts.onOpenNote?.(node.linkedPageId));
      q('[data-insp-detach]', body)?.addEventListener('click', () => { node.parentGroupId = ''; render(); emitChange(); });
      body.querySelectorAll('[data-insp-color]').forEach(btn => btn.addEventListener('click', () => { node.color = btn.dataset.inspColor; render(); emitChange(); }));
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
    if (!state.nodes.length) { state.panX = 24; state.panY = 24; state.zoom = 1; applyTransform(); emitChange(); return; }
    const rect = viewportEl.getBoundingClientRect();
    const minX = Math.min(...state.nodes.map(n => n.x)) - 36;
    const minY = Math.min(...state.nodes.map(n => n.y)) - 36;
    const maxX = Math.max(...state.nodes.map(n => n.x + n.w)) + 36;
    const maxY = Math.max(...state.nodes.map(n => n.y + n.h)) + 48;
    state.zoom = Math.max(0.45, Math.min(1.15, Math.min(rect.width / Math.max(1, maxX - minX), rect.height / Math.max(1, maxY - minY))));
    state.panX = (rect.width - (maxX - minX) * state.zoom) / 2 - minX * state.zoom;
    state.panY = (rect.height - (maxY - minY) * state.zoom) / 2 - minY * state.zoom;
    applyTransform();
    emitChange();
  }

  function render() {
    applySidebarSizes();
    applyTransform();
    renderNodes();
    renderEdges();
    renderInspector();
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
    if (e.dataTransfer.types.includes('application/x-skrih-canvas-add') || e.dataTransfer.types.includes('application/x-skrih-canvas-page')) {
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
    if (!addType && !pageId) return;
    e.preventDefault();
    const pt = clientToWorld(e.clientX, e.clientY);
    if (addType === 'free-arrow') addFreeArrow(snapVal(pt.x), snapVal(pt.y));
    else if (addType) addNode(addType, { x: snapVal(pt.x - 90), y: snapVal(pt.y - 45) });
    else if (pageId) {
      const page = vaultNotes().find(p => p.id === pageId);
      if (page) addPageReference(page, { x: snapVal(pt.x - 110), y: snapVal(pt.y - 50) });
    }
  });

  // Board pan & right-click context menu
  viewportEl.addEventListener('pointerdown', e => {
    if (e.button === 2 || e.target.closest('.canvas-node') || e.target.closest('.canvas-edge-label') || e.target.closest('.canvas-dock') || e.target.closest('.canvas-edge-handle') || e.target.closest('.canvas-edge-ghost')) return;
    closeContextMenu();
    closeShapesPopover();
    state.selectedNode = null;
    state.selectedEdge = null;
    render();
    viewportEl.classList.add('is-panning');
    const start = { x: e.clientX, y: e.clientY, panX: state.panX, panY: state.panY };
    const onMove = ev => {
      state.panX = start.panX + (ev.clientX - start.x);
      state.panY = start.panY + (ev.clientY - start.y);
      applyTransform();
    };
    const onUp = () => {
      viewportEl.classList.remove('is-panning');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      emitChange();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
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
      const factor = Math.exp(-e.deltaY * 0.006);
      const rect = viewportEl.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const nextZoom = Math.max(0.25, Math.min(2.5, state.zoom * factor));
      state.panX = mx - (mx - state.panX) * (nextZoom / state.zoom);
      state.panY = my - (my - state.panY) * (nextZoom / state.zoom);
      state.zoom = nextZoom;
    } else {
      // Two-finger trackpad scroll pans smoothly in both axes
      state.panX -= e.deltaX;
      state.panY -= e.deltaY;
    }
    applyTransform();
    emitChange();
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

  q('[data-canvas-min-left]').addEventListener('click', () => { state.leftCollapsed = true; applySidebarSizes(); });
  q('[data-canvas-expand-left]').addEventListener('click', () => { state.leftCollapsed = false; applySidebarSizes(); });
  q('[data-canvas-min-right]').addEventListener('click', () => { state.rightCollapsed = true; applySidebarSizes(); });
  q('[data-canvas-expand-right]').addEventListener('click', () => { state.rightCollapsed = false; applySidebarSizes(); });

  q('[data-canvas-more-shapes]').addEventListener('click', e => { e.stopPropagation(); toggleShapesPopover(e.currentTarget); });
  q('[data-canvas-dock-shapes]').addEventListener('click', e => { e.stopPropagation(); toggleShapesPopover(e.currentTarget); });
  q('[data-canvas-vault-search]').addEventListener('input', e => { state.vaultQuery = e.target.value; renderVaultList(); });
  function zoomAroundCenter(delta) {
    const rect = viewportEl.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const nextZoom = Math.max(0.25, Math.min(2.5, state.zoom + delta));
    state.panX = cx - (cx - state.panX) * (nextZoom / state.zoom);
    state.panY = cy - (cy - state.panY) * (nextZoom / state.zoom);
    state.zoom = nextZoom;
    applyTransform();
    emitChange();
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
  });
  listen(window, 'keydown', e => {
    if (e.key === 'Shift') { state.shiftDown = true; viewportEl.classList.add('is-shift-free'); }
    if (e.key === 'Escape') { closeContextMenu(); closeShapesPopover(); }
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

  buildArrowDefs();
  renderShapesGrid();
  renderVaultList();
  render();

  return {
    update(next) {
      const prevReadOnly = opts.readOnly;
      opts = { ...opts, ...next };
      if (!isInteracting && next.data && next.updatedAt && next.updatedAt !== opts._lastAppliedAt) {
        opts._lastAppliedAt = next.updatedAt;
        state.nodes = structuredClone(next.data.nodes || []);
        state.edges = structuredClone(next.data.edges || []);
      }
      renderVaultList();
      if (prevReadOnly !== opts.readOnly) {
        renderShapesGrid();
        render();
      } else {
        renderNodes();
        renderEdges();
      }
    },
    destroy() {
      destroyed = true;
      clearTimeout(saveTimer);
      clearTimeout(toastTimer);
      clearDwellUI();
      for (const fn of cleanups) fn();
      cleanups.length = 0;
      container.innerHTML = '';
    },
  };
}
