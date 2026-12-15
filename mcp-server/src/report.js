/**
 * "Who came in and how did they do": new candidates in a period, the online-test results in that period, and the tests
 * scheduled for it. Built only from the website's existing API, so it works with the production backend as it is.
 */
const asList = (data) => (Array.isArray(data) ? data : data?.content || data?.page?.content || []);
const inRange = (value, range) => {
  const t = +new Date(value);
  return Number.isFinite(t) && t >= +range.from && t < +range.to;
};
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const round1 = (n) => Math.round(n * 10) / 10;

export const buildActivityReport = async (client, range) => {
  const [candidatePage, results, schedules] = await Promise.all([
    client.get('/candidate/all', { page: 0, size: 1000, sortBy: 'createdAt', sortDir: 'desc' }),
    client.get('/test-results'),
    client.get('/interview-schedules'),
  ]);
  const candidates = asList(candidatePage.page || candidatePage);
  const resultList = asList(results);
  const scheduleList = asList(schedules);

  // newest result and newest schedule of every person, to show "how did they do" next to each new candidate
  const latestResult = new Map();
  for (const r of resultList) {
    const key = String(r.candidateId || r.user?.id || '');
    const prev = latestResult.get(key);
    if (key && (!prev || +new Date(r.createdDate) > +new Date(prev.createdDate))) latestResult.set(key, r);
  }
  const latestSchedule = new Map();
  for (const s of scheduleList) {
    const key = String(s.candidateId || s.user?.id || '');
    const prev = latestSchedule.get(key);
    if (key && (!prev || +new Date(s.createdAt) > +new Date(prev.createdAt))) latestSchedule.set(key, s);
  }
  const testStatus = (id) => {
    const r = latestResult.get(String(id));
    if (r) return { state: r.passStatus, percentage: r.percentageScore, text: `${r.passStatus} ${r.percentageScore}%` };
    const s = latestSchedule.get(String(id));
    if (s) return { state: s.status, text: `Test ${s.status.toLowerCase().replace('_', ' ')}` };
    return { state: 'NO_TEST', text: 'No test yet' };
  };

  const fresh = candidates.filter((c) => inRange(c.createdAt, range));
  const newIds = new Set(fresh.map((c) => String(c.id || c._id)));
  const newCandidates = fresh.map((c) => ({
    candidateId: String(c.id || c._id),
    name: c.name,
    email: c.email,
    title: c.title || '',
    source: c.candidateSource || c.source || '',
    addedAt: c.createdAt,
    test: testStatus(c.id || c._id),
  }));

  const done = resultList.filter((r) => inRange(r.createdDate, range)).sort((a, b) => +new Date(b.createdDate) - +new Date(a.createdDate));
  const passed = done.filter((r) => r.passStatus === 'PASS').length;
  const resultRows = done.map((r) => ({
    resultId: r.resultId,
    candidateId: String(r.candidateId || r.user?.id || ''),
    candidate: r.user?.name,
    email: r.user?.email,
    marks: `${r.obtainedMarks}/${r.totalMarks}`,
    percentage: r.percentageScore,
    status: r.passStatus,
    secondsTaken: r.testDurationSeconds,
    submittedBy: r.submissionReason,
    submittedAt: r.createdDate,
    newCandidate: newIds.has(String(r.candidateId || r.user?.id || '')),
  }));

  const fromDay = iso(range.from);
  const lastDay = iso(new Date(+range.to - 1));
  const due = scheduleList
    .filter((s) => s.testDate && s.testDate >= fromDay && s.testDate <= lastDay)
    .map((s) => ({ scheduleId: s.interviewId, candidate: s.user?.name, email: s.user?.email, date: s.testDate, time: s.testTime, status: s.status, categories: s.categoryNames, linkSent: !!s.testLinkSent }));

  return {
    period: { label: range.label, from: range.from.toISOString(), to: range.to.toISOString() },
    newCandidates: { count: newCandidates.length, list: newCandidates },
    results: {
      count: resultRows.length,
      passed,
      failed: resultRows.length - passed,
      averagePercentage: resultRows.length ? round1(resultRows.reduce((a, r) => a + (Number(r.percentage) || 0), 0) / resultRows.length) : null,
      list: resultRows,
    },
    testsScheduledForPeriod: { count: due.length, list: due },
  };
};

// ── text for the terminal ────────────────────────────────────────────────────
const clock = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
const stamp = (iso) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });
const mmss = (s) => (Number.isFinite(Number(s)) ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` : '');

export const headline = (r) => {
  const bits = [`${r.newCandidates.count} naya candidate aaya`];
  bits.push(r.results.count
    ? `${r.results.count} test ka result aaya (${r.results.passed} pass, ${r.results.failed} fail${r.results.averagePercentage != null ? `, average ${r.results.averagePercentage}%` : ''})`
    : 'koi test result nahi aaya');
  if (r.testsScheduledForPeriod.count) bits.push(`${r.testsScheduledForPeriod.count} test is period ke liye scheduled hai`);
  return `${r.period.label}: ${bits.join(', ')}.`;
};

export const renderReport = (r, table, { candidates = true, results = true } = {}) => {
  const parts = [headline(r)];
  if (candidates) {
    parts.push(`\nNAYE CANDIDATES (${r.newCandidates.count})`);
    parts.push(r.newCandidates.count
      ? table(r.newCandidates.list, [['NAME', (c) => c.name], ['EMAIL', (c) => c.email], ['TITLE', (c) => c.title], ['AAYE', (c) => stamp(c.addedAt)], ['TEST / RESULT', (c) => c.test.text], ['ID', (c) => c.candidateId]])
      : 'Is period me koi naya candidate nahi aaya.');
  }
  if (results) {
    parts.push(`\nTEST RESULTS (${r.results.count})`);
    parts.push(r.results.count
      ? table(r.results.list, [['CANDIDATE', (x) => x.candidate + (x.newCandidate ? ' (new)' : '')], ['MARKS', (x) => x.marks], ['%', (x) => x.percentage], ['RESULT', (x) => x.status], ['TIME', (x) => mmss(x.secondsTaken)], ['SUBMITTED', (x) => `${clock(x.submittedAt)} (${x.submittedBy})`]])
      : 'Is period me kisi ka test result nahi aaya.');
    if (r.testsScheduledForPeriod.count) {
      parts.push(`\nIS PERIOD KE LIYE SCHEDULED TESTS (${r.testsScheduledForPeriod.count})`);
      parts.push(table(r.testsScheduledForPeriod.list, [['CANDIDATE', (s) => s.candidate], ['DATE', (s) => `${s.date} ${s.time}`], ['STATUS', (s) => s.status], ['LINK EMAILED', (s) => (s.linkSent ? 'yes' : 'no')]]));
    }
  }
  return parts.join('\n');
};
