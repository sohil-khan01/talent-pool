import { Schema, model, Document } from 'mongoose';
import bcrypt from 'bcryptjs';
import { UserRole, CandidateSource, ThreadType } from '@types/index';

export interface IUser extends Document {
  username: string;
  email: string;
  password: string;
  phone?: string;
  department?: string;
  role: UserRole;
  profilePicture?: string;
  isMember: boolean;
  source: CandidateSource;
  threadType: ThreadType;
  professionalSummary?: string;
  education: Array<{
    degree: string;
    institution: string;
    yearOfCompletion?: Date;
  }>;
  experience: Array<{
    company: string;
    position: string;
    duration: string;
    skills: string[];
    responsibilities?: string;
  }>;
  projects: Array<{
    title: string;
    description: string;
  }>;
  skills: string[];
  referredBy?: string;
  isActive: boolean;
  lastLogin?: Date;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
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
    education: [
      {
        degree: String,
        institution: String,
        yearOfCompletion: Date
      }
    ],
    experience: [
      {
        company: String,
        position: String,
        duration: String,
        skills: [String],
        responsibilities: String
      }
    ],
    projects: [
      {
        title: String,
        description: String
      }
    ],
    skills: [String],
    referredBy: {
      type: Schema.Types.ObjectId,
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
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error as Error);
  }
});

// Method to compare passwords
userSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Method to get user info without password
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

export const User = model<IUser>('User', userSchema);
