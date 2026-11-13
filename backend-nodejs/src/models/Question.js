const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  categoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TestCategory',
    required: true
  },
  text: {
    type: String,
    required: true
  },
  marks: {
    type: Number,
    required: true,
    default: 1
  },
  difficultyLevel: {
    type: String,
    enum: ['EASY', 'MEDIUM', 'HARD'],
    default: 'MEDIUM'
  },
  active: {
    type: Boolean,
    default: true
  },
  explanation: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

module.exports = mongoose.model('Question', questionSchema);
