const DocumentChunk = require('../../models/DocumentChunk');
const env = require('../../config/env');
const { getEmbeddingProvider } = require('../embedding');
const { chunkPages } = require('./chunking');

/** Chunks, embeds and stores a document's text. Replaces any previous chunks. Returns the chunk count. */
async function indexDocument({ userId, documentId, pages, isPdf, beforeWrite }) {
  const chunks = chunkPages(pages, { size: env.CHUNK_SIZE, overlap: env.CHUNK_OVERLAP });
  if (!chunks.length) return 0;
  const provider = getEmbeddingProvider();
  const vectors = await provider.embed(chunks.map((c) => c.text));
  if (!Array.isArray(vectors) || vectors.length !== chunks.length) throw new Error('Embedding provider returned an unexpected number of vectors');
  const dimensions = vectors[0]?.length;
  if (!dimensions || vectors.some((vector) =>
    !Array.isArray(vector) ||
    vector.length !== dimensions ||
    vector.some((value) => !Number.isFinite(value)) ||
    !vector.some((value) => value !== 0)
  )) {
    throw new Error(`Embedding provider "${provider.model}" returned invalid or inconsistent vectors`);
  }
  if (beforeWrite) await beforeWrite();
  await DocumentChunk.deleteMany({ document: documentId });
  if (beforeWrite) await beforeWrite();
  await DocumentChunk.insertMany(
    chunks.map((c, i) => ({
      user: userId, document: documentId, index: c.index, text: c.text,
      page: isPdf ? c.page : undefined, embedding: vectors[i], embeddingModel: provider.model,
    })),
    { ordered: false }
  );
  return chunks.length;
}
module.exports = { indexDocument };
