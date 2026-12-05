const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'must be a valid id');

const register = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, 'must be at least 8 characters').max(128),
});
const login = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
});
const updateProfile = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    currentPassword: z.string().optional(),
    newPassword: z.string().min(8).max(128).optional(),
  })
  .refine((v) => !v.newPassword || v.currentPassword, { message: 'currentPassword is required to set a new password', path: ['currentPassword'] });

const uploadBody = z.object({
  category: z.enum(['syllabus', 'study_material', 'past_paper']),
  topicMapId: objectId.optional().or(z.literal('').transform(() => undefined)),
});
const documentsQuery = z.object({
  category: z.enum(['syllabus', 'study_material', 'past_paper']).optional(),
});
const generateTopicMap = z.object({ documentId: objectId });
const analyzePastPapers = z.object({
  topicMapId: objectId,
  documentIds: z.array(objectId).max(30).optional(),
});
const askTutor = z.object({
  question: z.string().trim().min(2).max(1000),
  conversationId: objectId.optional(),
  topicMapId: objectId.nullable().optional(),
  documentIds: z.array(objectId).max(30).optional(),
});
const generateQuiz = z.object({
  topicMapId: objectId,
  topics: z.array(z.string().trim().min(1).max(300)).min(1).max(30),
  difficulty: z.enum(['easy', 'medium', 'hard', 'mixed']).default('mixed'),
  numQuestions: z.coerce.number().int().min(1).max(20).default(10),
  questionType: z.enum(['mcq', 'short', 'mixed']).default('mixed'),
});
const submitQuiz = z.object({
  answers: z
    .array(
      z.object({
        questionId: objectId,
        selectedIndex: z.number().int().min(0).max(5).optional(),
        text: z.string().max(5000).optional(),
      })
    )
    .max(50),
});
const generatePlan = z.object({
  topicMapId: objectId,
  days: z.coerce.number().int().min(1).max(30).default(7),
  hoursPerDay: z.coerce.number().min(0.5).max(12).default(2),
});
const toggleTask = z.object({ completed: z.boolean() });
const mapQuery = z.object({ topicMapId: objectId.optional() });

module.exports = {
  register, login, updateProfile, uploadBody, documentsQuery, generateTopicMap, analyzePastPapers,
  askTutor, generateQuiz, submitQuiz, generatePlan, toggleTask, mapQuery,
};
