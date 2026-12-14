import { Member } from '../models/Member.js';
import { generateToken } from '../config/jwt.js';

export class AuthService {
  static async login(username, password) {
    const member = await Member.findOne({
      $or: [{ username }, { email: username }],
    });

    if (!member) throw Object.assign(new Error('Invalid username or password'), { status: 401 });

    const valid = await member.comparePassword(password);
    if (!valid) throw Object.assign(new Error('Invalid username or password'), { status: 401 });

    if (!member.isActive || member.status === 'INACTIVE' || member.status === 'DELETED') {
      throw Object.assign(new Error('Account is inactive. Please contact your administrator.'), { status: 403 });
    }

    const token = generateToken({
      id: member._id,
      username: member.username,
      email: member.email,
      role: member.role,
      department: member.department,
    });

    member.lastLogin = new Date();
    await member.save();

    return {
      token,
      user: {
        id: member._id,
        username: member.username,
        name: member.username,
        email: member.email,
        phone: member.phone,
        role: member.role,
        department: member.department,
        status: member.status,
      },
    };
  }

  static async initializeDefaultAdmin() {
    const exists = await Member.findOne({ username: 'admin' });
    if (exists) { console.log('ℹ  Admin user already exists'); return; }

    await Member.create({
      username: 'admin',
      email: 'admin@tpms.local',
      password: 'admin@1234',
      role: 'ADMIN',
      department: 'Administration',
      status: 'ACTIVE',
      isActive: true,
    });
    console.log('✅ Default admin created  (username: admin  password: admin@1234)');
  }
}
