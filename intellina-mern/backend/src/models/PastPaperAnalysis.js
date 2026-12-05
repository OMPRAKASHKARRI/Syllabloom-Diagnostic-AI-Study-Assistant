const mongoose = require('mongoose');

const statSchema = new mongoose.Schema(
  {
    _id: false,
    topic: String,
    unit: String,
    questionCount: Number,
    totalMarks: Number,
    frequency: Number, // number of distinct papers in which the topic appears
    repeated: Boolean, // appears in 2+ papers
    weightage: Number, // percentage of total weight (marks or question count)
    relatedUnits: [String],
  },
);

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topicMap: { type: mongoose.Schema.Types.ObjectId, ref: 'TopicMap', required: true },
    documents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
    paperCount: Number,
    questions: [
      {
        _id: false,
        text: String,
        marks: Number,
        topic: String,
        unit: String,
        document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
      },
    ],
    unmappedQuestions: { type: Number, default: 0 },
    // 'marks' => weightage derived from marks; 'frequency' => estimate from question counts.
    basis: { type: String, enum: ['marks', 'frequency'], required: true },
    topicStats: [statSchema],
    unitStats: [statSchema],
  },
  { timestamps: true }
);
schema.index({ user: 1, topicMap: 1 }, { unique: true });

module.exports = mongoose.model('PastPaperAnalysis', schema);
