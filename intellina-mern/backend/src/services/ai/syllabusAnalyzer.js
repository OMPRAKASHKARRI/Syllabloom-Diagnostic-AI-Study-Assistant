const { z } = require('zod');
const AppError = require('../../utils/AppError');
const { splitForLLM, norm } = require('../../utils/text');
const { generateJSON } = require('./jsonGenerator');

const schema = z.object({
  subject: z.string().optional(),
  topics: z.array(z.object({ name: z.string(), subtopics: z.array(z.string()).default([]) })),
});

const SYSTEM = `You analyse university/school syllabi and produce a structured topic map.
Rules:
- Identify the units/modules/chapters in the syllabus text, in their original order.
- For each unit list its topics/subtopics exactly as they appear (light normalisation of punctuation only).
- Use ONLY information present in the text. Never invent units or topics; never use outside knowledge about the subject.
- Preserve the original unit titles and wording (keep "Unit 1:" style prefixes if present).
- Ignore non-academic text (grading policy, textbook lists, lab rules) unless it lists teachable topics.
- Return JSON: {"subject": "<course title if stated, else empty string>", "topics": [{"name": "<unit title>", "subtopics": ["<topic>", ...]}]}
- If the text contains no identifiable academic topics, return {"subject": "", "topics": []}.`;

function normalise(parsed) {
  const units = [];
  for (const t of parsed.topics) {
    const name = t.name.trim();
    if (!name) continue;
    const subs = [...new Set(t.subtopics.map((s) => s.trim()).filter(Boolean))];
    const existing = units.find((u) => norm(u.name) === norm(name));
    if (existing) existing.subtopics = [...new Set([...existing.subtopics, ...subs])];
    else units.push({ name, subtopics: subs });
  }
  return units;
}

/** Returns { subject, topics: [{name, subtopics[]}] } or throws. Long syllabi are processed in segments and merged. */
async function analyseSyllabus(text, fallbackSubject) {
  const segments = splitForLLM(text, 12000);
  let subject = '';
  const merged = [];
  for (let i = 0; i < segments.length; i++) {
    const parsed = await generateJSON({
      label: 'topic-map',
      system: SYSTEM,
      user: `Syllabus text${segments.length > 1 ? ` (part ${i + 1} of ${segments.length})` : ''}:\n"""\n${segments[i]}\n"""`,
      schema,
      maxTokens: 4096,
    });
    subject = subject || (parsed.subject || '').trim();
    for (const unit of normalise(parsed)) {
      const existing = merged.find((u) => norm(u.name) === norm(unit.name));
      if (existing) existing.subtopics = [...new Set([...existing.subtopics, ...unit.subtopics])];
      else merged.push(unit);
    }
  }
  if (!merged.length) {
    throw new AppError(422, 'No topics could be identified in this document. Check that it is a syllabus with readable text.');
  }
  return { subject: subject || fallbackSubject, topics: merged };
}

module.exports = { analyseSyllabus, normalise };
