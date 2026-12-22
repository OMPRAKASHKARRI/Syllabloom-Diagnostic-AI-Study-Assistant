const crypto = require('crypto');

jest.mock('../src/models/Document', () => ({
  findById: jest.fn(),
  updateOne: jest.fn(),
}));
jest.mock('../src/utils/logger', () => ({ error: jest.fn(), warn: jest.fn() }));
jest.mock('../src/services/document/storage', () => ({ getStorage: jest.fn() }));
jest.mock('../src/services/document/extractor', () => ({
  extractText: jest.fn(),
  detectType: jest.fn(),
}));
jest.mock('../src/services/rag/indexer', () => ({ indexDocument: jest.fn() }));
jest.mock('../src/services/topicMapService', () => ({ generateForDocument: jest.fn() }));

const Document = require('../src/models/Document');
const { getStorage } = require('../src/services/document/storage');
const { extractText, detectType } = require('../src/services/document/extractor');
const { indexDocument } = require('../src/services/rag/indexer');
const { processDocument } = require('../src/services/document/processor');

describe('document processor storage integrity', () => {
  const original = Buffer.from('A complete document buffer for processing.');
  const doc = {
    _id: 'document-id',
    user: 'user-id',
    category: 'study_material',
    originalName: 'notes.txt',
    storageKey: 'user-id/notes.txt',
    size: original.length,
    checksum: crypto.createHash('sha256').update(original).digest('hex'),
    save: jest.fn(),
  };
  const storage = { get: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    doc.status = 'failed';
    doc.text = undefined;
    getStorage.mockReturnValue(storage);
    storage.get.mockResolvedValue(original);
    Document.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(doc) });
    Document.updateOne.mockResolvedValue({});
    extractText.mockResolvedValue({ text: original.toString(), pages: [original.toString()] });
    detectType.mockReturnValue('txt');
    indexDocument.mockResolvedValue(1);
  });

  it.each([
    ['truncated', Buffer.from('truncated')],
    ['same-length altered', Buffer.alloc(original.length, 0x58)],
  ])('refuses %s stored bytes before extraction', async (_kind, corrupted) => {
    storage.get.mockResolvedValue(corrupted);

    await processDocument(doc._id);

    expect(extractText).not.toHaveBeenCalled();
    expect(Document.updateOne).toHaveBeenCalledWith(
      { _id: doc._id },
      { status: 'failed', error: expect.stringMatching(/bytes do not match the original upload/i) },
    );
  });

  it('processes the complete original bytes and indexes them on retry', async () => {
    await processDocument(doc._id);

    expect(extractText).toHaveBeenCalledWith(original, doc.originalName);
    expect(indexDocument).toHaveBeenCalledWith({
      userId: doc.user,
      documentId: doc._id,
      pages: [original.toString()],
      isPdf: false,
    });
    expect(doc.status).toBe('ready');
    expect(doc.charCount).toBe(original.length);
  });
});
