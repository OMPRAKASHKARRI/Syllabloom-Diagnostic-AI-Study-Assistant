jest.mock('../src/config/env', () => ({ ...jest.requireActual('../src/config/env') }));
jest.mock('../src/models/Document', () => ({
  find: jest.fn(),
  countDocuments: jest.fn(),
}));
jest.mock('../src/models/DocumentChunk', () => ({
  find: jest.fn(),
  aggregate: jest.fn(),
}));
jest.mock('../src/models/TopicMap', () => ({ findOne: jest.fn() }));
jest.mock('../src/services/embedding', () => ({
  getEmbeddingProvider: jest.fn(),
  cosine: jest.fn(),
}));
jest.mock('../src/utils/logger', () => ({ info: jest.fn() }));

const env = require('../src/config/env');
const Document = require('../src/models/Document');
const DocumentChunk = require('../src/models/DocumentChunk');
const TopicMap = require('../src/models/TopicMap');
const { getEmbeddingProvider, cosine } = require('../src/services/embedding');
const { retrieve } = require('../src/services/rag/retriever');

const userId = 'user-1';
const physicsId = 'physics-map';
const physicsDocument = { _id: 'physics-document', originalName: 'physics-notes.pdf' };
const sampleDocument = { _id: 'shared-dbms-notes', originalName: 'DBMS Study Material.pdf' };
const demoMap = { demoKey: 'dbms', subject: 'DBMS' };
const physicsChunk = {
  _id: 'physics-chunk',
  document: physicsDocument._id,
  index: 0,
  text: 'Newtonian mechanics',
  page: 4,
  embedding: [1, 0],
  embeddingModel: 'test-model',
};

const sampleChunk = {
  ...physicsChunk,
  _id: 'shared-dbms-chunk',
  document: sampleDocument._id,
  text: 'ACID transaction properties',
};

function queryResult(value) {
  return { select: () => ({ lean: async () => value }) };
}

