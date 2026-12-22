const Document = require('../models/Document');
const TopicMap = require('../models/TopicMap');
const PastPaperAnalysis = require('../models/PastPaperAnalysis');
const AppError = require('../utils/AppError');
const { extractQuestions } = require('./ai/questionExtractor');
const { computeWeightage } = require('./analytics/weightage');
const env = require('../config/env');

async function analyse(userId, topicMapId, documentIds) {
  const topicMap = await TopicMap.findOne({ _id: topicMapId, user: userId });
  if (!topicMap) throw new AppError(404, 'Subject (topic map) not found');

  const samplePaper = env.DEMO_WORKSPACE_ENABLED && topicMap.demoKey === 'dbms' ? await Document.findOne({
    isDemo: true, demoKey: 'dbms-past-paper', category: 'past_paper', status: 'ready',
  }).select('_id') : null;
  const filter = {
    category: 'past_paper',
    status: 'ready',
    $or: [
      { user: userId, ...(documentIds?.length ? { _id: { $in: documentIds } } : {
        $or: [{ topicMap: topicMap._id }, { topicMap: { $exists: false } }, { topicMap: null }],
      }) },
      ...(samplePaper && (!documentIds?.length || documentIds.some((id) => String(id) === String(samplePaper._id)))
        ? [{ _id: samplePaper._id, isDemo: true }]
        : []),
    ],
  };
  const papers = await Document.find(filter).select('+text originalName');
  if (!papers.length) throw new AppError(400, 'Upload at least one past paper (and wait for it to finish processing) before running the analysis.');

  const questions = [];
  for (const p of papers) {
    const qs = await extractQuestions(p.text, topicMap.topics); // sequential: respects Groq rate limits
    qs.forEach((q) => questions.push({ ...q, document: p._id }));
  }
  if (!questions.length) throw new AppError(422, 'No questions could be extracted from the selected past papers.');

  const w = computeWeightage(questions);
  return PastPaperAnalysis.findOneAndUpdate(
    { user: userId, topicMap: topicMap._id },
    {
      documents: papers.map((p) => p._id), paperCount: papers.length, questions,
      unmappedQuestions: w.unmappedQuestions, basis: w.basis, topicStats: w.topicStats, unitStats: w.unitStats,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}
module.exports = { analyse };
