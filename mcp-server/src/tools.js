/**
 * The tools the AI assistant can use. Each one is a thin, safe wrapper around an existing website API call,
 * so everything the website's rules enforce (login, validation, one-mark questions ...) applies here too.
 *
 * Tools that change data or send email have `write: true`. They are not even offered when TPMS_READ_ONLY is on
 * (the default for the production environment). There are no delete tools on purpose.
 */
import { z } from 'zod';
import { PERIODS, rangeFor, customRange, parseDateOnly } from './period.js';
import { buildActivityReport } from './report.js';

const MAX_REPLY_CHARS = 24_000;
const id24 = z.string().regex(/^[a-f\d]{24}$/i, 'must be a 24-character id');
const jobRef = {
  jobId: id24.optional().describe('Id of a saved job description (use list_job_descriptions to find it)'),
  jobText: z.string().min(20).max(20000).optional().describe('Or paste the job description text instead of a jobId'),
};
const pageArgs = {
  page: z.number().int().min(0).default(0).describe('Page number, starting at 0'),
  size: z.number().int().min(1).max(50).default(10).describe('Rows per page (max 50)'),
};

const jd = ({ jobId, jobText }) => {
  if (jobId) return { jdId: jobId };
  if (jobText) return { jdText: jobText };
  throw new Error('Give either jobId (a saved job) or jobText (the job description).');
};
const asList = (data) => (Array.isArray(data) ? data : data?.content || data?.page?.content || data?.candidates || []);
const totalOf = (data, list) => data?.page?.totalElements ?? data?.totalElements ?? list.length;
const skillName = (s) => (typeof s === 'string' ? s : s?.name || '');

const candidateRow = (c) => ({
  id: c.id || c._id,
  name: c.name,
  email: c.email,
  phone: c.phone,
  title: c.title || '',
  location: c.location || '',
  experience: c.totalExperience || '',
  skills: (c.skills || []).map(skillName).filter(Boolean).slice(0, 12),
  source: c.candidateSource || c.source,
  status: c.candidateThread || c.status,
});
const matchRow = (c) => ({
  candidateId: c.candidateId || c.id,
  name: c.name,
  email: c.email,
  title: c.title,
  score: c.score,
  experienceMatch: c.experienceMatch,
  years: c.totalExperienceYears,
  matchedSkills: c.matchedSkills,
  missingSkills: c.missingSkills,
  reason: c.reason,
});

