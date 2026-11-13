import { Schema, model } from 'mongoose';

const jobDescriptionSchema = new Schema({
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
}, { timestamps: true });

export default model('JobDescription', jobDescriptionSchema);
