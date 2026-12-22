/** Exercises the real bundled PDFs, hashing embeddings and seed logic without a live database. */
jest.mock('../src/models/Document', () => ({
  findOne: jest.fn(), create: jest.fn(), findOneAndUpdate: jest.fn(), updateOne: jest.fn(), exists: jest.fn(),
}));
jest.mock('../src/models/DocumentChunk', () => ({
  find: jest.fn(), countDocuments: jest.fn(), deleteMany: jest.fn(), insertMany: jest.fn(),
}));
jest.mock('../src/models/TopicMap', () => ({}));

const Document = require('../src/models/Document');
const Chunk = require('../src/models/DocumentChunk');
const { initializeDemoWorkspace, RESOURCES } = require('../src/services/demoWorkspace');
const { getEmbeddingProvider, setEmbeddingProvider } = require('../src/services/embedding');

let documents, chunks, nextId;
const match = (row, query) => Object.entries(query).every(([key, value]) => {
  if (key === '$or') return value.some((q) => match(row, q));
  if (key === 'embedding.0') return (row.embedding?.length > 0) === value.$exists;
  if (value === null) return row[key] == null;
  if (value && typeof value === 'object') {
    if ('$lte' in value) return row[key] != null && row[key] <= value.$lte;
    if ('$gt' in value) return row[key] != null && row[key] > value.$gt;
  }
  return row[key] === value;
});
const update = (row, change) => {
  Object.assign(row, change.$set);
  for (const key of Object.keys(change.$unset || {})) delete row[key];
};
const find = (filter) => documents.find((r) => match(r, filter));
const clone = (r) => r ? { ...r } : null;

beforeEach(() => {
  jest.clearAllMocks();
  documents = [];
  chunks = [];
  nextId = 1;
  Document.findOne.mockImplementation((filter) => ({ select: async () => clone(find(filter)) }));
  Document.create.mockImplementation(async (row) => {
    const created = { _id: String(nextId++), chunkCount: 0, analysisStatus: 'none', ...row };
    documents.push(created);
    return clone(created);
  });
  Document.findOneAndUpdate.mockImplementation(async (query, change) => {
    const row = find(query);
    if (!row) return null;
    update(row, change);
    return clone(row);
  });
  Document.updateOne.mockImplementation(async (query, change) => {
    const row = find(query);
    if (row) update(row, change);
    return { matchedCount: row ? 1 : 0 };
  });
  Document.exists.mockImplementation(async (query) => !!find(query));
  Chunk.countDocuments.mockImplementation(async (query) => chunks.filter((r) => match(r, query)).length);
  Chunk.find.mockImplementation((query) => ({
    select: () => ({ sort: () => ({ lean: async () => chunks.filter((r) => match(r, query)).sort((a, b) => a.index - b.index) }) }),
  }));
  Chunk.deleteMany.mockImplementation(async (query) => { chunks = chunks.filter((r) => !match(r, query)); });
  Chunk.insertMany.mockImplementation(async (rows) => { chunks.push(...rows); });
});

const byKey = (key) => find({ demoKey: key });
async function legacySyllabus(extra = {}) {
  return Document.create({
    isDemo: true, demoKey: 'dbms-syllabus', status: 'processing', analysisStatus: 'processing',
    checksum: 'old-checksum', updatedAt: new Date(), ...extra,
  });
}

test('immediately repairs a fresh orphaned syllabus using the actual PDFs, with only study material embedded', async () => {
  const oldSyllabus = await legacySyllabus();
  const embed = jest.spyOn(getEmbeddingProvider(), 'embed');
  try {
    expect(await initializeDemoWorkspace()).toEqual({ ready: 3, deferred: 0, failed: 0 });
    expect(documents).toHaveLength(RESOURCES.length);
    expect(byKey('dbms-syllabus')).toMatchObject({
      _id: oldSyllabus._id, status: 'ready', analysisStatus: 'none', pageCount: 2, chunkCount: 0,
    });
    expect(byKey('dbms-past-paper')).toMatchObject({ status: 'ready', pageCount: 2, chunkCount: 0 });
    expect(byKey('dbms-study-material').chunkCount).toBeGreaterThan(0);
    expect(documents.every((doc) => doc.text.length > 30 && !doc.demoSeedLeaseId)).toBe(true);
    expect(embed).toHaveBeenCalledTimes(1);
    const originalChunks = chunks.slice();
    expect(await initializeDemoWorkspace()).toEqual({ ready: 3, deferred: 0, failed: 0 });
    expect(documents).toHaveLength(3);
    expect(chunks).toEqual(originalChunks);
    expect(embed).toHaveBeenCalledTimes(1);
  } finally {
    embed.mockRestore();
  }
});

