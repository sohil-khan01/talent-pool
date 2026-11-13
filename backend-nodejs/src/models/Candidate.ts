import { Schema, model, Document } from 'mongoose';
import { CandidateSource, ThreadType } from '@types/index';

export interface ICandidate extends Document {
  userId: string;
  resume?: Buffer;
  resumeFileName?: string;
  resumeFileType?: string;
  profileImage?: string;
  threadType: ThreadType;
  source: CandidateSource;
  extractedData?: {
    skills: string[];
    experience: Array<{
      company: string;
      position: string;
      duration: string;
    }>;
    education: Array<{
      degree: string;
      institution: string;
      yearOfCompletion?: Date;
    }>;
  };
  createdAt: Date;
  updatedAt: Date;
}

const candidateSchema = new Schema<ICandidate>(
  {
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
      experience: [
        {
          company: String,
          position: String,
          duration: String
        }
      ],
      education: [
        {
          degree: String,
          institution: String,
          yearOfCompletion: Date
        }
      ]
    },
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

export const Candidate = model<ICandidate>('Candidate', candidateSchema);
