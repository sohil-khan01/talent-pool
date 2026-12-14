import { AuthService } from '../services/authService.js';
import { Member } from '../models/Member.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { setAuthCookie, clearAuthCookie } from '../utils/cookies.js';

export const login = asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'username and password are required' });

  const result = await AuthService.login(username, password);
  setAuthCookie(res, result.token);   // the browser keeps the JWT in an httpOnly cookie
  res.json({ token: result.token, ...result.user });
});

export const logout = asyncHandler(async (req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Logout successful' });
});

export const debugAuthorities = asyncHandler(async (req, res) => {
  res.json({ user: req.user, authorities: [req.user.role] });
});

// PUT /auth/deactivate/:username  — also mounted in memberRoutes
export const deactivate = asyncHandler(async (req, res) => {
  const member = await Member.findOneAndUpdate(
    { username: req.params.username },
    { status: 'INACTIVE', isActive: false },
    { new: true }
  ).select('-password');
  if (!member) return res.status(404).json({ message: 'Member not found' });
  res.json({ message: 'Account deactivated', member });
});
