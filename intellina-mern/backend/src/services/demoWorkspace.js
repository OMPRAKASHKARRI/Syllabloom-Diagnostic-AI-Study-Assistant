const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const Document = require('../models/Document');
const DocumentChunk = require('../models/DocumentChunk');
const TopicMap = require('../models/TopicMap');
const AppError = require('../utils/AppError');
const env = require('../config/env');
const logger = require('../utils/logger');
const { extractText } = require('./document/extractor');
const { indexDocument } = require('./rag/indexer');
const { chunkPages } = require('./rag/chunking');
const { getEmbeddingProvider } = require('./embedding');

const ASSET_DIR = path.resolve(__dirname, '../../assets/demo');
const DEMO_SEED_LEASE_MS = 2 * 60 * 1000;
const DEMO_SEED_TIMEOUT_MS = 5 * 60 * 1000;
const DEMO_SEED_RETRY_MS = 30 * 1000;
const RESOURCES = [
  { key: 'dbms-syllabus', file: 'dbms-syllabus.pdf', name: 'DBMS Syllabus.pdf', category: 'syllabus' },
  { key: 'dbms-study-material', file: 'dbms-study-material.pdf', name: 'DBMS Study Material.pdf', category: 'study_material' },
  { key: 'dbms-past-paper', file: 'dbms-practice-paper.pdf', name: 'DBMS Practice Question Paper.pdf', category: 'past_paper' },
];

const DBMS_TOPICS = [
  { name: 'Unit 1: Database fundamentals and architecture', subtopics: ['DBMS and file systems', 'Schemas, instances, and data independence', 'Three-schema architecture and database languages', 'Database models'] },
  { name: 'Unit 2: ER modelling and relational model', subtopics: ['Entities, attributes, and relationships', 'Cardinality and participation constraints', 'ER-to-relational mapping', 'Keys and integrity constraints'] },
  { name: 'Unit 3: SQL and relational operations', subtopics: ['DDL, DML, and SELECT queries', 'Filtering, grouping, and aggregate functions', 'Joins and subqueries', 'Views, indexes, and relational algebra'] },
  { name: 'Unit 4: Functional dependencies and normalization', subtopics: ['Functional dependencies and candidate keys', 'Update, insertion, and deletion anomalies', '1NF, 2NF, 3NF, and BCNF', 'Lossless decomposition and dependency preservation'] },
  { name: 'Unit 5: Transactions, concurrency, and recovery', subtopics: ['Transactions and ACID properties', 'Schedules and serializability', 'Locks, two-phase locking, and deadlocks', 'Logging, checkpoints, undo, and redo'] },
  { name: 'Unit 6: Storage, indexing, and modern databases', subtopics: ['Disk pages and file organization', 'Primary and secondary indexes', 'B+ tree and hash indexing', 'Query optimization, distributed databases, and NoSQL'] },
];

function getResource(key) {
  return RESOURCES.find((resource) => resource.key === key);
}

async function listDemoDocuments() {
  if (!env.DEMO_WORKSPACE_ENABLED) return [];
  const [documents, assetAvailability] = await Promise.all([
    Document.find({ isDemo: true })
    .select('isDemo demoKey originalName category mimeType size pageCount charCount chunkCount status analysisStatus error createdAt updatedAt')
      .lean(),
    Promise.all(RESOURCES.map(async (resource) => {
      try {
        await fs.access(path.join(ASSET_DIR, resource.file));
        return true;
      } catch (error) {
        if (error.code === 'ENOENT') return false;
        throw error;
      }
    })),
  ]);
  const byKey = new Map(documents.map((document) => [document.demoKey, document]));
  return RESOURCES.map((resource, index) => byKey.get(resource.key) || ({
    _id: resource.key,
    isDemo: true,
    demoKey: resource.key,
    originalName: resource.name,
    category: resource.category,
    mimeType: 'application/pdf',
    status: assetAvailability[index] ? 'processing' : 'unavailable',
    chunkCount: 0,
  }));
}

function signatureFor(checksum, model) {
  return JSON.stringify([checksum, model, env.CHUNK_SIZE, env.CHUNK_OVERLAP]);
}

function validVector(vector) {
  return Array.isArray(vector) && vector.length > 0 &&
    vector.every(Number.isFinite) && vector.some((value) => value !== 0);
}

