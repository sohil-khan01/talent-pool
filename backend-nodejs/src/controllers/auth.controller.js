const AuthService = require('../services/auth.service');
const { asyncHandler } = require('../middleware/errorHandler');

class AuthController {
  /**
   * POST /api/auth/signup
   * Register new user
   */
  static signup = asyncHandler(async (req, res) => {
    const { username, email, password, phone, department, role } = req.body;

    // Validation
    if (!username || !email || !password) {
      return res.status(400).json({
        error: 'username, email, and password are required'
      });
    }

    const result = await AuthService.register({
      username,
      email,
      password,
      phone,
      department,
      role
    });

    res.status(201).json({
      message: 'User registered successfully',
      data: result
    });
  });

  /**
   * POST /api/auth/login
   * Login user
   */
  static login = asyncHandler(async (req, res) => {
    const { username, password } = req.body;

    // Validation
    if (!username || !password) {
      return res.status(400).json({
        error: 'username and password are required'
      });
    }

    const result = await AuthService.login(username, password);

    res.status(200).json({
      message: 'Login successful',
      token: result.token,
      user: result.user
    });
  });

  /**
   * POST /api/auth/logout
   * Logout user (stateless - just confirmation)
   */
  static logout = asyncHandler(async (req, res) => {
    res.status(200).json({
      message: 'Logout successful',
      timestamp: new Date().toISOString()
    });
  });

  /**
   * PUT /api/auth/deactivate/:username
   * Deactivate user account
   */
  static deactivateUser = asyncHandler(async (req, res) => {
    const { username } = req.params;

    const result = await AuthService.deactivateUser(username);

    res.status(200).json({
      message: result.message,
      data: result
    });
  });

  /**
   * GET /api/auth/verify
   * Verify user token
   */
  static verifyToken = asyncHandler(async (req, res) => {
    const userId = req.user.id;

    const result = await AuthService.verifyUser(userId);

    res.status(200).json({
      message: 'Token is valid',
      user: result
    });
  });

  /**
   * GET /api/auth/debug/authorities
   * Debug endpoint - get user authorities (requires auth)
   */
  static debugAuthorities = asyncHandler(async (req, res) => {
    res.status(200).json({
      user: req.user,
      authorities: [req.user.role],
      timestamp: new Date().toISOString()
    });
  });
}

module.exports = AuthController;