test('preserves an active seed owner and recovers it when the lease expires', async () => {
  await legacySyllabus({ demoSeedLeaseId: 'other-instance', demoSeedLeaseUntil: new Date(Date.now() + 60000) });
  expect(await initializeDemoWorkspace()).toEqual({ ready: 2, deferred: 1, failed: 0 });
  expect(byKey('dbms-syllabus')).toMatchObject({ status: 'processing', demoSeedLeaseId: 'other-instance' });
  byKey('dbms-syllabus').demoSeedLeaseUntil = new Date(Date.now() - 1000);
  expect(await initializeDemoWorkspace()).toEqual({ ready: 3, deferred: 0, failed: 0 });
  expect(byKey('dbms-syllabus').status).toBe('ready');
  expect(byKey('dbms-syllabus').demoSeedLeaseId).toBeUndefined();
});

test('marks embedding failure as failed, preserves old chunks, and retries successfully', async () => {
  await initializeDemoWorkspace();
  const provider = getEmbeddingProvider();
  const study = byKey('dbms-study-material');
  const originalChunks = chunks.slice();
  setEmbeddingProvider({ model: 'new-model', embed: jest.fn().mockRejectedValue(new Error('offline')) });
  try {
    expect(await initializeDemoWorkspace()).toEqual({ ready: 2, deferred: 0, failed: 1 });
    expect(study).toMatchObject({ status: 'failed', error: 'Demo resource processing failed unexpectedly' });
    expect(study.demoSeedLeaseId).toBeUndefined();
    expect(chunks).toEqual(originalChunks);
  } finally {
    setEmbeddingProvider(provider);
  }
  expect(await initializeDemoWorkspace()).toEqual({ ready: 3, deferred: 0, failed: 0 });
  expect(study.status).toBe('ready');
  expect(study.error).toBeUndefined();
  expect(chunks).toEqual(originalChunks);
});

test('validates legacy material chunks by content rather than by count alone', async () => {
  await initializeDemoWorkspace();
  const study = byKey('dbms-study-material');
  delete study.demoIndexSignature;
  chunks[0].text = 'obsolete text';
  const embed = jest.spyOn(getEmbeddingProvider(), 'embed');
  try {
    expect(await initializeDemoWorkspace()).toEqual({ ready: 3, deferred: 0, failed: 0 });
    expect(embed).toHaveBeenCalledTimes(1);
    expect(chunks[0].text).not.toBe('obsolete text');
  } finally {
    embed.mockRestore();
  }
});

test('a worker that loses its lease during embedding cannot replace the study material chunks', async () => {
  await initializeDemoWorkspace();
  const provider = getEmbeddingProvider();
  const originalChunks = chunks.slice();
  const study = byKey('dbms-study-material');
  setEmbeddingProvider({
    model: 'new-model',
    embed: async (texts) => {
      // Simulate another instance reclaiming this record while the model was busy.
      study.demoSeedLeaseId = 'replacement-worker';
      study.demoSeedLeaseUntil = new Date(Date.now() + 60000);
      return provider.embed(texts);
    },
  });
  try {
    expect(await initializeDemoWorkspace()).toEqual({ ready: 2, deferred: 0, failed: 1 });
    expect(study).toMatchObject({ status: 'processing', demoSeedLeaseId: 'replacement-worker' });
    expect(chunks).toEqual(originalChunks);
  } finally {
    setEmbeddingProvider(provider);
  }
});
