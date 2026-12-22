require('dotenv').config();
const { z } = require('zod');

// Treat empty strings (e.g. "GROQ_MODEL=") as unset so defaults apply.
const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ''));

if (raw.NODE_ENV === 'test') {
  raw.MONGODB_URI = raw.MONGODB_URI || 'mongodb://localhost:27017/intellina-test';
  raw.JWT_SECRET = raw.JWT_SECRET || 'test-secret-test-secret-123456';
  raw.GROQ_API_KEY = raw.GROQ_API_KEY || 'test-key';
  raw.EMBEDDING_PROVIDER = raw.EMBEDDING_PROVIDER || 'hash';
}

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
    JWT_EXPIRES_IN: z.string().default('7d'),
    GROQ_API_KEY: z.string().min(1, 'GROQ_API_KEY is required'),
    GROQ_MODEL: z.string().default('llama-3.3-70b-versatile'),
    GROQ_BASE_URL: z.string().url().default('https://api.groq.com/openai/v1'),
    AI_MAX_RETRIES: z.coerce.number().int().min(0).max(4).default(2),
    CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
    EMBEDDING_PROVIDER: z.enum(['local', 'hash']).default('local'),
    EMBEDDING_MODEL: z.string().default('Xenova/all-MiniLM-L6-v2'),
    TOP_K: z.coerce.number().int().min(1).max(20).default(4),
    MIN_SIMILARITY: z.coerce.number().min(-1).max(1).default(0.25),
    CHUNK_SIZE: z.coerce.number().int().min(200).default(1000),
    CHUNK_OVERLAP: z.coerce.number().int().min(0).default(150),
    MAX_UPLOAD_MB: z.coerce.number().positive().default(15),
    DEMO_WORKSPACE_ENABLED: z.enum(['true', 'false']).default('true').transform((value) => value === 'true'),
    STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
    STORAGE_DIR: z.string().default('./storage'),
    S3_BUCKET: z.string().optional(),
    S3_REGION: z.string().default('auto'),
    S3_ENDPOINT: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.CHUNK_OVERLAP >= v.CHUNK_SIZE) {
      ctx.addIssue({ code: 'custom', message: 'CHUNK_OVERLAP must be smaller than CHUNK_SIZE' });
    }
    if (v.NODE_ENV === 'production') {
      const invalidOrigin = v.CLIENT_ORIGIN.split(',').some((value) => {
        try {
          const origin = new URL(value.trim());
          const hostname = origin.hostname.toLowerCase().replace(/\.$/, '');
          return (
            origin.protocol !== 'https:' ||
            origin.username !== '' ||
            origin.password !== '' ||
            origin.pathname !== '/' ||
            origin.search !== '' ||
            origin.hash !== '' ||
            hostname === 'localhost' ||
            hostname.endsWith('.localhost') ||
            hostname === '::1' ||
            hostname === '[::1]' ||
            /^127(?:\.\d{1,3}){3}$/.test(hostname)
          );
        } catch {
          return true;
        }
      });
      if (invalidOrigin) {
        ctx.addIssue({ code: 'custom', path: ['CLIENT_ORIGIN'], message: 'Production CLIENT_ORIGIN entries must use HTTPS and cannot point to a loopback host' });
      }
    }
    if (v.STORAGE_PROVIDER === 's3') {
      for (const k of ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY']) {
        if (!v[k]) ctx.addIssue({ code: 'custom', message: `${k} is required when STORAGE_PROVIDER=s3` });
      }
    }
    if (v.NODE_ENV === 'production' && v.STORAGE_PROVIDER === 'local') {
      // Render's filesystem is ephemeral – warn loudly rather than silently losing files.
      console.warn('[config] WARNING: STORAGE_PROVIDER=local in production. Uploaded files are lost on redeploy. Use s3.');
    }
  });

const parsed = schema.safeParse(raw);
if (!parsed.success) {
  // Print only messages, never values (secrets).
  const lines = parsed.error.issues.map((i) => ` - ${i.path.join('.') || 'config'}: ${i.message}`);
  throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
}

module.exports = Object.freeze({
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  clientOrigins: parsed.data.CLIENT_ORIGIN.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean),
});
