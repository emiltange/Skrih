import { propertiesBody, withPropertiesBody } from './collections.js';
import { embedCanvasChunkInPng, pngBytesToDataUrl } from './canvases.js';

const CANVAS_FENCE_LANG = 'skrih-canvas';

export const CANVAS_COLORS = {
  orange:  { bg: '#fbf0e5', darkBg: '#31251b', border: '#e0812b', badgeBg: '#f6dfc7', badgeText: '#8c4810', label: 'Orange' },
  sage:    { bg: '#eaf3ec', darkBg: '#1c2b21', border: '#5a9b63', badgeBg: '#d8eadb', badgeText: '#2c6436', label: 'Sage' },
  blue:    { bg: '#ebf2fa', darkBg: '#1b2633', border: '#4c84bd', badgeBg: '#d9e6f6', badgeText: '#275382', label: 'Blue' },
  amber:   { bg: '#fbf4de', darkBg: '#302819', border: '#c99326', badgeBg: '#f4e4b4', badgeText: '#7a570e', label: 'Amber' },
  rose:    { bg: '#faecea', darkBg: '#321e1d', border: '#c56056', badgeBg: '#f4d9d5', badgeText: '#87332b', label: 'Rose' },
  neutral: { bg: '#fffdf9', darkBg: '#1d1c19', border: '#cfcac0', badgeBg: '#ebe8e1', badgeText: '#46433e', label: 'Paper' },
};

export const EDGE_COLORS = [
  { id: 'default', label: 'Neutral', value: 'var(--text-3)', hex: '#6b675f' },
  { id: 'orange',  label: 'Orange',  value: '#e0812b', hex: '#e0812b' },
  { id: 'blue',    label: 'Blue',    value: '#4c84bd', hex: '#4c84bd' },
  { id: 'sage',    label: 'Sage',    value: '#5a9b63', hex: '#5a9b63' },
  { id: 'amber',   label: 'Amber',   value: '#c99326', hex: '#c99326' },
  { id: 'rose',    label: 'Rose',    value: '#c56056', hex: '#c56056' },
];

export const CANVAS_SHAPES = [
  { id: 'shape-text',       label: 'Text',           svg: '<text x="12" y="16" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" stroke="none">Text</text>' },
  { id: 'shape-rect',       label: 'Rectangle',      svg: '<rect x="3" y="6" width="18" height="12"/>' },
  { id: 'shape-rounded',    label: 'Rounded Box',    svg: '<rect x="3" y="6" width="18" height="12" rx="4"/>' },
  { id: 'shape-ellipse',    label: 'Ellipse',        svg: '<ellipse cx="12" cy="12" rx="9" ry="6"/>' },
  { id: 'shape-diamond',    label: 'Decision',       svg: '<polygon points="12,3 21,12 12,21 3,12"/>' },
  { id: 'shape-para',       label: 'Input / Output', svg: '<polygon points="6,6 21,6 18,18 3,18"/>' },
  { id: 'shape-trapezoid',  label: 'Manual Op',      svg: '<polygon points="6,6 18,6 21,18 3,18"/>' },
  { id: 'shape-hexagon',    label: 'Preparation',    svg: '<polygon points="6,5 18,5 22,12 18,19 6,19 2,12"/>' },
  { id: 'shape-delay',      label: 'Delay',          svg: '<path d="M4,6 H14 A6,6 0 0 1 14,18 H4 Z"/>' },
  { id: 'shape-subprocess', label: 'Subprocess',     svg: '<rect x="3" y="6" width="18" height="12"/><line x1="6.5" y1="6" x2="6.5" y2="18"/><line x1="17.5" y1="6" x2="17.5" y2="18"/>' },
  { id: 'shape-triangle',   label: 'Triangle',       svg: '<polygon points="5,4 20,12 5,20"/>' },
  { id: 'shape-document',   label: 'Document',       svg: '<path d="M4,5 H20 V16.5 Q16,13.5 12,16.5 T4,16.5 Z"/>' },
  { id: 'shape-wave',       label: 'Data Wave',      svg: '<path d="M4,7 Q8,4 12,7 T20,7 V17 Q16,20 12,17 T4,17 Z"/>' },
  { id: 'shape-cloud',      label: 'Cloud',          svg: '<path d="M6.5,18 H17.5 A4,4 0 0 0 18.2,10.1 A5.5,5.5 0 0 0 7.6,8.4 A3.8,3.8 0 0 0 6.5,18 Z"/>' },
  { id: 'shape-cylinder',   label: 'Database',       svg: '<ellipse cx="12" cy="6.5" rx="7" ry="2.5"/><path d="M5,6.5 V17.5 A7,2.5 0 0 0 19,17.5 V6.5"/>' },
  { id: 'shape-callout',    label: 'Callout',        svg: '<path d="M4,5 H20 V15 H14 L12,19.5 L10,15 H4 Z"/>' },
  { id: 'shape-arrow-both', label: 'Bi-Arrow',       svg: '<polygon points="2,12 7,7 7,10 17,10 17,7 22,12 17,17 17,14 7,14 7,17"/>' },
  { id: 'shape-arrow-r',    label: 'Block Arrow →',  svg: '<polygon points="3,9 14,9 14,5.5 21,12 14,18.5 14,15 3,15"/>' },
  { id: 'shape-arrow-l',    label: '← Block Arrow',  svg: '<polygon points="21,9 10,9 10,5.5 3,12 10,18.5 10,15 21,15"/>' },
  { id: 'free-arrow',       label: 'Connector Line', svg: '<path d="M4,18 L19,5"/><polyline points="13,5 19,5 19,11"/>' },
];

