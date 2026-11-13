const mongoose = require('mongoose');

const stageRecordSchema = new mongoose.Schema({
  stage: String,
  startDate: Date,
  endDate: Date,
  feedback: String,
  rating: Number,
  interviewerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
});

const hiringProgressSchema = new mongoose.Schema({
  candidateId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Candidate',
    required: true
  },
  jobId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'JobDescription',
    required: true
  },
  currentStage: {
    type: String,
    enum: ['APPLIED', 'SCREENING', 'ONLINE_TEST', 'INTERVIEW', 'SELECTED', 'REJECTED'],
    default: 'APPLIED'
  },
  status: {
    type: String,
    enum: ['IN_PIPELINE', 'CLEARED', 'REJECTED', 'ON_HOLD', 'WITHDRAWN'],
    default: 'IN_PIPELINE'
  },
  stageRecords: [stageRecordSchema],
  rejectionReason: String,
  holdReason: String,
  recruiterId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  appliedDate: {
    type: Date,
    default: Date.now
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

// Unique constraint: One candidate can only be in pipeline for one job with specific status
hiringProgressSchema.index({ candidateId: 1, jobId: 1, status: 1 }, { unique: true });

module.exports = mongoose.model('CandidateHiringProgress', hiringProgressSchema);