describe('RAG retrieval subject scope', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    env.DEMO_WORKSPACE_ENABLED = true;
    Document.find.mockReturnValue(queryResult([physicsDocument]));
    DocumentChunk.find.mockReturnValue(queryResult([physicsChunk]));
    TopicMap.findOne.mockReturnValue({ select: () => ({ lean: async () => null }) });
    getEmbeddingProvider.mockReturnValue({
      model: 'test-model',
      embed: jest.fn().mockResolvedValue([[1, 0]]),
    });
    cosine.mockReturnValue(0.9);
  });

  it('filters ready documents and their chunks by the selected subject and user', async () => {
    const result = await retrieve({ userId, query: 'mechanics', topicMapId: physicsId });

    expect(TopicMap.findOne).toHaveBeenCalledWith({ _id: physicsId, user: userId });
    expect(Document.find).toHaveBeenCalledTimes(1);
    expect(Document.find).toHaveBeenCalledWith({
      user: userId,
      category: 'study_material',
      topicMap: physicsId,
      status: 'ready',
    });
    expect(DocumentChunk.find).toHaveBeenCalledWith({
      document: { $in: [physicsDocument._id] },
      $or: [{ user: userId }, { user: null }],
      embeddingModel: 'test-model',
    });
    expect(result).toMatchObject({
      documentCount: 1,
      results: [{ documentName: 'physics-notes.pdf', page: 4, text: 'Newtonian mechanics' }],
    });
  });

  it('keeps all-subject retrieval unscoped while retaining user and document filters', async () => {
    const result = await retrieve({ userId, query: 'mechanics', topicMapId: null });

    expect(Document.find).toHaveBeenCalledWith({
      user: userId,
      category: 'study_material',
      status: 'ready',
    });
    expect(DocumentChunk.find).toHaveBeenCalledWith({
      document: { $in: [physicsDocument._id] },
      $or: [{ user: userId }, { user: null }],
      embeddingModel: 'test-model',
    });
    expect(result.documentCount).toBe(1);
  });

  it('includes shared DBMS chunks for the activated DBMS topic map', async () => {
    TopicMap.findOne.mockReturnValue(queryResult(demoMap));
    Document.find
      .mockReturnValueOnce(queryResult([]))
      .mockReturnValueOnce(queryResult([sampleDocument]));
    DocumentChunk.find.mockReturnValue(queryResult([sampleChunk]));

    const result = await retrieve({ userId, query: 'ACID', topicMapId: 'dbms-map', minScore: -1 });

    expect(Document.find).toHaveBeenNthCalledWith(2, {
      isDemo: true,
      demoKey: 'dbms-study-material',
      category: 'study_material',
      status: 'ready',
    });
    expect(DocumentChunk.find).toHaveBeenCalledWith({
      document: { $in: [sampleDocument._id] },
      $or: [{ user: userId }, { user: null }],
      embeddingModel: 'test-model',
    });
    expect(result.results[0].documentName).toBe(sampleDocument.originalName);
  });

  it.each([null, undefined])('includes activated demo notes in all subjects even without any uploads (scope %s)', async (topicMapId) => {
    TopicMap.findOne.mockReturnValue(queryResult(demoMap));
    Document.find
      .mockReturnValueOnce(queryResult([]))
      .mockReturnValueOnce(queryResult([sampleDocument]));
    DocumentChunk.find.mockReturnValue(queryResult([sampleChunk]));

    const result = await retrieve({ userId, query: 'DBMS', topicMapId });
    expect(TopicMap.findOne).toHaveBeenCalledWith({ user: userId, demoKey: 'dbms', subject: 'DBMS' });
    expect(Document.find).toHaveBeenNthCalledWith(2, {
      isDemo: true, demoKey: 'dbms-study-material', category: 'study_material', status: 'ready',
    });
    expect(result).toMatchObject({
      documentCount: 1,
      results: [{ documentName: sampleDocument.originalName, text: sampleChunk.text }],
    });
  });

  it('combines private uploads and activated demo notes in all subjects', async () => {
    TopicMap.findOne.mockReturnValue(queryResult(demoMap));
    Document.find
      .mockReturnValueOnce(queryResult([physicsDocument]))
      .mockReturnValueOnce(queryResult([sampleDocument]));
    DocumentChunk.find.mockReturnValue(queryResult([physicsChunk, sampleChunk]));

    const result = await retrieve({ userId, query: 'ACID and mechanics' });
    expect(Document.find).toHaveBeenNthCalledWith(1, {
      user: userId, category: 'study_material', status: 'ready',
    });
    expect(DocumentChunk.find).toHaveBeenCalledWith({
      document: { $in: [physicsDocument._id, sampleDocument._id] },
      $or: [{ user: userId }, { user: null }],
      embeddingModel: 'test-model',
    });
    expect(result.documentCount).toBe(2);
    expect(result.results.map((r) => r.documentName)).toEqual([
      physicsDocument.originalName, sampleDocument.originalName,
    ]);
  });

  it('does not include demo notes before the current user activates DBMS', async () => {
    Document.find.mockReturnValue(queryResult([]));
    await expect(retrieve({ userId, query: 'ACID', topicMapId: null })).resolves.toEqual({
      results: [], documentCount: 0,
    });
    expect(TopicMap.findOne).toHaveBeenCalledWith({ user: userId, demoKey: 'dbms', subject: 'DBMS' });
    expect(Document.find).toHaveBeenCalledTimes(1);
  });

  it('respects explicit document filters even with an activated demo', async () => {
    TopicMap.findOne.mockReturnValue(queryResult(demoMap));
    Document.find
      .mockReturnValueOnce(queryResult([physicsDocument]))
      .mockReturnValueOnce(queryResult([]));

    const result = await retrieve({ userId, query: 'mechanics', documentIds: [physicsDocument._id] });
    expect(Document.find).toHaveBeenNthCalledWith(2, {
      isDemo: true, demoKey: 'dbms-study-material', category: 'study_material', status: 'ready',
      _id: { $in: [physicsDocument._id] },
    });
    expect(result.documentCount).toBe(1);
    expect(result.results.every((r) => r.documentId === physicsDocument._id)).toBe(true);
  });

  it('excludes demo notes when the workspace is disabled', async () => {
    env.DEMO_WORKSPACE_ENABLED = false;
    TopicMap.findOne.mockReturnValue(queryResult(demoMap));
    Document.find.mockReturnValue(queryResult([]));
    await expect(retrieve({ userId, query: 'DBMS' })).resolves.toEqual({
      results: [], documentCount: 0,
    });
    expect(TopicMap.findOne).not.toHaveBeenCalled();
    expect(Document.find).toHaveBeenCalledTimes(1);
  });

  it('returns an empty result without embedding when the selected subject has no ready materials', async () => {
    Document.find.mockReturnValue(queryResult([]));

    await expect(retrieve({ userId, query: 'mechanics', topicMapId: physicsId })).resolves.toEqual({
      results: [],
      documentCount: 0,
    });
    expect(getEmbeddingProvider).not.toHaveBeenCalled();
    expect(DocumentChunk.find).not.toHaveBeenCalled();
  });
});