export const CANVAS_SHAPE_LIBRARIES = [
  {
    id: 'general',
    label: 'General',
    defaultOpen: true,
    items: [
      { id: 'shape-rect',        label: 'Rectangle',       svg: '<rect x="3" y="6" width="18" height="12"/>' },
      { id: 'shape-rounded',     label: 'Rounded Rect',    svg: '<rect x="3" y="6" width="18" height="12" rx="3.5"/>' },
      { id: 'shape-text',        label: 'Text',            svg: '<text x="12" y="15.5" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor" stroke="none">Text</text>' },
      { id: 'shape-heading',     label: 'Heading Block',   svg: '<line x1="4" y1="8" x2="14" y2="8" stroke-width="2.2"/><line x1="4" y1="12.5" x2="20" y2="12.5" stroke-width="1.3"/><line x1="4" y1="16" x2="17" y2="16" stroke-width="1.3"/>' },
      { id: 'shape-ellipse',     label: 'Ellipse',         svg: '<ellipse cx="12" cy="12" rx="9" ry="6"/>' },
      { id: 'shape-square',      label: 'Square',          svg: '<rect x="5" y="5" width="14" height="14"/>' },
      { id: 'shape-circle',      label: 'Circle',          svg: '<circle cx="12" cy="12" r="7.5"/>' },
      { id: 'shape-subprocess',  label: 'Subprocess',      svg: '<rect x="3" y="6" width="18" height="12"/><line x1="6.5" y1="6" x2="6.5" y2="18"/><line x1="17.5" y1="6" x2="17.5" y2="18"/>' },
      { id: 'shape-diamond',     label: 'Decision',        svg: '<polygon points="12,3 21,12 12,21 3,12"/>' },
      { id: 'shape-para',        label: 'Parallelogram',   svg: '<polygon points="6,6 21,6 18,18 3,18"/>' },
      { id: 'shape-hexagon',     label: 'Hexagon',         svg: '<polygon points="6,5 18,5 22,12 18,19 6,19 2,12"/>' },
      { id: 'shape-triangle',    label: 'Triangle',        svg: '<polygon points="5,4 20,12 5,20"/>' },
      { id: 'shape-cylinder',    label: 'Database',        svg: '<ellipse cx="12" cy="6.5" rx="7" ry="2.5"/><path d="M5,6.5 V17.5 A7,2.5 0 0 0 19,17.5 V6.5"/>' },
      { id: 'shape-cloud',       label: 'Cloud',           svg: '<path d="M6.5,18 H17.5 A4,4 0 0 0 18.2,10.1 A5.5,5.5 0 0 0 7.6,8.4 A3.8,3.8 0 0 0 6.5,18 Z"/>' },
      { id: 'shape-document',    label: 'Document',        svg: '<path d="M4,5 H20 V16.5 Q16,13.5 12,16.5 T4,16.5 Z"/>' },
      { id: 'shape-table',       label: 'Table Grid',      svg: '<rect x="3" y="5" width="18" height="14"/><line x1="3" y1="9.6" x2="21" y2="9.6"/><line x1="3" y1="14.3" x2="21" y2="14.3"/><line x1="9" y1="5" x2="9" y2="19"/>' },
      { id: 'shape-cube',        label: '3D Cube',         svg: '<polygon points="4,8 8,4 20,4 20,16 16,20 4,20"/><polyline points="4,8 16,8 20,4"/><line x1="16" y1="8" x2="16" y2="20"/>' },
      { id: 'shape-chevron',     label: 'Chevron Step',    svg: '<polygon points="3,6 16,6 21,12 16,18 3,18 8,12"/>' },
      { id: 'shape-trapezoid',   label: 'Trapezoid',       svg: '<polygon points="6,6 18,6 21,18 3,18"/>' },
      { id: 'shape-wave',        label: 'Data Wave',       svg: '<path d="M4,7 Q8,4 12,7 T20,7 V17 Q16,20 12,17 T4,17 Z"/>' },
      { id: 'shape-note',        label: 'Folded Note',     svg: '<path d="M5,3 H15 L19,7 V21 H5 Z"/><polyline points="15,3 15,7 19,7"/>' },
      { id: 'shape-callout',     label: 'Callout',         svg: '<path d="M4,5 H20 V15 H14 L12,19.5 L10,15 H4 Z"/>' },
      { id: 'shape-callout-left',label: 'Speech Bubble',   svg: '<path d="M4,5 H20 V15 H10 L6,19.5 V15 H4 Z"/>' },
      { id: 'shape-actor',       label: 'Actor',           svg: '<circle cx="12" cy="6" r="2.6"/><line x1="12" y1="8.6" x2="12" y2="15"/><line x1="7" y1="11" x2="17" y2="11"/><line x1="12" y1="15" x2="8" y2="20"/><line x1="12" y1="15" x2="16" y2="20"/>' },
      { id: 'shape-delay',       label: 'Delay',           svg: '<path d="M4,6 H14 A6,6 0 0 1 14,18 H4 Z"/>' },
      { id: 'shape-stored-data', label: 'Stored Data',     svg: '<path d="M6,6 H20 A5,6 0 0 0 20,18 H6 A5,6 0 0 1 6,6 Z"/>' },
      { id: 'shape-window',      label: 'Window / Frame',  svg: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><line x1="3" y1="8" x2="21" y2="8"/>' },
      { id: 'shape-list',        label: 'List Box',        svg: '<rect x="4" y="4" width="16" height="16" rx="1"/><line x1="4" y1="8.5" x2="20" y2="8.5"/><line x1="7" y1="12" x2="16" y2="12"/><line x1="7" y1="15.5" x2="14" y2="15.5"/>' },
      { id: 'free-arrow-curved', label: 'Curved Arrow',    svg: '<path d="M5,18 C14,18 10,6 19,6"/><polyline points="15,3 19,6 15,9"/>' },
      { id: 'shape-arrow-both',  label: 'Bi-Arrow',        svg: '<polygon points="2,12 7,7 7,10 17,10 17,7 22,12 17,17 17,14 7,14 7,17"/>' },
      { id: 'shape-arrow-r',     label: 'Arrow →',         svg: '<polygon points="3,9 14,9 14,5.5 21,12 14,18.5 14,15 3,15"/>' },
      { id: 'shape-arrow-l',     label: '← Arrow',         svg: '<polygon points="21,9 10,9 10,5.5 3,12 10,18.5 10,15 21,15"/>' },
      { id: 'free-line-dashed',  label: 'Dashed Line',     svg: '<line x1="4" y1="18" x2="20" y2="6" stroke-dasharray="3.2 2.4"/>' },
      { id: 'free-line-dotted',  label: 'Dotted Line',     svg: '<line x1="4" y1="18" x2="20" y2="6" stroke-dasharray="1.2 3" stroke-linecap="round"/>' },
      { id: 'free-arrow',        label: 'Straight Arrow',  svg: '<path d="M4,18 L19,5"/><polyline points="13,5 19,5 19,11"/>' },
    ],
  },
  {
    id: 'misc',
    label: 'Misc',
    defaultOpen: false,
    items: [
      { id: 'shape-bullets',      label: 'Bullet List',       svg: '<circle cx="5.5" cy="7.5" r="1" fill="currentColor" stroke="none"/><line x1="9" y1="7.5" x2="19" y2="7.5"/><circle cx="5.5" cy="12" r="1" fill="currentColor" stroke="none"/><line x1="9" y1="12" x2="19" y2="12"/><circle cx="5.5" cy="16.5" r="1" fill="currentColor" stroke="none"/><line x1="9" y1="16.5" x2="17" y2="16.5"/>' },
      { id: 'shape-numbered',     label: 'Numbered List',     svg: '<text x="4.5" y="9" font-size="5.5" fill="currentColor" stroke="none">1.</text><line x1="9.5" y1="7.5" x2="19" y2="7.5"/><text x="4.5" y="13.5" font-size="5.5" fill="currentColor" stroke="none">2.</text><line x1="9.5" y1="12" x2="19" y2="12"/><text x="4.5" y="18" font-size="5.5" fill="currentColor" stroke="none">3.</text><line x1="9.5" y1="16.5" x2="17" y2="16.5"/>' },
      { id: 'shape-table-header', label: 'Header Table',      svg: '<rect x="3" y="5" width="18" height="14"/><rect x="3" y="5" width="18" height="4.5" fill="currentColor" opacity=".25"/><line x1="3" y1="9.5" x2="21" y2="9.5"/><line x1="3" y1="14.2" x2="21" y2="14.2"/><line x1="9" y1="5" x2="9" y2="19"/><line x1="15" y1="5" x2="15" y2="19"/>' },
      { id: 'shape-striped',      label: 'Hatched Box',       svg: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><line x1="6" y1="18" x2="12" y2="6"/><line x1="11" y1="18" x2="17" y2="6"/><line x1="16" y1="18" x2="21" y2="8"/>' },
      { id: 'shape-iso-diamond',  label: 'Isometric Diamond', svg: '<polygon points="12,5 21,12 12,19 3,12"/>' },
      { id: 'shape-bolt',         label: 'Lightning',         svg: '<polygon points="13,2.5 5,13 11,13 10,21.5 19,10.5 13,10.5"/>' },
      { id: 'shape-brace-left',   label: 'Left Brace',        svg: '<path d="M16,4 C12,4 12,7 12,9.5 C12,11 10,12 8,12 C10,12 12,13 12,14.5 C12,17 12,20 16,20"/>' },
      { id: 'shape-brace-right',  label: 'Right Brace',       svg: '<path d="M8,4 C12,4 12,7 12,9.5 C12,11 14,12 16,12 C14,12 12,13 12,14.5 C12,17 12,20 8,20"/>' },
      { id: 'shape-hline',        label: 'Horizontal Line',   svg: '<line x1="3" y1="12" x2="21" y2="12"/>' },
      { id: 'shape-vline',        label: 'Vertical Line',     svg: '<line x1="12" y1="3" x2="12" y2="21"/>' },
      { id: 'shape-gear',         label: 'Gear / Process',    svg: '<circle cx="12" cy="12" r="3.2"/><path d="M12,3.5 V6 M12,18 V20.5 M3.5,12 H6 M18,12 H20.5 M6,6 L7.8,7.8 M16.2,16.2 L18,18 M18,6 L16.2,7.8 M7.8,16.2 L6,18"/>' },
      { id: 'free-arrow-elbow',   label: 'Elbow Arrow',       svg: '<polyline points="4,18 12,18 12,6 19,6"/><polyline points="15.5,3 19,6 15.5,9"/>' },
      { id: 'shape-loop-arrow',   label: 'Cycle / Loop',      svg: '<path d="M18,9 A7,7 0 1 0 18.5,15"/><polyline points="18,4.5 18,9 13.5,9"/>' },
      { id: 'shape-zigzag',       label: 'Zigzag',            svg: '<polyline points="2.5,12 5,8 7.5,16 10,8 12.5,16 15,8 17.5,16 20,12"/>' },
      { id: 'sticky',             label: 'Sticky Note',       svg: '<rect x="4" y="4" width="16" height="16" rx="2"/><line x1="7.5" y1="9" x2="16.5" y2="9"/><line x1="7.5" y1="13" x2="14" y2="13"/>' },
    ],
  },
  {
    id: 'advanced',
    label: 'Advanced',
    defaultOpen: false,
    items: [
      { id: 'shape-double-rect',    label: 'Double Rect',         svg: '<rect x="2.5" y="5.5" width="19" height="13"/><rect x="5" y="8" width="14" height="8"/>' },
      { id: 'shape-double-rounded', label: 'Double Rounded',      svg: '<rect x="2.5" y="5.5" width="19" height="13" rx="3.5"/><rect x="5" y="8" width="14" height="8" rx="2"/>' },
      { id: 'shape-double-ellipse', label: 'Double Ellipse',      svg: '<ellipse cx="12" cy="12" rx="9.5" ry="6.5"/><ellipse cx="12" cy="12" rx="7" ry="4.2"/>' },
      { id: 'shape-double-circle',  label: 'Double Circle',       svg: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="5.5"/>' },
      { id: 'shape-card-cut',       label: 'Cut Card',            svg: '<polygon points="8,4 20,4 20,20 4,20 4,8"/>' },
      { id: 'shape-pentagon',       label: 'Off-Page Pentagon',   svg: '<polygon points="5,4 19,4 19,14 12,20 5,14"/>' },
      { id: 'shape-arrow-u',        label: 'Arrow ↑',             svg: '<polygon points="9,21 9,10 5.5,10 12,3 18.5,10 15,10 15,21"/>' },
      { id: 'shape-arrow-d',        label: 'Arrow ↓',             svg: '<polygon points="9,3 9,14 5.5,14 12,21 18.5,14 15,14 15,3"/>' },
      { id: 'shape-arrow-v',        label: 'Vertical Bi-Arrow',   svg: '<polygon points="12,2 7,7 10,7 10,17 7,17 12,22 17,17 14,17 14,7 17,7"/>' },
      { id: 'shape-user',           label: 'Person / User',       svg: '<circle cx="12" cy="7.5" r="3"/><path d="M5,20 C5,14.5 19,14.5 19,20 Z"/>' },
      { id: 'shape-plus',           label: 'Plus / Cross',        svg: '<polygon points="9.5,3.5 14.5,3.5 14.5,9.5 20.5,9.5 20.5,14.5 14.5,14.5 14.5,20.5 9.5,20.5 9.5,14.5 3.5,14.5 3.5,9.5 9.5,9.5"/>' },
      { id: 'shape-l-shape',        label: 'L-Shape',             svg: '<polygon points="5,4 10,4 10,15 19,15 19,20 5,20"/>' },
      { id: 'shape-t-shape',        label: 'T-Shape',             svg: '<polygon points="4,4 20,4 20,9 14.5,9 14.5,20 9.5,20 9.5,9 4,9"/>' },
      { id: 'shape-sum',            label: 'Summing Junction',    svg: '<circle cx="12" cy="12" r="7.5"/><line x1="4.5" y1="12" x2="19.5" y2="12"/><line x1="12" y1="4.5" x2="12" y2="19.5"/>' },
      { id: 'shape-or',             label: 'Or Gate',             svg: '<circle cx="12" cy="12" r="7.5"/><line x1="6.7" y1="6.7" x2="17.3" y2="17.3"/><line x1="17.3" y1="6.7" x2="6.7" y2="17.3"/>' },
      { id: 'shape-hourglass',      label: 'Collate / Hourglass', svg: '<polygon points="5,4 19,4 5,20 19,20"/>' },
      { id: 'shape-star',           label: 'Star / Spark',        svg: '<polygon points="12,3 14.7,9.2 21,9.8 16.2,14.2 17.6,20.5 12,17.2 6.4,20.5 7.8,14.2 3,9.8 9.3,9.2"/>' },
      { id: 'shape-swimlane-h',     label: 'Horizontal Swimlane', svg: '<rect x="3" y="4" width="18" height="16"/><line x1="3" y1="9.3" x2="21" y2="9.3"/><line x1="3" y1="14.6" x2="21" y2="14.6"/>' },
      { id: 'shape-swimlane-v',     label: 'Vertical Swimlane',   svg: '<rect x="3" y="4" width="18" height="16"/><line x1="9" y1="4" x2="9" y2="20"/><line x1="15" y1="4" x2="15" y2="20"/>' },
      { id: 'shape-stack',          label: 'Stacked Container',   svg: '<rect x="3" y="4" width="14" height="12"/><polyline points="7,16 7,19 20,19 20,8 17,8"/>' },
    ],
  },
];

export const SNAP_PORTS = [
  { side: 'top', t: 0.2 }, { side: 'top', t: 0.35 }, { side: 'top', t: 0.5 }, { side: 'top', t: 0.65 }, { side: 'top', t: 0.8 },
  { side: 'bottom', t: 0.2 }, { side: 'bottom', t: 0.35 }, { side: 'bottom', t: 0.5 }, { side: 'bottom', t: 0.65 }, { side: 'bottom', t: 0.8 },
  { side: 'left', t: 0.25 }, { side: 'left', t: 0.5 }, { side: 'left', t: 0.75 },
  { side: 'right', t: 0.25 }, { side: 'right', t: 0.5 }, { side: 'right', t: 0.75 },
];

function findCanvasFence(content) {
  const source = propertiesBody(String(content ?? ''));
  let fence = null;
  let captured = null;
  for (const rawLine of source.split('\n')) {
    const line = rawLine.replace(/\r$/, '');
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence.character && marker[1].length >= fence.length && !marker[2].trim()) {
        if (fence.isCanvas) return captured.join('\n');
        fence = null;
        captured = null;
      } else if (fence.isCanvas) {
        captured.push(line);
      }
    } else if (marker && (marker[1][0] !== '`' || !marker[2].includes('`'))) {
      const lang = marker[2].trim().toLowerCase();
      fence = { character: marker[1][0], length: marker[1].length, isCanvas: lang === CANVAS_FENCE_LANG };
      if (fence.isCanvas) captured = [];
    }
  }
  return null;
}

export function isCanvasMarkdown(content) {
  return findCanvasFence(content) !== null;
}

function sanitizeNumber(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function sanitizeEndpoint(end) {
  if (!end || typeof end !== 'object') return { x: 100, y: 100 };
  if (typeof end.nodeId === 'string' && end.nodeId) {
    const side = ['top', 'right', 'bottom', 'left'].includes(end.side) ? end.side : 'right';
    if (typeof end.rx === 'number' && typeof end.ry === 'number') {
      return {
        nodeId: end.nodeId,
        side,
        rx: Math.max(0, Math.min(1, end.rx)),
        ry: Math.max(0, Math.min(1, end.ry)),
      };
    }
    return { nodeId: end.nodeId, side, t: Math.max(0, Math.min(1, sanitizeNumber(end.t, 0.5))) };
  }
  return { x: sanitizeNumber(end.x, 100), y: sanitizeNumber(end.y, 100) };
}

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function sanitizePaint(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed === 'none' || Object.hasOwn(CANVAS_COLORS, trimmed) || HEX_COLOR_RE.test(trimmed)) return trimmed;
  return '';
}

function sanitizeTableData(table) {
  if (!table || typeof table !== 'object') return null;
  const rows = Math.max(1, Math.min(12, Math.round(sanitizeNumber(table.rows, 3))));
  const cols = Math.max(1, Math.min(10, Math.round(sanitizeNumber(table.cols, 3))));
  const headerRow = Boolean(table.headerRow);
  const rawCells = Array.isArray(table.cells) ? table.cells : [];
  const cells = [];
  for (let r = 0; r < rows; r++) {
    const srcRow = Array.isArray(rawCells[r]) ? rawCells[r] : [];
    const row = [];
    for (let c = 0; c < cols; c++) {
      row.push(typeof srcRow[c] === 'string' ? srcRow[c].slice(0, 140) : '');
    }
    cells.push(row);
  }
  return { rows, cols, headerRow, cells };
}

function sanitizePoints(points) {
  if (!Array.isArray(points)) return null;
  const out = [];
  for (const pt of points.slice(0, 600)) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const x = Number(pt[0]);
    const y = Number(pt[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    out.push([Number(Math.max(0, Math.min(1, x)).toFixed(4)), Number(Math.max(0, Math.min(1, y)).toFixed(4))]);
  }
  return out.length >= 2 ? out : null;
}

function sanitizeNode(node, index) {
  if (!node || typeof node !== 'object') return null;
  const id = typeof node.id === 'string' && node.id.trim() ? node.id.trim() : `n-${index + 1}`;
  const type = typeof node.type === 'string' && node.type.trim() ? node.type.trim() : 'sticky';
  const result = {
    id,
    type,
    x: sanitizeNumber(node.x, 80 + index * 24),
    y: sanitizeNumber(node.y, 80 + index * 24),
    w: Math.max(24, sanitizeNumber(node.w, 200)),
    h: Math.max(24, sanitizeNumber(node.h, 96)),
    title: typeof node.title === 'string' ? node.title.slice(0, 200) : 'Untitled',
    badge: typeof node.badge === 'string' ? node.badge.slice(0, 60) : '',
    color: Object.hasOwn(CANVAS_COLORS, node.color) ? node.color : 'neutral',
    body: typeof node.body === 'string' ? node.body.slice(0, 2000) : '',
    linkedPageId: typeof node.linkedPageId === 'string' ? node.linkedPageId : '',
    parentGroupId: typeof node.parentGroupId === 'string' ? node.parentGroupId : '',
  };
  const fill = sanitizePaint(node.fill);
  if (fill) result.fill = fill;
  const stroke = sanitizePaint(node.stroke);
  if (stroke) result.stroke = stroke;
  if (node.shadow === true) result.shadow = true;
  if (node.zIndex !== undefined && node.zIndex !== null && Number.isFinite(Number(node.zIndex))) {
    result.zIndex = Math.round(Number(node.zIndex));
  }
  if (node.strokeWidth !== undefined && node.strokeWidth !== null && Number.isFinite(Number(node.strokeWidth))) {
    result.strokeWidth = Math.max(1, Math.min(8, Number(node.strokeWidth)));
  }
  const table = sanitizeTableData(node.table);
  if (table) result.table = table;
  const points = sanitizePoints(node.points);
  if (points) result.points = points;
  return result;
}

function sanitizeEdge(edge, index) {
  if (!edge || typeof edge !== 'object') return null;
  const id = typeof edge.id === 'string' && edge.id.trim() ? edge.id.trim() : `e-${index + 1}`;
  const routing = ['straight', 'orthogonal', 'curved'].includes(edge.routing) ? edge.routing : 'orthogonal';
  const lineStyle = ['solid', 'dashed', 'dotted'].includes(edge.lineStyle) ? edge.lineStyle : 'solid';
  const heads = ['none', 'arrow', 'open', 'diamond', 'circle'];
  const validColorIds = new Set(EDGE_COLORS.map(c => c.id));
  const waypoints = Array.isArray(edge.waypoints)
    ? edge.waypoints.slice(0, 8).map(pt => (pt && typeof pt === 'object' && Number.isFinite(Number(pt.x)) && Number.isFinite(Number(pt.y))
        ? { x: Number(pt.x), y: Number(pt.y) }
        : null))
    : [];
  return {
    id,
    from: sanitizeEndpoint(edge.from),
    to: sanitizeEndpoint(edge.to),
    label: typeof edge.label === 'string' ? edge.label.slice(0, 140) : '',
    routing,
    lineStyle,
    width: [1.5, 2, 3.5].includes(Number(edge.width)) ? Number(edge.width) : 2,
    startHead: heads.includes(edge.startHead) ? edge.startHead : 'none',
    endHead: heads.includes(edge.endHead) ? edge.endHead : 'arrow',
    color: validColorIds.has(edge.color) ? edge.color : 'default',
    waypoints: waypoints.some(Boolean) ? waypoints : [],
  };
}

export function createBlankCanvasData(title = 'Untitled Canvas') {
  return {
    version: 1,
    viewport: { panX: 24, panY: 24, zoom: 1 },
    nodes: [
      {
        id: 'n-1',
        type: 'shape-text',
        x: 120,
        y: 60,
        w: 280,
        h: 64,
        title: String(title || 'Untitled Canvas').slice(0, 200),
        badge: '',
        color: 'neutral',
        body: 'Drag cards, shapes, arrows, or Vault Pages onto this board.',
        linkedPageId: '',
        parentGroupId: '',
      },
    ],
    edges: [],
  };
}

export function parseCanvasMarkdown(content) {
  const raw = findCanvasFence(content);
  const empty = { version: 1, viewport: { panX: 24, panY: 24, zoom: 1 }, nodes: [], edges: [] };
  if (raw === null) return { data: empty, error: 'No skrih-canvas block found in this note.' };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { data: empty, error: 'Canvas data must be a JSON object.' };
    }
    const nodes = Array.isArray(parsed.nodes) ? parsed.nodes.map(sanitizeNode).filter(Boolean) : [];
    const edges = Array.isArray(parsed.edges) ? parsed.edges.map(sanitizeEdge).filter(Boolean) : [];
    const vp = parsed.viewport && typeof parsed.viewport === 'object' ? parsed.viewport : {};
    return {
      data: {
        version: 1,
        viewport: {
          panX: sanitizeNumber(vp.panX, 24),
          panY: sanitizeNumber(vp.panY, 24),
          zoom: Math.max(0.4, Math.min(2, sanitizeNumber(vp.zoom, 1))),
        },
        nodes,
        edges,
      },
      error: null,
    };
  } catch {
    return { data: empty, error: 'Invalid JSON in skrih-canvas block. Switch to Markdown mode to repair it; your source is unchanged.' };
  }
}

