// Local semantic embeddings via transformers.js (ONNX, runs in-process, no API key).
const env = require('../../config/env');
const AppError = require('../../utils/AppError');

let extractorPromise;
async function getExtractor() {
  if (!extractorPromise) {
    extractorPromise = (async () => {
      const { pipeline } = await import('@huggingface/transformers');
      // Match the previous Xenova default (quantized model, CPU) to keep stored vectors compatible.
      return pipeline('feature-extraction', env.EMBEDDING_MODEL, { dtype: 'q8', device: 'cpu' });
    })().catch((e) => {
      extractorPromise = undefined; // allow retry on next call
      throw new AppError(503, `Could not load the local embedding model "${env.EMBEDDING_MODEL}". The first run needs internet access to download it. (${e.message})`);
    });
  }
  return extractorPromise;
}

module.exports = {
  name: 'local',
  model: env.EMBEDDING_MODEL,
  async embed(texts) {
    const extractor = await getExtractor();
    const out = [];
    const BATCH = 16;
    for (let i = 0; i < texts.length; i += BATCH) {
      const batch = texts.slice(i, i + BATCH).map((t) => t.slice(0, 2000));
      const tensor = await extractor(batch, { pooling: 'mean', normalize: true });
      const dim = tensor.dims[1];
      for (let r = 0; r < batch.length; r++) out.push(Array.from(tensor.data.slice(r * dim, (r + 1) * dim)));
    }
    return out;
  },
};
