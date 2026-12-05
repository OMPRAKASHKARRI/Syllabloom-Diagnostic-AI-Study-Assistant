const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    quiz: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true },
    topicMap: { type: mongoose.Schema.Types.ObjectId, ref: 'TopicMap' },
    subject: String,
    results: [
      {
        _id: false,
        questionId: mongoose.Schema.Types.ObjectId,
        // `type` must be declared as { type: String }, otherwise Mongoose treats the whole subdocument as a String.
        type: { type: String },
        topic: String,
        unit: String,
        question: String,
        userAnswer: String,
        correctAnswer: String,
        explanation: String,
        score: Number,
        maxMarks: Number,
        isCorrect: Boolean,
        feedback: String,
        strengths: [String],
        missingConcepts: [String],
        suggestedImprovements: [String],
      },
    ],
    totalScore: Number,
    maxScore: Number,
    percentage: Number,
    topicPerformance: [
      { _id: false, topic: String, unit: String, score: Number, maxMarks: Number, percentage: Number },
    ],
  },
  { timestamps: true }
);
schema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('QuizAttempt', schema);