export function serializeCanvasMarkdown(data, { title = 'Untitled Canvas', notes = [], existingContent = '' } = {}) {
  const safeData = {
    version: 1,
    viewport: {
      panX: Math.round(sanitizeNumber(data?.viewport?.panX, 24)),
      panY: Math.round(sanitizeNumber(data?.viewport?.panY, 24)),
      zoom: Number(Math.max(0.4, Math.min(2, sanitizeNumber(data?.viewport?.zoom, 1))).toFixed(2)),
    },
    nodes: Array.isArray(data?.nodes) ? data.nodes.map(sanitizeNode).filter(Boolean) : [],
    edges: Array.isArray(data?.edges) ? data.edges.map(sanitizeEdge).filter(Boolean) : [],
  };

  const notesById = new Map((notes || []).filter(n => n && !n.deleted).map(n => [n.id, n]));
  const linkedIds = [...new Set(safeData.nodes.map(n => n.linkedPageId).filter(Boolean))];
  const wikiLinks = linkedIds
    .map(id => notesById.get(id))
    .filter(Boolean)
    .map(note => {
      const target = note.folder ? `${note.folder}/${note.title}` : note.title;
      return note.folder ? `[[${target}|${note.title}]]` : `[[${note.title}]]`;
    });

  const heading = `# ${String(title || 'Untitled Canvas').trim() || 'Untitled Canvas'}`;
  const linkLine = wikiLinks.length ? `\n\nLinked pages: ${wikiLinks.join(' · ')}` : '';
  const body = `${heading}${linkLine}\n\n\`\`\`${CANVAS_FENCE_LANG}\n${JSON.stringify(safeData, null, 2)}\n\`\`\`\n`;
  return existingContent ? withPropertiesBody(existingContent, body) : body;
}

