const PastPaperAnalysis = require('../models/PastPaperAnalysis');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { analyse } = require('../services/pastPaperService');

exports.analyze = asyncHandler(async (req, res) => {
  const analysis = await analyse(req.user._id, req.body.topicMapId, req.body.documentIds);
  res.status(201).json({ success: true, analysis });
});
exports.list = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.topicMapId) filter.topicMap = req.query.topicMapId;
  const analyses = await PastPaperAnalysis.find(filter).sort({ updatedAt: -1 }).populate('topicMap', 'subject').populate('documents', 'originalName');
  res.json({ success: true, analyses });
});
exports.get = asyncHandler(async (req, res) => {
  const analysis = await PastPaperAnalysis.findOne({ _id: req.params.id, user: req.user._id }).populate('topicMap', 'subject').populate('documents', 'originalName');
  if (!analysis) throw new AppError(404, 'Analysis not found');
  res.json({ success: true, analysis });
});
