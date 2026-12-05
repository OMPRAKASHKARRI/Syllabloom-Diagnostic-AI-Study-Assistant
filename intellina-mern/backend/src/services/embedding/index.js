const env = require('../../config/env');

// Provider contract: { name, model, embed(texts: string[]) => Promise<number[][]> }
// To add a provider (OpenAI, Cohere, ...) create a file with this shape and register it here.
const registry = {
  local: () => require('./local'),
  hash: () => require('./hash'),
};

let override;
function getEmbeddingProvider() {
  if (override) return override;
  const factory = registry[env.EMBEDDING_PROVIDER];
  return factory();
}
function setEmbeddingProvider(p) { override = p; } // for tests

function cosine(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || !a.length || a.length !== b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    if (!Number.isFinite(a[i]) || !Number.isFinite(b[i])) return 0;
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

module.exports = { getEmbeddingProvider, setEmbeddingProvider, cosine };
