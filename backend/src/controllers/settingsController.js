import { Member } from '../models/Member.js';
import { asyncHandler } from '../middleware/errorHandler.js';

// GET /settings/:userId
export const getUserSettings = asyncHandler(async (req, res) => {
  // Settings are stored client-side; return a default structure
  res.json({
    notifications: { email: true, push: false, sms: true, newCandidates: true, interviews: true, matches: false },
    preferences: { language: 'en', timezone: 'Asia/Kolkata', dateFormat: 'DD/MM/YYYY', autoSave: true },
  });
});

// POST /settings/save
export const saveSettings = asyncHandler(async (req, res) => {
  // Acknowledge save (settings stored client-side)
  res.json({ message: 'Settings saved successfully', settings: req.body });
});

// POST /settings/change-password
export const changePassword = asyncHandler(async (req, res) => {
  const { userId, currentPassword, newPassword } = req.body;
  if (!userId || !currentPassword || !newPassword) {
    return res.status(400).json({ message: 'userId, currentPassword and newPassword are required' });
  }

  const member = await Member.findById(userId);
  if (!member) return res.status(404).json({ message: 'User not found' });

  const valid = await member.comparePassword(currentPassword);
  if (!valid) return res.status(400).json({ message: 'Current password is incorrect' });

  member.password = newPassword;
  await member.save();
  res.json({ message: 'Password changed successfully' });
});
