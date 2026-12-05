const TopicMap = require('../models/TopicMap');
const Document = require('../models/Document');
const PastPaperAnalysis = require('../models/PastPaperAnalysis');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { generateForDocument } = require('../services/topicMapService');

exports.list = asyncHandler(async (req, res) => {
  const topicMaps = await TopicMap.find({ user: req.user._id }).sort({ createdAt: -1 }).populate('document', 'originalName');
  res.json({ success: true, topicMaps });
});
exports.get = asyncHandler(async (req, res) => {
  const topicMap = await TopicMap.findOne({ _id: req.params.id, user: req.user._id }).populate('document', 'originalName');
  if (!topicMap) throw new AppError(404, 'Topic map not found');
  res.json({ success: true, topicMap });
});
exports.generate = asyncHandler(async (req, res) => {
  const topicMap = await generateForDocument(req.user._id, req.body.documentId);
  res.status(201).json({ success: true, topicMap });
});
exports.remove = asyncHandler(async (req, res) => {
  const tm = await TopicMap.findOne({ _id: req.params.id, user: req.user._id });
  if (!tm) throw new AppError(404, 'Topic map not found');
  await PastPaperAnalysis.deleteMany({ user: req.user._id, topicMap: tm._id });
  await Document.updateOne({ _id: tm.document, user: req.user._id }, { analysisStatus: 'none', analysisError: undefined });
  await tm.deleteOne();
  res.json({ success: true, message: 'Topic map deleted' });
});
