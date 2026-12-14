import { Schema, model } from 'mongoose';

const interviewScheduleSchema = new Schema(
  {
    candidateId:        { type: Schema.Types.ObjectId, ref: 'Candidate', required: true },
    candidateName:      { type: String, default: '' },
    candidateEmail:     { type: String, default: '' },
    categoryIds:        [{ type: Schema.Types.ObjectId, ref: 'TestCategory' }],
    difficultyLevels:   [{ type: String, enum: ['EASY', 'MEDIUM', 'HARD'] }],
    scheduledAt:        { type: Date },
    testDate:           { type: String, default: '' },
    testTime:           { type: String, default: '10:00' },
    testDurationMinutes:{ type: Number, default: 60 },
    maxQuestion:        { type: Number, default: 10 },
    interviewer:        { type: String, default: '' },
    interviewerName:    { type: String, default: '' },
    interviewLocation:  { type: String, default: 'Online' },
    location:           { type: String, default: 'Online' },
    status:             {
      type: String,
      enum: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'],
      default: 'SCHEDULED',
    },
    remarks:            { type: String, default: '' },
    notes:              { type: String, default: '' },
    testLinkSent:       { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const InterviewSchedule = model('InterviewSchedule', interviewScheduleSchema);
