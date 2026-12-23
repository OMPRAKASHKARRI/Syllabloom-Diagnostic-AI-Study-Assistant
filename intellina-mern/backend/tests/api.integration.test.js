/**
 * End-to-end API tests with a mocked Groq layer (no network, no API key).
 * Database: set MONGODB_URI_TEST to use an existing MongoDB, otherwise mongodb-memory-server is used
 * (it downloads a MongoDB binary on first run, so it needs internet access).
 */
const request = require('supertest');
const mongoose = require('mongoose');
const llm = require('../src/services/ai/llm');
const jobQueue = require('../src/utils/jobQueue');
const { getStorage } = require('../src/services/document/storage');
const app = require('../src/app');

let mongod;
const A = { name: 'Alice', email: 'alice@example.com', password: 'password123' };
const B = { name: 'Bob', email: 'bob@example.com', password: 'password456' };
let tokenA, tokenB, mapId, studyDocId, quizId;

const SYLLABUS = `Object Oriented Programming\nUnit 1: OOP Fundamentals - Classes and Objects, Encapsulation\nUnit 2: Inheritance - Single Inheritance, Method Overriding\nReference books: none`;
const STUDY = `Encapsulation is the bundling of data and the methods that operate on that data within a single class. Encapsulation hides internal state using private fields and public getters and setters.\n\nInheritance lets a derived class reuse fields and methods from a base class. Method overriding lets the derived class provide its own implementation.`;
const PHOTOSYNTHESIS_STUDY = 'Photosynthesis occurs in chloroplasts. Chlorophyll absorbs light energy, and plants use carbon dioxide and water to produce glucose and oxygen.';
const PAPER = `Q1. Explain encapsulation with an example. (5 marks)\nQ2. What is method overriding? (5 marks)\nQ3. Explain encapsulation and data hiding. (10 marks)`;

// Routes mocked LLM calls by the system prompt.
function mockGroq() {
  return jest.spyOn(llm, 'chatCompletion').mockImplementation(async ({ messages }) => {
    const sys = messages[0].content;
    const usr = messages[1].content;
    if (sys.includes('topic map')) {
      return JSON.stringify({ subject: 'Object Oriented Programming', topics: [
        { name: 'Unit 1: OOP Fundamentals', subtopics: ['Classes and Objects', 'Encapsulation'] },
        { name: 'Unit 2: Inheritance', subtopics: ['Single Inheritance', 'Method Overriding'] },
      ] });
    }
    if (sys.includes('extract exam questions')) {
      return JSON.stringify({ questions: [
        { text: 'Explain encapsulation with an example.', marks: 5, topicId: 'T2' },
        { text: 'What is method overriding?', marks: 5, topicId: 'T4' },
        { text: 'Explain encapsulation and data hiding.', marks: 10, topicId: 'T2' },
      ] });
    }
    if (sys.includes('diagnostic quiz questions')) {
      return JSON.stringify({ questions: [
        { type: 'mcq', topicIndex: 1, question: 'What does encapsulation do?', options: ['Hides internal state', 'Copies data', 'Deletes objects', 'Sorts arrays'], correctIndex: 0, explanation: 'It hides state.' },
        { type: 'short', topicIndex: 2, question: 'Define method overriding.', modelAnswer: 'A subclass supplies its own implementation of a base class method.', keyPoints: ['subclass', 'same signature'], marks: 4, explanation: 'Subclass redefines.' },
      ] });
    }
    if (sys.includes('grading one short answer')) {
      return JSON.stringify({ score: 1, maxMarks: 4, feedback: 'Partial.', strengths: ['mentions subclass'], missingConcepts: ['same signature'], suggestedImprovements: ['Mention signature'] });
    }
    if (sys.includes('study coach')) return JSON.stringify({ recommendations: ['Review method overriding rules and signatures.'] });
    if (sys.includes('study tutor')) {
      expect(usr).toMatch(/CONTEXT:/);
      return JSON.stringify({ answer: 'Encapsulation bundles data with methods [1].', insufficientContext: false, usedSources: [1] });
    }
    throw new Error(`Unmocked LLM call: ${sys.slice(0, 40)}`);
  });
}

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const upload = (t, name, content, category) =>
  request(app).post('/api/documents').set(auth(t)).field('category', category).attach('file', Buffer.from(content), name);

