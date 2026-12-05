const UNMAPPED = 'Unmapped';
const round1 = (n) => Math.round(n * 10) / 10;

function group(questions, keyFn, labelFn, weightFn) {
  const map = new Map();
  for (const q of questions) {
    const key = keyFn(q);
    if (!map.has(key)) map.set(key, { ...labelFn(q), questionCount: 0, totalMarks: 0, papers: new Set(), weight: 0 });
    const g = map.get(key);
    g.questionCount += 1;
    g.totalMarks += q.marks || 0;
    g.weight += weightFn(q);
    g.papers.add(String(q.document));
  }
  return map;
}

/**
 * Pure function. questions: [{ topic, unit, marks|null, document }]
 * - basis 'marks' only when EVERY mapped question has marks; otherwise 'frequency' (an estimate from question counts).
 * - frequency = number of distinct papers a topic appears in; repeated = appears in 2+ papers.
 */
function computeWeightage(questions) {
  const mapped = questions.filter((q) => q.topic !== UNMAPPED);
  const unmappedQuestions = questions.length - mapped.length;
  const basis = mapped.length > 0 && mapped.every((q) => Number.isFinite(q.marks) && q.marks > 0) ? 'marks' : 'frequency';
  const weightFn = (q) => (basis === 'marks' ? q.marks : 1);
  const total = mapped.reduce((s, q) => s + weightFn(q), 0);

  const finish = (map) =>
    [...map.values()]
      .map((g) => ({
        topic: g.topic, unit: g.unit, questionCount: g.questionCount, totalMarks: g.totalMarks,
        frequency: g.papers.size, repeated: g.papers.size >= 2,
        weightage: total ? round1((g.weight / total) * 100) : 0,
        relatedUnits: g.unit ? [g.unit] : [],
      }))
      .sort((a, b) => b.weightage - a.weightage || b.questionCount - a.questionCount);

  const topicStats = finish(group(mapped, (q) => `${q.unit}||${q.topic}`, (q) => ({ topic: q.topic, unit: q.unit }), weightFn));
  const unitStats = finish(group(mapped, (q) => q.unit, (q) => ({ topic: q.unit, unit: q.unit }), weightFn));
  return { basis, topicStats, unitStats, unmappedQuestions, mappedQuestions: mapped.length };
}

module.exports = { computeWeightage, UNMAPPED };
