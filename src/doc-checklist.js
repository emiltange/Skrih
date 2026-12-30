const TASK_LINE_RE = /^([ \t]*(?:[-*+]|\d+[.)])[ \t]+\[)([ xX])(\][ \t]+)(.*)$/;

function scanMarkdownTaskLines(content) {
  const text = String(content ?? '');
  const lines = text.split('\n');
  let fence = null;
  let offset = 0;
  let itemIndex = 0;
  const results = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.replace(/\r$/, '');
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence.character && marker[1].length >= fence.length && !marker[2].trim()) {
        fence = null;
      }
    } else if (marker && (marker[1][0] !== '`' || !marker[2].includes('`'))) {
      fence = { character: marker[1][0], length: marker[1].length };
    } else {
      const m = TASK_LINE_RE.exec(line);
      if (m) {
        results.push({
          itemIndex: itemIndex++,
          lineIndex: i,
          markerOffset: offset + m[1].length,
          done: m[2].toLowerCase() === 'x',
          text: m[4].trim(),
        });
      }
    }
    offset += raw.length + 1;
  }
  return results;
}

export function extractDocChecklistItems(notes = []) {
  const items = [];
  for (const note of notes || []) {
    if (!note || note.deleted || typeof note.content !== 'string') continue;
    for (const entry of scanMarkdownTaskLines(note.content)) {
      if (!entry.text) continue;
      items.push({
        noteId: note.id,
        noteTitle: note.title || 'Untitled note',
        folder: note.folder || '',
        itemIndex: entry.itemIndex,
        done: entry.done,
        text: entry.text,
      });
    }
  }
  return items;
}

export function toggleDocChecklistItem(content, targetItemIndex) {
  const text = String(content ?? '');
  const entries = scanMarkdownTaskLines(text);
  const found = entries.find(entry => entry.itemIndex === targetItemIndex);
  if (!found) return text;
  const nextChar = found.done ? ' ' : 'x';
  return text.slice(0, found.markerOffset) + nextChar + text.slice(found.markerOffset + 1);
}
