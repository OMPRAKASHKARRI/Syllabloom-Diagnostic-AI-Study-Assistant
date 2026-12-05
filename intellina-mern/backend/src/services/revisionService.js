const RevisionPlan = require('../models/RevisionPlan');
const TopicMap = require('../models/TopicMap');
const PastPaperAnalysis = require('../models/PastPaperAnalysis');
const AppError = require('../utils/AppError');
const { leaves } = require('./analytics/topics');
const { cumulativeTopicPerformance } = require('./analytics/performance');
const { buildSchedule } = require('./analytics/scheduler');

async function generatePlan(userId, { topicMapId, days, hoursPerDay }) {
  const topicMap = await TopicMap.findOne({ _id: topicMapId, user: userId });
  if (!topicMap) throw new AppError(404, 'Subject not found');
  const perf = await cumulativeTopicPerformance(userId, topicMap._id);
  const analysis = await PastPaperAnalysis.findOne({ user: userId, topicMap: topicMap._id }).lean();

  const perfByKey = new Map(perf.topics.map((t) => [`${t.unit}||${t.topic}`, t]));
  const weightByKey = new Map((analysis?.topicStats || []).map((t) => [`${t.unit}||${t.topic}`, t.weightage]));
  const topics = leaves(topicMap.topics).map((l) => {
    const p = perfByKey.get(`${l.unit}||${l.topic}`);
    return { topic: l.topic, unit: l.unit, performance: p ? p.percentage : null, weightage: weightByKey.get(`${l.unit}||${l.topic}`) || 0, focusConcepts: p ? p.missingConcepts.slice(0, 3) : [] };
  });

  const minutesPerDay = Math.round(hoursPerDay * 60);
  const startDate = new Date().toISOString().slice(0, 10);
  const { schedule, deferred } = buildSchedule({ topics, days, minutesPerDay, startDate, hasWeightage: Boolean(analysis) });
  if (!schedule.some((d) => d.tasks.length)) throw new AppError(400, 'Not enough time budget to schedule any topics. Increase days or hours per day.');

  return RevisionPlan.create({
    user: userId, topicMap: topicMap._id, subject: topicMap.subject, title: `${topicMap.subject} – ${days}-day revision plan`,
    startDate, days, minutesPerDay, basedOn: { quizAttempts: perf.attemptCount, hasPastPaperWeightage: Boolean(analysis) },
    schedule, deferredTopics: deferred,
  });
}

module.exports = { generatePlan };