/** Verify the old index before reusing it (including legacy data from earlier deployments). */
async function reusableChunks(documentId, expected, model) {
  const stored = await DocumentChunk.find({ document: documentId })
    .select('+embedding').sort({ index: 1 }).lean();
  return expected.length > 0 && stored.length === expected.length &&
    stored.every((chunk, i) => chunk.user == null &&
      chunk.embeddingModel === model && chunk.index === expected[i].index &&
      chunk.page === expected[i].page && chunk.text === expected[i].text &&
      validVector(chunk.embedding) && chunk.embedding.length === stored[0].embedding.length);
}

async function seedResource(resource) {
  const buffer = await fs.readFile(path.join(ASSET_DIR, resource.file));
  const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
  const isMaterial = resource.category === 'study_material';
  const model = isMaterial ? getEmbeddingProvider().model : null;
  const signature = isMaterial ? signatureFor(checksum, model) : null;
  const metadata = {
    originalName: resource.name,
    category: resource.category,
    mimeType: 'application/pdf',
    size: buffer.length,
    storageProvider: 'assets',
    storageKey: `demo/${resource.file}`,
  };
  const identity = { isDemo: true, demoKey: resource.key };
  const findResource = () => Document.findOne(identity).select('+text +demoIndexSignature');
  let document = await findResource();
  if (!document) {
    try {
      document = await Document.create({ ...identity, ...metadata, checksum, status: 'failed' });
    } catch (error) {
      if (error.code !== 11000) throw error;
      document = await findResource();
    }
  }
  if (!document) throw new Error(`Could not create or load demo resource "${resource.key}"`);

  if (document.status === 'ready' && document.checksum === checksum &&
      document.text?.trim() && document.pageCount > 0 &&
      (resource.category !== 'syllabus' || document.analysisStatus === 'none')) {
    // Only study material participates in RAG. A syllabus and past paper need text, not embeddings.
    if (!isMaterial) return 'ready';
    if (document.demoIndexSignature === signature && document.chunkCount > 0 &&
        await DocumentChunk.countDocuments({
          document: document._id, user: null, embeddingModel: model,
          'embedding.0': { $exists: true },
        }) === document.chunkCount) return 'ready';
  }

  const token = crypto.randomUUID();
  const now = new Date();
  const leaseUntil = () => new Date(Date.now() + DEMO_SEED_LEASE_MS);
  const owner = { _id: document._id, ...identity, status: 'processing', demoSeedLeaseId: token };
  // Old versions never wrote lease fields. Reclaim those orphaned Processing rows immediately.
  const claimed = await Document.findOneAndUpdate(
    {
      _id: document._id, ...identity,
      $or: [
        { demoSeedLeaseUntil: null },
        { demoSeedLeaseUntil: { $lte: now } },
      ],
    },
    {
      $set: { ...metadata, status: 'processing', demoSeedLeaseId: token, demoSeedLeaseUntil: leaseUntil() },
      $unset: { error: 1 },
    },
    { returnDocument: 'after' }
  );
  if (!claimed) {
    logger.info(`Demo resource "${resource.key}" has an active seed lease; will retry shortly`);
    return 'deferred';
  }

  logger.info(`Processing demo resource "${resource.key}"${document.status === 'processing' ? ' (recovering interrupted seed)' : ''}`);
  let closed = false;
  const assertLease = async () => {
    if (closed || !(await Document.exists({ ...owner, demoSeedLeaseUntil: { $gt: new Date() } })) || closed) {
      throw new Error('Demo seed lease expired or was released');
    }
  };
  const heartbeat = setInterval(() => {
    if (!closed) Document.updateOne(owner, { $set: { demoSeedLeaseUntil: leaseUntil() } })
      .catch((error) => logger.warn(`Could not renew demo seed lease for "${resource.key}":`, error.message));
  }, 20 * 1000);
  heartbeat.unref();
  let timeout;
  try {
    const prepare = async () => {
      const { text, pages, pageCount } = await extractText(buffer, resource.file);
      await assertLease();
      // Keep old syllabus/paper chunks intact, but never create new embeddings for them.
      let chunkCount = await DocumentChunk.countDocuments({ document: claimed._id });
      if (isMaterial) {
        const expected = chunkPages(pages, { size: env.CHUNK_SIZE, overlap: env.CHUNK_OVERLAP });
        if (!expected.length) throw new Error('Demo study material did not produce any chunks');
        chunkCount = await reusableChunks(claimed._id, expected, model)
          ? expected.length
          : await indexDocument({ userId: null, documentId: claimed._id, pages, isPdf: true, beforeWrite: assertLease });
      }
      return { text, pageCount, charCount: text.length, chunkCount };
    };
    const data = await Promise.race([
      prepare(),
      new Promise((_, reject) => {
        timeout = setTimeout(() => {
          closed = true;
          reject(new Error('Demo resource processing timed out'));
        }, DEMO_SEED_TIMEOUT_MS);
      }),
    ]);
    await assertLease();
    closed = true;
    const result = await Document.updateOne(owner, {
      $set: {
        ...data, checksum, status: 'ready',
        ...(isMaterial ? { demoIndexSignature: signature } : {}),
        ...(resource.category === 'syllabus' ? { analysisStatus: 'none' } : {}),
      },
      $unset: { demoSeedLeaseId: 1, demoSeedLeaseUntil: 1, error: 1, analysisError: 1 },
    });
    if (!result.matchedCount) return 'deferred';
    logger.info(`Demo resource "${resource.key}" ready (${data.pageCount} pages, ${data.chunkCount} chunks)`);
    return 'ready';
  } catch (error) {
    closed = true;
    logger.error(`Demo resource processing failed for "${resource.key}":`, error);
    await Document.updateOne(owner, {
      $set: {
        status: 'failed',
        error: (error.expose ? error.message : 'Demo resource processing failed unexpectedly').slice(0, 300),
      },
      $unset: { demoSeedLeaseId: 1, demoSeedLeaseUntil: 1 },
    });
    return 'failed';
  } finally {
    closed = true;
    clearInterval(heartbeat);
    clearTimeout(timeout);
  }
}

