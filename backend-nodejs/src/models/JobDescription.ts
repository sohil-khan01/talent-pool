import { Schema, model, Document } from 'mongoose';
import { JobStatus } from '@types/index';

export interface IJobDescription extends Document {
  title: string;
  description: string;
  originalDescription?: string;
  optimizedDescription?: string;
  status: JobStatus;
  aiScore?: number;
  skills?: string[];
  experience?: string;
  qualifications?: string;
  salary?: string;
  location?: string;
  createdAt: Date;
  updatedAt: Date;
}

const jobDescriptionSchema = new Schema<IJobDescription>(
  {
    title: {
      type: String,
      required: true
    },
    description: {
      type: String,
      required: true
    },
    originalDescription: String,
    optimizedDescription: String,
    status: {
      type: String,
      enum: ['SUCCESS', 'FAILED'],
      default: 'SUCCESS'
    },
    aiScore: {
      type: Number,
      min: 0,
      max: 100
    },
    skills: [String],
    experience: String,
    qualifications: String,
    salary: String,
    location: String,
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

export const JobDescription = model<IJobDescription>('JobDescription', jobDescriptionSchema);
