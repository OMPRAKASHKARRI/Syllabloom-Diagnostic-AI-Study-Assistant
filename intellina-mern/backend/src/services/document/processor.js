const Document = require('../../models/Document');
const logger = require('../../utils/logger');
const { getStorage } = require('./storage');
const { extractText, detectType } = require('./extractor');
const { indexDocument } = require('../rag/indexer');
const { generateForDocument } = require('../topicMapService');

/**
 * Runs in the background job queue (never on the request path). Always leaves the document in a terminal
 * state ('ready' or 'failed') so the UI can stop polling.
 */
async function processDocument(documentId) {
  const doc = await Document.findById(documentId).select('+text');
  if (!doc) return;
  try {
    doc.status = 'processing';
    doc.error = undefined;
    await doc.save();

    const buffer = await getStorage().get(doc.storageKey);
    const { text, pages, pageCount } = await extractText(buffer, doc.originalName);
    doc.text = text;
    doc.charCount = text.length;
    doc.pageCount = pageCount;
    doc.chunkCount = 0;

    if (doc.category === 'study_material') {
      doc.chunkCount = await indexDocument({ userId: doc.user, documentId: doc._id, pages, isPdf: detectType(buffer, doc.originalName) === 'pdf' });
    }
    doc.status = 'ready';
    if (doc.category === 'syllabus') doc.analysisStatus = 'processing';
    await doc.save();
  } catch (e) {
    logger.error(`Processing failed for document ${documentId}:`, e);
    await Document.updateOne({ _id: documentId }, { status: 'failed', error: (e.expose ? e.message : 'Processing failed unexpectedly').slice(0, 300) });
    return;
  }

  if (doc.category === 'syllabus') {
    try {
      await generateForDocument(doc.user, doc._id);
    } catch (e) {
      logger.warn(`Topic map generation failed for ${documentId}: ${e.message}`);
      // generateForDocument already recorded analysisStatus=failed; the user can retry from the UI.
    }
  }
}

/** On boot, anything still 'processing' was interrupted by a restart. */
async function recoverInterruptedDocuments() {
  const res = await Document.updateMany(
    { status: 'processing' },
    { status: 'failed', error: 'Processing was interrupted by a server restart. Use "Retry" to process it again.' }
  );
  await Document.updateMany({ analysisStatus: 'processing' }, { analysisStatus: 'failed', analysisError: 'Interrupted by a server restart. Retry topic analysis.' });
  return res.modifiedCount;
}

module.exports = { processDocument, recoverInterruptedDocuments };
