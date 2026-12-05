const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    attempt: { type: mongoose.Schema.Types.ObjectId, ref: 'QuizAttempt', required: true, unique: true },
    topicMap: { type: mongoose.Schema.Types.ObjectId, ref: 'TopicMap' },
    subject: String,
    overallPercentage: Number,
    topics: [
      {
        _id: false,
        topic: String,
        unit: String,
        percentage: Number,
        score: Number,
        maxMarks: Number,
        classification: { type: String, enum: ['weak', 'medium', 'strong'] },
        missingConcepts: [String],
      },
    ],
    recommendations: [String],
    recommendationSource: { type: String, enum: ['ai', 'rules'] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('GapReport', schema);
