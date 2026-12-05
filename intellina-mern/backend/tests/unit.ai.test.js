const { z } = require('zod');
const llm = require('../src/services/ai/llm');
const { generateJSON } = require('../src/services/ai/jsonGenerator');
const { analyseSyllabus } = require('../src/services/ai/syllabusAnalyzer');
const { extractQuestions } = require('../src/services/ai/questionExtractor');
const { generateQuizQuestions } = require('../src/services/ai/quizGenerator');
const { evaluateShortAnswer } = require('../src/services/ai/answerEvaluator');

afterEach(() => jest.restoreAllMocks());
const schema = z.object({ ok: z.boolean() });

describe('generateJSON reliability', () => {
  it('retries malformed JSON, then succeeds', async () => {
    const spy = jest.spyOn(llm, 'chatCompletion').mockResolvedValueOnce('{"ok": tru').mockResolvedValueOnce('```json\n{"ok":true}\n```');
    await expect(generateJSON({ system: 's', user: 'u', schema, label: 't' })).resolves.toEqual({ ok: true });
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls[1][0].messages[1].content).toMatch(/rejected/);
  });
  it('repairs Groq json_validate_failed using failed_generation', async () => {
    const err = Object.assign(new Error('bad'), { failedGeneration: 'Here you go: {"ok": true}', retryable: true });
    jest.spyOn(llm, 'chatCompletion').mockRejectedValueOnce(err);
    await expect(generateJSON({ system: 's', user: 'u', schema, label: 't' })).resolves.toEqual({ ok: true });
  });
  it('retries json_validate_failed without failed_generation', async () => {
    jest.spyOn(llm, 'chatCompletion').mockRejectedValueOnce(Object.assign(new Error('bad'), { retryable: true })).mockResolvedValueOnce('{"ok":true}');
    await expect(generateJSON({ system: 's', user: 'u', schema, label: 't' })).resolves.toEqual({ ok: true });
  });
  it('uses plain (non-JSON) mode on the final attempt', async () => {
    const spy = jest.spyOn(llm, 'chatCompletion').mockResolvedValue('nope');
    await expect(generateJSON({ system: 's', user: 'u', schema, label: 't', retries: 2 })).rejects.toThrow(/invalid t response after 3 attempts/);
    expect(spy.mock.calls.map((c) => c[0].json)).toEqual([true, true, false]);
  });
  it('rejects schema-invalid output rather than fabricating', async () => {
    jest.spyOn(llm, 'chatCompletion').mockResolvedValue('{"ok":"yes"}');
    await expect(generateJSON({ system: 's', user: 'u', schema, label: 't', retries: 1 })).rejects.toMatchObject({ status: 502 });
  });
  it('does not retry fatal errors (e.g. bad API key)', async () => {
    const spy = jest.spyOn(llm, 'chatCompletion').mockRejectedValue(Object.assign(new Error('auth'), { status: 502 }));
    await expect(generateJSON({ system: 's', user: 'u', schema, label: 't' })).rejects.toThrow('auth');
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('llm.chatCompletion', () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; });
  it('never leaks the API key in errors and flags json_validate_failed as retryable', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 400, json: async () => ({ error: { code: 'json_validate_failed', message: 'x', failed_generation: '{"a":1}' } }) });
    await expect(llm.chatCompletion({ messages: [], json: true })).rejects.toMatchObject({ retryable: true, failedGeneration: '{"a":1}' });
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({ error: { message: 'Invalid API Key test-key' } }) });
    await expect(llm.chatCompletion({ messages: [] })).rejects.toThrow(/authentication failed/);
  });
});

describe('syllabus analysis', () => {
  it('normalises, merges duplicate units across segments and never hardcodes subjects', async () => {
    const long = Array.from({ length: 10 }, (_, i) => `Line ${i} ${'x'.repeat(2000)}`).join('\n\n');
    jest.spyOn(llm, 'chatCompletion')
      .mockResolvedValueOnce(JSON.stringify({ subject: 'Organic Chemistry', topics: [{ name: ' Unit 1: Alkanes ', subtopics: ['Nomenclature', 'Nomenclature ', ''] }] }))
      .mockResolvedValueOnce(JSON.stringify({ topics: [{ name: 'unit 1: alkanes', subtopics: ['Combustion'] }, { name: 'Unit 2: Alkenes' }] }));
    const r = await analyseSyllabus(long, 'fallback');
    expect(r.subject).toBe('Organic Chemistry');
    expect(r.topics).toEqual([{ name: 'Unit 1: Alkanes', subtopics: ['Nomenclature', 'Combustion'] }, { name: 'Unit 2: Alkenes', subtopics: [] }]);
  });
  it('fails clearly (422) when no topics are found', async () => {
    jest.spyOn(llm, 'chatCompletion').mockResolvedValue('{"subject":"","topics":[]}');
    await expect(analyseSyllabus('some text', 'f')).rejects.toMatchObject({ status: 422 });
  });
});