beforeAll(async () => {
  let uri = process.env.MONGODB_URI_TEST;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongod = await MongoMemoryServer.create();
    uri = mongod.getUri();
  }
  await mongoose.connect(uri);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
});
afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('auth', () => {
  it('registers, hashes the password, and logs in', async () => {
    const reg = await request(app).post('/api/auth/register').send(A);
    expect(reg.status).toBe(201);
    expect(reg.body.user.password).toBeUndefined();
    tokenA = reg.body.token;
    const stored = await mongoose.model('User').findOne({ email: A.email }).select('+password');
    expect(stored.password).not.toBe(A.password);
    expect(stored.password).toMatch(/^\$2[aby]\$/);
    const login = await request(app).post('/api/auth/login').send({ email: A.email, password: A.password });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();
    tokenB = (await request(app).post('/api/auth/register').send(B)).body.token;
  });
  it('rejects duplicates, weak passwords and wrong credentials', async () => {
    expect((await request(app).post('/api/auth/register').send(A)).status).toBe(409);
    expect((await request(app).post('/api/auth/register').send({ ...B, email: 'c@example.com', password: 'short' })).status).toBe(400);
    expect((await request(app).post('/api/auth/login').send({ email: A.email, password: 'wrong-password' })).status).toBe(401);
  });
  it('JWT middleware protects routes', async () => {
    expect((await request(app).get('/api/documents')).status).toBe(401);
    expect((await request(app).get('/api/documents').set(auth('garbage'))).status).toBe(401);
    const me = await request(app).get('/api/auth/me').set(auth(tokenA));
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(A.email);
  });
  it('changes the password, invalidates the old token, and returns a fresh session', async () => {
    const previousToken = tokenA;
    const changed = await request(app).patch('/api/auth/me').set(auth(tokenA)).send({
      currentPassword: A.password,
      newPassword: 'new-password123',
    });
    expect(changed.status).toBe(200);
    expect(changed.body.user.password).toBeUndefined();
    expect(changed.body.user.tokenVersion).toBeUndefined();
    expect((await request(app).get('/api/auth/me').set(auth(previousToken))).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(auth(changed.body.token))).status).toBe(200);

    const stored = await mongoose.model('User').findOne({ email: A.email }).select('+password');
    expect(stored.password).not.toBe('new-password123');
    expect(await stored.comparePassword('new-password123')).toBe(true);

    tokenA = changed.body.token;
  });
  it('logout invalidates the token server-side', async () => {
    const t = (await request(app).post('/api/auth/login').send({ email: B.email, password: B.password })).body.token;
    expect((await request(app).post('/api/auth/logout').set(auth(t))).status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(auth(t))).status).toBe(401);
    tokenB = (await request(app).post('/api/auth/login').send({ email: B.email, password: B.password })).body.token;
  });
});

