const { getStorage } = require('../src/services/document/storage');

describe('document storage', () => {
  const storage = getStorage();
  const key = `unit-test/${Date.now()}-${Math.random().toString(16).slice(2)}.txt`;

  afterAll(async () => {
    await storage.delete(key);
  });

  it('stores, retrieves, and deletes uploaded buffers', async () => {
    const contents = Buffer.from('document contents');
    await storage.put(key, contents, 'text/plain');

    await expect(storage.get(key)).resolves.toEqual(contents);
    await expect(storage.delete(key)).resolves.toBeUndefined();
    await expect(storage.get(key)).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('rejects keys that escape the configured local storage directory', async () => {
    await expect(storage.get('../outside.txt')).rejects.toThrow('Invalid storage key');
  });
});
