const jwt = require('jsonwebtoken');
const env = require('../src/config/env');
const User = require('../src/models/User');
const { requireAuth, signToken } = require('../src/middleware/auth');

const run = (headers) => new Promise((resolve) => {
  const req = { headers };
  requireAuth(req, {}, (err) => resolve({ err, req }));
});
afterEach(() => jest.restoreAllMocks());

describe('requireAuth (JWT middleware)', () => {
  const user = { _id: '64b7f0f2f2f2f2f2f2f2f2f2', tokenVersion: 3 };
  it('rejects missing and malformed headers', async () => {
    expect((await run({})).err.status).toBe(401);
    expect((await run({ authorization: 'Token abc' })).err.status).toBe(401);
    expect((await run({ authorization: 'Bearer not.a.jwt' })).err.status).toBe(401);
  });
  it('rejects tokens signed with another secret or expired', async () => {
    const bad = jwt.sign({ sub: user._id, tv: 3 }, 'another-secret-another-secret');
    expect((await run({ authorization: `Bearer ${bad}` })).err.status).toBe(401);
    const expired = jwt.sign({ sub: user._id, tv: 3 }, env.JWT_SECRET, { expiresIn: -10 });
    expect((await run({ authorization: `Bearer ${expired}` })).err.status).toBe(401);
  });
  it('accepts a valid token and attaches the user', async () => {
    jest.spyOn(User, 'findById').mockResolvedValue(user);
    const { err, req } = await run({ authorization: `Bearer ${signToken(user)}` });
    expect(err).toBeUndefined();
    expect(req.user).toBe(user);
  });
  it('rejects tokens whose tokenVersion is stale (after logout) or whose user was deleted', async () => {
    const token = signToken(user);
    jest.spyOn(User, 'findById').mockResolvedValue({ ...user, tokenVersion: 4 });
    expect((await run({ authorization: `Bearer ${token}` })).err.status).toBe(401);
    User.findById.mockResolvedValue(null);
    expect((await run({ authorization: `Bearer ${token}` })).err.status).toBe(401);
  });
});
