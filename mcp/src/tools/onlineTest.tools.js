import { z } from 'zod';
import { defineTool } from './define.js';
import { TEST_STATUS, dateRangeShape, objectId, rangeCheck, text } from '../utils/schemas.js';
import { badInput } from '../utils/errors.js';
import { InterviewSchedule, TestResult } from '../models.js';
import { findMany, findOne } from '../utils/db.js';
import { notFound } from '../utils/errors.js';
import { categoryMap, completionStats, listResults, listSchedules, loadSchedule, performanceByCategory, questionStats, resultStats, RESULT_PROJECTION, toResult, toSchedule } from '../services/tests.js';

const P = 'tests:read';
const NOTE_MODEL = 'In this app a "test" is an interview schedule (a test assigned to one candidate) built from one or more test categories (e.g. Java, React). Test categories act as the technology/title.';
const NOTE_SECURITY = 'Questions, answer options, answer keys, candidate answers, test links/tokens and proctoring data are never returned.';
const NOTE_PUBLISH = 'The app has no separate "publish" step: a result exists once the candidate submits, and it is scored automatically (evaluationStatus EVALUATED).';

const scope = {
  testId: objectId.optional().describe('Test (schedule) id'), candidateId: objectId.optional(),
  categoryId: objectId.optional().describe('Test category id'), title: text(80).optional().describe('Test category/technology name, e.g. "Java"'),
};
const scoreRange = { minScore: z.number().min(0).max(100).optional().describe('Minimum percentage'), maxScore: z.number().min(0).max(100).optional().describe('Maximum percentage') };
const check = (a) => {
  if (!rangeCheck(a.fromDate, a.toDate)) throw badInput('fromDate must not be after toDate');
  if (!rangeCheck(a.minScore, a.maxScore)) throw badInput('minScore must not exceed maxScore');
};
const scheduleList = ({ name, title, description, status, sort, extra = {}, note }) => defineTool({
  name, title, description, permission: P, paginated: true,
  input: { ...scope, ...dateRangeShape, ...(status ? {} : { status: z.enum(TEST_STATUS).optional() }), ...extra },
  handler: async (a) => {
    check(a);
    const { items, pagination } = await listSchedules({ ...a, status: status || a.status }, a, sort);
    return { message: `${pagination.total} test(s) found`, data: { tests: items }, pagination, notes: [NOTE_MODEL, ...(note ? [note] : [])] };
  },
});

