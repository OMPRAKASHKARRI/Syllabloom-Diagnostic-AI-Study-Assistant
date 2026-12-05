const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const GapReport = require('../models/GapReport');
const TopicMap = require('../models/TopicMap');
const PastPaperAnalysis = require('../models/PastPaperAnalysis');
const AppError = require('../utils/AppError');
const { resolveSelection } = require('./analytics/topics');
const { retrieve } = require('./rag/retriever');
const { generateQuizQuestions } = require('./ai/quizGenerator');
const { evaluateShortAnswer } = require('./ai/answerEvaluator');
const { aiRecommendations } = require('./ai/recommendations');
const { classify, topicPerformance, ruleRecommendations, round1 } = require('./analytics/gap');
const logger = require('../utils/logger');

/** Hides answers/explanations until the quiz has been submitted. */
function toClientQuiz(quiz) {
  const q = quiz.toObject ? quiz.toObject() : quiz;
  return {
    ...q,
    questions: q.questions.map(({ correctIndex, modelAnswer, keyPoints, explanation, ...rest }) => rest),
  };
}

async function generateQuiz(userId, { topicMapId, topics, difficulty, numQuestions, questionType }) {
  const topicMap = await TopicMap.findOne({ _id: topicMapId, user: userId });
  if (!topicMap) throw new AppError(404, 'Subject not found');
  const leavesSel = resolveSelection(topicMap.topics, topics);
  if (!leavesSel.length) throw new AppError(400, 'None of the selected topics exist in this subject');

  // Study-material context: top chunks per topic (max 6 topics queried to bound latency).
  let context = '';
  const seen = new Set();
  const parts = [];
  for (const l of leavesSel.slice(0, 6)) {
    const { results } = await retrieve({ userId, query: `${l.unit} ${l.topic}`, topK: 2, topicMapId: topicMap._id });
    for (const r of results) {
      const key = `${r.documentId}:${r.chunkIndex}`;
      if (seen.has(key)) continue;
      seen.add(key);
      parts.push(`(${l.topic}) ${r.text}`);
    }
  }
  context = parts.join('\n---\n').slice(0, 9000);

  const analysis = await PastPaperAnalysis.findOne({ user: userId, topicMap: topicMap._id }).lean();
  const names = new Set(leavesSel.map((l) => l.topic));
  const pastQuestions = (analysis?.questions || []).filter((q) => names.has(q.topic)).slice(0, 6).map((q) => q.text.slice(0, 200));

  const { questions, warnings } = await generateQuizQuestions({
    subject: topicMap.subject, leavesSel, difficulty, numQuestions, questionType, context, pastQuestions,
  });
  if (!questions.length) throw new AppError(502, 'The AI did not produce any usable questions. Please try again.');

  return Quiz.create({
    user: userId, topicMap: topicMap._id, subject: topicMap.subject, difficulty,
    title: `${topicMap.subject} – ${difficulty} quiz`, topics: [...names], questions, warnings,
  });
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx], idx); }
  }));
  return out;
}

/** Evaluates a submission, stores the attempt and the gap report. Atomic: if any AI evaluation fails nothing is saved. */
async function submitQuiz(userId, quizId, answers) {
  const quiz = await Quiz.findOne({ _id: quizId, user: userId });
  if (!quiz) throw new AppError(404, 'Quiz not found');
  if (await QuizAttempt.exists({ user: userId, quiz: quiz._id })) throw new AppError(409, 'This quiz has already been submitted. Generate a new quiz to practise again.');

  const byId = new Map(answers.map((a) => [a.questionId, a]));
  const results = await mapLimit(quiz.questions, 3, async (q) => {
    const a = byId.get(String(q._id)) || {};
    const base = { questionId: q._id, type: q.type, topic: q.topic, unit: q.unit, question: q.question, explanation: q.explanation, maxMarks: q.marks };
    if (q.type === 'mcq') {
      const chosen = Number.isInteger(a.selectedIndex) ? a.selectedIndex : null;
      const isCorrect = chosen === q.correctIndex;
      return {
        ...base, userAnswer: chosen === null ? '' : q.options[chosen] || '', correctAnswer: q.options[q.correctIndex],
        score: isCorrect ? q.marks : 0, isCorrect,
        feedback: chosen === null ? 'No answer given.' : isCorrect ? 'Correct.' : `Incorrect. The correct answer is: ${q.options[q.correctIndex]}.`,
        strengths: [], missingConcepts: [], suggestedImprovements: [],
      };
    }
    const text = (a.text || '').trim();
    if (!text) {
      return { ...base, userAnswer: '', correctAnswer: q.modelAnswer, score: 0, isCorrect: false, feedback: 'No answer given.', strengths: [], missingConcepts: q.keyPoints || [], suggestedImprovements: [] };
    }
    const ev = await evaluateShortAnswer({ question: q.question, modelAnswer: q.modelAnswer, keyPoints: q.keyPoints, maxMarks: q.marks, studentAnswer: text });
    return { ...base, userAnswer: text, correctAnswer: q.modelAnswer, isCorrect: ev.score >= q.marks * 0.8, ...ev };
  });

  const totalScore = results.reduce((s, r) => s + r.score, 0);
  const maxScore = results.reduce((s, r) => s + r.maxMarks, 0);
  const attempt = await QuizAttempt.create({
    user: userId, quiz: quiz._id, topicMap: quiz.topicMap, subject: quiz.subject, results, totalScore, maxScore,
    percentage: maxScore ? round1((totalScore / maxScore) * 100) : 0,
    topicPerformance: topicPerformance(results),
  });
  const gapReport = await buildGapReport(attempt);
  return { attempt, gapReport };
}

async function buildGapReport(attempt) {
  const topics = attempt.topicPerformance.map((t) => ({
    topic: t.topic, unit: t.unit, percentage: t.percentage, score: t.score, maxMarks: t.maxMarks,
    classification: classify(t.percentage),
    missingConcepts: [...new Set(attempt.results.filter((r) => r.topic === t.topic).flatMap((r) => r.missingConcepts || []))].slice(0, 6),
  })).sort((a, b) => a.percentage - b.percentage);

  let recommendations;
  let recommendationSource = 'ai';
  try {
    recommendations = await aiRecommendations(topics);
  } catch (e) {
    logger.warn('AI recommendations failed, using data-driven rules:', e.message);
    recommendations = ruleRecommendations(topics);
    recommendationSource = 'rules';
  }
  return GapReport.create({
    user: attempt.user, attempt: attempt._id, topicMap: attempt.topicMap, subject: attempt.subject,
    overallPercentage: attempt.percentage, topics, recommendations, recommendationSource,
  });
}

module.exports = { generateQuiz, submitQuiz, toClientQuiz, buildGapReport };
