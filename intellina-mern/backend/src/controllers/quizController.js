const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const GapReport = require('../models/GapReport');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const svc = require('../services/quizService');

exports.generate = asyncHandler(async (req, res) => {
  const quiz = await svc.generateQuiz(req.user._id, req.body);
  res.status(201).json({ success: true, quiz: svc.toClientQuiz(quiz) });
});
exports.list = asyncHandler(async (req, res) => {
  const quizzes = await Quiz.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100).select('-questions.options -questions.correctIndex -questions.modelAnswer -questions.keyPoints -questions.explanation');
  const attempts = await QuizAttempt.find({ user: req.user._id }).select('quiz _id percentage');
  const byQuiz = new Map(attempts.map((a) => [String(a.quiz), a]));
  res.json({
    success: true,
    quizzes: quizzes.map((q) => ({ _id: q._id, title: q.title, subject: q.subject, difficulty: q.difficulty, topics: q.topics, questionCount: q.questions.length, createdAt: q.createdAt, attemptId: byQuiz.get(String(q._id))?._id, percentage: byQuiz.get(String(q._id))?.percentage })),
  });
});
exports.get = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findOne({ _id: req.params.id, user: req.user._id });
  if (!quiz) throw new AppError(404, 'Quiz not found');
  const attempt = await QuizAttempt.findOne({ user: req.user._id, quiz: quiz._id }).select('_id');
  res.json({ success: true, quiz: svc.toClientQuiz(quiz), attemptId: attempt?._id || null });
});
exports.submit = asyncHandler(async (req, res) => {
  const { attempt, gapReport } = await svc.submitQuiz(req.user._id, req.params.id, req.body.answers);
  res.status(201).json({ success: true, attempt, gapReportId: gapReport._id });
});
exports.listAttempts = asyncHandler(async (req, res) => {
  const attempts = await QuizAttempt.find({ user: req.user._id }).sort({ createdAt: -1 }).select('quiz subject percentage totalScore maxScore createdAt topicPerformance');
  res.json({ success: true, attempts });
});
exports.getAttempt = asyncHandler(async (req, res) => {
  const attempt = await QuizAttempt.findOne({ _id: req.params.id, user: req.user._id });
  if (!attempt) throw new AppError(404, 'Attempt not found');
  const gap = await GapReport.findOne({ attempt: attempt._id, user: req.user._id }).select('_id');
  res.json({ success: true, attempt, gapReportId: gap?._id || null });
});
