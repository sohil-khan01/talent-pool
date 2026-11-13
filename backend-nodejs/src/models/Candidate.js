import { Schema, model } from 'mongoose';

const candidateSchema = new Schema({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  resume: {
    type: Buffer,
    select: false
  },
  resumeFileName: String,
  resumeFileType: String,
  profileImage: String,
  threadType: {
    type: String,
    enum: ['ACTIVE', 'PASSIVE'],
    default: 'ACTIVE'
  },
  source: {
    type: String,
    enum: ['REFERRAL', 'DIRECT_APPLY', 'LINKEDIN_SOURCED', 'JOB_PORTAL', 'CAMPUS_HIRE', 'AGENCY', 'INTERNAL_TRANSFER'],
    default: 'DIRECT_APPLY'
  },
  extractedData: {
    skills: [String],
    experience: [{
      company: String,
      position: String,
      duration: String
    }],
    education: [{
      degree: String,
      institution: String,
      yearOfCompletion: Date
    }]
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

export default model('Candidate', candidateSchema);