describe('documents, topic map, past papers', () => {
  beforeAll(() => mockGroq());

  it('rejects bad uploads with proper errors', async () => {
    expect((await request(app).post('/api/documents').set(auth(tokenA)).field('category', 'syllabus')).status).toBe(400);
    expect((await upload(tokenA, 'x.exe', 'abc', 'syllabus')).status).toBe(400);
    expect((await upload(tokenA, 'fake.pdf', 'not a pdf', 'syllabus')).status).toBe(400);
    expect((await upload(tokenA, 'a.txt', 'abc', 'nonsense')).status).toBe(400);
  });

  it('uploads a syllabus, processes it in the background and builds a topic map from the LLM output', async () => {
    const res = await upload(tokenA, 'syllabus.txt', SYLLABUS, 'syllabus');
    expect(res.status).toBe(201);
    expect(res.body.document.status).toBe('processing');
    await jobQueue.idle();
    const list = await request(app).get('/api/documents').set(auth(tokenA));
    const doc = list.body.documents[0];
    expect(doc).toMatchObject({ status: 'ready', analysisStatus: 'ready', category: 'syllabus' });
    expect(doc.text).toBeUndefined();
    const maps = await request(app).get('/api/topic-maps').set(auth(tokenA));
    expect(maps.body.topicMaps).toHaveLength(1);
    mapId = maps.body.topicMaps[0]._id;
    expect(maps.body.topicMaps[0].topics[0]).toEqual({ name: 'Unit 1: OOP Fundamentals', subtopics: ['Classes and Objects', 'Encapsulation'] });
  });

  it('prevents duplicate uploads', async () => {
    const dup = await upload(tokenA, 'syllabus-copy.txt', SYLLABUS, 'syllabus');
    expect(dup.status).toBe(409);
  });

  it('chunks and embeds study material', async () => {
    const res = await request(app).post('/api/documents').set(auth(tokenA)).field('category', 'study_material').field('topicMapId', mapId).attach('file', Buffer.from(STUDY), 'notes.txt');
    expect(res.status).toBe(201);
    await jobQueue.idle();
    const doc = (await request(app).get(`/api/documents/${res.body.document._id}`).set(auth(tokenA))).body.document;
    studyDocId = doc._id;
    expect(doc.status).toBe('ready');
    expect(doc.chunkCount).toBeGreaterThan(1);
    const storedDoc = await mongoose.model('Document').findById(studyDocId);
    expect(String(storedDoc.topicMap)).toBe(String(mapId));
    const chunks = await mongoose.model('DocumentChunk').find({ document: studyDocId }).select('+embedding');
    expect(chunks).toHaveLength(doc.chunkCount);
    expect(chunks[0].embedding).toHaveLength(384);
  });

  it('retries a failed document using the complete original stored bytes', async () => {
    const original = Buffer.from(STUDY);
    const doc = await mongoose.model('Document').findById(studyDocId);
    await expect(getStorage().get(doc.storageKey)).resolves.toEqual(original);

    await getStorage().put(doc.storageKey, Buffer.from(`${STUDY} corrupted`), 'text/plain');
    await mongoose.model('Document').updateOne({ _id: studyDocId }, { status: 'failed', error: 'Test retry' });
    const rejectedRetry = await request(app).post(`/api/documents/${studyDocId}/reprocess`).set(auth(tokenA));
    expect(rejectedRetry.status).toBe(200);
    await jobQueue.idle();
    const failed = await mongoose.model('Document').findById(studyDocId);
    expect(failed).toMatchObject({
      status: 'failed',
      error: expect.stringMatching(/bytes do not match the original upload/i),
    });

    await getStorage().put(doc.storageKey, original, 'text/plain');
    const retry = await request(app).post(`/api/documents/${studyDocId}/reprocess`).set(auth(tokenA));
    expect(retry.status).toBe(200);
    await jobQueue.idle();
    const processed = await mongoose.model('Document').findById(studyDocId);
    expect(processed).toMatchObject({ status: 'ready', checksum: doc.checksum, size: original.length });
    expect(await mongoose.model('DocumentChunk').countDocuments({ document: studyDocId })).toBe(processed.chunkCount);
  });

  it('analyses past papers and computes weightage from real marks', async () => {
    await upload(tokenA, 'paper2024.txt', PAPER, 'past_paper');
    await jobQueue.idle();
    const res = await request(app).post('/api/past-papers/analyze').set(auth(tokenA)).send({ topicMapId: mapId });
    expect(res.status).toBe(201);
    const a = res.body.analysis;
    expect(a.basis).toBe('marks');
    const enc = a.topicStats.find((t) => t.topic === 'Encapsulation');
    expect(enc).toMatchObject({ questionCount: 2, totalMarks: 15, weightage: 75, unit: 'Unit 1: OOP Fundamentals' });
    expect(a.unitStats.map((u) => u.weightage).reduce((x, y) => x + y, 0)).toBeCloseTo(100, 0);
  });

  it('fails clearly when the topic-map is missing or past papers are absent', async () => {
    expect((await request(app).post('/api/past-papers/analyze').set(auth(tokenA)).send({ topicMapId: '64b7f0f2f2f2f2f2f2f2f2f2' })).status).toBe(404);
    expect((await request(app).post('/api/past-papers/analyze').set(auth(tokenB)).send({ topicMapId: mapId })).status).toBe(404);
  });
});