export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function shouldApplyExternalCanvasUpdate({
  isInteracting = false,
  isSettling = false,
  hasPendingLocalSave = false,
  incomingUpdatedAt = 0,
  lastAppliedAt = 0,
  incomingSig = '',
  recentEmittedSigs = null,
} = {}) {
  const incomingAt = Number.isFinite(Number(incomingUpdatedAt)) ? Number(incomingUpdatedAt) : 0;
  const appliedAt = Number.isFinite(Number(lastAppliedAt)) ? Number(lastAppliedAt) : 0;
  if (incomingSig && recentEmittedSigs?.has(incomingSig)) {
    return { apply: false, nextAppliedAt: Math.max(appliedAt, incomingAt), isEcho: true };
  }
  if (isInteracting || isSettling || hasPendingLocalSave || !incomingSig || incomingAt <= appliedAt) {
    return { apply: false, nextAppliedAt: appliedAt, isEcho: false };
  }
  return { apply: true, nextAppliedAt: incomingAt, isEcho: false };
}

export function autoLayoutNodes(nodes = [], edges = [], mode = 'horizontal') {
  const snap20 = v => Math.round(v / 20) * 20;
  const topNodes = nodes.filter(n => n && n.type !== 'group');
  if (!topNodes.length) return [];

  if (mode === 'grid') {
    const cols = Math.max(1, Math.ceil(Math.sqrt(topNodes.length)));
    const gapX = 48;
    const gapY = 44;
    const startX = 60;
    const startY = 60;
    const colWidths = new Array(cols).fill(0);
    const rowHeights = new Array(Math.ceil(topNodes.length / cols)).fill(0);
    topNodes.forEach((n, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      colWidths[c] = Math.max(colWidths[c], n.w || 180);
      rowHeights[r] = Math.max(rowHeights[r], n.h || 90);
    });
    return topNodes.map((n, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      let x = startX;
      for (let i = 0; i < c; i++) x += colWidths[i] + gapX;
      let y = startY;
      for (let i = 0; i < r; i++) y += rowHeights[i] + gapY;
      return { id: n.id, x: snap20(x), y: snap20(y) };
    });
  }

  const byId = new Map(topNodes.map(n => [n.id, n]));
  const adj = new Map(topNodes.map(n => [n.id, []]));
  const indeg = new Map(topNodes.map(n => [n.id, 0]));

  for (const e of edges || []) {
    const fromId = e?.from?.nodeId;
    const toId = e?.to?.nodeId;
    if (!fromId || !toId || fromId === toId) continue;
    if (!byId.has(fromId) || !byId.has(toId)) continue;
    adj.get(fromId).push(toId);
    indeg.set(toId, (indeg.get(toId) || 0) + 1);
  }

  const layerById = new Map();
  const queue = [];
  for (const n of topNodes) {
    if ((indeg.get(n.id) || 0) === 0) {
      queue.push(n.id);
      layerById.set(n.id, 0);
    }
  }
  const visited = new Set(queue);
  let head = 0;
  while (head < queue.length) {
    const id = queue[head++];
    const baseLayer = layerById.get(id) || 0;
    for (const next of adj.get(id) || []) {
      const nextLayer = Math.max(layerById.get(next) ?? 0, baseLayer + 1);
      if (!visited.has(next)) {
        visited.add(next);
        layerById.set(next, nextLayer);
        queue.push(next);
      }
    }
  }
  // Handle isolated cycles cleanly without infinite loops
  for (const n of topNodes) {
    if (!visited.has(n.id)) {
      const startLayer = 0;
      visited.add(n.id);
      layerById.set(n.id, startLayer);
      const localQueue = [n.id];
      while (localQueue.length) {
        const cur = localQueue.shift();
        const curLayer = layerById.get(cur) || 0;
        for (const next of adj.get(cur) || []) {
          if (!visited.has(next)) {
            visited.add(next);
            layerById.set(next, curLayer + 1);
            localQueue.push(next);
          }
        }
      }
    }
  }

  const layers = new Map();
  for (const n of topNodes) {
    const l = layerById.get(n.id) || 0;
    if (!layers.has(l)) layers.set(l, []);
    layers.get(l).push(n);
  }
  const sortedLayerKeys = [...layers.keys()].sort((a, b) => a - b);
  const results = [];

  if (mode === 'vertical') {
    const gapX = 52;
    const gapY = 76;
    let curY = 60;
    for (const key of sortedLayerKeys) {
      const row = layers.get(key);
      let curX = 60;
      let rowH = 0;
      for (const n of row) {
        results.push({ id: n.id, x: snap20(curX), y: snap20(curY) });
        curX += (n.w || 180) + gapX;
        rowH = Math.max(rowH, n.h || 90);
      }
      curY += rowH + gapY;
    }
  } else {
    const gapX = 84;
    const gapY = 44;
    let curX = 60;
    for (const key of sortedLayerKeys) {
      const col = layers.get(key);
      let curY = 60;
      let colW = 0;
      for (const n of col) {
        results.push({ id: n.id, x: snap20(curX), y: snap20(curY) });
        curY += (n.h || 90) + gapY;
        colW = Math.max(colW, n.w || 180);
      }
      curX += colW + gapX;
    }
  }
  return results;
}

