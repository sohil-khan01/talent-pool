const mongoose = require('mongoose');

const questionOptionSchema = new mongoose.Schema({
  questionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Question',
    required: true
  },
  optionLetter: {
    type: String,
    enum: ['A', 'B', 'C', 'D'],
    required: true
  },
  optionText: {
    type: String,
    required: true
  },
  isCorrect: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

// Unique constraint: One option letter per question
questionOptionSchema.index({ questionId: 1, optionLetter: 1 }, { unique: true });

module.exports = mongoose.model('QuestionOption', questionOptionSchema);
