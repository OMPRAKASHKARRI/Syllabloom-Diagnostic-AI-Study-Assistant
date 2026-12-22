const Document = require('../models/Document');
const TopicMap = require('../models/TopicMap');
const PastPaperAnalysis = require('../models/PastPaperAnalysis');
const AppError = require('../utils/AppError');
const env = require('../config/env');
const { analyseSyllabus } = require('./ai/syllabusAnalyzer');

/** Generates (or regenerates) the topic map for a ready syllabus document. */
async function generateForDocument(userId, documentId) {
  const doc = await Document.findOne({ _id: documentId, user: userId }).select('+text');
  if (!doc) throw new AppError(404, 'Document not found');
  if (doc.isDemo) throw new AppError(403, 'Shared demo documents cannot be reprocessed');
  if (doc.category !== 'syllabus') throw new AppError(400, 'Topic maps can only be generated from a syllabus');
  if (doc.status !== 'ready' || !doc.text) throw new AppError(409, 'The document is still processing or failed to process');

  doc.analysisStatus = 'processing';
  doc.analysisError = undefined;
  await doc.save();
  try {
    const fallback = doc.originalName.replace(/\.[^.]+$/, '');
    const { subject, topics } = await analyseSyllabus(doc.text, fallback);
    const map = await TopicMap.findOneAndUpdate(
      { user: userId, document: doc._id },
      { subject, topics, model: env.GROQ_MODEL },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    // Old past-paper analysis was computed against the previous topic list – invalidate it.
    await PastPaperAnalysis.deleteMany({ user: userId, topicMap: map._id });
    doc.analysisStatus = 'ready';
    await doc.save();
    return map;
  } catch (e) {
    doc.analysisStatus = 'failed';
    doc.analysisError = (e.expose ? e.message : 'Topic analysis failed').slice(0, 300);
    await doc.save();
    throw e;
  }
}

module.exports = { generateForDocument };
