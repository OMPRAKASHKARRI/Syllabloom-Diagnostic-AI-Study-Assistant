const GapReport = require('../models/GapReport');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { cumulativeTopicPerformance } = require('../services/analytics/performance');

exports.list = asyncHandler(async (req, res) => {
  const reports = await GapReport.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).select('subject overallPercentage attempt createdAt topics.classification');
  res.json({ success: true, reports });
});
exports.cumulative = asyncHandler(async (req, res) => {
  const data = await cumulativeTopicPerformance(req.user._id, req.query.topicMapId);
  res.json({ success: true, ...data });
});
exports.get = asyncHandler(async (req, res) => {
  const report = await GapReport.findOne({ _id: req.params.id, user: req.user._id });
  if (!report) throw new AppError(404, 'Gap report not found');
  res.json({ success: true, report });
});
