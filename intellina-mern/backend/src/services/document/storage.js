const fs = require('fs/promises');
const path = require('path');
const {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} = require('@aws-sdk/client-s3');
const env = require('../../config/env');

const localRoot = path.resolve(env.STORAGE_DIR);
let storage;

function resolveLocalPath(key) {
  if (typeof key !== 'string' || !key || path.isAbsolute(key) || key.includes('\0')) {
    throw new Error('Invalid storage key');
  }

  const segments = key.split(/[\\/]/);
  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
    throw new Error('Invalid storage key');
  }

  const filePath = path.resolve(localRoot, ...segments);
  const relativePath = path.relative(localRoot, filePath);
  if (relativePath === '..' || relativePath.startsWith(`..${path.sep}`) || path.isAbsolute(relativePath)) {
    throw new Error('Invalid storage key');
  }
  return filePath;
}

function createLocalStorage() {
  return {
    name: 'local',
    async put(key, buffer) {
      const filePath = resolveLocalPath(key);
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, buffer);
    },
    async get(key) {
      return fs.readFile(resolveLocalPath(key));
    },
    async delete(key) {
      try {
        await fs.unlink(resolveLocalPath(key));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    },
  };
}

function createS3Storage() {
  const client = new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    forcePathStyle: Boolean(env.S3_ENDPOINT),
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  });

  return {
    name: 's3',
    async put(key, buffer, contentType) {
      await client.send(new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      }));
    },
    async get(key) {
      const response = await client.send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
      if (!response.Body) throw new Error(`Storage object "${key}" has no body`);
      return Buffer.from(await response.Body.transformToByteArray());
    },
    async delete(key) {
      await client.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
    },
  };
}

function getStorage() {
  if (!storage) {
    storage = env.STORAGE_PROVIDER === 's3' ? createS3Storage() : createLocalStorage();
  }
  return storage;
}

module.exports = { getStorage };