async function initializeDemoWorkspace() {
  const summary = { ready: 0, deferred: 0, failed: 0 };
  if (!env.DEMO_WORKSPACE_ENABLED) return summary;
  for (const resource of RESOURCES) {
    try {
      summary[await seedResource(resource)] += 1;
    } catch (error) {
      summary.failed += 1;
      logger.error(`Demo resource "${resource.key}" initialization failed:`, error);
    }
  }
  return summary;
}

/** Run a single seed pass at a time and retry incomplete work without a server restart. */
function startDemoWorkspace() {
  if (!env.DEMO_WORKSPACE_ENABLED) return () => {};
  let stopped = false;
  let timer;
  let failures = 0;
  const run = async () => {
    let summary;
    try {
      summary = await initializeDemoWorkspace();
      logger.info(`Demo workspace seed: ${summary.ready}/${RESOURCES.length} ready, ${summary.deferred} deferred, ${summary.failed} failed`);
    } catch (error) {
      logger.error('Demo workspace initialization failed; normal API service remains available:', error);
      summary = { ready: 0, deferred: 0, failed: 1 };
    }
    if (stopped || (!summary.failed && !summary.deferred)) return;
    failures = summary.failed ? failures + 1 : 0;
    // Back off repeated failures (e.g. model download unavailable), while allowing orphan recovery.
    const delay = Math.min(5 * 60 * 1000, DEMO_SEED_RETRY_MS * 2 ** Math.min(failures, 4));
    timer = setTimeout(run, delay);
    timer.unref();
  };
  timer = setTimeout(run, 0);
  timer.unref();
  return () => { stopped = true; clearTimeout(timer); };
}

async function activateDbms(userId) {
  if (!env.DEMO_WORKSPACE_ENABLED) {
    throw new AppError(503, 'The DBMS demo workspace is currently unavailable');
  }
  const syllabus = await Document.findOne({
    isDemo: true,
    demoKey: 'dbms-syllabus',
    category: 'syllabus',
    status: 'ready',
  }).select('_id');
  if (!syllabus) {
    throw new AppError(503, 'The DBMS demo resources are not ready yet. Please try again shortly.');
  }
  try {
    return await TopicMap.findOneAndUpdate(
      { user: userId, demoKey: 'dbms' },
      {
        $setOnInsert: {
          user: userId,
          document: syllabus._id,
          demoKey: 'dbms',
          subject: 'DBMS',
          topics: DBMS_TOPICS,
          model: 'predefined-demo-map-v1',
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
    return TopicMap.findOne({ user: userId, demoKey: 'dbms' });
  }
}

module.exports = {
  ASSET_DIR,
  RESOURCES,
  DBMS_TOPICS,
  DEMO_SEED_LEASE_MS,
  getResource,
  listDemoDocuments,
  initializeDemoWorkspace,
  startDemoWorkspace,
  activateDbms,
};
