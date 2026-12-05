const { z } = require('zod');
const { generateJSON } = require('./jsonGenerator');

const questionSchema = z
  .object({
    type: z.enum(['mcq', 'short']),
    topicIndex: z.coerce.number().int().min(1),
    question: z.string().min(5),
    options: z.array(z.string().min(1)).optional(),
    correctIndex: z.coerce.number().int().min(0).max(3).optional(),
    modelAnswer: z.string().optional(),
    keyPoints: z.array(z.string()).optional(),
    marks: z.coerce.number().min(1).max(10).optional(),
    explanation: z.string().min(1),
  })
  .superRefine((q, ctx) => {
    if (q.type === 'mcq') {
      if (!q.options || q.options.length !== 4) ctx.addIssue({ code: 'custom', message: 'mcq needs exactly 4 options', path: ['options'] });
      else if (new Set(q.options.map((o) => o.trim().toLowerCase())).size !== 4) ctx.addIssue({ code: 'custom', message: 'mcq options must be distinct', path: ['options'] });
      if (q.correctIndex === undefined) ctx.addIssue({ code: 'custom', message: 'mcq needs correctIndex', path: ['correctIndex'] });
    } else if (!q.modelAnswer || q.modelAnswer.length < 5) {
      ctx.addIssue({ code: 'custom', message: 'short question needs modelAnswer', path: ['modelAnswer'] });
    }
  });
const schema = z.object({ questions: z.array(questionSchema).min(1) });

const SYSTEM = `You are an experienced examiner writing diagnostic quiz questions.
Rules:
- Every question must test one of the numbered topics provided; set "topicIndex" to that number.
- When STUDY MATERIAL is provided, base questions on it and do not contradict it. Otherwise base questions on the topic names only and keep them to well-established fundamentals.
- Use PAST PAPER QUESTIONS (if given) only as a style/difficulty reference. Do not copy them.
- Spread questions across the topics as evenly as possible.
- "mcq": exactly 4 distinct options, "correctIndex" 0-3, one unambiguously correct option, plausible distractors. marks = 1.
- "short": "modelAnswer" (concise ideal answer), "keyPoints" (2-5 concepts a good answer must contain), "marks" between 2 and 5.
- Every question needs a short "explanation" of the correct answer.
- Return JSON: {"questions":[{"type":"mcq|short","topicIndex":1,"question":"...","options":["..",".."," ..",".."],"correctIndex":0,"modelAnswer":"..","keyPoints":[".."],"marks":1,"explanation":".."}]}`;

const MIX_RULE = { mcq: 'All questions must be type "mcq".', short: 'All questions must be type "short".', mixed: 'Use roughly 60% "mcq" and 40% "short".' };

/**
 * leavesSel: [{topic, unit}] ; context: string ; pastQuestions: string[]
 * Returns { questions: [...with topic/unit resolved], warnings: [] }
 */
async function generateQuizQuestions({ subject, leavesSel, difficulty, numQuestions, questionType, context, pastQuestions }) {
  const topicLines = leavesSel.map((l, i) => `${i + 1}. ${l.unit}${l.unit === l.topic ? '' : ` > ${l.topic}`}`).join('\n');
  const user = [
    `Subject: ${subject}`,
    `Difficulty: ${difficulty === 'mixed' ? 'a mix of easy, medium and hard' : difficulty}`,
    `Number of questions: exactly ${numQuestions}`,
    MIX_RULE[questionType],
    `Topics:\n${topicLines}`,
    context ? `STUDY MATERIAL:\n"""\n${context}\n"""` : 'STUDY MATERIAL: (none uploaded)',
    pastQuestions.length ? `PAST PAPER QUESTIONS (style reference only):\n${pastQuestions.map((q) => `- ${q}`).join('\n')}` : '',
  ].filter(Boolean).join('\n\n');

  const parsed = await generateJSON({ label: 'quiz', system: SYSTEM, user, schema, maxTokens: 6000, temperature: 0.4 });

  const warnings = [];
  const questions = [];
  for (const q of parsed.questions) {
    const leaf = leavesSel[q.topicIndex - 1];
    if (!leaf) continue; // model referenced a topic that was not offered – discard rather than guess
    if (questionType !== 'mixed' && q.type !== questionType) continue;
    questions.push({
      type: q.type, topic: leaf.topic, unit: leaf.unit, question: q.question.trim(),
      options: q.type === 'mcq' ? q.options.map((o) => o.trim()) : [],
      correctIndex: q.type === 'mcq' ? q.correctIndex : undefined,
      modelAnswer: q.type === 'short' ? q.modelAnswer : undefined,
      keyPoints: q.type === 'short' ? q.keyPoints || [] : [],
      explanation: q.explanation, marks: q.type === 'mcq' ? 1 : Math.round(q.marks || 3),
    });
  }
  const final = questions.slice(0, numQuestions);
  if (final.length < numQuestions) warnings.push(`Requested ${numQuestions} questions but only ${final.length} valid questions were generated.`);
  return { questions: final, warnings };
}

module.exports = { generateQuizQuestions };
