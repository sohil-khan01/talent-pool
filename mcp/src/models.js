// Model.init is not blocked: mongoose calls it on connect, and with autoIndex/autoCreate off it only waits for the connection.
// Reuses the existing backend Mongoose schemas (single source of truth). Nothing is redefined here.
import { Candidate } from '../../backend/src/models/Candidate.js';
import { Member } from '../../backend/src/models/Member.js';
import { JobDescription } from '../../backend/src/models/JobDescription.js';
import { HiringPipeline } from '../../backend/src/models/HiringPipeline.js';
import { InterviewSchedule } from '../../backend/src/models/InterviewSchedule.js';
import { TestResult } from '../../backend/src/models/TestResult.js';
import { TestCategory } from '../../backend/src/models/TestCategory.js';
import { Question } from '../../backend/src/models/Question.js';
import { EmailTemplate } from '../../backend/src/models/EmailTemplate.js';

export { Candidate, Member, JobDescription, HiringPipeline, InterviewSchedule, TestResult, TestCategory, Question, EmailTemplate };
export const models = { Candidate, Member, JobDescription, HiringPipeline, InterviewSchedule, TestResult, TestCategory, Question, EmailTemplate };

const WRITE_STATICS = [
  'create', 'insertMany', 'bulkWrite', 'bulkSave', 'updateOne', 'updateMany', 'replaceOne', 'findOneAndUpdate',
  'findByIdAndUpdate', 'findOneAndReplace', 'findOneAndDelete', 'findByIdAndDelete', 'findOneAndRemove', 'findByIdAndRemove',
  'deleteOne', 'deleteMany', 'remove', 'createCollection', 'createIndexes', 'ensureIndexes', 'syncIndexes', 'diffIndexes', 'cleanIndexes',
];
const WRITE_INSTANCE = ['save', 'remove', 'deleteOne', 'updateOne', 'replaceOne'];

export class ReadOnlyViolation extends Error {
  constructor(what) { super(`Write operation blocked (read-only server): ${what}`); this.name = 'ReadOnlyViolation'; }
}

/** Defence in depth: application-level block. The database user should ALSO be read-only (see README). */
export function lockModels() {
  for (const [name, Model] of Object.entries(models)) {
    for (const fn of WRITE_STATICS) {
      Object.defineProperty(Model, fn, { configurable: true, writable: true, value: () => { throw new ReadOnlyViolation(`${name}.${fn}`); } });
    }
    for (const fn of WRITE_INSTANCE) {
      Object.defineProperty(Model.prototype, fn, { configurable: true, writable: true, value: () => { throw new ReadOnlyViolation(`${name}#${fn}`); } });
    }
  }
}
