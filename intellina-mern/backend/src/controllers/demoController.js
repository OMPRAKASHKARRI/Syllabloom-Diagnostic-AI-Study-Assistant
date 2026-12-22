const fs = require('fs/promises');
const path = require('path');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const env = require('../config/env');
const { ASSET_DIR, getResource, listDemoDocuments, activateDbms } = require('../services/demoWorkspace');

exports.list = asyncHandler(async (_req, res) => {
  const resources = await listDemoDocuments();
  res.json({ success: true, enabled: env.DEMO_WORKSPACE_ENABLED, resources });
});

exports.download = asyncHandler(async (req, res) => {
  const resource = getResource(req.params.key);
  if (!env.DEMO_WORKSPACE_ENABLED || !resource) throw new AppError(404, 'Demo resource not found');
  const filePath = path.join(ASSET_DIR, resource.file);
  let contents;
  try {
    contents = await fs.readFile(filePath);
  } catch (error) {
    if (error.code === 'ENOENT') throw new AppError(503, 'This demo resource is currently unavailable');
    throw error;
  }
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${resource.file}"`,
    'Content-Length': contents.length,
    'Cache-Control': 'private, no-store',
  }).send(contents);
});

exports.activate = asyncHandler(async (req, res) => {
  const topicMap = await activateDbms(req.user._id);
  res.json({ success: true, topicMap });
});
