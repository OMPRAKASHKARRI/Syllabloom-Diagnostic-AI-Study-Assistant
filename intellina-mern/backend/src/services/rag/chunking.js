const { chunkText } = require('../../utils/text');

/**
 * Chunks per page so every chunk can cite a page number. Short pages are merged forward into one stream
 * and the page of a chunk is the page where it starts.
 */
function chunkPages(pages, { size, overlap }) {
  const offsets = [];
  let full = '';
  pages.forEach((p, i) => {
    if (!p) return;
    if (full) full += '\n\n';
    offsets.push({ start: full.length, page: i + 1 });
    full += p;
  });
  return chunkText(full, { size, overlap }).map((c, index) => {
    let page;
    for (const o of offsets) if (o.start <= c.start) page = o.page;
    return { index, text: c.text, page };
  });
}
module.exports = { chunkPages };