describe('RAG tutor', () => {
  it('answers from retrieved chunks with citations', async () => {
    const res = await request(app).post('/api/tutor/ask').set(auth(tokenA)).send({ question: 'What is encapsulation in a class?', topicMapId: mapId });
    expect(res.status).toBe(200);
    expect(res.body.insufficientContext).toBe(false);
    expect(res.body.sources.length).toBeGreaterThan(0);
    expect(res.body.sources[0].documentName).toBe('notes.txt');
    expect(res.body.sources.every((source) => source.documentName === 'notes.txt')).toBe(true);
  });
  it('retrieves a known topic from uploaded study material', async () => {
    const res = await request(app).post('/api/tutor/ask').set(auth(tokenA)).send({ question: 'Explain method overriding' });
    expect(res.status).toBe(200);
    expect(res.body.insufficientContext).toBe(false);
    expect(res.body.sources.some((source) => /method overriding/i.test(source.snippet))).toBe(true);
  });
  it('clears a conversation subject filter when All subjects is selected', async () => {
    await upload(tokenA, 'plants.txt', PHOTOSYNTHESIS_STUDY, 'study_material');
    await jobQueue.idle();

    const question = 'Explain photosynthesis in chloroplasts';
    const scoped = await request(app).post('/api/tutor/ask').set(auth(tokenA)).send({ question, topicMapId: mapId });
    expect(scoped.status).toBe(200);
    expect(scoped.body.insufficientContext).toBe(true);
    expect(scoped.body.answer).toMatch(/processed study materials.*no relevant content/i);

    const unscoped = await request(app).post('/api/tutor/ask').set(auth(tokenA)).send({
      question,
      conversationId: scoped.body.conversationId,
      topicMapId: null,
    });
    expect(unscoped.status).toBe(200);
    expect(unscoped.body.insufficientContext).toBe(false);
    expect(unscoped.body.sources.some((source) => source.documentName === 'plants.txt')).toBe(true);
    const conversation = await request(app).get(`/api/tutor/conversations/${scoped.body.conversationId}`).set(auth(tokenA));
    expect(conversation.body.conversation.topicMap).toBeFalsy();
  });
  it('does not call the LLM when nothing relevant is retrieved', async () => {
    const spy = llm.chatCompletion;
    spy.mockClear();
    const res = await request(app).post('/api/tutor/ask').set(auth(tokenA)).send({ question: 'zebra giraffe volcano glacier' });
    expect(res.body.insufficientContext).toBe(true);
    expect(res.body.sources).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
  });
  it('tells users without study materials to upload some', async () => {
    const res = await request(app).post('/api/tutor/ask').set(auth(tokenB)).send({ question: 'What is encapsulation?' });
    expect(res.body.insufficientContext).toBe(true);
    expect(res.body.answer).toMatch(/no processed study materials/i);
  });
});

describe('quiz → evaluation → gap report → revision plan → analytics', () => {
  let attemptId, gapId, planId;
  it('generates a quiz without leaking answers', async () => {
    const res = await request(app).post('/api/quizzes/generate').set(auth(tokenA)).send({ topicMapId: mapId, topics: ['Unit 1: OOP Fundamentals', 'Unit 2: Inheritance'], numQuestions: 2, difficulty: 'medium' });
    expect(res.status).toBe(201);
    quizId = res.body.quiz._id;
    res.body.quiz.questions.forEach((q) => {
      expect(q.correctIndex).toBeUndefined();
      expect(q.modelAnswer).toBeUndefined();
      expect(q.explanation).toBeUndefined();
    });
    expect(res.body.quiz.questions.map((q) => q.topic)).toEqual(['Classes and Objects', 'Encapsulation']);
  });
  it('evaluates MCQ deterministically and short answers with the LLM, then stores attempt + gap report', async () => {
    const quiz = (await request(app).get(`/api/quizzes/${quizId}`).set(auth(tokenA))).body.quiz;
    const [q1, q2] = quiz.questions;
    const res = await request(app).post(`/api/quizzes/${quizId}/submit`).set(auth(tokenA)).send({ answers: [{ questionId: q1._id, selectedIndex: 0 }, { questionId: q2._id, text: 'A subclass redefines a method.' }] });
    expect(res.status).toBe(201);
    const { attempt } = res.body;
    attemptId = attempt._id;
    gapId = res.body.gapReportId;
    expect(attempt.totalScore).toBe(2);
    expect(attempt.maxScore).toBe(5);
    expect(attempt.percentage).toBe(40);
    expect(attempt.results[0]).toMatchObject({ isCorrect: true, score: 1 });
    expect(attempt.results[1]).toMatchObject({ score: 1, maxMarks: 4, missingConcepts: ['same signature'] });
    const dup = await request(app).post(`/api/quizzes/${quizId}/submit`).set(auth(tokenA)).send({ answers: [] });
    expect(dup.status).toBe(409);
  });
  it('classifies topics with the 50/80 thresholds from real results', async () => {
    const { report } = (await request(app).get(`/api/gap-reports/${gapId}`).set(auth(tokenA))).body;
    const by = Object.fromEntries(report.topics.map((t) => [t.topic, t.classification]));
    expect(by['Classes and Objects']).toBe('strong');
    expect(by['Encapsulation']).toBe('weak');
    expect(report.overallPercentage).toBe(40);
    expect(report.recommendations.length).toBeGreaterThan(0);
  });
  it('builds a prioritised revision plan and tracks completion', async () => {
    const res = await request(app).post('/api/revision-plans/generate').set(auth(tokenA)).send({ topicMapId: mapId, days: 3, hoursPerDay: 1 });
    expect(res.status).toBe(201);
    const plan = res.body.plan;
    planId = plan._id;
    expect(plan.basedOn).toMatchObject({ quizAttempts: 1, hasPastPaperWeightage: true });
    expect(plan.schedule).toHaveLength(3);
    expect(plan.schedule[0].tasks[0].topic).toBe('Encapsulation'); // weak AND heaviest in past papers
    const task = plan.schedule[0].tasks[0];
    const patched = await request(app).patch(`/api/revision-plans/${planId}/tasks/${task._id}`).set(auth(tokenA)).send({ completed: true });
    expect(patched.body.plan.progress.completed).toBe(1);
  });
  it('dashboard reflects stored data', async () => {
    const d = (await request(app).get('/api/analytics/dashboard').set(auth(tokenA))).body;
    expect(d.totals).toMatchObject({ documents: 4, studyMaterials: 2, syllabi: 1, pastPapers: 1, quizzesAttempted: 1 });
    expect(d.averageScore).toBe(40);
    expect(d.weakTopics.map((t) => t.topic)).toContain('Encapsulation');
    expect(d.revision.completed).toBe(1);
    expect(d.weightage[0].topics.length).toBeGreaterThan(0);
  });
});

