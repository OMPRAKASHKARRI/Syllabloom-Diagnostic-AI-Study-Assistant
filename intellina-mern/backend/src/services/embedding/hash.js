// Deterministic feature-hashing embedder (lexical, 384 dims, L2-normalised).
// NOT semantic – intended for tests / offline development. Select explicitly with EMBEDDING_PROVIDER=hash.
const DIM = 384;

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function embedOne(text) {
  const vec = new Array(DIM).fill(0);
  const tokens = String(text).toLowerCase().match(/[a-z0-9]+/g) || [];
  const add = (tok, w) => {
    const h = fnv1a(tok);
    vec[h % DIM] += (h & 0x80000000 ? -1 : 1) * w;
  };
  tokens.forEach((t, i) => {
    add(t, 1);
    if (i < tokens.length - 1) add(`${t}_${tokens[i + 1]}`, 0.5);
  });
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

module.exports = {
  name: 'hash',
  model: 'hash-384-v1',
  async embed(texts) {
    return texts.map(embedOne);
  },
};
