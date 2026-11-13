const UserService = require('../services/user.service');
const { asyncHandler } = require('../middleware/errorHandler');

class UserController {
  /**
   * GET /api/users/all
   * Get all users (admin/manager only)
   */
  static getAllUsers = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, search, role } = req.query;

    const result = await UserService.getAllUsers({
      page: parseInt(page),
      limit: parseInt(limit),
      search,
      role
    });

    res.status(200).json({
      message: 'Users retrieved successfully',
      data: result
    });
  });

  /**
   * POST /api/users
   * Create new user (admin only)
   */
  static createUser = asyncHandler(async (req, res) => {
    const { username, email, password, phone, department, role } = req.body;

    const result = await UserService.createUser({
      username,
      email,
      password,
      phone,
      department,
      role
    });

    res.status(201).json({
      message: 'User created successfully',
      data: result
    });
  });

  /**
   * GET /api/users/profile/me
   * Get current user profile
   */
  static getCurrentUser = asyncHandler(async (req, res) => {
    const userId = req.user.id;

    const result = await UserService.getUserById(userId);

    res.status(200).json({
      message: 'User profile retrieved',
      data: result
    });
  });

  /**
   * GET /api/users/:id
   * Get user by ID
   */
  static getUserById = asyncHandler(async (req, res) => {
    const { id } = req.params;

    const result = await UserService.getUserById(id);

    res.status(200).json({
      message: 'User retrieved successfully',
      data: result
    });
  });

  /**
   * PUT /api/users/:id
   * Update user
   */
  static updateUser = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const updateData = req.body;

    const result = await UserService.updateUser(id, updateData);

    res.status(200).json({
      message: 'User updated successfully',
      data: result
    });
  });

  /**
   * DELETE /api/users/:id
   * Delete user (admin only)
   */
  static deleteUser = asyncHandler(async (req, res) => {
    const { id } = req.params;

    const result = await UserService.deleteUser(id);

    res.status(200).json({
      message: 'User deleted successfully',
      data: result
    });
  });
}

module.exports = UserController;
