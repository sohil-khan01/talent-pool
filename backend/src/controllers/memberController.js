import { Member } from '../models/Member.js';
import { asyncHandler } from '../middleware/errorHandler.js';

// GET /members/all/:adminId
export const getAll = asyncHandler(async (req, res) => {
  const members = await Member.find({ status: { $ne: 'DELETED' } }).select('-password').sort({ createdAt: -1 });
  res.json(members);
});

// GET /members/all/:adminId/paged
export const getAllPaged = asyncHandler(async (req, res) => {
  const { page = 0, size = 5, search = '' } = req.query;
  const skip = parseInt(page) * parseInt(size);
  const query = search
    ? { status: { $ne: 'DELETED' }, $or: [{ username: new RegExp(search, 'i') }, { email: new RegExp(search, 'i') }, { department: new RegExp(search, 'i') }] }
    : { status: { $ne: 'DELETED' } };

  const total = await Member.countDocuments(query);
  const members = await Member.find(query).select('-password').sort({ createdAt: -1 }).skip(skip).limit(parseInt(size));

  res.json({
    content: members,
    totalElements: total,
    totalPages: Math.ceil(total / parseInt(size)),
    currentPage: parseInt(page),
  });
});

// GET /members/:id
export const getById = asyncHandler(async (req, res) => {
  const member = await Member.findById(req.params.id).select('-password');
  if (!member) return res.status(404).json({ message: 'Member not found' });
  res.json(member);
});

// POST /members/add
export const add = asyncHandler(async (req, res) => {
  const { username, email, password, phone, role, department } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ message: 'username, email and password are required' });
  }

  const existing = await Member.findOne({ $or: [{ username }, { email }] });
  if (existing) return res.status(400).json({ message: 'Username or email already exists' });

  const member = await Member.create({
    username, email, password, phone, role, department,
    createdBy: req.user?.id,
  });

  res.status(201).json(member.toJSON());
});

// PUT /members/update/:id
export const update = asyncHandler(async (req, res) => {
  const { password, ...data } = req.body; // never update password here
  const member = await Member.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true }).select('-password');
  if (!member) return res.status(404).json({ message: 'Member not found' });
  res.json(member);
});

// DELETE /members/delete/:id
export const softDelete = asyncHandler(async (req, res) => {
  const member = await Member.findByIdAndUpdate(req.params.id, { status: 'DELETED', isActive: false }, { new: true });
  if (!member) return res.status(404).json({ message: 'Member not found' });
  res.json({ message: 'Member deleted successfully' });
});

// PUT /auth/deactivate/:username  — also used by Members page
export const deactivate = asyncHandler(async (req, res) => {
  const member = await Member.findOneAndUpdate(
    { username: req.params.username },
    { status: 'INACTIVE', isActive: false },
    { new: true }
  ).select('-password');
  if (!member) return res.status(404).json({ message: 'Member not found' });
  res.json({ message: 'Member deactivated', member });
});

// POST /members/change-password
export const changePassword = asyncHandler(async (req, res) => {
  const { userId, currentPassword, newPassword } = req.body;
  const member = await Member.findById(userId);
  if (!member) return res.status(404).json({ message: 'User not found' });

  const valid = await member.comparePassword(currentPassword);
  if (!valid) return res.status(400).json({ message: 'Current password is incorrect' });

  member.password = newPassword;
  await member.save();
  res.json({ message: 'Password changed successfully' });
});
