import { Schema, model } from 'mongoose';

const testCategorySchema = new Schema(
  {
    name:        { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    passingMarks:{ type: Number, default: 40 },
    totalMarks:  { type: Number, default: 100 },
    duration:    { type: Number, default: 60 }, // minutes
    isActive:    { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const TestCategory = model('TestCategory', testCategorySchema);
