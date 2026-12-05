const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topicMap: { type: mongoose.Schema.Types.ObjectId, ref: 'TopicMap' },
    subject: { type: String, required: true },
    title: String,
    difficulty: { type: String, enum: ['easy', 'medium', 'hard', 'mixed'], default: 'mixed' },
    topics: [String],
    questions: [
      {
        type: { type: String, enum: ['mcq', 'short'], required: true },
        topic: String,
        unit: String,
        question: { type: String, required: true },
        options: [String],
        correctIndex: Number,
        modelAnswer: String,
        keyPoints: [String],
        explanation: String,
        marks: { type: Number, default: 1 },
      },
    ],
    warnings: [String],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Quiz', schema);
