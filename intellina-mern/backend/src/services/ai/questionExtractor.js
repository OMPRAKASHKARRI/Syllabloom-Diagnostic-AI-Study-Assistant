const { z } = require('zod');
const { splitForLLM, norm } = require('../../utils/text');
const { generateJSON } = require('./jsonGenerator');
const { leaves } = require('../analytics/topics');

const schema = z.object({
  questions: z.array(
    z.object({
      text: z.string(),
      marks: z.union([z.number(), z.string(), z.null()]).optional(),
      topicId: z.string(),
    })
  ),
});

const SYSTEM = `You extract exam questions from a past examination paper and map each to a syllabus topic.
Rules:
- Extract only real questions/sub-questions that students must answer. Skip instructions, headers, section titles, and "answer any N" notes.
- Keep each question's text close to the original; shorten to at most 300 characters if longer.
- "marks": the marks stated for that question in the paper as a number, or null when the paper does not state them. NEVER guess marks.
- "topicId": the id (e.g. "T4") of the single best-matching syllabus topic from the provided list, or "NONE" if no topic fits.
- Return JSON: {"questions": [{"text": "...", "marks": 5, "topicId": "T3"}]}
- If the text contains no questions, return {"questions": []}.`;

const toMarks = (m) => {
  const n = typeof m === 'string' ? parseFloat(m) : m;
  return Number.isFinite(n) && n > 0 && n <= 100 ? n : null;
};

/** Returns [{ text, marks|null, topic, unit }] – topic 'Unmapped' when the model found no match. */
async function extractQuestions(text, topics) {
  const list = leaves(topics);
  const byId = new Map(list.map((l) => [l.id, l]));
  const topicList = list.map((l) => `${l.id}: ${l.unit}${l.unit === l.topic ? '' : ` > ${l.topic}`}`).join('\n');
  const segments = splitForLLM(text, 9000);
  const out = [];
  const seen = new Set();
  for (let i = 0; i < segments.length; i++) {
    const parsed = await generateJSON({
      label: 'past-paper question extraction',
      system: SYSTEM,
      user: `Syllabus topics:\n${topicList}\n\nPast paper text${segments.length > 1 ? ` (part ${i + 1} of ${segments.length})` : ''}:\n"""\n${segments[i]}\n"""`,
      schema,
      maxTokens: 4096,
    });
    for (const q of parsed.questions) {
      const t = q.text.trim();
      const key = norm(t);
      if (t.length < 8 || seen.has(key)) continue;
      seen.add(key);
      const leaf = byId.get(String(q.topicId).trim().toUpperCase());
      out.push({ text: t.slice(0, 400), marks: toMarks(q.marks), topic: leaf ? leaf.topic : 'Unmapped', unit: leaf ? leaf.unit : '' });
    }
  }
  return out;
}

module.exports = { extractQuestions };
