const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { validate, validateObjectId } = require('../middleware/validate');
const { aiLimiter, authLimiter, uploadLimiter } = require('../middleware/rateLimiters');
const uploadMw = require('../middleware/upload');
const s = require('../validators/schemas');
const auth = require('../controllers/authController');
const docs = require('../controllers/documentController');
const topicMaps = require('../controllers/topicMapController');
const past = require('../controllers/pastPaperController');
const tutor = require('../controllers/tutorController');
const quiz = require('../controllers/quizController');
const gap = require('../controllers/gapReportController');
const rev = require('../controllers/revisionController');
const analytics = require('../controllers/analyticsController');
const demo = require('../controllers/demoController');

const r = express.Router();

// auth
r.post('/auth/register', authLimiter, validate(s.register), auth.register);
r.post('/auth/login', authLimiter, validate(s.login), auth.login);
r.get('/auth/me', requireAuth, auth.me);
r.patch('/auth/me', requireAuth, validate(s.updateProfile), auth.updateProfile);
r.post('/auth/logout', requireAuth, auth.logout);

// everything below requires a valid session
r.use(requireAuth);

// Shared demo resources are visible only to authenticated users.
r.get('/demo/resources', demo.list);
r.get('/demo/resources/:key/download', demo.download);
r.post('/demo/activate', demo.activate);

// documents
r.post('/documents', uploadLimiter, uploadMw, validate(s.uploadBody), docs.upload);
r.get('/documents', validate(s.documentsQuery, 'query'), docs.list);
r.get('/documents/:id', validateObjectId('id'), docs.get);
r.post('/documents/:id/reprocess', validateObjectId('id'), docs.reprocess);
r.delete('/documents/:id', validateObjectId('id'), docs.remove);

// topic maps
r.get('/topic-maps', topicMaps.list);
r.post('/topic-maps/generate', aiLimiter, validate(s.generateTopicMap), topicMaps.generate);
r.get('/topic-maps/:id', validateObjectId('id'), topicMaps.get);
r.delete('/topic-maps/:id', validateObjectId('id'), topicMaps.remove);

// past papers
r.post('/past-papers/analyze', aiLimiter, validate(s.analyzePastPapers), past.analyze);
r.get('/past-papers', validate(s.mapQuery, 'query'), past.list);
r.get('/past-papers/:id', validateObjectId('id'), past.get);

// tutor (RAG)
r.post('/tutor/ask', aiLimiter, validate(s.askTutor), tutor.ask);
r.get('/tutor/conversations', tutor.listConversations);
r.get('/tutor/conversations/:id', validateObjectId('id'), tutor.getConversation);
r.delete('/tutor/conversations/:id', validateObjectId('id'), tutor.removeConversation);

// quizzes
r.post('/quizzes/generate', aiLimiter, validate(s.generateQuiz), quiz.generate);
r.get('/quizzes', quiz.list);
r.get('/quizzes/attempts', quiz.listAttempts);
r.get('/quizzes/attempts/:id', validateObjectId('id'), quiz.getAttempt);
r.get('/quizzes/:id', validateObjectId('id'), quiz.get);
r.post('/quizzes/:id/submit', aiLimiter, validateObjectId('id'), validate(s.submitQuiz), quiz.submit);

// gap reports
r.get('/gap-reports', gap.list);
r.get('/gap-reports/cumulative', validate(s.mapQuery, 'query'), gap.cumulative);
r.get('/gap-reports/:id', validateObjectId('id'), gap.get);

// revision plans
r.post('/revision-plans/generate', validate(s.generatePlan), rev.generate);
r.get('/revision-plans', rev.list);
r.get('/revision-plans/:id', validateObjectId('id'), rev.get);
r.patch('/revision-plans/:id/tasks/:taskId', validateObjectId('id', 'taskId'), validate(s.toggleTask), rev.toggleTask);
r.delete('/revision-plans/:id', validateObjectId('id'), rev.remove);

// analytics
r.get('/analytics/dashboard', analytics.dashboard);
r.get('/analytics/topic-performance', validate(s.mapQuery, 'query'), analytics.topicPerformance);
r.get('/analytics/weightage', validate(s.mapQuery, 'query'), analytics.weightage);

module.exports = r;
