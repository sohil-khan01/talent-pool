const User = require('../models/User');
const { generateToken } = require('../config/jwt');

class AuthService {
  /**
   * Register new user
   */
  static async register(userData) {
    try {
      // Check if user already exists
      const existingUser = await User.findOne({
        $or: [{ username: userData.username }, { email: userData.email }]
      });

      if (existingUser) {
        throw new Error('Username or email already exists');
      }

      // Create new user
      const user = new User({
        username: userData.username,
        email: userData.email,
        password: userData.password,
        phone: userData.phone,
        department: userData.department,
        role: userData.role || 'RECRUITER'
      });

      await user.save();

      return {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        message: 'User registered successfully'
      };
    } catch (error) {
      throw new Error(`Registration failed: ${error.message}`);
    }
  }

  /**
   * Login user
   */
  static async login(username, password) {
    try {
      // Find user by username
      const user = await User.findOne({ username });

      if (!user) {
        throw new Error('Invalid username or password');
      }

      // Compare password
      const isPasswordValid = await user.comparePassword(password);

      if (!isPasswordValid) {
        throw new Error('Invalid username or password');
      }

      // Check if user is active
      if (!user.isActive) {
        throw new Error('User account is deactivated');
      }

      // Generate JWT token
      const token = generateToken({
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        department: user.department
      });

      // Update last login
      user.lastLogin = new Date();
      await user.save();

      return {
        token,
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          phone: user.phone,
          role: user.role,
          department: user.department,
          isMember: user.isMember
        }
      };
    } catch (error) {
      throw new Error(`Login failed: ${error.message}`);
    }
  }

  /**
   * Deactivate user account
   */
  static async deactivateUser(username) {
    try {
      const user = await User.findOne({ username });

      if (!user) {
        throw new Error('User not found');
      }

      user.isActive = false;
      await user.save();

      return {
        message: 'User deactivated successfully',
        username: user.username
      };
    } catch (error) {
      throw new Error(`Deactivation failed: ${error.message}`);
    }
  }

  /**
   * Verify user authentication
   */
  static async verifyUser(userId) {
    try {
      const user = await User.findById(userId);

      if (!user || !user.isActive) {
        throw new Error('User not found or inactive');
      }

      return {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        department: user.department
      };
    } catch (error) {
      throw new Error(`Verification failed: ${error.message}`);
    }
  }

  /**
   * Initialize default admin user
   */
  static async initializeDefaultAdmin() {
    try {
      const adminExists = await User.findOne({ username: 'admin' });

      if (adminExists) {
        console.log('ℹ️  Admin user already exists');
        return;
      }

      const adminUser = new User({
        username: 'admin',
        email: 'admin@tpms.local',
        password: 'admin@1234',
        role: 'ADMIN',
        department: 'Administration',
        isMember: true,
        isActive: true
      });

      await adminUser.save();
      console.log('✅ Default admin user created (username: admin, password: admin@1234)');
    } catch (error) {
      console.error('❌ Failed to initialize admin user:', error.message);
    }
  }
}

module.exports = AuthService;
