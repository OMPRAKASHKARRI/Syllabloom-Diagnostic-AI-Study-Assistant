const PastPaperAnalysis = require('../models/PastPaperAnalysis');
const asyncHandler = require('../utils/asyncHandler');
const { dashboard } = require('../services/analytics/dashboard');
const { cumulativeTopicPerformance } = require('../services/analytics/performance');

exports.dashboard = asyncHandler(async (req, res) => res.json({ success: true, ...(await dashboard(req.user._id)) }));
exports.topicPerformance = asyncHandler(async (req, res) => res.json({ success: true, ...(await cumulativeTopicPerformance(req.user._id, req.query.topicMapId)) }));
exports.weightage = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.topicMapId) filter.topicMap = req.query.topicMapId;
  const analyses = await PastPaperAnalysis.find(filter).populate('topicMap', 'subject').select('basis topicStats unitStats paperCount topicMap');
  res.json({ success: true, analyses });
});