export function fixedHandleCount(chordLen) {
  if (chordLen < 150) return 1;
  if (chordLen < 340) return 2;
  if (chordLen < 540) return 3;
  return 4;
}

export function resolveEndpoint(end, byId) {
  if (end?.nodeId) {
    const node = byId.get(end.nodeId);
    if (node) {
      if (typeof end.rx === 'number' && typeof end.ry === 'number') {
        return { x: node.x + node.w * end.rx, y: node.y + node.h * end.ry, side: end.side || 'right' };
      }
      const t = typeof end.t === 'number' ? end.t : 0.5;
      const side = end.side || 'right';
      if (side === 'top') return { x: node.x + node.w * t, y: node.y, side };
      if (side === 'bottom') return { x: node.x + node.w * t, y: node.y + node.h, side };
      if (side === 'left') return { x: node.x, y: node.y + node.h * t, side };
      return { x: node.x + node.w, y: node.y + node.h * t, side };
    }
  }
  return { x: end?.x ?? 100, y: end?.y ?? 100, side: 'free' };
}

function cubicPoint(p0, c1, c2, p3, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * mt * p0.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * p3.x,
    y: mt * mt * mt * p0.y + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * p3.y,
  };
}

function polylinePointAt(pts, frac = 0.5) {
  if (pts.length < 2) return pts[0] || { x: 0, y: 0 };
  let total = 0;
  const lens = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    lens.push(l);
    total += l;
  }
  if (total < 0.001) return { x: pts[0].x, y: pts[0].y };
  let target = total * frac;
  for (let i = 0; i < lens.length; i++) {
    if (target <= lens[i] || i === lens.length - 1) {
      const t = lens[i] > 0.001 ? target / lens[i] : 0.5;
      return {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * t,
      };
    }
    target -= lens[i];
  }
  return pts[Math.floor(pts.length / 2)];
}

function sampleCubicChain(segs, frac) {
  if (!segs.length) return { x: 0, y: 0 };
  const total = segs.reduce((s, seg) => s + seg.segLen, 0) || 1;
  let target = total * frac;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (target <= s.segLen || i === segs.length - 1) {
      const t = s.segLen > 0.001 ? Math.max(0, Math.min(1, target / s.segLen)) : 0.5;
      return cubicPoint(s.p1, s.cp1, s.cp2, s.p2, t);
    }
    target -= s.segLen;
  }
  const last = segs[segs.length - 1];
  return cubicPoint(last.p1, last.cp1, last.cp2, last.p2, 0.5);
}

function orthogonalSegmentPoints(p1, p2, side1, side2) {
  const STUB = 20;
  const dir = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] };
  const s1 = dir[side1] ? { x: p1.x + dir[side1][0] * STUB, y: p1.y + dir[side1][1] * STUB } : p1;
  const s2 = dir[side2] ? { x: p2.x + dir[side2][0] * STUB, y: p2.y + dir[side2][1] * STUB } : p2;
  const dx = s2.x - s1.x;
  const dy = s2.y - s1.y;
  const horiz1 = side1 === 'left' || side1 === 'right' || (side1 === 'free' && Math.abs(dx) >= Math.abs(dy));
  const horiz2 = side2 === 'left' || side2 === 'right' || (side2 === 'free' && Math.abs(dx) >= Math.abs(dy));
  const pts = [p1];
  if (s1 !== p1) pts.push(s1);
  if (horiz1 && horiz2) {
    const mx = (s1.x + s2.x) / 2;
    pts.push({ x: mx, y: s1.y }, { x: mx, y: s2.y });
  } else if (!horiz1 && !horiz2) {
    const my = (s1.y + s2.y) / 2;
    pts.push({ x: s1.x, y: my }, { x: s2.x, y: my });
  } else if (horiz1) {
    pts.push({ x: s2.x, y: s1.y });
  } else {
    pts.push({ x: s1.x, y: s2.y });
  }
  if (s2 !== p2) pts.push(s2);
  pts.push(p2);
  return pts;
}

