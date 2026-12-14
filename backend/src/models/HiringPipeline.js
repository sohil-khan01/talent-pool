import { Schema, model } from 'mongoose';

const hiringPipelineSchema = new Schema(
  {
    jobId:       { type: Schema.Types.ObjectId, ref: 'JobDescription', required: true },
    candidateId: { type: Schema.Types.ObjectId, ref: 'Candidate', required: true },
    stage: {
      type: String,
      enum: ['applied', 'screening', 'online_test', 'interview', 'selected', 'rejected'],
      default: 'applied',
    },
    score:       { type: Number, default: 0 },
    notes:       { type: String, default: '' },
    movedAt:     { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// One candidate per job
hiringPipelineSchema.index({ jobId: 1, candidateId: 1 }, { unique: true });

export const HiringPipeline = model('HiringPipeline', hiringPipelineSchema);
