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
const DEMO_PROCESSING_STALE_MS = 15 * 60 * 1000;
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

async function initializeDemoWorkspace() {
  if (!env.DEMO_WORKSPACE_ENABLED) return;

  for (const resource of RESOURCES) {
    let buffer;
    try {
      buffer = await fs.readFile(path.join(ASSET_DIR, resource.file));
    } catch (error) {
      logger.error(`Demo resource "${resource.key}" is unavailable:`, error.message);
      continue;
    }

    const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
    let document = await Document.findOne({ isDemo: true, demoKey: resource.key });
    if (!document) {
      try {
        document = await Document.create({
          isDemo: true,
          demoKey: resource.key,
          originalName: resource.name,
          category: resource.category,
          mimeType: 'application/pdf',
          size: buffer.length,
          checksum,
          storageProvider: 'assets',
          storageKey: `demo/${resource.file}`,
          status: 'failed',
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
        document = await Document.findOne({ isDemo: true, demoKey: resource.key });
      }
    }
    if (!document) throw new Error(`Could not create or load demo resource "${resource.key}"`);

    if (document.status === 'ready' && document.checksum === checksum) {
      const chunksExist = document.chunkCount > 0 &&
        (await DocumentChunk.countDocuments({ document: document._id })) === document.chunkCount;
      if (chunksExist) continue;
    }

    const claimed = await Document.findOneAndUpdate(
      {
        _id: document._id,
        $or: [
          { status: { $ne: 'processing' } },
          { status: 'processing', updatedAt: { $lt: new Date(Date.now() - DEMO_PROCESSING_STALE_MS) } },
        ],
      },
      {
        $set: {
          originalName: resource.name,
          category: resource.category,
          mimeType: 'application/pdf',
          size: buffer.length,
          checksum,
          storageProvider: 'assets',
          storageKey: `demo/${resource.file}`,
          status: 'processing',
          error: undefined,
          ...(resource.category === 'syllabus' ? { analysisStatus: 'none', analysisError: undefined } : {}),
        },
      },
      { new: true }
    );
    if (!claimed) continue;

    try {
      const { text, pages, pageCount } = await extractText(buffer, resource.file);
      claimed.text = text;
      claimed.pageCount = pageCount;
      claimed.charCount = text.length;
      claimed.chunkCount = 0;
      const expectedChunks = chunkPages(pages, { size: env.CHUNK_SIZE, overlap: env.CHUNK_OVERLAP });
      const existingChunks = await DocumentChunk.countDocuments({
        document: claimed._id,
        embeddingModel: getEmbeddingProvider().model,
        embedding: { $exists: true, $ne: [] },
      });
      claimed.chunkCount = expectedChunks.length && existingChunks === expectedChunks.length
        ? existingChunks
        : await indexDocument({ userId: null, documentId: claimed._id, pages, isPdf: true });
      claimed.status = 'ready';
      await claimed.save();
    } catch (error) {
      logger.error(`Demo resource processing failed for "${resource.key}":`, error);
      await Document.updateOne(
        { _id: claimed._id, status: 'processing' },
        {
          $set: {
            status: 'failed',
            error: (error.expose ? error.message : 'Demo resource processing failed unexpectedly').slice(0, 300),
          },
        }
      );
    }
  }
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
  DEMO_PROCESSING_STALE_MS,
  getResource,
  listDemoDocuments,
  initializeDemoWorkspace,
  activateDbms,
};
