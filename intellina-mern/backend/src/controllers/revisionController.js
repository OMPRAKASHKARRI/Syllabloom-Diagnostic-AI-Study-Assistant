const RevisionPlan = require('../models/RevisionPlan');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { generatePlan } = require('../services/revisionService');
const { progress } = require('../services/analytics/scheduler');

const withProgress = (p) => ({ ...p.toObject(), progress: progress(p.schedule) });

exports.generate = asyncHandler(async (req, res) => {
  const plan = await generatePlan(req.user._id, req.body);
  res.status(201).json({ success: true, plan: withProgress(plan) });
});
exports.list = asyncHandler(async (req, res) => {
  const plans = await RevisionPlan.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, plans: plans.map((p) => ({ _id: p._id, title: p.title, subject: p.subject, startDate: p.startDate, days: p.days, createdAt: p.createdAt, progress: progress(p.schedule) })) });
});
exports.get = asyncHandler(async (req, res) => {
  const plan = await RevisionPlan.findOne({ _id: req.params.id, user: req.user._id });
  if (!plan) throw new AppError(404, 'Revision plan not found');
  res.json({ success: true, plan: withProgress(plan) });
});
exports.toggleTask = asyncHandler(async (req, res) => {
  const plan = await RevisionPlan.findOne({ _id: req.params.id, user: req.user._id });
  if (!plan) throw new AppError(404, 'Revision plan not found');
  const task = plan.schedule.flatMap((d) => d.tasks).find((t) => String(t._id) === req.params.taskId);
  if (!task) throw new AppError(404, 'Task not found');
  task.completed = req.body.completed;
  task.completedAt = req.body.completed ? new Date() : undefined;
  await plan.save();
  res.json({ success: true, plan: withProgress(plan) });
});
exports.remove = asyncHandler(async (req, res) => {
  const r = await RevisionPlan.deleteOne({ _id: req.params.id, user: req.user._id });
  if (!r.deletedCount) throw new AppError(404, 'Revision plan not found');
  res.json({ success: true, message: 'Plan deleted' });
});
