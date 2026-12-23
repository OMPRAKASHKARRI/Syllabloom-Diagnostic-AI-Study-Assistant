const Document = require('../../models/Document');
const DocumentChunk = require('../../models/DocumentChunk');
const TopicMap = require('../../models/TopicMap');
const env = require('../../config/env');
const { getEmbeddingProvider, cosine } = require('../embedding');
const logger = require('../../utils/logger');

/**
 * Cosine-similarity retrieval over chunks stored in MongoDB (computed in Node – NOT Atlas Vector Search).
 * Scope: the user's ready study materials and activated sample material,
 * optionally narrowed by subject (topicMapId) or explicit documentIds.
 * Returns [{ chunkId, text, score, documentId, documentName, chunkIndex, page }] sorted by score desc.
 */
async function retrieve({ userId, query, topK = env.TOP_K, topicMapId, documentIds, minScore = -1 }) {
  const isDev = env.NODE_ENV === 'development';
  const scope = { user: userId, category: 'study_material' };
  if (documentIds?.length) scope._id = { $in: documentIds };
  if (topicMapId) scope.topicMap = topicMapId;
  // All subjects includes the activated DBMS demo, not only the user's uploads.
  // A specific subject still admits shared material only for its own demo map.
  const demoMap = env.DEMO_WORKSPACE_ENABLED
    ? await TopicMap.findOne(topicMapId
      ? { _id: topicMapId, user: userId }
      : { user: userId, demoKey: 'dbms', subject: 'DBMS' }
    ).select('demoKey subject').lean()
    : null;
  const ownedDocs = await Document.find({ ...scope, status: 'ready' }).select('originalName').lean();
  let demoDocs = [];
  if (env.DEMO_WORKSPACE_ENABLED && demoMap?.demoKey === 'dbms' && demoMap.subject === 'DBMS') {
    const sampleFilter = {
      isDemo: true,
      demoKey: 'dbms-study-material',
      category: 'study_material',
      status: 'ready',
    };
    if (documentIds?.length) sampleFilter._id = { $in: documentIds };
    demoDocs = await Document.find(sampleFilter).select('originalName').lean();
  }
  const docs = [...ownedDocs, ...demoDocs];
  let uploadedStudyDocumentCount;
  let scopedStudyDocumentCount;
  if (isDev) {
    [uploadedStudyDocumentCount, scopedStudyDocumentCount] = await Promise.all([
      Document.countDocuments({ user: userId, category: 'study_material' }),
      Document.countDocuments(scope),
    ]);
  }

  if (!docs.length) {
    if (isDev) {
      logger.info('[RAG] Retrieval diagnostics', {
        userId: String(userId),
        uploadedStudyDocumentCount,
        scopedStudyDocumentCount,
        readyStudyDocumentCount: 0,
        storedChunkCount: 0,
        chunksWithEmbeddingsCount: 0,
        queryEmbeddingDimensions: null,
        topK,
        minSimilarity: env.MIN_SIMILARITY,
        retrieved: [],
      });
    }
    return { results: [], documentCount: 0 };
  }

  const provider = getEmbeddingProvider();
  const [qVec] = await provider.embed([query]);
  if (!Array.isArray(qVec) || !qVec.length || qVec.some((value) => !Number.isFinite(value))) {
    throw new Error(`Embedding provider "${provider.model}" returned an invalid query vector`);
  }

  const chunkScope = {
    document: { $in: docs.map((d) => d._id) },
    $or: [{ user: userId }, { user: null }],
  };
  let storedChunkStats;
  if (isDev) {
    [storedChunkStats] = await DocumentChunk.aggregate([
      { $match: chunkScope },
      {
        $group: {
          _id: null,
          storedChunkCount: { $sum: 1 },
          chunksWithEmbeddingsCount: {
            $sum: { $cond: [{ $gt: [{ $size: { $ifNull: ['$embedding', []] } }, 0] }, 1, 0] },
          },
          chunksWithCurrentModelCount: {
            $sum: { $cond: [{ $eq: ['$embeddingModel', provider.model] }, 1, 0] },
          },
          embeddingDimensions: { $addToSet: { $size: { $ifNull: ['$embedding', []] } } },
        },
      },
    ]);
  }

  const chunks = await DocumentChunk.find({ ...chunkScope, embeddingModel: provider.model })
    .select('+embedding text index page document')
    .lean();
  const names = new Map(docs.map((d) => [String(d._id), d.originalName]));

  const validChunks = chunks.filter((chunk) =>
    Array.isArray(chunk.embedding) &&
    chunk.embedding.length === qVec.length &&
    chunk.embedding.length > 0 &&
    chunk.embedding.every((value) => Number.isFinite(value))
  );
  const results = validChunks
    .map((c) => ({
      chunkId: c._id,
      text: c.text, score: cosine(qVec, c.embedding), documentId: c.document,
      documentName: names.get(String(c.document)), chunkIndex: c.index, page: c.page,
    }))
    .filter((r) => r.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  if (isDev) {
    const vectorNorm = Math.sqrt(qVec.reduce((sum, value) => sum + value * value, 0));
    logger.info('[RAG] Retrieval diagnostics', {
      userId: String(userId),
      uploadedStudyDocumentCount,
      scopedStudyDocumentCount,
      readyStudyDocumentCount: docs.length,
      storedChunkCount: storedChunkStats?.storedChunkCount || 0,
      chunksWithEmbeddingsCount: storedChunkStats?.chunksWithEmbeddingsCount || 0,
      chunksWithCurrentModelCount: storedChunkStats?.chunksWithCurrentModelCount || 0,
      embeddingModel: provider.model,
      queryEmbeddingDimensions: qVec.length,
      queryEmbeddingNorm: Number(vectorNorm.toFixed(4)),
      incompatibleCurrentModelChunks: chunks.length - validChunks.length,
      storedEmbeddingDimensions: storedChunkStats?.embeddingDimensions || [],
      topK,
      minSimilarity: env.MIN_SIMILARITY,
      retrieved: results.map((result) => ({
        chunkId: String(result.chunkId),
        score: Number(result.score.toFixed(4)),
        excerpt: result.text.replace(/\s+/g, ' ').slice(0, 180),
      })),
    });
  }

  return { results, documentCount: docs.length };
}

module.exports = { retrieve };