export function buildEdgeGeometry(a, b, edge = {}) {
  const routing = edge.routing || 'orthogonal';
  const chordLen = Math.hypot(b.x - a.x, b.y - a.y);
  const rawSlots = Array.isArray(edge.waypoints) ? edge.waypoints : [];
  const activePts = rawSlots.filter(Boolean);
  const count = Math.max(fixedHandleCount(chordLen), rawSlots.length);
  const ctrlPts = [a, ...activePts, b];
  const portDir = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] };

  let d;
  let mid;
  let samplePath;

  if (routing === 'straight') {
    d = ctrlPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    mid = polylinePointAt(ctrlPts, 0.5);
    samplePath = f => polylinePointAt(ctrlPts, f);
  } else if (routing === 'curved') {
    if (activePts.length === 0) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = chordLen || 1;
      const dist = Math.min(Math.max(36, len * 0.35), 140);
      const hasA = Boolean(portDir[a.side]);
      const hasB = Boolean(portDir[b.side]);
      let c1;
      let c2;
      if (hasA && hasB) {
        const [ax, ay] = portDir[a.side];
        const [bx, by] = portDir[b.side];
        c1 = { x: a.x + ax * dist, y: a.y + ay * dist };
        c2 = { x: b.x + bx * dist, y: b.y + by * dist };
      } else if (hasA) {
        const [ax, ay] = portDir[a.side];
        c1 = { x: a.x + ax * dist, y: a.y + ay * dist };
        const vx = c1.x - b.x;
        const vy = c1.y - b.y;
        const vlen = Math.hypot(vx, vy) || 1;
        const d2 = Math.min(dist, vlen * 0.45);
        c2 = { x: b.x + (vx / vlen) * d2, y: b.y + (vy / vlen) * d2 };
      } else if (hasB) {
        const [bx, by] = portDir[b.side];
        c2 = { x: b.x + bx * dist, y: b.y + by * dist };
        const vx = c2.x - a.x;
        const vy = c2.y - a.y;
        const vlen = Math.hypot(vx, vy) || 1;
        const d1 = Math.min(dist, vlen * 0.45);
        c1 = { x: a.x + (vx / vlen) * d1, y: a.y + (vy / vlen) * d1 };
      } else {
        c1 = { x: a.x + dx / 3, y: a.y + dy / 3 };
        c2 = { x: a.x + (2 * dx) / 3, y: a.y + (2 * dy) / 3 };
      }
      d = `M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`;
      mid = cubicPoint(a, c1, c2, b, 0.5);
      samplePath = f => cubicPoint(a, c1, c2, b, f);
    } else {
      d = `M ${ctrlPts[0].x} ${ctrlPts[0].y}`;
      const segs = [];
      for (let i = 0; i < ctrlPts.length - 1; i++) {
        const p0 = ctrlPts[i - 1] || ctrlPts[i];
        const p1 = ctrlPts[i];
        const p2 = ctrlPts[i + 1];
        const p3 = ctrlPts[i + 2] || p2;
        const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
        let cp1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
        let cp2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
        if (i === 0 && portDir[a.side]) {
          const [ax, ay] = portDir[a.side];
          const dd = Math.min(90, segLen * 0.4);
          cp1 = { x: p1.x + ax * dd, y: p1.y + ay * dd };
        }
        if (i === ctrlPts.length - 2 && portDir[b.side]) {
          const [bx, by] = portDir[b.side];
          const dd = Math.min(90, segLen * 0.4);
          cp2 = { x: p2.x + bx * dd, y: p2.y + by * dd };
        }
        d += ` C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${p2.x} ${p2.y}`;
        segs.push({ p1, cp1, cp2, p2, segLen });
      }
      samplePath = f => sampleCubicChain(segs, f);
      mid = samplePath(0.5);
    }
  } else {
    const fullPoly = [ctrlPts[0]];
    for (let i = 0; i < ctrlPts.length - 1; i++) {
      const s1 = i === 0 ? a.side : 'free';
      const s2 = i === ctrlPts.length - 2 ? b.side : 'free';
      const seg = orthogonalSegmentPoints(ctrlPts[i], ctrlPts[i + 1], s1, s2);
      for (let j = 1; j < seg.length; j++) fullPoly.push(seg[j]);
    }
    d = fullPoly.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    mid = polylinePointAt(fullPoly, 0.5);
    samplePath = f => polylinePointAt(fullPoly, f);
  }

  const hasLabel = Boolean(edge.label && edge.label.trim());
  const handles = [];
  for (let i = 0; i < count; i++) {
    if (rawSlots[i]) {
      handles.push({ x: rawSlots[i].x, y: rawSlots[i].y, slotIndex: i, count, active: true });
    } else {
      let frac = (i + 1) / (count + 1);
      if (hasLabel && Math.abs(frac - 0.5) < 0.01) {
        frac = count === 1 ? 0.3 : 0.36;
      }
      const pt = samplePath(frac);
      handles.push({ x: pt.x, y: pt.y, slotIndex: i, count, active: false });
    }
  }
  return { d, mid, handles };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawWrappedText(ctx, text, x, y, maxW, lineH, maxLines = 3, align = 'left') {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;
  ctx.textAlign = align;
  let line = '';
  let row = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + row * lineH, maxW);
      line = words[i];
      row++;
      if (row >= maxLines - 1) {
        const rest = [line, ...words.slice(i + 1)].join(' ');
        ctx.fillText(rest.length > 42 ? `${rest.slice(0, 40)}…` : rest, x, y + row * lineH, maxW);
        return;
      }
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, y + row * lineH, maxW);
}

