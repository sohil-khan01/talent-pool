import { Schema, model } from 'mongoose';

// New fields all have defaults, so results written before they existed still load fine.
const testResultSchema = new Schema(
  {
    candidateId:        { type: Schema.Types.ObjectId, ref: 'Candidate', required: true },
    interviewScheduleId:{ type: Schema.Types.ObjectId, ref: 'InterviewSchedule' },
    categoryId:         { type: Schema.Types.ObjectId, ref: 'TestCategory' },
    categoryIds:        [{ type: Schema.Types.ObjectId, ref: 'TestCategory' }],
    candidateName:      { type: String, default: '' },
    candidateEmail:     { type: String, default: '' },
    totalQuestions:     { type: Number, default: 0 },
    attempted:          { type: Number, default: 0 },
    correct:            { type: Number, default: 0 },
    wrong:              { type: Number, default: 0 },
    unattempted:        { type: Number, default: 0 },
    score:              { type: Number, default: 0 },   // marks obtained
    totalMarks:         { type: Number, default: 0 },
    percentage:         { type: Number, default: 0 },
    passPercentage:     { type: Number, default: 40 },  // threshold that was applied
    passed:             { type: Boolean, default: false },
    timeTaken:          { type: Number, default: 0 },   // seconds
    submissionReason:   { type: String, default: 'MANUAL_SUBMIT' },
    testStartTime:      { type: Date },
    testEndTime:        { type: Date },
    answers: [
      {
        questionId:    { type: Schema.Types.ObjectId, ref: 'Question' },
        selected:      { type: Number, default: -1 },   // 0-based option index, -1 = not attempted
        isCorrect:     { type: Boolean, default: false },
        marksObtained: { type: Number, default: 0 },
      },
    ],
  },
  { timestamps: true }
);

export const TestResult = model('TestResult', testResultSchema);
