import { Marked } from 'marked';
import DOMPurify from 'dompurify';
import { escapeHtml, headingSlug, noteLinkIndex, resolveNoteLink, safeResource } from './markdown-model.js';
import { isLocalImageReference, resolveImageReference, safeImageData } from './images.js';
import { isLocalCanvasReference, resolveCanvasReference, safeCanvasPngData } from './canvases.js';
import { propertiesBody } from './collections.js';
import { hydrateListDatabases } from './list-database.js';

let diagramSequence = 0;
let mermaidModule;
let diagramQueue = Promise.resolve();

export function imageMarkup(href, text = '', title = '', images = [], fromNote = {}, canvases = []) {
  const resolvedCanvas = resolveCanvasReference(href, canvases, fromNote);
  if (resolvedCanvas) {
    return `<figure class="note-canvas-embed" data-open-canvas="${escapeHtml(resolvedCanvas.id)}"><img class="note-image note-canvas-image" data-vault-image="${escapeHtml(resolvedCanvas.path)}" alt="${escapeHtml(text || resolvedCanvas.title)}"${title ? ` title="${escapeHtml(title)}"` : ''} loading="lazy" decoding="async" /><button type="button" class="note-canvas-edit-pill" data-open-canvas="${escapeHtml(resolvedCanvas.id)}">Edit in Canvases ↗</button></figure>`;
  }
  const resolved = resolveImageReference(href, images, fromNote);
  if (resolved) {
    // Never emit src in untrusted HTML; hydrateVaultImages sets src on the sanitized DOM node.
    return `<img class="note-image" data-vault-image="${escapeHtml(resolved.path)}" alt="${escapeHtml(text || '')}"${title ? ` title="${escapeHtml(title)}"` : ''} loading="lazy" decoding="async" />`;
  }
  if (isLocalCanvasReference(href, fromNote)) {
    return `<span class="blocked-image missing-image" title="Canvas not found in .canvases">Canvas: ${escapeHtml(text || href)} · missing canvas</span>`;
  }
  if (isLocalImageReference(href, fromNote)) {
    return `<span class="blocked-image missing-image" title="Attached image not found in .images">Image: ${escapeHtml(text || href)} · missing attachment</span>`;
  }
  return `<span class="blocked-image" title="Images are blocked to prevent tracking">Image: ${escapeHtml(text || 'untitled')} · blocked for privacy</span>`;
}

export function hydrateVaultImages(container, images = [], canvases = []) {
  const byPath = new Map();
  for (const item of images || []) {
    if (!item?.deleted && typeof item.path === 'string' && safeImageData(item.data)) {
      byPath.set(item.path.normalize('NFC').toLowerCase(), item.data);
    }
  }
  for (const item of canvases || []) {
    if (!item?.deleted && typeof item.path === 'string' && safeCanvasPngData(item.data)) {
      byPath.set(item.path.normalize('NFC').toLowerCase(), item.data);
    }
  }
  for (const img of container.querySelectorAll('img[data-vault-image]')) {
    const data = byPath.get(String(img.dataset.vaultImage || '').normalize('NFC').toLowerCase());
    if (data) img.src = data;
    else img.remove();
  }
}

