// Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { periodFromText, rangeFor, customRange, parseDateOnly } from '../src/period.js';
import { buildActivityReport, headline } from '../src/report.js';

const NOW = new Date(2026, 11, 15, 16, 30);          // Tuesday 15 Dec 2026, 4:30 pm
const day = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const span = (r) => `${day(r.from)}..${day(new Date(+r.to - 1))}`;

test('Hinglish and English periods', () => {
  const cases = [
    ['aaj kitne candidate aaye', '2026-12-15..2026-12-15'],
    ['how many candidates came today', '2026-12-15..2026-12-15'],
    ['kal kitne candidate aaye', '2026-12-14..2026-12-14'],
    ['parso ka result', '2026-12-13..2026-12-13'],
    ['pichle 3 din me kitne candidate aaye', '2026-12-13..2026-12-15'],
    ['last 7 days results', '2026-12-09..2026-12-15'],
    ['is hafte kitne log pass hue', '2026-12-14..2026-12-15'],
    ['pichle hafte ka report', '2026-12-07..2026-12-13'],
    ['is mahine ke results', '2026-12-01..2026-12-15'],
    ['pichle mahine kitne aaye', '2026-11-01..2026-11-30'],
    ['10 dec ko kya hua', '2026-12-10..2026-12-10'],
    ['2026-12-01 se 2026-12-10 tak', '2026-12-01..2026-12-10'],
    ['12/12/2026 ka report', '2026-12-12..2026-12-12'],
  ];
  for (const [text, expected] of cases) assert.equal(span(periodFromText(text, NOW)), expected, text);
  assert.equal(periodFromText('java developer chahiye', NOW), null);
});

test('named ranges and custom ranges', () => {
  assert.equal(span(rangeFor('this_week', NOW)), '2026-12-14..2026-12-15');
  assert.equal(span(customRange(parseDateOnly('2026-12-10'), parseDateOnly('2026-12-12'))), '2026-12-10..2026-12-12');
  assert.equal(parseDateOnly('2026-02-31'), null);
  assert.throws(() => customRange(parseDateOnly('2026-12-12'), parseDateOnly('2026-12-10')), /before/);
  assert.throws(() => rangeFor('banana'), /Unknown period/);
});

test('activity report: new candidates, their test status and the results in the period', async () => {
  const at = (h) => new Date(2026, 11, 15, h).toISOString();
  const old = new Date(2026, 10, 1).toISOString();
  const api = {
    '/candidate/all': { page: { content: [
      { id: 'c1', name: 'Asha', email: 'a@x.io', title: 'Dev', createdAt: at(10), candidateSource: 'REFERRAL' },
      { id: 'c2', name: 'Ravi', email: 'r@x.io', createdAt: at(11) },
      { id: 'c3', name: 'Old Timer', email: 'o@x.io', createdAt: old },
    ] } },
    '/test-results': [
      { resultId: 'r1', candidateId: 'c1', user: { id: 'c1', name: 'Asha', email: 'a@x.io' }, passStatus: 'PASS', percentageScore: 80, obtainedMarks: 40, totalMarks: 50, testDurationSeconds: 600, submissionReason: 'MANUAL_SUBMIT', createdDate: at(12) },
      { resultId: 'r2', candidateId: 'c3', user: { id: 'c3', name: 'Old Timer', email: 'o@x.io' }, passStatus: 'FAIL', percentageScore: 20, obtainedMarks: 10, totalMarks: 50, testDurationSeconds: 300, submissionReason: 'TAB_SWITCH', createdDate: at(13) },
      { resultId: 'r3', candidateId: 'c3', user: { id: 'c3', name: 'Old Timer' }, passStatus: 'PASS', percentageScore: 90, obtainedMarks: 45, totalMarks: 50, createdDate: old },
    ],
    '/interview-schedules': [
      { interviewId: 's1', candidateId: 'c2', user: { id: 'c2', name: 'Ravi' }, status: 'SCHEDULED', testDate: '2026-12-15', testTime: '15:00', categoryNames: ['Java'], testLinkSent: true, createdAt: at(11) },
    ],
  };
  const client = { get: async (p) => api[p] };
  const r = await buildActivityReport(client, rangeFor('today', NOW));
  assert.equal(r.newCandidates.count, 2);
  assert.deepEqual(r.newCandidates.list.map((c) => c.test.text), ['Test scheduled', 'PASS 80%'].reverse());
  assert.equal(r.results.count, 2);
  assert.equal(r.results.passed, 1);
  assert.equal(r.results.failed, 1);
  assert.equal(r.results.averagePercentage, 50);
  assert.equal(r.results.list.find((x) => x.resultId === 'r1').newCandidate, true);
  assert.equal(r.results.list.find((x) => x.resultId === 'r2').newCandidate, false);
  assert.equal(r.testsScheduledForPeriod.count, 1);
  assert.match(headline(r), /2 naya candidate aaya, 2 test ka result aaya \(1 pass, 1 fail, average 50%\)/);
  const empty = await buildActivityReport(client, rangeFor('yesterday', NOW));
  assert.equal(empty.newCandidates.count, 0);
  assert.equal(empty.results.averagePercentage, null);
  assert.match(headline(empty), /koi test result nahi aaya/);
});
