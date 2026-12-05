const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topicMap: { type: mongoose.Schema.Types.ObjectId, ref: 'TopicMap' },
    title: String,
    messages: [
      {
        _id: false,
        role: { type: String, enum: ['user', 'assistant'], required: true },
        content: { type: String, required: true },
        insufficientContext: Boolean,
        sources: [
          {
            _id: false,
            documentId: mongoose.Schema.Types.ObjectId,
            documentName: String,
            chunkIndex: Number,
            page: Number,
            score: Number,
            snippet: String,
          },
        ],
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('TutorConversation', schema);
