const mongoose = require('mongoose');

const CATEGORIES = ['syllabus', 'study_material', 'past_paper'];

const documentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    isDemo: { type: Boolean, default: false, index: true },
    demoKey: { type: String, enum: ['dbms-syllabus', 'dbms-study-material', 'dbms-past-paper'] },
    // Internal seed ownership and index version; never included in API responses.
    demoSeedLeaseId: { type: String, select: false },
    demoSeedLeaseUntil: { type: Date, select: false },
    demoIndexSignature: { type: String, select: false },
    originalName: { type: String, required: true },
    category: { type: String, enum: CATEGORIES, required: true },
    mimeType: String,
    size: Number,
    checksum: { type: String, required: true },
    storageProvider: String,
    storageKey: { type: String, required: true },
    // Optional link to the subject (topic map) a study material / past paper belongs to.
    topicMap: { type: mongoose.Schema.Types.ObjectId, ref: 'TopicMap', index: true },
    pageCount: Number,
    charCount: Number,
    chunkCount: { type: Number, default: 0 },
    status: { type: String, enum: ['processing', 'ready', 'failed'], default: 'processing' },
    error: String,
    // Syllabus only: state of the topic-map generation step.
    analysisStatus: { type: String, enum: ['none', 'processing', 'ready', 'failed'], default: 'none' },
    analysisError: String,
    text: { type: String, select: false },
  },
  { timestamps: true }
);

// Prevents processing the same file twice for the same user + category.
documentSchema.index({ user: 1, category: 1, checksum: 1 }, { unique: true });
documentSchema.index({ demoKey: 1 }, { unique: true, partialFilterExpression: { isDemo: true } });

module.exports = mongoose.model('Document', documentSchema);
module.exports.CATEGORIES = CATEGORIES;
