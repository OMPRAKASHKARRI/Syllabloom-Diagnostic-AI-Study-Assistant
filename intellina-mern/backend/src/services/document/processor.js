const crypto = require('crypto');
const Document = require('../../models/Document');
const logger = require('../../utils/logger');
const AppError = require('../../utils/AppError');
const { getStorage } = require('./storage');
const { extractText, detectType } = require('./extractor');
const { indexDocument } = require('../rag/indexer');
const { generateForDocument } = require('../topicMapService');
const { DEMO_PROCESSING_STALE_MS } = require('../demoWorkspace');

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
    if (!Buffer.isBuffer(buffer)) {
      throw new AppError(422, 'Stored document bytes are invalid. Upload the file again.');
    }
    const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
    if ((doc.size !== undefined && buffer.length !== doc.size) || checksum !== doc.checksum) {
      throw new AppError(422, 'Stored document bytes do not match the original upload. Delete this document and upload the file again.');
    }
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
    { status: 'processing', isDemo: { $ne: true } },
    { status: 'failed', error: 'Processing was interrupted by a server restart. Use "Retry" to process it again.' }
  );
  const staleDemoDocuments = await Document.updateMany(
    {
      status: 'processing',
      isDemo: true,
      updatedAt: { $lt: new Date(Date.now() - DEMO_PROCESSING_STALE_MS) },
    },
    {
      $set: {
        status: 'failed',
        error: 'Demo document processing was interrupted by a server restart. Retrying initialization.',
      },
    }
  );
  await Document.updateMany({ analysisStatus: 'processing', isDemo: { $ne: true } }, { analysisStatus: 'failed', analysisError: 'Interrupted by a server restart. Retry topic analysis.' });
  return res.modifiedCount + staleDemoDocuments.modifiedCount;
}

module.exports = { processDocument, recoverInterruptedDocuments };
