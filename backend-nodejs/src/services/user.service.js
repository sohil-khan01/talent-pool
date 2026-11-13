const User = require('../models/User');

class UserService {
  /**
   * Get all users
   */
  static async getAllUsers(options = {}) {
    try {
      const { page = 1, limit = 10, search, role } = options;
      const skip = (page - 1) * limit;

      let query = {};

      if (search) {
        query = {
          $or: [
            { username: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
            { department: { $regex: search, $options: 'i' } }
          ]
        };
      }

      if (role) {
        query.role = role;
      }

      const total = await User.countDocuments(query);
      const users = await User.find(query)
        .skip(skip)
        .limit(limit)
        .select('-password')
        .sort({ createdAt: -1 });

      return {
        users,
        pagination: {
          total,
          page,
          limit,
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      throw new Error(`Failed to get users: ${error.message}`);
    }
  }

  /**
   * Create new user
   */
  static async createUser(userData) {
    try {
      // Check if user already exists
      const existingUser = await User.findOne({
        $or: [{ username: userData.username }, { email: userData.email }]
      });

      if (existingUser) {
        throw new Error('Username or email already exists');
      }

      const user = new User(userData);
      await user.save();

      return {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        department: user.department
      };
    } catch (error) {
      throw new Error(`Failed to create user: ${error.message}`);
    }
  }

  /**
   * Get user by ID
   */
  static async getUserById(userId) {
    try {
      const user = await User.findById(userId).select('-password');

      if (!user) {
        throw new Error('User not found');
      }

      return user;
    } catch (error) {
      throw new Error(`Failed to get user: ${error.message}`);
    }
  }

  /**
   * Update user
   */
  static async updateUser(userId, updateData) {
    try {
      // Don't allow password update via this endpoint
      delete updateData.password;

      const user = await User.findByIdAndUpdate(
        userId,
        { ...updateData, updatedAt: new Date() },
        { new: true, runValidators: true }
      ).select('-password');

      if (!user) {
        throw new Error('User not found');
      }

      return user;
    } catch (error) {
      throw new Error(`Failed to update user: ${error.message}`);
    }
  }

  /**
   * Delete user
   */
  static async deleteUser(userId) {
    try {
      const user = await User.findByIdAndDelete(userId);

      if (!user) {
        throw new Error('User not found');
      }

      return {
        message: 'User deleted successfully',
        id: userId
      };
    } catch (error) {
      throw new Error(`Failed to delete user: ${error.message}`);
    }
  }

  /**
   * Get user by username
   */
  static async getUserByUsername(username) {
    try {
      return await User.findOne({ username });
    } catch (error) {
      throw new Error(`Failed to get user by username: ${error.message}`);
    }
  }

  /**
   * Update last login
   */
  static async updateLastLogin(userId) {
    try {
      return await User.findByIdAndUpdate(
        userId,
        { lastLogin: new Date() },
        { new: true }
      );
    } catch (error) {
      throw new Error(`Failed to update last login: ${error.message}`);
    }
  }
}

module.exports = UserService;
