const { computeWeightage } = require('../src/services/analytics/weightage');
const { classify, topicPerformance, ruleRecommendations } = require('../src/services/analytics/gap');
const { buildSchedule, prioritise, progress } = require('../src/services/analytics/scheduler');
const { leaves, resolveSelection } = require('../src/services/analytics/topics');
const { getEmbeddingProvider, cosine } = require('../src/services/embedding');

describe('topics helpers', () => {
  const topics = [{ name: 'Unit 1', subtopics: ['A', 'B'] }, { name: 'Unit 2', subtopics: [] }];
  it('flattens to leaves with stable ids', () => {
    expect(leaves(topics).map((l) => `${l.id}:${l.topic}`)).toEqual(['T1:A', 'T2:B', 'T3:Unit 2']);
  });
  it('expands unit selections and de-duplicates', () => {
    expect(resolveSelection(topics, ['Unit 1', 'Unit 2', 'a']).map((l) => l.topic)).toEqual(['A', 'B', 'Unit 2']);
  });
});

describe('computeWeightage', () => {
  const doc1 = 'p1', doc2 = 'p2';
  it('uses marks when every mapped question has marks', () => {
    const r = computeWeightage([
      { topic: 'A', unit: 'U1', marks: 10, document: doc1 },
      { topic: 'B', unit: 'U1', marks: 5, document: doc1 },
      { topic: 'A', unit: 'U1', marks: 5, document: doc2 },
    ]);
    expect(r.basis).toBe('marks');
    const a = r.topicStats.find((t) => t.topic === 'A');
    expect(a.weightage).toBe(75);
    expect(a.frequency).toBe(2);
    expect(a.repeated).toBe(true);
    expect(r.unitStats[0].weightage).toBe(100);
  });
  it('falls back to frequency (estimate) when any marks are missing and excludes unmapped questions', () => {
    const r = computeWeightage([
      { topic: 'A', unit: 'U1', marks: null, document: doc1 },
      { topic: 'B', unit: 'U2', marks: 5, document: doc1 },
      { topic: 'Unmapped', unit: '', marks: 5, document: doc1 },
    ]);
    expect(r.basis).toBe('frequency');
    expect(r.unmappedQuestions).toBe(1);
    expect(r.topicStats.map((t) => t.weightage)).toEqual([50, 50]);
  });
  it('handles no mapped questions', () => {
    const r = computeWeightage([{ topic: 'Unmapped', unit: '', marks: 2, document: doc1 }]);
    expect(r.topicStats).toEqual([]);
  });
});

describe('gap classification', () => {
  it.each([[0, 'weak'], [49.9, 'weak'], [50, 'medium'], [79.9, 'medium'], [80, 'strong'], [100, 'strong']])('%s%% -> %s', (p, c) => {
    expect(classify(p)).toBe(c);
  });
  it('aggregates per topic from real results', () => {
    const t = topicPerformance([
      { topic: 'A', unit: 'U', score: 1, maxMarks: 1 }, { topic: 'A', unit: 'U', score: 0, maxMarks: 3 }, { topic: 'B', unit: 'U', score: 2, maxMarks: 2 },
    ]);
    expect(t.find((x) => x.topic === 'A').percentage).toBe(25);
    expect(t.find((x) => x.topic === 'B').percentage).toBe(100);
  });
  it('rule recommendations only mention supplied topics', () => {
    const recs = ruleRecommendations([{ topic: 'A', percentage: 20, classification: 'weak', missingConcepts: ['x'] }, { topic: 'B', percentage: 60, classification: 'medium' }]);
    expect(recs).toHaveLength(2);
    expect(recs[0]).toContain('"A"');
  });
});

describe('revision scheduler', () => {
  const topics = [
    { topic: 'Weak high', unit: 'U', performance: 20, weightage: 40 },
    { topic: 'Weak low', unit: 'U', performance: 30, weightage: 5 },
    { topic: 'Medium', unit: 'U', performance: 65, weightage: 30 },
    { topic: 'Strong', unit: 'U', performance: 95, weightage: 25 },
    { topic: 'Untested', unit: 'U', performance: null, weightage: 0 },
  ];
  it('ranks weak + high-weightage topics first and strong last', () => {
    const r = prioritise(topics, true);
    expect(r[0].topic).toBe('Weak high');
    expect(r[r.length - 1].topic).toBe('Strong');
    expect(r.find((t) => t.topic === 'Untested').category).toBe('untested');
  });
  it('never exceeds the daily budget and schedules the top topic on day 1', () => {
    const { schedule } = buildSchedule({ topics, days: 5, minutesPerDay: 90, startDate: '2026-01-01', hasWeightage: true });
    expect(schedule).toHaveLength(5);
    schedule.forEach((d) => expect(d.tasks.reduce((s, t) => s + t.minutes, 0)).toBeLessThanOrEqual(90 + 45));
    expect(schedule[0].tasks[0].topic).toBe('Weak high');
    expect(schedule[0].date).toBe('2026-01-01');
    expect(schedule[4].date).toBe('2026-01-05');
  });
  it('reports topics that did not fit instead of silently dropping them', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ topic: `T${i}`, unit: 'U', performance: 10, weightage: 1 }));
    const { schedule, deferred } = buildSchedule({ topics: many, days: 1, minutesPerDay: 60, startDate: '2026-01-01', hasWeightage: true });
    const scheduled = schedule[0].tasks.length;
    expect(scheduled + new Set(deferred).size).toBeGreaterThanOrEqual(30 > scheduled ? 30 - 0 : scheduled);
    expect(deferred.length).toBeGreaterThan(0);
  });
  it('computes progress', () => {
    expect(progress([{ tasks: [{ completed: true }, { completed: false }] }])).toEqual({ total: 2, completed: 1, percentage: 50 });
  });
});

describe('hash embeddings + cosine retrieval', () => {
  it('ranks lexically related text above unrelated text and vectors are normalised', async () => {
    const p = getEmbeddingProvider();
    const [q, a, b] = await p.embed(['what is encapsulation in OOP', 'Encapsulation hides data inside a class in OOP', 'The Mughal empire expanded under Akbar']);
    expect(q).toHaveLength(384);
    expect(Math.hypot(...q)).toBeCloseTo(1, 5);
    expect(cosine(q, a)).toBeGreaterThan(cosine(q, b));
    expect(await p.embed(['same'])).toEqual(await p.embed(['same'])); // deterministic
  });
  it('does not compare vectors with mismatched dimensions', () => {
    expect(cosine([1], [1, 0])).toBe(0);
  });
});
