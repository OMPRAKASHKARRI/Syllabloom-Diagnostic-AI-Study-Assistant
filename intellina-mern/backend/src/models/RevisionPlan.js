const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topicMap: { type: mongoose.Schema.Types.ObjectId, ref: 'TopicMap' },
    subject: String,
    title: String,
    startDate: String, // YYYY-MM-DD
    days: Number,
    minutesPerDay: Number,
    basedOn: {
      quizAttempts: Number,
      hasPastPaperWeightage: Boolean,
    },
    aiEnriched: { type: Boolean, default: false },
    schedule: [
      {
        _id: false,
        date: String,
        tasks: [
          {
            topic: String,
            unit: String,
            activity: { type: String, enum: ['concept_review', 'practice', 'retest', 'recap'] },
            minutes: Number,
            priority: Number,
            category: { type: String, enum: ['weak', 'medium', 'strong', 'untested'] },
            focusConcepts: [String],
            tip: String,
            completed: { type: Boolean, default: false },
            completedAt: Date,
          },
        ],
      },
    ],
    deferredTopics: [String],
  },
  { timestamps: true }
);

module.exports = mongoose.model('RevisionPlan', schema);
