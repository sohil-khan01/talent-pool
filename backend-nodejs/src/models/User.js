const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3
  },
  email: {
    type: String,
    required: true,
    unique: true,
    match: /.+\@.+\..+/
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  phone: String,
  department: String,
  role: {
    type: String,
    enum: ['ADMIN', 'MANAGER', 'TEAM_LEAD', 'RECRUITER', 'SENIOR_RECRUITER', 'HR_EXECUTIVE'],
    default: 'RECRUITER'
  },
  profilePicture: String,
  isMember: {
    type: Boolean,
    default: false
  },
  source: {
    type: String,
    enum: ['REFERRAL', 'DIRECT_APPLY', 'LINKEDIN_SOURCED', 'JOB_PORTAL', 'CAMPUS_HIRE', 'AGENCY', 'INTERNAL_TRANSFER'],
    default: 'DIRECT_APPLY'
  },
  threadType: {
    type: String,
    enum: ['ACTIVE', 'PASSIVE'],
    default: 'ACTIVE'
  },
  professionalSummary: String,
  education: [{
    degree: String,
    institution: String,
    yearOfCompletion: Date
  }],
  experience: [{
    company: String,
    position: String,
    duration: String,
    skills: [String],
    responsibilities: String
  }],
  projects: [{
    title: String,
    description: String
  }],
  skills: [String],
  referredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: Date,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Method to compare passwords
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Method to get user info without password
userSchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
