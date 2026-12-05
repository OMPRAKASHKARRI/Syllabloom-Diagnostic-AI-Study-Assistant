process.env.NODE_ENV = 'test';
process.env.EMBEDDING_PROVIDER = 'hash';
process.env.MIN_SIMILARITY = '0.12';
process.env.STORAGE_PROVIDER = 'local';
process.env.STORAGE_DIR = require('os').tmpdir() + '/intellina-test-storage';
process.env.CHUNK_SIZE = '300';
process.env.CHUNK_OVERLAP = '50';
