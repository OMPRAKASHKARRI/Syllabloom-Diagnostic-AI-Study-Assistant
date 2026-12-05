const { z } = require('zod');
const { generateJSON } = require('./jsonGenerator');

const schema = z.object({ recommendations: z.array(z.string().min(5)).min(1).max(10) });

const SYSTEM = `You are a study coach. Given a student's quiz performance per topic (with concepts they missed), write 3-8 specific, actionable study recommendations.
Rules: mention only topics provided; base advice on the missing concepts given; prioritise weak topics; do not invent scores.
Return JSON: {"recommendations": ["..."]}`;

async function aiRecommendations(topics) {
  const lines = topics.map((t) => `- ${t.topic} (${t.unit}): ${t.percentage}% [${t.classification}]${t.missingConcepts?.length ? ` missed: ${t.missingConcepts.slice(0, 5).join('; ')}` : ''}`).join('\n');
  const r = await generateJSON({ label: 'recommendations', system: SYSTEM, user: `Topic performance:\n${lines}`, schema, maxTokens: 900, temperature: 0.3, retries: 1 });
  return r.recommendations;
}
module.exports = { aiRecommendations };
