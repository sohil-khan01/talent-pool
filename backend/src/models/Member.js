import { Schema, model } from 'mongoose';
import bcrypt from 'bcryptjs';

const memberSchema = new Schema(
  {
    username: { type: String, required: true, unique: true, trim: true },
    email:    { type: String, required: true, unique: true },
    password: { type: String, required: true },
    phone:    { type: String, default: '' },
    role:     {
      type: String,
      enum: ['ADMIN', 'MANAGER', 'TEAM_LEAD', 'RECRUITER', 'SENIOR_RECRUITER', 'HR_EXECUTIVE'],
      default: 'RECRUITER',
    },
    department: { type: String, default: '' },
    status:     { type: String, enum: ['ACTIVE', 'INACTIVE', 'DELETED'], default: 'ACTIVE' },
    isActive:   { type: Boolean, default: true },
    createdBy:  { type: Schema.Types.ObjectId, ref: 'Member' },
    lastLogin:  { type: Date },
  },
  { timestamps: true }
);

memberSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

memberSchema.methods.comparePassword = async function (plain) {
  return bcrypt.compare(plain, this.password);
};

memberSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  obj.id = String(obj._id);   // the UI reads member.id
  return obj;
};

export const Member = model('Member', memberSchema);
