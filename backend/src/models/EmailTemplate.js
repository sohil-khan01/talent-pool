import { Schema, model } from 'mongoose';

const emailTemplateSchema = new Schema(
  {
    name:    { type: String, required: true, unique: true },
    subject: { type: String, required: true },
    body:    { type: String, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'Member' },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

export const EmailTemplate = model('EmailTemplate', emailTemplateSchema);
