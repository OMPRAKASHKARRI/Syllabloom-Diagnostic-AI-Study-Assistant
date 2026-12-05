function cleanText(raw) {
  return String(raw || '')
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/([a-z])-\n([a-z])/g, '$1$2') // re-join words hyphenated across lines
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Sliding-window chunker with configurable size/overlap. Prefers to cut at
 * paragraph/sentence boundaries in the last 40% of each window.
 * Returns [{ text, start, end }] where start/end are offsets in the input.
 */
function chunkText(text, { size = 1000, overlap = 150 } = {}) {
  if (overlap >= size) throw new Error('overlap must be smaller than size');
  const chunks = [];
  const n = text.length;
  let start = 0;
  while (start < n) {
    let end = Math.min(start + size, n);
    if (end < n) {
      const from = start + Math.floor(size * 0.6);
      const win = text.slice(from, end);
      const best = Math.max(...['\n\n', '. ', '? ', '! ', '\n'].map((s) => win.lastIndexOf(s)));
      if (best > 0) end = from + best + 1;
    }
    const piece = text.slice(start, end).trim();
    if (piece) chunks.push({ text: piece, start, end });
    if (end >= n) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

/** Splits text into segments of at most maxChars, breaking on paragraph boundaries. */
function splitForLLM(text, maxChars = 12000) {
  if (text.length <= maxChars) return [text];
  const parts = [];
  let current = '';
  for (const para of text.split(/\n{2,}/)) {
    if (current && (current + '\n\n' + para).length > maxChars) {
      parts.push(current);
      current = '';
    }
    if (para.length > maxChars) {
      for (let i = 0; i < para.length; i += maxChars) parts.push(para.slice(i, i + maxChars));
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }
  }
  if (current) parts.push(current);
  return parts;
}

const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

module.exports = { cleanText, chunkText, splitForLLM, norm };