describe('user data isolation', () => {
  it("never exposes one user's data to another", async () => {
    const bobDocs = await request(app).get('/api/documents').set(auth(tokenB));
    expect(bobDocs.body.documents.filter((document) => !document.isDemo)).toEqual([]);
    expect((await request(app).get(`/api/documents/${studyDocId}`).set(auth(tokenB))).status).toBe(404);
    expect((await request(app).delete(`/api/documents/${studyDocId}`).set(auth(tokenB))).status).toBe(404);
    expect((await request(app).get(`/api/topic-maps/${mapId}`).set(auth(tokenB))).status).toBe(404);
    expect((await request(app).post('/api/tutor/ask').set(auth(tokenB)).send({
      question: 'Explain encapsulation carefully',
      topicMapId: mapId,
    })).status).toBe(404);
    expect((await request(app).get(`/api/quizzes/${quizId}`).set(auth(tokenB))).status).toBe(404);
    expect((await request(app).post(`/api/quizzes/${quizId}/submit`).set(auth(tokenB)).send({ answers: [] })).status).toBe(404);
    expect((await request(app).get('/api/analytics/dashboard').set(auth(tokenB))).body.totals.documents).toBe(0);
    // same file content can be uploaded by another user (duplicate check is per user)
    expect((await upload(tokenB, 'notes.txt', STUDY, 'study_material')).status).toBe(201);
    await jobQueue.idle();
  });
  it("retrieval only searches the caller's own chunks", async () => {
    const { retrieve } = require('../src/services/rag/retriever');
    const bob = await mongoose.model('User').findOne({ email: B.email });
    const alice = await mongoose.model('User').findOne({ email: A.email });
    const rb = await retrieve({ userId: bob._id, query: 'encapsulation', topK: 10 });
    const ra = await retrieve({ userId: alice._id, query: 'encapsulation', topK: 10 });
    const owners = await mongoose.model('Document').find({ _id: { $in: [...rb.results, ...ra.results].map((r) => r.documentId) } });
    rb.results.forEach((r) => expect(String(owners.find((d) => String(d._id) === String(r.documentId)).user)).toBe(String(bob._id)));
    ra.results.forEach((r) => expect(String(owners.find((d) => String(d._id) === String(r.documentId)).user)).toBe(String(alice._id)));
  });
  it('deleting a document removes its chunks', async () => {
    expect((await request(app).delete(`/api/documents/${studyDocId}`).set(auth(tokenA))).status).toBe(200);
    expect(await mongoose.model('DocumentChunk').countDocuments({ document: studyDocId })).toBe(0);
  });
});

