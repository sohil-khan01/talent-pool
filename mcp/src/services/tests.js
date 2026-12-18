import { InterviewSchedule, TestCategory, TestResult, Question } from '../models.js';
import { aggregate, aggregatePage, countDocs, findMany, findOne, oid, pageInfo } from '../utils/db.js';
import { cleanText } from '../utils/sanitize.js';
import { dateCondition } from '../utils/time.js';
import { containsRe } from './candidates.js';
import { notFound } from '../utils/errors.js';

export const round1 = (n) => (n == null ? null : Math.round(n * 10) / 10);

export const categoryMap = async () => new Map((await findMany(TestCategory, {}, { projection: { name: 1, duration: 1, totalMarks: 1, passingMarks: 1, isActive: 1 }, limit: 100 })).map((c) => [String(c._id), c]));

/** Category ids whose name contains the text (e.g. "java", "MERN"). Empty array = no such test category. */
export async function categoryIdsLike(term) {
  const rows = await findMany(TestCategory, { name: containsRe(term) }, { projection: { _id: 1 }, limit: 50 });
  return rows.map((r) => r._id);
}

/** Filter for InterviewSchedule (a test assigned to a candidate). testDate is stored as a YYYY-MM-DD string. */
export async function scheduleFilter(a = {}) {
  const f = {};
  if (a.status) f.status = Array.isArray(a.status) ? { $in: a.status } : a.status;
  if (a.candidateId) f.candidateId = oid(a.candidateId);
  if (a.testId) f._id = oid(a.testId);
  if (a.categoryId) f.categoryIds = oid(a.categoryId);
  if (a.title) f.categoryIds = { $in: await categoryIdsLike(a.title) };
  if (a.fromDate || a.toDate) f.testDate = { ...(a.fromDate ? { $gte: a.fromDate } : {}), ...(a.toDate ? { $lte: a.toDate } : {}) };
  return f;
}

export async function resultFilter(a = {}) {
  const f = {};
  if (a.testId) f.interviewScheduleId = oid(a.testId);
  if (a.candidateId) f.candidateId = oid(a.candidateId);
  const catIds = a.categoryId ? [oid(a.categoryId)] : a.title ? await categoryIdsLike(a.title) : null;
  if (catIds) f.$or = [{ categoryId: { $in: catIds } }, { categoryIds: { $in: catIds } }];
  const d = dateCondition(a.fromDate, a.toDate); if (d) f.createdAt = d;
  if (a.minScore !== undefined || a.maxScore !== undefined) f.percentage = { ...(a.minScore !== undefined ? { $gte: a.minScore } : {}), ...(a.maxScore !== undefined ? { $lte: a.maxScore } : {}) };
  if (a.passed !== undefined) f.passed = a.passed;
  return f;
}

export const toSchedule = (s, cats) => ({
  testId: String(s._id), candidateId: String(s.candidateId), candidateName: cleanText(s.candidateName, 120),
  categories: (s.categoryIds || []).map((id) => cleanText(cats.get(String(id))?.name || 'Unknown category', 80)),
  difficultyLevels: s.difficultyLevels || [], testDate: s.testDate || null, testTime: s.testTime || null,
  durationMinutes: s.testDurationMinutes, maxQuestions: s.maxQuestion, status: s.status, invitationSent: Boolean(s.testLinkSent),
});

const SCHEDULE_PROJECTION = { candidateId: 1, candidateName: 1, categoryIds: 1, difficultyLevels: 1, testDate: 1, testTime: 1, testDurationMinutes: 1, maxQuestion: 1, status: 1, testLinkSent: 1 };

export async function listSchedules(args, { page, limit }, sort = { testDate: -1, testTime: -1, _id: -1 }) {
  const f = await scheduleFilter(args);
  const [total, rows, cats] = await Promise.all([
    countDocs(InterviewSchedule, f),
    findMany(InterviewSchedule, f, { projection: SCHEDULE_PROJECTION, sort, skip: (page - 1) * limit, limit }),
    categoryMap(),
  ]);
  return { items: rows.map((r) => toSchedule(r, cats)), pagination: pageInfo(page, limit, total) };
}

export async function loadSchedule(testId) {
  const s = await findOne(InterviewSchedule, { _id: testId }, SCHEDULE_PROJECTION);
  if (!s) throw notFound('Test');
  return s;
}

export const toResult = (r, cats) => ({
  resultId: String(r._id), testId: r.interviewScheduleId ? String(r.interviewScheduleId) : null, candidateId: String(r.candidateId), candidateName: cleanText(r.candidateName, 120),
  categories: [...new Set([r.categoryId, ...(r.categoryIds || [])].filter(Boolean).map((id) => cleanText(cats.get(String(id))?.name || 'Unknown category', 80)))],
  totalQuestions: r.totalQuestions, attemptedQuestions: r.attempted, correctAnswers: r.correct, incorrectAnswers: r.wrong, unansweredQuestions: r.unattempted,
  totalMarks: r.totalMarks, obtainedMarks: r.score, percentage: round1(r.percentage), passPercentage: r.passPercentage, result: r.passed ? 'PASS' : 'FAIL',
  durationSeconds: r.timeTaken, startedAt: r.testStartTime || null, submittedAt: r.testEndTime || r.createdAt, submissionReason: r.submissionReason,
  evaluationStatus: 'EVALUATED',
});

