const TutorConversation = require('../models/TutorConversation');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { ask } = require('../services/rag/tutorService');

exports.ask = asyncHandler(async (req, res) => {
  const result = await ask({ userId: req.user._id, ...req.body });
  res.json({ success: true, ...result });
});
exports.listConversations = asyncHandler(async (req, res) => {
  const conversations = await TutorConversation.find({ user: req.user._id }).sort({ updatedAt: -1 }).limit(50).select('title topicMap updatedAt');
  res.json({ success: true, conversations });
});
exports.getConversation = asyncHandler(async (req, res) => {
  const conversation = await TutorConversation.findOne({ _id: req.params.id, user: req.user._id });
  if (!conversation) throw new AppError(404, 'Conversation not found');
  res.json({ success: true, conversation });
});
exports.removeConversation = asyncHandler(async (req, res) => {
  const r = await TutorConversation.deleteOne({ _id: req.params.id, user: req.user._id });
  if (!r.deletedCount) throw new AppError(404, 'Conversation not found');
  res.json({ success: true, message: 'Conversation deleted' });
});
