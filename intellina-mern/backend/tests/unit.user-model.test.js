const mongoose = require('mongoose');
const User = require('../src/models/User');

describe('User password save middleware', () => {
  afterEach(() => jest.restoreAllMocks());

  it('hashes a password on insert, but does not rehash it on a name update', async () => {
    const insert = jest.spyOn(User.collection, 'insertOne').mockResolvedValue({ acknowledged: true, insertedId: new mongoose.Types.ObjectId() });
    const update = jest.spyOn(User.collection, 'updateOne').mockResolvedValue({ acknowledged: true, matchedCount: 1, modifiedCount: 1 });
    const user = new User({ name: 'Test User', email: 'test@example.invalid', password: 'test-password-123' });
    await user.save();
    const storedHash = user.password;
    expect(insert.mock.calls[0][0].password).toBe(storedHash);
    expect(storedHash).not.toBe('test-password-123');
    expect(await user.comparePassword('test-password-123')).toBe(true);
    expect(user.toJSON().password).toBeUndefined();

    user.name = 'Updated User';
    await user.save();
    expect(user.password).toBe(storedHash);
    expect(update.mock.calls[0][1].$set.password).toBeUndefined();

    user.password = 'replacement-password-456';
    user.tokenVersion += 1;
    await user.save();
    expect(user.password).not.toBe(storedHash);
    expect(await user.comparePassword('test-password-123')).toBe(false);
    expect(await user.comparePassword('replacement-password-456')).toBe(true);
    expect(update.mock.calls[1][1].$set.tokenVersion).toBe(1);
  });
});