export function markdownHtml(content, notes = [], fromNote = {}, bodyOnly = false, inline = false, images = [], canvases = []) {
  const headingCounts = new Map();
  // One lookup table per render, built only if the content has links.
  let index;
  const linkIndex = () => index ||= noteLinkIndex(notes);
  let listBlockIndex = 0;
  let taskCheckboxIndex = 0;
  const markdown = new Marked({
    gfm: true,
    breaks: false,
    renderer: {
      // Markdown has no underline, so <u> is the one HTML tag kept.
      html({ text }) { return /^<\/?u>$/i.test(text.trim()) ? text.trim().toLowerCase() : escapeHtml(text); },
      heading({ tokens, depth, text }) {
        const plain = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_~`]/g, '');
        // Prefixed so a heading such as "Outline" or "Modal" cannot take over an app element with that id.
        return `<h${depth} id="h-${escapeHtml(headingSlug(plain, headingCounts))}">${this.parser.parseInline(tokens)}</h${depth}>`;
      },
      link({ href, tokens }) {
        const label = this.parser.parseInline(tokens);
        const note = resolveNoteLink(href, notes, fromNote, linkIndex());
        if (note) return `<a href="#note=${encodeURIComponent(note.id)}" data-note="${escapeHtml(note.id)}" class="wiki-link">${label}</a>`;
        const safe = safeResource(href);
        if (!safe) return label;
        if (/\.md(?:#.*)?$/i.test(href)) return `<span class="missing-link" title="This note is not in the vault">${label}</span>`;
        return `<a href="${escapeHtml(safe)}"${/^https?:/i.test(safe) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
      },
      image({ href, text, title }) { return imageMarkup(href, text, title, images, fromNote, canvases); },
      checkbox({ checked }) {
        return `<input type="checkbox" class="doc-task-checkbox" data-task-index="${taskCheckboxIndex++}"${checked ? ' checked' : ''} />`;
      },
      code({ text, lang }) {
        const lower = lang?.trim().toLowerCase();
        if (['nitrobison-list', 'list-database'].includes(lower)) return `<div class="list-db-block" data-list-db-index="${listBlockIndex++}"><pre class="list-db-source">${escapeHtml(text)}</pre></div>`;
        if (lower === 'skrih-canvas') {
          let summary = 'Interactive Skrih Canvas board';
          try {
            const parsed = JSON.parse(text);
            const nodeCount = Array.isArray(parsed?.nodes) ? parsed.nodes.length : 0;
            const edgeCount = Array.isArray(parsed?.edges) ? parsed.edges.length : 0;
            summary = `${nodeCount} ${nodeCount === 1 ? 'card' : 'cards'} · ${edgeCount} ${edgeCount === 1 ? 'arrow' : 'arrows'}`;
          } catch { summary = 'Invalid canvas JSON — repair in Markdown mode'; }
          return `<div class="skrih-canvas-preview"><p><strong>Skrih Canvas</strong> · ${escapeHtml(summary)}</p><button type="button" class="fb-btn fb-btn--secondary" data-mode="canvas">Open interactive canvas</button></div>`;
        }
        if (lower === 'mermaid') return `<div class="mermaid-block"><pre class="mermaid-source">${escapeHtml(text)}</pre></div>`;
        return `<pre><code>${escapeHtml(text)}</code></pre>`;
      },
    },
    extensions: [{
      name: 'wikilink',
      level: 'inline',
      start(source) { return source.indexOf('[['); },
      tokenizer(source) {
        const match = /^\[\[([^\]\n]+)\]\]/.exec(source);
        if (match) return { type: 'wikilink', raw: match[0], target: match[1] };
      },
      renderer(token) {
        const [target, alias] = token.target.split('|');
        const note = resolveNoteLink(target, notes, fromNote, linkIndex());
        const label = escapeHtml(alias || target);
        return note ? `<a class="wiki-link" href="#note=${encodeURIComponent(note.id)}" data-note="${escapeHtml(note.id)}">${label}</a>` : `<span class="missing-link" title="This note is not in the vault">${label}</span>`;
      },
    }],
  });
  const source = bodyOnly ? String(content) : propertiesBody(String(content));
  return DOMPurify.sanitize(inline ? markdown.parseInline(source) : markdown.parse(source), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'iframe', 'object', 'form', 'video', 'audio', 'source'],
    FORBID_ATTR: ['style', 'src', 'srcset'],
  });
}

export function renderMarkdown(container, content, notes = [], fromNote = {}, bodyOnly = false, options = {}) {
  const images = options.images || [];
  const canvases = options.canvases || [];
  container.innerHTML = markdownHtml(content, notes, fromNote, bodyOnly, false, images, canvases);
  hydrateVaultImages(container, images, canvases);
  hydrateListDatabases(container, { notes, fromNote, ...options });
  for (const block of container.querySelectorAll('.mermaid-block')) {
    const source = block.textContent;
    const id = `herd-diagram-${++diagramSequence}`;
    diagramQueue = diagramQueue.catch(() => {}).then(async () => {
      if (!block.isConnected) return;
      try {
        // Untrusted diagram text cannot configure Mermaid or request external resources; allow Mermaid arrows (<-->, <|--).
        if (/(?:%%\{|^\s*---|https?:|data:|file:|<\/?[a-z!]|@import|url\s*\(|\b(?:image|img)\s*:)/im.test(source)) throw new Error('External resources, HTML and diagram configuration are disabled.');
        mermaidModule ||= import('mermaid');
        const { default: mermaid } = await mermaidModule;
        const dark = document.documentElement.dataset.theme === 'dark';
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', htmlLabels: false, theme: dark ? 'dark' : 'neutral', flowchart: { htmlLabels: false }, suppressErrorRendering: true, maxTextSize: 50000, maxEdges: 500 });
        const { svg } = await mermaid.render(id, source);
        if (!block.isConnected) return;
        block.innerHTML = DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true }, FORBID_TAGS: ['foreignObject', 'image', 'a', 'script'], FORBID_ATTR: ['href', 'xlink:href'] });
        block.setAttribute('role', 'img');
        block.setAttribute('aria-label', 'Mermaid diagram');
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = 'Diagram source';
        const pre = document.createElement('pre');
        pre.textContent = source;
        details.append(summary, pre);
        block.append(details);
      } catch (error) {
        document.getElementById(`d${id}`)?.remove();
        if (!block.isConnected) return;
        const message = document.createElement('p');
        message.className = 'fb-error';
        message.textContent = `Diagram could not be rendered. ${error.message?.split('\n')[0] || 'Check the Mermaid syntax.'}`;
        block.prepend(message);
      }
    });
  }
}
