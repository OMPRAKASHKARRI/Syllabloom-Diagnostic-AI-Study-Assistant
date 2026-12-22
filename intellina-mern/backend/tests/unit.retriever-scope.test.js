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

const Document = require('../src/models/Document');
const DocumentChunk = require('../src/models/DocumentChunk');
const TopicMap = require('../src/models/TopicMap');
const { getEmbeddingProvider, cosine } = require('../src/services/embedding');
const { retrieve } = require('../src/services/rag/retriever');

const userId = 'user-1';
const physicsId = 'physics-map';
const physicsDocument = { _id: 'physics-document', originalName: 'physics-notes.pdf' };
const physicsChunk = {
  _id: 'physics-chunk',
  document: physicsDocument._id,
  index: 0,
  text: 'Newtonian mechanics',
  page: 4,
  embedding: [1, 0],
  embeddingModel: 'test-model',
};

function queryResult(value) {
  return { select: () => ({ lean: async () => value }) };
}

describe('RAG retrieval subject scope', () => {
  beforeEach(() => {
    jest.clearAllMocks();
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

  it('includes shared DBMS chunks only for an activated DBMS topic map', async () => {
    const sampleDocument = { _id: 'shared-dbms-notes', originalName: 'DBMS Study Material.pdf' };
    const sampleChunk = {
      ...physicsChunk,
      _id: 'shared-dbms-chunk',
      document: sampleDocument._id,
      text: 'ACID transaction properties',
    };
    TopicMap.findOne.mockReturnValue({ select: () => ({ lean: async () => ({ demoKey: 'dbms', subject: 'DBMS' }) }) });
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

  it('does not include shared DBMS chunks in all-subject retrieval', async () => {
    Document.find.mockReturnValue(queryResult([]));
    await expect(retrieve({ userId, query: 'ACID', topicMapId: null })).resolves.toEqual({
      results: [],
      documentCount: 0,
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
