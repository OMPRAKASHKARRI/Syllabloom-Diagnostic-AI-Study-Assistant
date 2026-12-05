const WEAK_BELOW = 50;
const STRONG_FROM = 80;

/** weak < 50 ; medium 50–79.99 ; strong >= 80 */
function classify(pct) {
  if (pct < WEAK_BELOW) return 'weak';
  if (pct >= STRONG_FROM) return 'strong';
  return 'medium';
}
const round1 = (n) => Math.round(n * 10) / 10;

/** Aggregates results [{ topic, unit, score, maxMarks }] into per-topic performance. */
function topicPerformance(results) {
  const map = new Map();
  for (const r of results) {
    const key = `${r.unit}||${r.topic}`;
    const g = map.get(key) || { topic: r.topic, unit: r.unit, score: 0, maxMarks: 0 };
    g.score += r.score || 0;
    g.maxMarks += r.maxMarks || 0;
    map.set(key, g);
  }
  return [...map.values()].map((g) => ({ ...g, percentage: g.maxMarks ? round1((g.score / g.maxMarks) * 100) : 0 }));
}

/** Deterministic recommendations derived strictly from the data (used when the AI step fails). */
function ruleRecommendations(topics) {
  const recs = [];
  const weak = topics.filter((t) => t.classification === 'weak').sort((a, b) => a.percentage - b.percentage);
  const medium = topics.filter((t) => t.classification === 'medium');
  weak.forEach((t) => recs.push(`Re-study "${t.topic}" from the beginning (scored ${t.percentage}%)${t.missingConcepts?.length ? `, focusing on: ${t.missingConcepts.slice(0, 3).join(', ')}` : ''}.`));
  medium.forEach((t) => recs.push(`Practise more questions on "${t.topic}" (scored ${t.percentage}%) to move it into the strong range.`));
  if (!weak.length && !medium.length) recs.push('All tested topics are strong. Try a harder quiz or add more topics.');
  return recs;
}

module.exports = { classify, topicPerformance, ruleRecommendations, WEAK_BELOW, STRONG_FROM, round1 };