function drawShapePath(ctx, type, x, y, w, h) {
  ctx.beginPath();
  switch (type) {
    case 'shape-ellipse':
    case 'shape-circle':
    case 'shape-double-ellipse':
    case 'shape-double-circle':
    case 'shape-sum':
    case 'shape-or':
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      break;
    case 'shape-diamond':
    case 'shape-iso-diamond':
      ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w / 2, y + h); ctx.lineTo(x, y + h / 2); ctx.closePath();
      break;
    case 'shape-para':
      ctx.moveTo(x + w * 0.16, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w * 0.84, y + h); ctx.lineTo(x, y + h); ctx.closePath();
      break;
    case 'shape-trapezoid':
      ctx.moveTo(x + w * 0.18, y); ctx.lineTo(x + w * 0.82, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
      break;
    case 'shape-hexagon':
      ctx.moveTo(x + w * 0.22, y); ctx.lineTo(x + w * 0.78, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w * 0.78, y + h); ctx.lineTo(x + w * 0.22, y + h); ctx.lineTo(x, y + h / 2); ctx.closePath();
      break;
    case 'shape-triangle':
      ctx.moveTo(x, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x, y + h); ctx.closePath();
      break;
    case 'shape-chevron':
      ctx.moveTo(x, y); ctx.lineTo(x + w * 0.78, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w * 0.78, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x + w * 0.2, y + h / 2); ctx.closePath();
      break;
    case 'shape-note':
      ctx.moveTo(x, y); ctx.lineTo(x + w - 18, y); ctx.lineTo(x + w, y + 18); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
      break;
    case 'shape-card-cut':
      ctx.moveTo(x + 18, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + 18); ctx.closePath();
      break;
    case 'shape-pentagon':
      ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h * 0.68); ctx.lineTo(x + w / 2, y + h); ctx.lineTo(x, y + h * 0.68); ctx.closePath();
      break;
    case 'shape-delay':
      ctx.moveTo(x, y); ctx.lineTo(x + w * 0.62, y); ctx.ellipse(x + w * 0.62, y + h / 2, w * 0.38, h / 2, 0, -Math.PI / 2, Math.PI / 2); ctx.lineTo(x, y + h); ctx.closePath();
      break;
    case 'shape-stored-data':
      ctx.moveTo(x + w * 0.14, y); ctx.lineTo(x + w, y); ctx.quadraticCurveTo(x + w * 0.82, y + h / 2, x + w, y + h); ctx.lineTo(x + w * 0.14, y + h); ctx.quadraticCurveTo(x, y + h / 2, x + w * 0.14, y); ctx.closePath();
      break;
    case 'shape-cylinder': {
      const ry = Math.min(14, h * 0.18);
      ctx.moveTo(x, y + ry);
      ctx.lineTo(x, y + h - ry);
      ctx.ellipse(x + w / 2, y + h - ry, w / 2, ry, 0, Math.PI, 0, true);
      ctx.lineTo(x + w, y + ry);
      ctx.ellipse(x + w / 2, y + ry, w / 2, ry, 0, 0, Math.PI * 2);
      break;
    }
    case 'shape-rounded':
    case 'shape-double-rounded':
      drawRoundedRect(ctx, x, y, w, h, 14);
      break;
    case 'shape-callout':
      ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h * 0.76); ctx.lineTo(x + w * 0.58, y + h * 0.76); ctx.lineTo(x + w * 0.46, y + h); ctx.lineTo(x + w * 0.4, y + h * 0.76); ctx.lineTo(x, y + h * 0.76); ctx.closePath();
      break;
    case 'shape-callout-left':
      ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h * 0.76); ctx.lineTo(x + w * 0.34, y + h * 0.76); ctx.lineTo(x + w * 0.16, y + h); ctx.lineTo(x + w * 0.16, y + h * 0.76); ctx.lineTo(x, y + h * 0.76); ctx.closePath();
      break;
    case 'shape-star': {
      const cx = x + w / 2, cy = y + h / 2;
      const rx = w * 0.48, ry = h * 0.48;
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const f = i % 2 === 0 ? 1 : 0.42;
        const px = cx + Math.cos(a) * rx * f;
        const py = cy + Math.sin(a) * ry * f;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'shape-plus':
      ctx.moveTo(x + w * 0.35, y); ctx.lineTo(x + w * 0.65, y); ctx.lineTo(x + w * 0.65, y + h * 0.35);
      ctx.lineTo(x + w, y + h * 0.35); ctx.lineTo(x + w, y + h * 0.65); ctx.lineTo(x + w * 0.65, y + h * 0.65);
      ctx.lineTo(x + w * 0.65, y + h); ctx.lineTo(x + w * 0.35, y + h); ctx.lineTo(x + w * 0.35, y + h * 0.65);
      ctx.lineTo(x, y + h * 0.65); ctx.lineTo(x, y + h * 0.35); ctx.lineTo(x + w * 0.35, y + h * 0.35); ctx.closePath();
      break;
    case 'shape-hourglass':
      ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.closePath();
      break;
    case 'shape-l-shape':
      ctx.moveTo(x, y); ctx.lineTo(x + w * 0.32, y); ctx.lineTo(x + w * 0.32, y + h * 0.68); ctx.lineTo(x + w, y + h * 0.68); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
      break;
    case 'shape-t-shape':
      ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h * 0.32); ctx.lineTo(x + w * 0.66, y + h * 0.32); ctx.lineTo(x + w * 0.66, y + h); ctx.lineTo(x + w * 0.34, y + h); ctx.lineTo(x + w * 0.34, y + h * 0.32); ctx.lineTo(x, y + h * 0.32); ctx.closePath();
      break;
    case 'shape-arrow-r':
      ctx.moveTo(x, y + h * 0.28); ctx.lineTo(x + w * 0.62, y + h * 0.28); ctx.lineTo(x + w * 0.62, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w * 0.62, y + h); ctx.lineTo(x + w * 0.62, y + h * 0.72); ctx.lineTo(x, y + h * 0.72); ctx.closePath();
      break;
    case 'shape-arrow-l':
      ctx.moveTo(x + w, y + h * 0.28); ctx.lineTo(x + w * 0.38, y + h * 0.28); ctx.lineTo(x + w * 0.38, y); ctx.lineTo(x, y + h / 2); ctx.lineTo(x + w * 0.38, y + h); ctx.lineTo(x + w * 0.38, y + h * 0.72); ctx.lineTo(x + w, y + h * 0.72); ctx.closePath();
      break;
    case 'shape-arrow-both':
      ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w * 0.24, y); ctx.lineTo(x + w * 0.24, y + h * 0.3); ctx.lineTo(x + w * 0.76, y + h * 0.3); ctx.lineTo(x + w * 0.76, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w * 0.76, y + h); ctx.lineTo(x + w * 0.76, y + h * 0.7); ctx.lineTo(x + w * 0.24, y + h * 0.7); ctx.lineTo(x + w * 0.24, y + h); ctx.closePath();
      break;
    case 'shape-arrow-u':
      ctx.moveTo(x + w * 0.3, y + h); ctx.lineTo(x + w * 0.3, y + h * 0.38); ctx.lineTo(x, y + h * 0.38); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + w, y + h * 0.38); ctx.lineTo(x + w * 0.7, y + h * 0.38); ctx.lineTo(x + w * 0.7, y + h); ctx.closePath();
      break;
    case 'shape-arrow-d':
      ctx.moveTo(x + w * 0.3, y); ctx.lineTo(x + w * 0.7, y); ctx.lineTo(x + w * 0.7, y + h * 0.62); ctx.lineTo(x + w, y + h * 0.62); ctx.lineTo(x + w / 2, y + h); ctx.lineTo(x, y + h * 0.62); ctx.lineTo(x + w * 0.3, y + h * 0.62); ctx.closePath();
      break;
    case 'shape-arrow-v':
      ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h * 0.24); ctx.lineTo(x + w * 0.7, y + h * 0.24); ctx.lineTo(x + w * 0.7, y + h * 0.76); ctx.lineTo(x + w, y + h * 0.76); ctx.lineTo(x + w / 2, y + h); ctx.lineTo(x, y + h * 0.76); ctx.lineTo(x + w * 0.3, y + h * 0.76); ctx.lineTo(x + w * 0.3, y + h * 0.24); ctx.lineTo(x, y + h * 0.24); ctx.closePath();
      break;
    default:
      drawRoundedRect(ctx, x, y, w, h, ['shape-rect', 'shape-square', 'shape-double-rect', 'shape-window', 'shape-list', 'shape-subprocess', 'shape-swimlane-h', 'shape-swimlane-v', 'shape-stack'].includes(type) ? 2 : 12);
      break;
  }
}

function resolveExportPaint(override, fallback) {
  if (!override) return fallback;
  if (override === 'none') return 'none';
  if (Object.hasOwn(CANVAS_COLORS, override)) return CANVAS_COLORS[override].bg;
  return override;
}

function resolveExportStroke(override, fallback) {
  if (!override) return fallback;
  if (override === 'none') return 'none';
  if (Object.hasOwn(CANVAS_COLORS, override)) return CANVAS_COLORS[override].border;
  return override;
}