export const buildTools = () => [
  // ───────────── overview ─────────────
  {
    name: 'get_dashboard_stats',
    title: 'Dashboard numbers',
    description: 'Totals shown on the website dashboard: number of candidates, new this week, active and passive candidates, team members.',
    run: (_a, c) => c.get('/candidate/stats'),
  },

  {
    name: 'get_activity_report',
    title: 'Who came in and how did they do',
    description: 'Report for a period (today, yesterday, this week ...): how many new candidates came, who they are and their online-test status, plus every online-test result in that period (PASS/FAIL, marks) and the tests scheduled for it. Use it for questions like "aaj kitne candidate aaye aur unka result kya raha".',
    schema: {
      period: z.enum(PERIODS).default('today').describe('today, yesterday, last_7_days, this_week, last_week, this_month or last_month'),
      from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Own start date YYYY-MM-DD (overrides period)'),
      to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Own end date YYYY-MM-DD, inclusive (defaults to from)'),
    },
    run: (a, c) => {
      let range;
      if (a.from) {
        const from = parseDateOnly(a.from); const to = a.to ? parseDateOnly(a.to) : from;
        if (!from || !to) throw new Error('from/to must be real dates in YYYY-MM-DD form');
        range = customRange(from, to);
      } else {
        range = rangeFor(a.period);
      }
      return buildActivityReport(c, range);
    },
  },

  // ───────────── candidates ─────────────
  {
    name: 'list_candidates',
    title: 'List candidates',
    description: 'List or search candidates (by name, email, skill or any text). Returns a compact row per candidate; use get_candidate for full details.',
    schema: {
      search: z.string().max(100).optional().describe('Text to search for (name, email, skill ...)'),
      sortBy: z.enum(['createdAt', 'name', 'email']).default('createdAt'),
      sortDir: z.enum(['asc', 'desc']).default('desc'),
      ...pageArgs,
    },
    run: async (a, c) => {
      const data = await c.get('/candidate/all', { page: a.page, size: a.size, sortBy: a.sortBy, sortDir: a.sortDir, search: a.search });
      const list = asList(data.page || data);
      return { total: totalOf(data.page || data, list), page: a.page, candidates: list.map(candidateRow) };
    },
  },
  {
    name: 'get_candidate',
    title: 'Candidate profile',
    description: 'Full saved profile of one candidate: contact details, skills, experience, education, projects, certifications.',
    schema: { candidateId: id24 },
    run: (a, c) => c.get(`/candidate/profile/${a.candidateId}`),
  },
  {
    name: 'search_candidates_ai',
    title: 'Find candidates in plain language',
    description: 'AI search: describe who you need, e.g. "React developer with 3 years experience in Jaipur". Returns ranked candidates with the reason for each match.',
    schema: { query: z.string().min(3).max(400), limit: z.number().int().min(1).max(30).default(10) },
    run: async (a, c) => {
      const d = await c.post('/ai/search', { query: a.query, limit: a.limit });
      return { understoodAs: d.interpreted, answeredBy: d.parsedBy, note: d.aiNote, candidates: (d.candidates || []).map((x) => ({ ...matchRow(x), locationMatch: x.locationMatch })) };
    },
  },
  {
    name: 'explain_candidate_match',
    title: 'Why does this candidate fit?',
    description: 'AI explanation of how well one candidate fits one job: verdict, strengths, gaps and what to ask in the interview.',
    schema: { candidateId: id24, ...jobRef },
    run: (a, c) => c.post('/ai/explain-match', { candidateId: a.candidateId, ...jd(a) }),
  },
  {
    name: 'compare_candidates',
    title: 'Compare 2-3 candidates',
    description: 'Compare two or three candidates for one job and get a ranking with a recommendation.',
    schema: { candidateIds: z.array(id24).min(2).max(3), ...jobRef },
    run: (a, c) => c.post('/ai/compare', { candidateIds: a.candidateIds, ...jd(a) }),
  },
  {
    name: 'tailor_resume',
    title: 'Tailor a resume to a job',
    description: 'AI rewrite of a candidate\'s summary and bullets for one job, with the ATS keyword score before and after. It only rewords what is already in the resume and never adds skills. Nothing is saved.',
    schema: { candidateId: id24, ...jobRef },
    run: (a, c) => c.post('/ai/tailor-resume', { candidateId: a.candidateId, ...jd(a) }),
  },

  // ───────────── job descriptions ─────────────
  {
    name: 'list_job_descriptions',
    title: 'List job descriptions',
    description: 'All saved job descriptions with their id, title, required skills and experience.',
    run: async (_a, c) => {
      const list = asList(await c.get('/jd/all'));
      return list.map((j) => ({ jobId: j.id || j._id, title: j.title, skills: j.skills, experience: j.experience, createdAt: j.createdAt }));
    },
  },
  {
    name: 'analyze_job_description',
    title: 'Analyse a job description',
    description: 'AI analysis of a job description: summary, seniority, must-have and nice-to-have skills, problems in the wording, and interview questions.',
    schema: jobRef,
    run: (a, c) => c.post('/ai/jd-analysis', jd(a)),
  },
  {
    name: 'match_candidates_to_job',
    title: 'Best candidates for a job',
    description: 'Rank all candidates against a saved job description (skills and experience). Best first.',
    schema: { jobId: id24, limit: z.number().int().min(1).max(30).default(10) },
    run: async (a, c) => {
      const rows = asList(await c.post(`/candidate/by-jd-id/${a.jobId}`));
      return rows.slice(0, a.limit).map(matchRow);
    },
  },

  // ───────────── hiring pipeline ─────────────
  {
    name: 'get_pipeline',
    title: 'Hiring pipeline of a job',
    description: 'Who is in each stage (applied, screening, online_test, interview, selected, rejected) for a job.',
    schema: { jobId: id24 },
    run: async (a, c) => {
      const board = await c.get(`/candidate/pipeline/${a.jobId}`);
      return Object.fromEntries(Object.entries(board).map(([stage, people]) => [stage, people.map((p) => ({ candidateId: p.id, name: p.name, email: p.email, score: p.score }))]));
    },
  },
  {
    name: 'get_pipeline_health',
    title: 'Pipeline health',
    description: 'Funnel numbers for a job, the slowest stage, candidates waiting 7+ days, and what to do next.',
    schema: { jobId: id24 },
    run: (a, c) => c.get(`/ai/pipeline-health/${a.jobId}`),
  },
  {
    name: 'pipeline_candidate_insight',
    title: 'AI note on a candidate in the pipeline',
    description: 'AI summary, next step and risks for one candidate who is in a job\'s pipeline.',
    schema: { jobId: id24, candidateId: id24 },
    run: (a, c) => c.post('/ai/pipeline-insight', { jobId: a.jobId, candidateId: a.candidateId }),
  },

  // ───────────── online tests ─────────────
  {
    name: 'list_test_categories',
    title: 'Online test categories',
    description: 'The question categories available for online tests, with question counts. Needed to schedule a test.',
    run: async (_a, c) => asList(await c.get('/test-categories')).map((x) => ({ categoryId: x.categoryId, name: x.categoryName, questions: x.totalQuestions, passingMarks: x.passingMarks, durationMinutes: x.duration })),
  },
  {
    name: 'list_test_schedules',
    title: 'Scheduled online tests',
    description: 'Online tests that were scheduled, with candidate, date and status (SCHEDULED, IN_PROGRESS, COMPLETED ...).',
    schema: {
      status: z.enum(['ALL', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).default('ALL'),
      search: z.string().max(100).optional(),
      ...pageArgs,
    },
    run: async (a, c) => {
      const d = await c.get('/interview-schedules/paged', { page: a.page, size: a.size, status: a.status, search: a.search });
      const list = asList(d);
      return { total: totalOf(d, list), schedules: list.map((s) => ({ scheduleId: s.interviewId, candidate: s.user?.name, email: s.user?.email, date: s.testDate, time: s.testTime, status: s.status, categories: s.categoryNames, questions: s.maxQuestion, linkSent: s.testLinkSent })) };
    },
  },
  {
    name: 'list_test_results',
    title: 'Online test results',
    description: 'Results of completed online tests: marks, percentage and PASS/FAIL.',
    schema: { passStatus: z.enum(['ALL', 'PASS', 'FAIL']).default('ALL'), search: z.string().max(100).optional(), ...pageArgs },
    run: async (a, c) => {
      const d = await c.get('/test-results/paged', { page: a.page, size: a.size, passStatus: a.passStatus, search: a.search });
      const list = asList(d);
      return { total: totalOf(d, list), results: list.map((r) => ({ resultId: r.resultId, candidate: r.user?.name, email: r.user?.email, marks: `${r.obtainedMarks}/${r.totalMarks}`, percentage: r.percentageScore, status: r.passStatus, seconds: r.testDurationSeconds, submittedBy: r.submissionReason, date: r.createdDate })) };
    },
  },
  {
    name: 'get_test_result_details',
    title: 'Answer-by-answer review of a test',
    description: 'Every question of one finished test with what the candidate answered, the correct answer and whether it was right.',
    schema: { resultId: id24 },
    run: async (a, c) => asList(await c.get(`/test-results/${a.resultId}/details`)).map((d) => ({
      question: d.question?.questionText,
      level: d.question?.difficultyLevel,
      candidateAnswer: d.candidateAnswer?.optionText ?? '(skipped)',
      correctAnswer: d.correctAnswer?.optionText,
      correct: d.isCorrect,
    })),
  },

  // ───────────── email drafting (no side effect) ─────────────
  {
    name: 'draft_email',
    title: 'Draft an email',
    description: 'AI writes a recruiting email from a one-line instruction. Returns three subject ideas and a body that keeps {{name}} for personalisation. Nothing is sent.',
    schema: { instruction: z.string().min(4).max(500), tone: z.enum(['friendly', 'formal', 'concise']).default('friendly'), jobTitle: z.string().max(80).optional() },
    run: (a, c) => c.post('/ai/draft-email', { instruction: a.instruction, tone: a.tone, jobTitle: a.jobTitle }),
  },

  // ───────────── actions that change data (hidden in read-only mode) ─────────────
  {
    name: 'create_job_description',
    title: 'Save a job description',
    description: 'Save a new job description from its text. The website reads the title, skills and experience from it (with AI when configured).',
    write: true,
    schema: { text: z.string().min(20).max(20000).describe('The full job description text') },
    run: async (a, c) => {
      const j = await c.post('/jd/optimize', { message: a.text });
      return { jobId: j.id || j._id, title: j.title, skills: j.skills, experience: j.experience };
    },
  },
  {
    name: 'add_candidate',
    title: 'Add a candidate by hand',
    description: 'Create a candidate with the details given. For candidates with a resume file, use the website\'s Upload Resume page instead.',
    write: true,
    schema: {
      name: z.string().min(1).max(100),
      email: z.string().email(),
      phone: z.string().max(20).optional(),
      collegeName: z.string().max(150).optional(),
      degree: z.string().max(80).optional(),
      branch: z.string().max(80).optional(),
      skills: z.array(z.string().max(60)).max(40).optional(),
    },
    run: async (a, c) => {
      const x = await c.post('/candidate/manual', { ...a, source: 'DIRECT_APPLY', status: 'ACTIVE' });
      return { candidateId: x.id || x._id, name: x.name, email: x.email };
    },
  },
  {
    name: 'add_candidates_to_pipeline',
    title: 'Add candidates to a job pipeline',
    description: 'Put candidates into the "applied" stage of a job. Candidates already in the pipeline keep their stage.',
    write: true,
    schema: { jobId: id24, candidateIds: z.array(id24).min(1).max(100) },
    run: (a, c) => c.post('/candidate/map-candidates-to-jd', { jobId: a.jobId, candidateIds: a.candidateIds }).then((d) => ({ message: d.message })),
  },
  {
    name: 'move_candidate_stage',
    title: 'Move a candidate to another stage',
    description: 'Change a candidate\'s stage in a job pipeline.',
    write: true,
    schema: { jobId: id24, candidateId: id24, stage: z.enum(['applied', 'screening', 'online_test', 'interview', 'selected', 'rejected']) },
    run: (a, c) => c.patch('/candidate/update-stage', { jobId: a.jobId, candidateId: a.candidateId, stage: a.stage }).then((d) => ({ candidateId: a.candidateId, stage: d.stage })),
  },
  {
    name: 'schedule_online_test',
    title: 'Schedule an online test',
    description: 'Schedule an online test for a candidate. Use list_test_categories for category ids. The candidate is not emailed until send_test_link is used.',
    write: true,
    schema: {
      candidateId: id24,
      categoryIds: z.array(id24).min(1).max(10),
      difficultyLevels: z.array(z.enum(['EASY', 'MEDIUM', 'HARD'])).min(1).default(['EASY', 'MEDIUM', 'HARD']),
      testDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('YYYY-MM-DD'),
      testTime: z.string().regex(/^\d{2}:\d{2}$/).default('10:00').describe('HH:MM, 24 hour'),
      testDurationMinutes: z.number().int().min(5).max(240).default(60),
      maxQuestion: z.number().int().min(1).max(200).default(20),
      interviewerName: z.string().max(80).default('HR Team'),
    },
    run: async (a, c) => {
      const s = await c.post('/interview-schedules', a);
      return { scheduleId: s.interviewId, candidate: s.user?.name, date: s.testDate, time: s.testTime, status: s.status };
    },
  },
  {
    name: 'send_test_link',
    title: 'Email the test link to the candidate',
    description: 'Sends the candidate an email with the link to their scheduled online test. This sends a real email.',
    write: true,
    external: true,
    schema: { scheduleId: id24 },
    run: (a, c) => c.post(`/interview-schedules/${a.scheduleId}/send-test-link`),
  },
  {
    name: 'send_email_to_candidates',
    title: 'Email candidates',
    description: 'Sends one email to each chosen candidate ({{name}} is replaced by their name). This sends real emails: confirm the subject, body and recipients with the user first.',
    write: true,
    external: true,
    schema: { candidateIds: z.array(id24).min(1).max(100), subject: z.string().min(2).max(200), body: z.string().min(10).max(5000) },
    run: (a, c) => c.post('/email-templates/send-bulk', { candidateIds: a.candidateIds, subject: a.subject, body: a.body }),
  },
];

// ── turning a tool result into an MCP reply ──────────────────────────────────
export const textReply = (data) => {
  let text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  if (text.length > MAX_REPLY_CHARS) text = `${text.slice(0, MAX_REPLY_CHARS)}\n... (cut: ${text.length} characters. Ask for fewer rows or a narrower search.)`;
  return { content: [{ type: 'text', text }] };
};
export const errorReply = (err) => ({ isError: true, content: [{ type: 'text', text: err?.message || String(err) }] });

/** Registers every allowed tool on an McpServer. Returns the names that were registered. */
export const registerTools = (server, client, { readOnly }) => {
  const registered = [];
  for (const tool of buildTools()) {
    if (tool.write && readOnly) continue;
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        ...(tool.schema ? { inputSchema: tool.schema } : {}),
        annotations: {
          readOnlyHint: !tool.write,
          destructiveHint: false,
          idempotentHint: !tool.write,
          openWorldHint: !!tool.external,
        },
      },
      async (args) => {
        try {
          return textReply(await tool.run(args || {}, client));
        } catch (err) {
          return errorReply(err);
        }
      },
    );
    registered.push(tool.name);
  }
  return registered;
};
