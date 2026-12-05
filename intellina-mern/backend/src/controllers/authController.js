const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../middleware/auth');

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) throw new AppError(409, 'An account with this email already exists');
  const user = await User.create({ name, email, password });
  res.status(201).json({ success: true, token: signToken(user), user });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  // Same message for unknown email and wrong password (no account enumeration).
  if (!user || !(await user.comparePassword(password))) throw new AppError(401, 'Incorrect email or password');
  res.json({ success: true, token: signToken(user), user });
});

exports.me = asyncHandler(async (req, res) => res.json({ success: true, user: req.user }));

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (name) user.name = name;
  let token;
  if (newPassword) {
    if (!(await user.comparePassword(currentPassword))) throw new AppError(400, 'Current password is incorrect');
    user.password = newPassword;
    user.tokenVersion += 1; // invalidates every other session
  }
  await user.save();
  if (newPassword) token = signToken(user);
  res.json({ success: true, user, ...(token ? { token } : {}) });
});

// JWTs are stateless; bumping tokenVersion makes logout real (all issued tokens stop working).
exports.logout = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  res.json({ success: true, message: 'Logged out' });
});
