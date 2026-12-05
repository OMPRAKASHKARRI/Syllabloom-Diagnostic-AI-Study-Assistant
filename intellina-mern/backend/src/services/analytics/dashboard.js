const Document = require('../../models/Document');
const QuizAttempt = require('../../models/QuizAttempt');
const RevisionPlan = require('../../models/RevisionPlan');
const PastPaperAnalysis = require('../../models/PastPaperAnalysis');
const TopicMap = require('../../models/TopicMap');
const { cumulativeTopicPerformance } = require('./performance');
const { progress } = require('./scheduler');
const { round1 } = require('./gap');

async function dashboard(userId) {
  const [docs, attempts, perf, plan, analyses, maps] = await Promise.all([
    Document.aggregate([{ $match: { user: userId } }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
    QuizAttempt.find({ user: userId }).sort({ createdAt: -1 }).select('subject percentage totalScore maxScore createdAt').lean(),
    cumulativeTopicPerformance(userId),
    RevisionPlan.findOne({ user: userId }).sort({ createdAt: -1 }).lean(),
    PastPaperAnalysis.find({ user: userId }).sort({ updatedAt: -1 }).populate('topicMap', 'subject').lean(),
    TopicMap.find({ user: userId }).select('topics').lean(),
  ]);
  const count = (c) => docs.find((d) => d._id === c)?.count || 0;
  const totalLeaves = maps.reduce((s, m) => s + m.topics.reduce((n, u) => n + Math.max(1, (u.subtopics || []).length), 0), 0);
  const avg = attempts.length ? round1(attempts.reduce((s, a) => s + a.percentage, 0) / attempts.length) : null;

  return {
    totals: {
      documents: docs.reduce((s, d) => s + d.count, 0),
      syllabi: count('syllabus'), studyMaterials: count('study_material'), pastPapers: count('past_paper'),
      quizzesAttempted: attempts.length, subjects: maps.length,
    },
    averageScore: avg,
    // learning progress = cumulative score across every attempt; coverage = share of syllabus topics quizzed at least once
    overallProgress: perf.overallPercentage,
    topicCoverage: totalLeaves ? round1((perf.topics.length / totalLeaves) * 100) : null,
    strongTopics: perf.topics.filter((t) => t.classification === 'strong').sort((a, b) => b.percentage - a.percentage).slice(0, 8),
    mediumTopics: perf.topics.filter((t) => t.classification === 'medium'),
    weakTopics: perf.topics.filter((t) => t.classification === 'weak').slice(0, 8),
    topicPerformance: perf.topics,
    recentAttempts: attempts.slice(0, 6),
    scoreTrend: [...attempts].reverse().slice(-12).map((a) => ({ date: a.createdAt, percentage: a.percentage })),
    revision: plan ? { id: plan._id, title: plan.title, ...progress(plan.schedule) } : null,
    weightage: analyses.map((a) => ({ subject: a.topicMap?.subject, basis: a.basis, topics: a.unitStats.slice(0, 10) })),
  };
}
module.exports = { dashboard };
