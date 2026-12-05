const QuizAttempt = require('../../models/QuizAttempt');
const { classify, round1 } = require('./gap');

/** Cumulative per-topic performance across all of a user's attempts (optionally for one subject). */
async function cumulativeTopicPerformance(userId, topicMapId) {
  const filter = { user: userId };
  if (topicMapId) filter.topicMap = topicMapId;
  const attempts = await QuizAttempt.find(filter).sort({ createdAt: 1 }).lean();
  const map = new Map();
  for (const a of attempts) {
    for (const t of a.topicPerformance) {
      const key = `${t.unit}||${t.topic}`;
      const g = map.get(key) || { topic: t.topic, unit: t.unit, score: 0, maxMarks: 0, attempts: 0, missing: new Set() };
      g.score += t.score; g.maxMarks += t.maxMarks; g.attempts += 1;
      map.set(key, g);
    }
    for (const r of a.results) {
      const g = map.get(`${r.unit}||${r.topic}`);
      if (g) (r.missingConcepts || []).forEach((c) => g.missing.add(c));
    }
  }
  const topics = [...map.values()].map((g) => {
    const percentage = g.maxMarks ? round1((g.score / g.maxMarks) * 100) : 0;
    return { topic: g.topic, unit: g.unit, score: g.score, maxMarks: g.maxMarks, attempts: g.attempts, percentage, classification: classify(percentage), missingConcepts: [...g.missing].slice(0, 6) };
  }).sort((a, b) => a.percentage - b.percentage);
  const totalScore = attempts.reduce((s, a) => s + a.totalScore, 0);
  const maxScore = attempts.reduce((s, a) => s + a.maxScore, 0);
  return { topics, attemptCount: attempts.length, overallPercentage: maxScore ? round1((totalScore / maxScore) * 100) : null };
}

module.exports = { cumulativeTopicPerformance };
