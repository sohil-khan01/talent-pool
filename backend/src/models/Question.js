import { Schema, model } from 'mongoose';

const questionSchema = new Schema(
  {
    categoryId:  { type: Schema.Types.ObjectId, ref: 'TestCategory', required: true },
    text:        { type: String, required: true },
    options:     [
      {
        text:      { type: String, required: true },
        isCorrect: { type: Boolean, default: false },
      },
    ],
    difficultyLevel: { type: String, enum: ['EASY', 'MEDIUM', 'HARD'], default: 'MEDIUM' },
    marks:   { type: Number, default: 1 },
    isActive:{ type: Boolean, default: true },
    explanation: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Question = model('Question', questionSchema);