export const onlineTestTools = [
  scheduleList({ name: 'get_online_tests', title: 'Online tests', description: 'List online tests (assigned to candidates) with filters for candidate, category/technology, status and test date.' }),
  scheduleList({ name: 'get_scheduled_tests', title: 'Scheduled tests', description: 'Tests that are scheduled and not started (status SCHEDULED). Use fromDate/toDate for "today".', status: 'SCHEDULED', sort: { testDate: 1, testTime: 1, _id: 1 } }),
  scheduleList({ name: 'get_active_tests', title: 'Active tests', description: 'Tests in progress right now (status IN_PROGRESS). Returns metadata only, never questions or answers.', status: 'IN_PROGRESS', note: NOTE_SECURITY }),
  scheduleList({ name: 'get_completed_tests', title: 'Completed tests', description: 'Tests that have been completed (status COMPLETED).', status: 'COMPLETED' }),
  scheduleList({ name: 'get_pending_tests', title: 'Pending tests', description: 'Tests assigned but not yet taken (status SCHEDULED), i.e. candidates whose assessment is still pending.', status: 'SCHEDULED', sort: { testDate: 1, testTime: 1, _id: 1 },
    note: 'Pending = scheduled and not yet taken. Past-dated scheduled tests that were never taken are included.' }),

  defineTool({
    name: 'get_test_details', title: 'Test details', permission: P, input: { testId: objectId },
    description: 'Details of one assigned test: candidate, categories, date/time, duration, question count and status. No questions or answers.',
    handler: async ({ testId }) => {
      const [s, cats, result] = await Promise.all([loadSchedule(testId), categoryMap(), findOne(TestResult, { interviewScheduleId: testId }, { _id: 1, percentage: 1, passed: 1 })]);
      return { message: 'Test retrieved successfully', data: { ...toSchedule(s, cats), resultId: result ? String(result._id) : null, resultPercentage: result?.percentage ?? null, resultPassed: result ? result.passed : null }, notes: [NOTE_MODEL, NOTE_SECURITY] };
    },
  }),

  defineTool({
    name: 'get_test_participants', title: 'Test participants', permission: P, paginated: true,
    description: 'Candidates assigned to a test category or a specific test, with their test status.',
    input: { testId: objectId.optional(), categoryId: objectId.optional(), title: text(80).optional(), status: z.enum(TEST_STATUS).optional() },
    handler: async (a) => {
      if (!a.testId && !a.categoryId && !a.title) throw badInput('Provide testId, categoryId or title');
      const { items, pagination } = await listSchedules(a, a);
      return { message: `${pagination.total} participant(s)`, data: { participants: items.map((t) => ({ candidateId: t.candidateId, candidateName: t.candidateName, testId: t.testId, categories: t.categories, testDate: t.testDate, status: t.status })) }, pagination, notes: [NOTE_MODEL] };
    },
  }),

  defineTool({
    name: 'get_test_attempts', title: 'Test attempts', permission: P, paginated: true,
    description: 'Submitted test attempts (results) with score, correct/incorrect/unanswered counts and duration. Filter by test, candidate, category, date and score range.',
    input: { ...scope, ...dateRangeShape, ...scoreRange, passed: z.boolean().optional().describe('true = PASS only, false = FAIL only') },
    handler: async (a) => {
      check(a);
      const { items, pagination } = await listResults(a, a);
      return { message: `${pagination.total} attempt(s) found`, data: { attempts: items }, pagination, notes: [NOTE_PUBLISH, NOTE_SECURITY] };
    },
  }),

  defineTool({
    name: 'get_candidate_test_results', title: 'Candidate test results', permission: P, paginated: true,
    description: 'All test results of one candidate, newest first.',
    input: { candidateId: objectId, ...dateRangeShape },
    handler: async (a) => {
      check(a);
      const { items, pagination } = await listResults(a, a);
      const pendingRows = await findMany(InterviewSchedule, { candidateId: a.candidateId, status: { $in: ['SCHEDULED', 'IN_PROGRESS'] } }, { projection: { status: 1, testDate: 1 }, limit: 20 });
      return { message: items.length ? `${pagination.total} result(s) found` : 'This candidate has no submitted test results', data: { results: items, pendingTests: pendingRows.map((p) => ({ testId: String(p._id), status: p.status, testDate: p.testDate })) }, pagination, notes: [NOTE_PUBLISH, NOTE_SECURITY] };
    },
  }),

  defineTool({
    name: 'get_test_result_summary', title: 'Test result summary', permission: P, input: { resultId: objectId },
    description: 'One submitted result: marks, percentage, pass/fail, question counts, duration and submission time.',
    handler: async ({ resultId }) => {
      const r = await findOne(TestResult, { _id: resultId }, RESULT_PROJECTION);
      if (!r) throw notFound('Result');
      return { message: 'Result retrieved successfully', data: toResult(r, await categoryMap()), notes: [NOTE_PUBLISH, NOTE_SECURITY] };
    },
  }),

  defineTool({
    name: 'get_test_statistics', title: 'Test statistics', permission: P, input: { ...scope, ...dateRangeShape, ...scoreRange },
    description: 'Attempts, unique candidates, average/min/max percentage, pass rate and average duration for the filtered results.',
    handler: async (a) => { check(a); return { message: 'Statistics retrieved successfully', data: await resultStats(a), notes: [NOTE_PUBLISH] }; },
  }),

  defineTool({
    name: 'get_average_test_score', title: 'Average test score', permission: P, input: { ...scope, ...dateRangeShape },
    description: 'Average percentage score (e.g. of the React.js test) over the filtered results.',
    handler: async (a) => {
      check(a);
      const s = await resultStats(a);
      return { message: s.attempts ? `Average score ${s.averagePercentage}% over ${s.attempts} attempt(s)` : 'No attempts match the filters', data: { attempts: s.attempts, averagePercentage: s.averagePercentage } };
    },
  }),

  defineTool({
    name: 'get_test_completion_rate', title: 'Test completion rate', permission: P, input: { ...scope, ...dateRangeShape },
    description: 'How many assigned tests were completed, by status, and the completion rate (e.g. candidates who completed the MERN assessment).',
    handler: async (a) => { check(a); return { message: 'Completion rate retrieved successfully', data: await completionStats(a), notes: [NOTE_MODEL] }; },
  }),

  defineTool({
    name: 'get_test_performance_report', title: 'Test performance report', permission: P, input: { ...dateRangeShape, ...scoreRange },
    description: 'Performance per test category: attempts, average percentage, pass rate, highest and lowest score, plus overall totals.',
    handler: async (a) => {
      check(a);
      const [overall, byCategory, completion] = await Promise.all([resultStats(a), performanceByCategory(a), completionStats(a)]);
      return { message: 'Performance report generated', data: { overall, completion, byCategory, chart: { type: 'bar', labels: byCategory.map((c) => c.category), series: [{ name: 'Average %', values: byCategory.map((c) => c.averagePercentage) }, { name: 'Pass rate %', values: byCategory.map((c) => c.passRate) }] } },
        notes: ['A result that covers several categories is counted under each category; its percentage is the overall score.'] };
    },
  }),

  defineTool({
    name: 'get_question_wise_statistics', title: 'Question-wise statistics', permission: P, paginated: true, input: { ...scope, ...dateRangeShape },
    description: 'How often each question was asked, attempted and answered correctly (hardest first). Reports ids, category and difficulty only; question text and answers are withheld.',
    handler: async (a) => {
      check(a);
      const { items, pagination } = await questionStats(a, a);
      return { message: `${pagination.total} question(s) analysed`, data: { questions: items }, pagination, notes: ['Question wording, options and answer keys are intentionally not returned.'] };
    },
  }),
];