export async function renderCanvasSceneToPngDataUrl(scene, meta = {}) {
  const nodes = Array.isArray(scene?.nodes) ? scene.nodes : [];
  const edges = Array.isArray(scene?.edges) ? scene.edges : [];
  const byId = new Map(nodes.map(n => [n.id, n]));

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const expand = (x, y) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };
  for (const n of nodes) { expand(n.x, n.y); expand(n.x + n.w, n.y + n.h); }
  for (const e of edges) {
    const a = resolveEndpoint(e.from, byId);
    const b = resolveEndpoint(e.to, byId);
    expand(a.x, a.y); expand(b.x, b.y);
    for (const wp of e.waypoints || []) if (wp) expand(wp.x, wp.y);
  }
  if (!Number.isFinite(minX)) { minX = 0; minY = 0; maxX = 420; maxY = 220; }
  const pad = 32;
  const width = Math.max(240, Math.ceil(maxX - minX + pad * 2));
  const height = Math.max(140, Math.ceil(maxY - minY + pad * 2));
  const maxPixels = 10_000_000;
  const scale = Math.min(2, Math.sqrt(maxPixels / (width * height)));

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  // Clean paper background (compresses tiny in PNG without noisy dot grid)
  ctx.fillStyle = '#fffdf9';
  ctx.fillRect(0, 0, width, height);
  ctx.translate(pad - minX, pad - minY);

  const ordered = nodes
    .map((n, idx) => ({ n, idx }))
    .sort((a, b) => ((a.n.type === 'group' ? 0 : 1) - (b.n.type === 'group' ? 0 : 1)) || ((a.n.zIndex ?? 0) - (b.n.zIndex ?? 0)) || (a.idx - b.idx))
    .map(entry => entry.n);

  for (const n of ordered) {
    const pal = CANVAS_COLORS[n.color] || CANVAS_COLORS.neutral;
    const fill = resolveExportPaint(n.fill, pal.bg);
    const stroke = resolveExportStroke(n.stroke, pal.border);
    const sw = n.strokeWidth || 1.6;
    ctx.save();
    if (n.shadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
    }
    if (n.type === 'group') {
      drawRoundedRect(ctx, n.x, n.y, n.w, n.h, 14);
      if (fill !== 'none') {
        ctx.fillStyle = n.fill ? fill : `${stroke === 'none' ? pal.border : stroke}14`;
        ctx.fill();
      }
      ctx.shadowColor = 'transparent';
      if (stroke !== 'none') {
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = sw;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = '#1d1c1a';
      ctx.font = '600 12px system-ui, -apple-system, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(n.title || '', n.x + 12, n.y + 10, n.w - 24);
    } else if (n.type === 'shape-freehand' && Array.isArray(n.points) && n.points.length >= 2) {
      ctx.shadowColor = 'transparent';
      ctx.beginPath();
      n.points.forEach((pt, idx) => {
        const px = n.x + pt[0] * n.w;
        const py = n.y + pt[1] * n.h;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = stroke === 'none' ? '#1d1c1a' : stroke;
      ctx.lineWidth = n.strokeWidth || 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    } else if ((n.type === 'shape-table' || n.type === 'shape-table-header') && n.table) {
      const { rows, cols, headerRow, cells } = n.table;
      const cw = n.w / Math.max(1, cols);
      const rh = n.h / Math.max(1, rows);
      ctx.fillStyle = fill === 'none' ? '#fffdf9' : fill;
      ctx.fillRect(n.x, n.y, n.w, n.h);
      ctx.shadowColor = 'transparent';
      if (headerRow && rows > 0) {
        ctx.fillStyle = `${stroke === 'none' ? pal.border : stroke}26`;
        ctx.fillRect(n.x, n.y, n.w, rh);
      }
      ctx.strokeStyle = stroke === 'none' ? '#cfcac0' : stroke;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(n.x, n.y, n.w, n.h);
      for (let r = 1; r < rows; r++) {
        ctx.beginPath(); ctx.moveTo(n.x, n.y + r * rh); ctx.lineTo(n.x + n.w, n.y + r * rh); ctx.stroke();
      }
      for (let c = 1; c < cols; c++) {
        ctx.beginPath(); ctx.moveTo(n.x + c * cw, n.y); ctx.lineTo(n.x + c * cw, n.y + n.h); ctx.stroke();
      }
      ctx.fillStyle = '#1d1c1a';
      ctx.textBaseline = 'middle';
      for (let r = 0; r < rows; r++) {
        ctx.font = (headerRow && r === 0 ? '600' : '400') + ' 11px system-ui, -apple-system, sans-serif';
        for (let c = 0; c < cols; c++) {
          const text = cells[r]?.[c] || '';
          if (text) ctx.fillText(text, n.x + c * cw + 6, n.y + r * rh + rh / 2, Math.max(4, cw - 12));
        }
      }
    } else if (n.type?.startsWith('shape-')) {
      if (n.type === 'shape-hline') {
        ctx.strokeStyle = stroke === 'none' ? '#1d1c1a' : stroke;
        ctx.lineWidth = sw;
        ctx.beginPath(); ctx.moveTo(n.x, n.y + n.h / 2); ctx.lineTo(n.x + n.w, n.y + n.h / 2); ctx.stroke();
      } else if (n.type === 'shape-vline') {
        ctx.strokeStyle = stroke === 'none' ? '#1d1c1a' : stroke;
        ctx.lineWidth = sw;
        ctx.beginPath(); ctx.moveTo(n.x + n.w / 2, n.y); ctx.lineTo(n.x + n.w / 2, n.y + n.h); ctx.stroke();
      } else if (n.type !== 'shape-text' && n.type !== 'shape-heading' && n.type !== 'shape-bullets' && n.type !== 'shape-numbered') {
        drawShapePath(ctx, n.type, n.x, n.y, n.w, n.h);
        if (fill !== 'none') { ctx.fillStyle = fill; ctx.fill(); }
        ctx.shadowColor = 'transparent';
        if (stroke !== 'none') { ctx.strokeStyle = stroke; ctx.lineWidth = sw; ctx.stroke(); }
        if (n.type.startsWith('shape-double-') && stroke !== 'none') {
          ctx.lineWidth = Math.max(1, sw * 0.75);
          drawShapePath(ctx, n.type, n.x + 6, n.y + 6, Math.max(8, n.w - 12), Math.max(8, n.h - 12));
          ctx.stroke();
        }
        if (n.type === 'shape-sum' && stroke !== 'none') {
          ctx.beginPath();
          ctx.moveTo(n.x + n.w / 2, n.y); ctx.lineTo(n.x + n.w / 2, n.y + n.h);
          ctx.moveTo(n.x, n.y + n.h / 2); ctx.lineTo(n.x + n.w, n.y + n.h / 2);
          ctx.stroke();
        }
        if (n.type === 'shape-or' && stroke !== 'none') {
          ctx.beginPath();
          ctx.moveTo(n.x + n.w * 0.15, n.y + n.h * 0.15); ctx.lineTo(n.x + n.w * 0.85, n.y + n.h * 0.85);
          ctx.moveTo(n.x + n.w * 0.85, n.y + n.h * 0.15); ctx.lineTo(n.x + n.w * 0.15, n.y + n.h * 0.85);
          ctx.stroke();
        }
      }
      ctx.shadowColor = 'transparent';
      if (!['shape-hline', 'shape-vline', 'shape-brace-left', 'shape-brace-right', 'shape-zigzag'].includes(n.type)) {
        ctx.fillStyle = '#1d1c1a';
        ctx.font = (n.type === 'shape-heading' ? '700 15px' : '600 12px') + ' system-ui, -apple-system, sans-serif';
        ctx.textBaseline = 'middle';
        drawWrappedText(ctx, n.title, n.x + n.w / 2, n.y + n.h / 2 - (n.body ? 8 : 0), n.w - 24, 15, 2, 'center');
        if (n.body) {
          ctx.fillStyle = '#46433e';
          ctx.font = '400 11px system-ui, -apple-system, sans-serif';
          drawWrappedText(ctx, n.body, n.x + n.w / 2, n.y + n.h / 2 + 10, n.w - 24, 14, 2, 'center');
        }
      }
    } else {
      drawRoundedRect(ctx, n.x, n.y, n.w, n.h, n.type === 'process' ? 18 : 14);
      if (fill !== 'none') { ctx.fillStyle = fill; ctx.fill(); }
      ctx.shadowColor = 'transparent';
      if (stroke !== 'none') { ctx.strokeStyle = stroke; ctx.lineWidth = sw; ctx.stroke(); }
      ctx.fillStyle = '#1d1c1a';
      ctx.font = '600 12px system-ui, -apple-system, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(n.title || '', n.x + 12, n.y + 11, n.w - 24);
      if (n.body) {
        ctx.fillStyle = '#46433e';
        ctx.font = '400 11px system-ui, -apple-system, sans-serif';
        drawWrappedText(ctx, n.body, n.x + 12, n.y + 30, n.w - 24, 15, 3, 'left');
      }
    }
    ctx.restore();
  }

  // Edges + arrowheads + labels
  for (const edge of edges) {
    const a = resolveEndpoint(edge.from, byId);
    const b = resolveEndpoint(edge.to, byId);
    const geom = buildEdgeGeometry(a, b, edge);
    const colObj = EDGE_COLORS.find(c => c.id === edge.color) || EDGE_COLORS[0];
    const stroke = colObj.hex;
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = edge.width || 2;
    if (edge.lineStyle === 'dashed') ctx.setLineDash([7, 5]);
    if (edge.lineStyle === 'dotted') ctx.setLineDash([2, 5]);
    ctx.stroke(new Path2D(geom.d));
    ctx.setLineDash([]);
    // End arrowhead
    if ((edge.endHead || 'arrow') !== 'none') {
      const prev = (edge.waypoints || []).filter(Boolean).at(-1) || a;
      const angle = Math.atan2(b.y - prev.y, b.x - prev.x);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(angle);
      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(-9, -4.5); ctx.lineTo(-9, 4.5); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    if (edge.label) {
      ctx.font = '600 11px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(edge.label).width;
      const pw = tw + 16;
      const ph = 20;
      drawRoundedRect(ctx, geom.mid.x - pw / 2, geom.mid.y - ph / 2, pw, ph, 10);
      ctx.fillStyle = '#fffdf9';
      ctx.fill();
      ctx.strokeStyle = '#e0dcd3';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#46433e';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(edge.label, geom.mid.x, geom.mid.y);
    }
    ctx.restore();
  }

  const blob = await new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not render canvas PNG.'))), 'image/png'));
  const rawBytes = new Uint8Array(await blob.arrayBuffer());
  const embedded = embedCanvasChunkInPng(rawBytes, {
    id: meta.id || '',
    title: meta.title || 'Untitled Canvas',
    version: 1,
    viewport: scene?.viewport || { panX: 24, panY: 24, zoom: 1 },
    nodes,
    edges,
  });
  return pngBytesToDataUrl(embedded);
}