describe('past paper question extraction', () => {
  it('maps topic ids to topics, keeps null marks, dedupes and marks unknown ids as Unmapped', async () => {
    jest.spyOn(llm, 'chatCompletion').mockResolvedValue(JSON.stringify({ questions: [
      { text: 'Explain encapsulation with an example.', marks: '5', topicId: 'T2' },
      { text: 'Explain encapsulation with an example.', marks: 5, topicId: 'T2' },
      { text: 'Define inheritance and its types.', marks: null, topicId: 't3' },
      { text: 'Something unrelated to the syllabus here', marks: 2, topicId: 'NONE' },
    ] }));
    const qs = await extractQuestions('paper', [{ name: 'U1', subtopics: ['Classes', 'Encapsulation'] }, { name: 'U2', subtopics: ['Inheritance'] }]);
    expect(qs).toHaveLength(3);
    expect(qs[0]).toMatchObject({ topic: 'Encapsulation', unit: 'U1', marks: 5 });
    expect(qs[1]).toMatchObject({ topic: 'Inheritance', marks: null });
    expect(qs[2].topic).toBe('Unmapped');
  });
});

describe('quiz generation validation', () => {
  const leavesSel = [{ topic: 'Encapsulation', unit: 'U1' }, { topic: 'Inheritance', unit: 'U2' }];
  const base = { subject: 'OOP', leavesSel, difficulty: 'easy', numQuestions: 2, questionType: 'mixed', context: '', pastQuestions: [] };
  const mcq = { type: 'mcq', topicIndex: 1, question: 'What does encapsulation do?', options: ['Hides data', 'Copies data', 'Deletes data', 'Sorts data'], correctIndex: 0, explanation: 'It bundles and hides.' };
  const short = { type: 'short', topicIndex: 2, question: 'Define inheritance.', modelAnswer: 'A class acquires members of another class.', keyPoints: ['reuse'], marks: 3, explanation: 'Reuse.' };
  it('accepts valid questions and resolves topics from topicIndex', async () => {
    jest.spyOn(llm, 'chatCompletion').mockResolvedValue(JSON.stringify({ questions: [mcq, short] }));
    const r = await generateQuizQuestions(base);
    expect(r.questions.map((q) => q.topic)).toEqual(['Encapsulation', 'Inheritance']);
    expect(r.questions[0].marks).toBe(1);
    expect(r.warnings).toEqual([]);
  });
  it('retries when an mcq has the wrong number of options', async () => {
    const bad = { ...mcq, options: ['a', 'b'] };
    const spy = jest.spyOn(llm, 'chatCompletion').mockResolvedValueOnce(JSON.stringify({ questions: [bad] })).mockResolvedValueOnce(JSON.stringify({ questions: [mcq, short] }));
    await expect(generateQuizQuestions(base)).resolves.toMatchObject({ questions: expect.any(Array) });
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it('drops questions that reference unknown topics and warns about the shortfall', async () => {
    jest.spyOn(llm, 'chatCompletion').mockResolvedValue(JSON.stringify({ questions: [mcq, { ...short, topicIndex: 9 }] }));
    const r = await generateQuizQuestions(base);
    expect(r.questions).toHaveLength(1);
    expect(r.warnings[0]).toMatch(/only 1/);
  });
});

describe('answer evaluation', () => {
  it('clamps scores to [0, max], rounds to 0.5 and forces maxMarks', async () => {
    jest.spyOn(llm, 'chatCompletion').mockResolvedValue(JSON.stringify({ score: 9.74, maxMarks: 99, feedback: 'ok', strengths: ['a'], missingConcepts: ['b'], suggestedImprovements: [] }));
    const r = await evaluateShortAnswer({ question: 'q', modelAnswer: 'm', keyPoints: [], maxMarks: 4, studentAnswer: 'ans' });
    expect(r).toMatchObject({ score: 4, maxMarks: 4, missingConcepts: ['b'] });
    jest.spyOn(llm, 'chatCompletion').mockResolvedValue(JSON.stringify({ score: 2.3, feedback: 'ok' }));
    expect((await evaluateShortAnswer({ question: 'q', modelAnswer: 'm', keyPoints: [], maxMarks: 4, studentAnswer: 'ans' })).score).toBe(2.5);
  });
});