describe('DBMS demo workspace', () => {
  let dbmsMapA, dbmsMapB;

  it('seeds the shared PDF resources once and reuses their embeddings', async () => {
    const { initializeDemoWorkspace, DEMO_SEED_LEASE_MS } = require('../src/services/demoWorkspace');
    const { recoverInterruptedDocuments } = require('../src/services/document/processor');
    const { getEmbeddingProvider } = require('../src/services/embedding');
    const { extractText } = require('../src/services/document/extractor');
    const { indexDocument } = require('../src/services/rag/indexer');
    const Document = mongoose.model('Document');
    const syllabus = await Document.create({
      isDemo: true,
      demoKey: 'dbms-syllabus',
      originalName: 'DBMS Syllabus.pdf',
      category: 'syllabus',
      mimeType: 'application/pdf',
      size: 100,
      checksum: require('crypto').createHash('sha256').update('stale syllabus').digest('hex'),
      storageProvider: 'assets',
      storageKey: 'demo/dbms-syllabus.pdf',
      status: 'failed',
    });
    const syllabusBuffer = require('fs').readFileSync(require('path').join(__dirname, '../assets/demo/dbms-syllabus.pdf'));
    const { pages } = await extractText(syllabusBuffer, 'dbms-syllabus.pdf');
    const preservedChunkCount = await indexDocument({
      userId: null,
      documentId: syllabus._id,
      pages,
      isPdf: true,
    });
    const preservedChunks = await mongoose.model('DocumentChunk')
      .find({ document: syllabus._id })
      .select('+embedding')
      .sort({ index: 1 });
    await Document.collection.updateOne(
      { _id: syllabus._id },
      {
        $set: {
          status: 'processing',
          analysisStatus: 'processing',
          updatedAt: new Date(),
        },
      }
    );
    expect(await recoverInterruptedDocuments()).toBe(0);
    expect(await Document.findById(syllabus._id)).toMatchObject({ status: 'processing', analysisStatus: 'processing' });

    const provider = getEmbeddingProvider();
    const embed = jest.spyOn(provider, 'embed');
    llm.chatCompletion.mockClear();

    await initializeDemoWorkspace();
    const resources = await Document.find({ isDemo: true }).sort({ demoKey: 1 });
    expect(resources).toHaveLength(3);
    expect(resources.every((document) => document.status === 'ready')).toBe(true);
    expect(resources.find((document) => document.demoKey === 'dbms-study-material').chunkCount).toBeGreaterThan(0);
    expect(resources.find((document) => document.demoKey === 'dbms-past-paper').chunkCount).toBe(0);
    expect(await mongoose.model('DocumentChunk').countDocuments({ user: null })).toBeGreaterThan(0);
    expect(embed).toHaveBeenCalledTimes(1);
    expect(llm.chatCompletion).not.toHaveBeenCalled();
    const recoveredSyllabus = resources.find((document) => document.demoKey === 'dbms-syllabus');
    expect(recoveredSyllabus).toMatchObject({ status: 'ready', analysisStatus: 'none', chunkCount: preservedChunkCount });
    const recoveredSyllabusChunks = await mongoose.model('DocumentChunk')
      .find({ document: syllabus._id })
      .select('+embedding')
      .sort({ index: 1 });
    expect(recoveredSyllabusChunks.map((chunk) => chunk.embedding)).toEqual(preservedChunks.map((chunk) => chunk.embedding));

    const recentPaper = resources.find((document) => document.demoKey === 'dbms-past-paper');
    await Document.collection.updateOne(
      { _id: recentPaper._id },
      { $set: { status: 'processing', updatedAt: new Date(), demoSeedLeaseId: 'active-worker',
        demoSeedLeaseUntil: new Date(Date.now() + DEMO_SEED_LEASE_MS) } }
    );
    expect(await recoverInterruptedDocuments()).toBe(0);
    expect(await initializeDemoWorkspace()).toMatchObject({ ready: 2, deferred: 1, failed: 0 });
    expect((await Document.findById(recentPaper._id)).status).toBe('processing');
    await Document.collection.updateOne({ _id: recentPaper._id }, { $set: { demoSeedLeaseUntil: new Date(Date.now() - 1000) } });

    expect(await initializeDemoWorkspace()).toMatchObject({ ready: 3, deferred: 0, failed: 0 });
    expect((await Document.findById(recentPaper._id)).status).toBe('ready');
    expect((await Document.findById(recentPaper._id).select('+demoSeedLeaseId +demoSeedLeaseUntil')).demoSeedLeaseId).toBeUndefined();
    expect(await Document.countDocuments({ isDemo: true })).toBe(3);
    expect(embed).toHaveBeenCalledTimes(1);
    embed.mockRestore();
  });

  it('marks demo processing failures as failed, logs the cause, and retains existing chunks', async () => {
    const { initializeDemoWorkspace } = require('../src/services/demoWorkspace');
    const { getEmbeddingProvider, setEmbeddingProvider } = require('../src/services/embedding');
    const logger = require('../src/utils/logger');
    const Document = mongoose.model('Document');
    const material = await Document.findOne({ isDemo: true, demoKey: 'dbms-study-material' });
    const chunksBefore = await mongoose.model('DocumentChunk')
      .find({ document: material._id })
      .select('+embedding')
      .sort({ index: 1 });
    await Document.updateOne({ _id: material._id }, { $set: { status: 'failed' } });

    const provider = getEmbeddingProvider();
    const embedError = new Error('test embedding failure');
    setEmbeddingProvider({ model: 'failing-test-model', embed: jest.fn().mockRejectedValue(embedError) });
    const errorLog = jest.spyOn(logger, 'error');
    try {
      await initializeDemoWorkspace();
      const failed = await Document.findById(material._id);
      expect(failed).toMatchObject({ status: 'failed', error: 'Demo resource processing failed unexpectedly' });
      expect(errorLog).toHaveBeenCalledWith(expect.stringContaining('dbms-study-material'), embedError);
      const chunksAfter = await mongoose.model('DocumentChunk')
        .find({ document: material._id })
        .select('+embedding')
        .sort({ index: 1 });
      expect(chunksAfter.map((chunk) => chunk.embedding)).toEqual(chunksBefore.map((chunk) => chunk.embedding));
    } finally {
      setEmbeddingProvider(provider);
      errorLog.mockRestore();
    }

    await initializeDemoWorkspace();
    expect((await Document.findById(material._id)).status).toBe('ready');
  });

  it('activates a predefined personal map idempotently for each user', async () => {
    expect((await request(app).post('/api/demo/activate')).status).toBe(401);
    const first = await request(app).post('/api/demo/activate').set(auth(tokenA));
    const repeated = await request(app).post('/api/demo/activate').set(auth(tokenA));
    const otherUser = await request(app).post('/api/demo/activate').set(auth(tokenB));

    expect(first.status).toBe(200);
    expect(repeated.body.topicMap._id).toBe(first.body.topicMap._id);
    expect(otherUser.status).toBe(200);
    expect(otherUser.body.topicMap._id).not.toBe(first.body.topicMap._id);
    expect(first.body.topicMap).toMatchObject({
      subject: 'DBMS',
      model: 'predefined-demo-map-v1',
      topics: expect.arrayContaining([expect.objectContaining({ name: 'Unit 1: Database fundamentals and architecture' })]),
    });
    dbmsMapA = first.body.topicMap._id;
    dbmsMapB = otherUser.body.topicMap._id;
  });

  it('keeps resources authenticated, shared, downloadable, and read-only', async () => {
    expect((await request(app).get('/api/demo/resources')).status).toBe(401);
    expect((await request(app).get('/api/demo/resources/dbms-syllabus/download')).status).toBe(401);
    const listing = await request(app).get('/api/demo/resources').set(auth(tokenA));
    expect(listing.status).toBe(200);
    expect(listing.body.resources).toHaveLength(3);
    expect(listing.body.resources.every((resource) => resource.status === 'ready' && resource.isDemo)).toBe(true);
    const aliceDocuments = (await request(app).get('/api/documents').set(auth(tokenA))).body.documents;
    const bobDocuments = (await request(app).get('/api/documents').set(auth(tokenB))).body.documents;
    expect(aliceDocuments.filter((document) => document.isDemo)).toHaveLength(3);
    expect(bobDocuments.filter((document) => document.isDemo)).toHaveLength(3);
    expect(aliceDocuments.some((document) => document.originalName === 'notes.txt')).toBe(false);
    expect(bobDocuments.some((document) => document.originalName === 'plants.txt')).toBe(false);

    const syllabus = listing.body.resources.find((resource) => resource.demoKey === 'dbms-syllabus');
    expect((await request(app).post(`/api/documents/${syllabus._id}/reprocess`).set(auth(tokenA))).status).toBe(403);
    expect((await request(app).delete(`/api/documents/${syllabus._id}`).set(auth(tokenA))).status).toBe(403);
    const download = await request(app).get('/api/demo/resources/dbms-syllabus/download').set(auth(tokenB));
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toMatch(/application\/pdf/);
    expect(download.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect((await mongoose.model('Document').findById(syllabus._id)).status).toBe('ready');
  });

  it('lets a new demo-only user ask DBMS questions in All subjects after activation', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Demo Only', email: 'demo-only@example.com', password: 'password123',
    });
    expect(reg.status).toBe(201);
    const token = reg.body.token;
    const question = 'A DBMS is software that lets users define, create, query, update and administer databases';
    const before = await request(app).post('/api/tutor/ask').set(auth(token)).send({
      question, topicMapId: null,
    });
    expect(before.body.insufficientContext).toBe(true);
    expect(before.body.sources).toEqual([]);

    const activation = await request(app).post('/api/demo/activate').set(auth(token));
    expect(activation.status).toBe(200);
    const selected = await request(app).post('/api/tutor/ask').set(auth(token)).send({
      question, topicMapId: activation.body.topicMap._id,
    });
    expect(selected.status).toBe(200);
    expect(selected.body.insufficientContext).toBe(false);

    const allSubjects = await request(app).post('/api/tutor/ask').set(auth(token)).send({
      question, conversationId: selected.body.conversationId, topicMapId: null,
    });
    expect(allSubjects.status).toBe(200);
    expect(allSubjects.body.insufficientContext).toBe(false);
    expect(allSubjects.body.sources.length).toBeGreaterThan(0);
    expect(allSubjects.body.sources.every((source) => source.documentName === 'DBMS Study Material.pdf')).toBe(true);

    const convo = await request(app).get(`/api/tutor/conversations/${selected.body.conversationId}`).set(auth(token));
    expect(convo.body.conversation.topicMap).toBeFalsy();
  });

  it('keeps shared material out of unrelated subjects and includes the sample paper in DBMS analysis', async () => {
    const { retrieve } = require('../src/services/rag/retriever');
    const alice = await mongoose.model('User').findOne({ email: A.email });
    const unrelated = await retrieve({ userId: alice._id, query: 'ACID transactions', topicMapId: mapId, minScore: -1 });
    expect(unrelated.results.some((result) => result.documentName === 'DBMS Study Material.pdf')).toBe(false);

    const dbms = await retrieve({ userId: alice._id, query: 'ACID transactions', topicMapId: dbmsMapA, minScore: -1 });
    expect(dbms.results.length).toBeGreaterThan(0);
    expect(dbms.results.every((result) => result.documentName === 'DBMS Study Material.pdf')).toBe(true);

    const quiz = await request(app).post('/api/quizzes/generate').set(auth(tokenA)).send({
      topicMapId: dbmsMapA,
      topics: ['Unit 5: Transactions, concurrency, and recovery'],
      numQuestions: 2,
      difficulty: 'medium',
    });
    expect(quiz.status).toBe(201);
    expect(quiz.body.quiz.subject).toBe('DBMS');

    const analysis = await request(app).post('/api/past-papers/analyze').set(auth(tokenA)).send({ topicMapId: dbmsMapA });
    expect(analysis.status).toBe(201);
    expect(analysis.body.analysis.paperCount).toBe(2);
    expect(analysis.body.analysis.documents).toHaveLength(2);
    const samplePaper = await mongoose.model('Document').findOne({ isDemo: true, demoKey: 'dbms-past-paper' });
    expect(analysis.body.analysis.documents.map(String)).toContain(String(samplePaper._id));
  });
});

describe('health + errors', () => {
  it('exposes /health and JSON 404s', async () => {
    const h = await request(app).get('/health');
    expect(h.status).toBe(200);
    expect(h.body.db).toBe('connected');
    const nf = await request(app).get('/api/nope').set(auth(tokenA));
    expect(nf.status).toBe(404);
    expect(nf.body.success).toBe(false);
    expect((await request(app).get('/api/documents/not-an-id').set(auth(tokenA))).status).toBe(400);
  });
});
