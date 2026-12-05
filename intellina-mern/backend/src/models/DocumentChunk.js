const mongoose = require('mongoose');

const chunkSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
    index: { type: Number, required: true },
    text: { type: String, required: true },
    page: Number,
    embedding: { type: [Number], select: false },
    // Vectors from different models are not comparable; retrieval filters on this.
    embeddingModel: String,
  },
  { timestamps: true }
);
chunkSchema.index({ user: 1, document: 1, index: 1 }, { unique: true });
chunkSchema.index({ user: 1, embeddingModel: 1 });

module.exports = mongoose.model('DocumentChunk', chunkSchema);
