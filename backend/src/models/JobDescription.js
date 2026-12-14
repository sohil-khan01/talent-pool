import { Schema, model } from 'mongoose';

const jobDescriptionSchema = new Schema(
  {
    title:                { type: String, required: true },
    originalDescription:  { type: String, default: '' },
    optimizedDescription: { type: String, default: '' },
    skills:               [String],
    experience:           { type: String, default: '' },
    status:               { type: String, enum: ['SUCCESS', 'FAILED', 'PENDING'], default: 'PENDING' },
    createdBy:            { type: Schema.Types.ObjectId, ref: 'Member' },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

// The UI was written for a backend that called these two fields optimizedJd / originalContent
jobDescriptionSchema.virtual('optimizedJd').get(function () { return this.optimizedDescription; });
jobDescriptionSchema.virtual('originalContent').get(function () { return this.originalDescription; });

export const JobDescription = model('JobDescription', jobDescriptionSchema);