// answers[] is never selected: it holds the candidate's chosen options per question.
export const RESULT_PROJECTION = { interviewScheduleId: 1, candidateId: 1, candidateName: 1, categoryId: 1, categoryIds: 1, totalQuestions: 1, attempted: 1, correct: 1, wrong: 1, unattempted: 1, score: 1, totalMarks: 1, percentage: 1, passPercentage: 1, passed: 1, timeTaken: 1, submissionReason: 1, testStartTime: 1, testEndTime: 1, createdAt: 1 };

export async function listResults(args, { page, limit }) {
  const f = await resultFilter(args);
  const [total, rows, cats] = await Promise.all([
    countDocs(TestResult, f),
    findMany(TestResult, f, { projection: RESULT_PROJECTION, sort: { createdAt: -1, _id: -1 }, skip: (page - 1) * limit, limit }),
    categoryMap(),
  ]);
  return { items: rows.map((r) => toResult(r, cats)), pagination: pageInfo(page, limit, total), total };
}

export async function resultStats(args = {}) {
  const f = await resultFilter(args);
  const [row] = await aggregate(TestResult, [{ $match: f }, { $group: { _id: null, attempts: { $sum: 1 }, avgPct: { $avg: '$percentage' }, minPct: { $min: '$percentage' }, maxPct: { $max: '$percentage' }, passed: { $sum: { $cond: ['$passed', 1, 0] } }, avgSeconds: { $avg: '$timeTaken' }, candidates: { $addToSet: '$candidateId' } } }]);
  if (!row) return { attempts: 0, uniqueCandidates: 0, averagePercentage: null, minPercentage: null, maxPercentage: null, passed: 0, failed: 0, passRate: null, averageDurationSeconds: null };
  return { attempts: row.attempts, uniqueCandidates: row.candidates.length, averagePercentage: round1(row.avgPct), minPercentage: round1(row.minPct), maxPercentage: round1(row.maxPct), passed: row.passed, failed: row.attempts - row.passed, passRate: round1((row.passed / row.attempts) * 100), averageDurationSeconds: Math.round(row.avgSeconds || 0) };
}

export async function completionStats(args = {}) {
  const f = await scheduleFilter({ ...args, status: undefined });
  const rows = await aggregate(InterviewSchedule, [{ $match: f }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
  const by = Object.fromEntries(rows.map((r) => [r._id, r.count]));
  const total = Object.values(by).reduce((a, b) => a + b, 0);
  const completed = by.COMPLETED || 0;
  const due = total - (by.CANCELLED || 0);
  return { totalAssigned: total, byStatus: by, completed, completionRate: due ? round1((completed / due) * 100) : null, basis: 'completed / (assigned - cancelled)' };
}

const CATS = { $cond: [{ $gt: [{ $size: { $ifNull: ['$categoryIds', []] } }, 0] }, '$categoryIds', [{ $ifNull: ['$categoryId', null] }]] };

export async function performanceByCategory(args = {}) {
  const f = await resultFilter(args);
  const [rows, cats] = await Promise.all([
    aggregate(TestResult, [{ $match: f }, { $addFields: { cat: CATS } }, { $unwind: '$cat' }, { $group: { _id: '$cat', attempts: { $sum: 1 }, avgPct: { $avg: '$percentage' }, passed: { $sum: { $cond: ['$passed', 1, 0] } }, best: { $max: '$percentage' }, worst: { $min: '$percentage' } } }, { $sort: { attempts: -1 } }]),
    categoryMap(),
  ]);
  return rows.map((r) => ({ category: cleanText(cats.get(String(r._id))?.name || 'Unknown category', 80), attempts: r.attempts, averagePercentage: round1(r.avgPct), passRate: round1((r.passed / r.attempts) * 100), highestPercentage: round1(r.best), lowestPercentage: round1(r.worst) }));
}

/** Per-question accuracy. Question text and options are deliberately NOT returned (exam content). */
export async function questionStats(args, { page, limit }) {
  const f = await resultFilter(args);
  const { rows, total } = await aggregatePage(TestResult, [
    { $match: f }, { $unwind: '$answers' },
    { $group: { _id: '$answers.questionId', appeared: { $sum: 1 }, attempted: { $sum: { $cond: [{ $gte: ['$answers.selected', 0] }, 1, 0] } }, correct: { $sum: { $cond: ['$answers.isCorrect', 1, 0] } } } },
    { $lookup: { from: Question.collection.name, localField: '_id', foreignField: '_id', as: 'q' } },
    { $addFields: { q: { $first: '$q' }, correctRate: { $cond: [{ $gt: ['$attempted', 0] }, { $multiply: [{ $divide: ['$correct', '$attempted'] }, 100] }, null] } } },
    { $project: { appeared: 1, attempted: 1, correct: 1, correctRate: 1, categoryId: '$q.categoryId', difficulty: '$q.difficultyLevel', marks: '$q.marks' } },
  ], { page, limit, sort: { correctRate: 1, appeared: -1, _id: 1 } });
  const cats = await categoryMap();
  return { items: rows.map((r) => ({ questionId: String(r._id), category: r.categoryId ? cleanText(cats.get(String(r.categoryId))?.name || 'Unknown category', 80) : null, difficulty: r.difficulty || null, marks: r.marks ?? null, timesAsked: r.appeared, timesAttempted: r.attempted, timesCorrect: r.correct, correctRatePercent: round1(r.correctRate) })), pagination: pageInfo(page, limit, total) };
}

