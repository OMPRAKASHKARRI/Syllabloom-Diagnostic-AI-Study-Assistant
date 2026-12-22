jest.mock('../src/models/TutorConversation', () => {
  const Conversation = jest.fn();
  Conversation.findOne = jest.fn();
  return Conversation;
});
jest.mock('../src/models/TopicMap', () => ({ findOne: jest.fn() }));
jest.mock('../src/services/rag/retriever', () => ({ retrieve: jest.fn() }));
jest.mock('../src/services/ai/jsonGenerator', () => ({ generateJSON: jest.fn() }));
jest.mock('../src/utils/logger', () => ({ info: jest.fn() }));

const TutorConversation = require('../src/models/TutorConversation');
const TopicMap = require('../src/models/TopicMap');
const { retrieve } = require('../src/services/rag/retriever');
const { generateJSON } = require('../src/services/ai/jsonGenerator');
const { ask } = require('../src/services/rag/tutorService');

const userId = 'user-1';
const physicsId = 'physics-map';
const chemistryId = 'chemistry-map';
const subjects = new Map([
  [physicsId, { userId, subject: 'Physics' }],
  [chemistryId, { userId, subject: 'Chemistry' }],
  ['empty-map', { userId, subject: 'Biology' }],
]);

const relevantResult = {
  chunkId: 'chunk-1',
  documentId: 'doc-1',
  documentName: 'notes.pdf',
  chunkIndex: 0,
  page: 2,
  score: 0.9,
  text: 'The answer is grounded in the uploaded notes.',
};

describe('tutor subject selection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    TutorConversation.mockImplementation(function createConversation(values) {
      Object.assign(this, values);
      this._id = 'new-conversation';
      this.save = jest.fn().mockResolvedValue();
    });
    TopicMap.findOne.mockImplementation(({ _id, user }) => ({
      select: jest.fn().mockResolvedValue(subjects.get(String(_id))?.userId === user
        ? { subject: subjects.get(String(_id)).subject }
        : null),
    }));
    retrieve.mockResolvedValue({ results: [relevantResult], documentCount: 1 });
    generateJSON.mockResolvedValue({ answer: 'Grounded answer', insufficientContext: false, usedSources: [1] });
  });

  it('uses the selected subject ID and persists subject switches in an existing conversation', async () => {
    const convo = { _id: 'conversation-1', topicMap: chemistryId, messages: [], save: jest.fn().mockResolvedValue() };
    TutorConversation.findOne.mockResolvedValue(convo);

    await ask({ userId, question: 'Explain a physics concept carefully', conversationId: convo._id, topicMapId: physicsId });
    expect(TopicMap.findOne).toHaveBeenCalledWith({ _id: physicsId, user: userId });
    expect(retrieve).toHaveBeenLastCalledWith(expect.objectContaining({ userId, topicMapId: physicsId }));
    expect(convo.topicMap).toBe(physicsId);

    await ask({ userId, question: 'Explain a chemistry concept carefully', conversationId: convo._id, topicMapId: chemistryId });
    expect(retrieve).toHaveBeenLastCalledWith(expect.objectContaining({ userId, topicMapId: chemistryId }));
    expect(convo.topicMap).toBe(chemistryId);

    await ask({ userId, question: 'Explain a general concept carefully', conversationId: convo._id, topicMapId: null });
    expect(retrieve).toHaveBeenLastCalledWith(expect.objectContaining({ userId, topicMapId: null }));
    expect(convo.topicMap).toBeUndefined();
  });

  it('stores the selected subject on a new conversation and rejects another user’s subject', async () => {
    const result = await ask({ userId, question: 'Explain a physics concept carefully', topicMapId: physicsId });
    expect(result.conversationId).toBe('new-conversation');
    expect(TutorConversation.mock.instances[0].topicMap).toBe(physicsId);

    await expect(ask({ userId: 'another-user', question: 'Explain a physics concept carefully', topicMapId: physicsId }))
      .rejects.toMatchObject({ status: 404, message: 'Subject not found' });
    expect(TopicMap.findOne).toHaveBeenLastCalledWith({ _id: physicsId, user: 'another-user' });
  });

  it('distinguishes an empty subject from processed materials with no relevant content', async () => {
    retrieve.mockResolvedValueOnce({ results: [], documentCount: 0 });
    const empty = await ask({ userId, question: 'Explain biology carefully', topicMapId: 'empty-map' });
    expect(empty.answer).toMatch(/no processed study materials are linked to Biology/i);

    retrieve.mockResolvedValueOnce({ results: [], documentCount: 1 });
    const unrelated = await ask({ userId, question: 'Explain biology carefully', topicMapId: 'empty-map' });
    expect(unrelated.answer).toMatch(/processed study materials.*no relevant content/i);
    expect(unrelated.answer).not.toMatch(/no processed study materials/i);
    expect(generateJSON).not.toHaveBeenCalled();
  });

  it('keeps all-subject requests unscoped without falling back from a selected subject', async () => {
    const allSubjects = await ask({ userId, question: 'Explain a general concept carefully', topicMapId: null });
    expect(allSubjects.insufficientContext).toBe(false);
    expect(retrieve).toHaveBeenCalledWith(expect.objectContaining({ topicMapId: null }));

    retrieve.mockResolvedValueOnce({ results: [], documentCount: 0 });
    const selected = await ask({ userId, question: 'Explain a physics concept carefully', topicMapId: physicsId });
    expect(selected.answer).toMatch(/linked to Physics/i);
    expect(retrieve).toHaveBeenLastCalledWith(expect.objectContaining({ topicMapId: physicsId }));
  });
});
