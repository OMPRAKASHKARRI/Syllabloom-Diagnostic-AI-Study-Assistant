const crypto = require('crypto');
const path = require('path');
const Document = require('../models/Document');
const DocumentChunk = require('../models/DocumentChunk');
const TopicMap = require('../models/TopicMap');
const PastPaperAnalysis = require('../models/PastPaperAnalysis');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const jobQueue = require('../utils/jobQueue');
const logger = require('../utils/logger');
const { getStorage } = require('../services/document/storage');
const { detectType } = require('../services/document/extractor');
const { processDocument } = require('../services/document/processor');
const { listDemoDocuments } = require('../services/demoWorkspace');

exports.upload = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError(400, 'No file received. Send multipart/form-data with a "file" field.');
  const { category, topicMapId } = req.body; // validated by zod middleware
  const { buffer, originalname, mimetype, size } = req.file;
  if (!size) throw new AppError(400, 'The uploaded file is empty');
  detectType(buffer, originalname); // throws 400 for fake/binary files

  if (topicMapId && !(await TopicMap.exists({ _id: topicMapId, user: req.user._id }))) throw new AppError(404, 'Subject not found');

  const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
  const duplicate = await Document.findOne({ user: req.user._id, category, checksum }).select('originalName');
  if (duplicate) throw new AppError(409, `You already uploaded this file as "${duplicate.originalName}" in this category.`);

  const storage = getStorage();
  const storageKey = `${req.user._id}/${crypto.randomUUID()}${path.extname(originalname).toLowerCase()}`;
  await storage.put(storageKey, buffer, mimetype);

  let doc;
  try {
    doc = await Document.create({
      user: req.user._id, originalName: originalname, category, mimeType: mimetype, size, checksum,
      storageProvider: storage.name, storageKey, topicMap: topicMapId || undefined, status: 'processing',
    });
  } catch (e) {
    await storage.delete(storageKey).catch(() => {}); // don't leave orphaned files
    throw e;
  }
  jobQueue.add(`process:${doc._id}`, () => processDocument(doc._id));
  res.status(201).json({ success: true, document: doc });
});

exports.list = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.category) filter.category = req.query.category;
  const [ownedDocuments, demoDocuments] = await Promise.all([
    Document.find(filter).sort({ createdAt: -1 }).populate('topicMap', 'subject'),
    listDemoDocuments(),
  ]);
  const documents = [...ownedDocuments, ...demoDocuments.filter((document) => !req.query.category || document.category === req.query.category)]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  res.json({ success: true, documents });
});

exports.get = asyncHandler(async (req, res) => {
  const document = await Document.findOne({
    _id: req.params.id,
    $or: [{ user: req.user._id }, { isDemo: true }],
  });
  if (!document) throw new AppError(404, 'Document not found');
  res.json({ success: true, document });
});

exports.reprocess = asyncHandler(async (req, res) => {
  const doc = await Document.findOne({ _id: req.params.id, $or: [{ user: req.user._id }, { isDemo: true }] });
  if (!doc) throw new AppError(404, 'Document not found');
  if (doc.isDemo) throw new AppError(403, 'Shared demo documents are read-only');
  if (doc.status === 'processing') throw new AppError(409, 'This document is already being processed');
  doc.status = 'processing';
  doc.error = undefined;
  await doc.save();
  jobQueue.add(`reprocess:${doc._id}`, () => processDocument(doc._id));
  res.json({ success: true, document: doc });
});

exports.remove = asyncHandler(async (req, res) => {
  const doc = await Document.findOne({ _id: req.params.id, $or: [{ user: req.user._id }, { isDemo: true }] });
  if (!doc) throw new AppError(404, 'Document not found');
  if (doc.isDemo) throw new AppError(403, 'Shared demo documents are read-only');
  await DocumentChunk.deleteMany({ document: doc._id });
  if (doc.category === 'syllabus') {
    const maps = await TopicMap.find({ user: req.user._id, document: doc._id }).select('_id');
    await PastPaperAnalysis.deleteMany({ user: req.user._id, topicMap: { $in: maps.map((m) => m._id) } });
    await TopicMap.deleteMany({ _id: { $in: maps.map((m) => m._id) } });
  }
  await getStorage().delete(doc.storageKey).catch((e) => logger.warn('Storage delete failed:', e.message));
  await doc.deleteOne();
  res.json({ success: true, message: 'Document deleted' });
});
