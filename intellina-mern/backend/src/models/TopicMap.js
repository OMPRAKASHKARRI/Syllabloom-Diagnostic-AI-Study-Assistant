const mongoose = require('mongoose');

const topicMapSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
    demoKey: { type: String, enum: ['dbms'] },
    subject: { type: String, required: true },
    topics: [
      {
        _id: false,
        name: { type: String, required: true },
        subtopics: [String],
      },
    ],
    model: String,
  },
  { timestamps: true }
);
topicMapSchema.index({ user: 1, document: 1 }, { unique: true });
topicMapSchema.index({ user: 1, demoKey: 1 }, { unique: true, partialFilterExpression: { demoKey: { $type: 'string' } } });

module.exports = mongoose.model('TopicMap', topicMapSchema);
