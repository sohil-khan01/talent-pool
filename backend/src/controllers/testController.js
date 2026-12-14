import { TestCategory } from '../models/TestCategory.js';
import { Question } from '../models/Question.js';
import { InterviewSchedule } from '../models/InterviewSchedule.js';
import { TestResult } from '../models/TestResult.js';
import { Candidate } from '../models/Candidate.js';
import { sendEmail, buildTestLinkEmail } from '../services/emailService.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { containsRegex, escapeRegex } from '../utils/regex.js';

// ─── Shared helpers ───────────────────────────────────────────────────────────

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

/** True only for a real 24-hex ObjectId string ("undefined", "null", short strings are rejected). */
const isValidId = (id) => id != null && OBJECT_ID_RE.test(String(id));

const badRequest = (res, message) => res.status(400).json({ message });
const badId = (res, label = 'ID') => badRequest(res, `Invalid ${label}`);

/** String form of an ObjectId or a populated doc ({_id}); undefined when empty. */
const refId = (v) => (v == null ? undefined : String(v._id ?? v));

/** Number from user input, or the fallback when it is missing / not numeric. */
const numOr = (v, fallback) => {
  const n = Number(v);
  return v !== undefined && v !== null && v !== '' && Number.isFinite(n) ? n : fallback;
};

const pageParams = (query, defaultSize = 5) => {
  const page = Math.max(0, parseInt(query.page, 10) || 0);
  const size = Math.min(500, Math.max(1, parseInt(query.size, 10) || defaultSize));
  return { page, size, skip: page * size };
};

const pageResponse = (content, total, { page, size }) => ({
  content,
  totalElements: total,
  totalPages: Math.ceil(total / size),
  currentPage: page,
});

// Newest first, with _id as tie-breaker so rows never repeat/skip between pages
// (seeded documents share the same createdAt millisecond).
const NEWEST_FIRST = { createdAt: -1, _id: -1 };

const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'];
const SCHEDULE_STATUSES = ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];
const SUBMISSION_REASONS = ['MANUAL_SUBMIT', 'TIME_EXPIRED', 'TAB_SWITCH', 'BROWSER_CLOSE'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const pad2 = (n) => String(n).padStart(2, '0');
const toDateStr = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** testDate range (YYYY-MM-DD strings, server-local calendar) for the Today / This Week / This Month filters. */
const quickFilterRange = (key, now = new Date()) => {
  if (key === 'TODAY') {
    const t = toDateStr(now);
    return { $gte: t, $lte: t };
  }
  if (key === 'WEEK') {
    const start = new Date(now);
    start.setDate(now.getDate() - now.getDay()); // week runs Sunday → Saturday
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { $gte: toDateStr(start), $lte: toDateStr(end) };
  }
  if (key === 'MONTH') {
    const ym = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
    return { $gte: `${ym}-01`, $lte: `${ym}-31` };
  }
  return null;
};

// ─── Test Categories ───────────────────────────────────────────────────────────

// Transform MongoDB category doc → frontend shape
const mapCategory = (c, questionCount = 0) => ({
  categoryId:     c._id?.toString(),
  id:             c._id?.toString(),
  categoryName:   c.name,
  description:    c.description,
  passingMarks:   c.passingMarks,
  totalMarks:     c.totalMarks,
  duration:       c.duration,
  totalQuestions: questionCount,
  isActive:       c.isActive,
  createdAt:      c.createdAt,
});

/** One aggregate for all categories on the page instead of one count query per category. */
const mapCategories = async (cats) => {
  if (cats.length === 0) return [];
  const rows = await Question.aggregate([
    { $match: { categoryId: { $in: cats.map(c => c._id) } } },
    { $group: { _id: '$categoryId', n: { $sum: 1 } } },
  ]);
  const counts = new Map(rows.map(r => [r._id.toString(), r.n]));
  return cats.map(c => mapCategory(c, counts.get(c._id.toString()) ?? 0));
};

const sameNameQuery = (name) => new RegExp(`^${escapeRegex(name)}$`, 'i');

export const getAllCategories = asyncHandler(async (req, res) => {
  const cats = await TestCategory.find().sort(NEWEST_FIRST);
  res.json(await mapCategories(cats));
});

export const getCategoriesPaged = asyncHandler(async (req, res) => {
  const p = pageParams(req.query);
  const query = req.query.search ? { name: containsRegex(req.query.search) } : {};
  const total = await TestCategory.countDocuments(query);
  const data  = await TestCategory.find(query).sort(NEWEST_FIRST).skip(p.skip).limit(p.size);
  res.json(pageResponse(await mapCategories(data), total, p));
});

export const getCategoryById = asyncHandler(async (req, res) => {
  const cat = await TestCategory.findById(req.params.id);
  if (!cat) return res.status(404).json({ message: 'Category not found' });
  res.json((await mapCategories([cat]))[0]);
});

export const createCategory = asyncHandler(async (req, res) => {
  // Accept both old (categoryName) and new (name) field styles
  const { categoryName, name, description, passingMarks, totalMarks, duration, totalQuestions } = req.body;
  const finalName = String(name ?? categoryName ?? '').trim();
  if (!finalName) return badRequest(res, 'Category name is required');
  if (await TestCategory.exists({ name: sameNameQuery(finalName) })) {
    return res.status(409).json({ message: `Category "${finalName}" already exists` });
  }

  const cat = await TestCategory.create({
    name:         finalName,
    description:  description ?? '',
    passingMarks: numOr(passingMarks, 35),
    totalMarks:   numOr(totalMarks ?? totalQuestions, 50),
    duration:     numOr(duration, 60),
    isActive:     true,
  });
  res.status(201).json(mapCategory(cat, 0));
});

export const updateCategory = asyncHandler(async (req, res) => {
  const { categoryName, name, description, passingMarks, totalMarks, duration, totalQuestions, isActive } = req.body;
  const update = {};

  if (name !== undefined || categoryName !== undefined) {
    const finalName = String(name ?? categoryName ?? '').trim();
    if (!finalName) return badRequest(res, 'Category name is required');
    if (await TestCategory.exists({ _id: { $ne: req.params.id }, name: sameNameQuery(finalName) })) {
      return res.status(409).json({ message: `Category "${finalName}" already exists` });
    }
    update.name = finalName;
  }
  if (description !== undefined) update.description = description;
  if (passingMarks !== undefined) update.passingMarks = numOr(passingMarks, 35);
  if (totalMarks !== undefined || totalQuestions !== undefined) update.totalMarks = numOr(totalMarks ?? totalQuestions, 50);
  if (duration !== undefined) update.duration = numOr(duration, 60);
  if (isActive !== undefined) update.isActive = !!isActive;

  const cat = await TestCategory.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
  if (!cat) return res.status(404).json({ message: 'Category not found' });
  res.json((await mapCategories([cat]))[0]);
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const cat = await TestCategory.findByIdAndDelete(req.params.id);
  if (!cat) return res.status(404).json({ message: 'Category not found' });
  // A category's questions have no meaning without it
  await Question.deleteMany({ categoryId: req.params.id });
  res.json({ message: 'Category deleted' });
});

// ─── Questions ─────────────────────────────────────────────────────────────────

// Transform MongoDB question doc → frontend shape
export const mapQuestion = (q) => {
  // Options are embedded; the UI wants optionLabel A/B/C/D + optionText + isCorrect
  const opts = Array.isArray(q.options) ? q.options : [];
  const mappedOptions = opts.map((o, i) => ({
    optionId:    o._id?.toString() || `${q._id}-opt-${i}`,
    optionLabel: String.fromCharCode(65 + i),
    optionText:  o.text,
    isCorrect:   o.isCorrect,
  }));

  return {
    questionId:      q._id?.toString(),
    id:              q._id?.toString(),
    questionText:    q.text,
    difficultyLevel: q.difficultyLevel,
    marks:           q.marks,
    isActive:        q.isActive,
    explanation:     q.explanation,
    categoryId:      refId(q.categoryId),
    category: {
      categoryId:   refId(q.categoryId),
      categoryName: q.categoryId?.name || '',
    },
    options: mappedOptions,
    createdAt: q.createdAt,
  };
};

/** Options from the UI ({optionText,isCorrect}) or from the DB shape ({text,isCorrect}); blanks are dropped. */
const normaliseOptions = (options) =>
  (Array.isArray(options) ? options : [])
    .map(o => ({ text: String(o?.optionText ?? o?.text ?? '').trim(), isCorrect: !!o?.isCorrect }))
    .filter(o => o.text);

const optionsProblem = (opts) => {
  if (opts.length < 2) return 'At least 2 options with text are required';
  if (opts.filter(o => o.isCorrect).length !== 1) return 'Exactly one option must be marked as correct';
  return null;
};

export const getAllQuestions = asyncHandler(async (req, res) => {
  const qs = await Question.find().populate('categoryId', 'name').sort(NEWEST_FIRST);
  res.json(qs.map(mapQuestion));
});

export const getActiveQuestions = asyncHandler(async (req, res) => {
  const qs = await Question.find({ isActive: true }).populate('categoryId', 'name').sort(NEWEST_FIRST);
  res.json(qs.map(mapQuestion));
});

export const getQuestionsPaged = asyncHandler(async (req, res) => {
  const p = pageParams(req.query, 10);
  const { search = '', categoryId = '' } = req.query;
  const query = {};
  if (search) query.text = containsRegex(search);
  if (categoryId) {
    if (!isValidId(categoryId)) return badId(res, 'category ID');
    query.categoryId = categoryId;
  }
  // Questions whose category was removed are kept only so old test results can still be reviewed;
  // they must not show up in the question bank.
  if (!categoryId) query.categoryId = { $in: await TestCategory.distinct('_id') };
  const total = await Question.countDocuments(query);
  const data  = await Question.find(query)
    .populate('categoryId', 'name')
    .sort(NEWEST_FIRST)
    .skip(p.skip)
    .limit(p.size);
  res.json(pageResponse(data.map(mapQuestion), total, p));
});

export const getQuestionsByCategory = asyncHandler(async (req, res) => {
  const qs = await Question.find({ categoryId: req.params.categoryId, isActive: true })
    .populate('categoryId', 'name');
  res.json(qs.map(mapQuestion));
});

export const getQuestionById = asyncHandler(async (req, res) => {
  const q = await Question.findById(req.params.id).populate('categoryId', 'name');
  if (!q) return res.status(404).json({ message: 'Question not found' });
  res.json(mapQuestion(q));
});

/** GET /question-options/question/:questionId — options of one question in the A/B/C/D shape. */
export const getQuestionOptions = asyncHandler(async (req, res) => {
  const q = await Question.findById(req.params.questionId);
  res.json(q ? mapQuestion(q).options : []);
});

export const createQuestion = asyncHandler(async (req, res) => {
  const { questionText, text, difficultyLevel, marks, isActive, categoryId, category, options, explanation } = req.body;

  // Accept both frontend field names
  const catId = categoryId || category?.categoryId;
  const content = String(text ?? questionText ?? '').trim();
  const level = difficultyLevel || 'MEDIUM';
  const opts = normaliseOptions(options);

  if (!content) return badRequest(res, 'Question text is required');
  if (!isValidId(catId)) return badRequest(res, 'A valid category is required');
  if (!DIFFICULTIES.includes(level)) return badRequest(res, 'Difficulty must be EASY, MEDIUM or HARD');
  const problem = optionsProblem(opts);
  if (problem) return badRequest(res, problem);
  if (!(await TestCategory.exists({ _id: catId }))) return res.status(404).json({ message: 'Category not found' });

  const q = await Question.create({
    text:            content,
    categoryId:      catId,
    difficultyLevel: level,
    marks:           1,   // product rule: every question is worth exactly 1 mark
    isActive:        isActive !== undefined ? !!isActive : true,
    explanation:     explanation || '',
    options:         opts,
  });

  const populated = await Question.findById(q._id).populate('categoryId', 'name');
  res.status(201).json(mapQuestion(populated));
});

export const updateQuestion = asyncHandler(async (req, res) => {
  const { questionText, text, difficultyLevel, marks, isActive, categoryId, category, options, explanation } = req.body;
  const update = {};

  if (text !== undefined || questionText !== undefined) {
    const content = String(text ?? questionText ?? '').trim();
    if (!content) return badRequest(res, 'Question text is required');
    update.text = content;
  }
  if (difficultyLevel !== undefined) {
    if (!DIFFICULTIES.includes(difficultyLevel)) return badRequest(res, 'Difficulty must be EASY, MEDIUM or HARD');
    update.difficultyLevel = difficultyLevel;
  }
  if (marks !== undefined) update.marks = 1;   // product rule: every question is worth exactly 1 mark
  if (isActive !== undefined) update.isActive = !!isActive;
  if (explanation !== undefined) update.explanation = explanation;

  const catId = categoryId || category?.categoryId;
  if (catId) {
    if (!isValidId(catId)) return badRequest(res, 'A valid category is required');
    if (!(await TestCategory.exists({ _id: catId }))) return res.status(404).json({ message: 'Category not found' });
    update.categoryId = catId;
  }

  if (Array.isArray(options)) {
    const opts = normaliseOptions(options);
    const problem = optionsProblem(opts);
    if (problem) return badRequest(res, problem);
    update.options = opts;
  }

  const q = await Question.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true })
    .populate('categoryId', 'name');
  if (!q) return res.status(404).json({ message: 'Question not found' });
  res.json(mapQuestion(q));
});

export const deleteQuestion = asyncHandler(async (req, res) => {
  const q = await Question.findByIdAndDelete(req.params.id);
  if (!q) return res.status(404).json({ message: 'Question not found' });
  res.json({ message: 'Question deleted' });
});

// ─── Interview Schedules ───────────────────────────────────────────────────────

export const populateSchedule = (query) => query.populate('candidateId', 'name email').populate('categoryIds', 'name');

// Transform MongoDB schedule doc → frontend shape
export const mapSchedule = (s) => {
  const doc = s.toObject ? s.toObject() : s;
  // Populated candidate has a name; an unpopulated ObjectId (or a deleted candidate → null) does not
  const cand = doc.candidateId && doc.candidateId.name !== undefined ? doc.candidateId : null;
  const cats = (doc.categoryIds || []).filter(Boolean);
  const candidateId = refId(doc.candidateId);
  const name  = cand?.name  || doc.candidateName  || '';
  const email = cand?.email || doc.candidateEmail || '';

  return {
    interviewId:         refId(doc._id),
    id:                  refId(doc._id),
    candidateId,
    candidateName:       name,
    candidateEmail:      email,
    categoryIds:         cats.map(refId),
    categoryNames:       cats.map(c => c.name).filter(Boolean),
    difficultyLevels:    doc.difficultyLevels || [],
    testDate:            doc.testDate || '',
    testTime:            doc.testTime || '10:00',
    testDurationMinutes: doc.testDurationMinutes || doc.duration || 60,
    maxQuestion:         doc.maxQuestion || 10,
    interviewerName:     doc.interviewerName || doc.interviewer || '',
    interviewLocation:   doc.interviewLocation || doc.location || 'Online',
    remarks:             doc.remarks || doc.notes || '',
    status:              doc.status || 'SCHEDULED',
    testLinkSent:        doc.testLinkSent || false,
    scheduledAt:         doc.scheduledAt,
    createdAt:           doc.createdAt,
    // Candidate sub-object the UI reads (s.user.name / s.user.email / s.user.id)
    user: { id: candidateId, name, email },
  };
};

const listSchedules = (filterFn, sort = NEWEST_FIRST) => asyncHandler(async (req, res) => {
  const data = await populateSchedule(InterviewSchedule.find(filterFn())).sort(sort);
  res.json(data.map(mapSchedule));
});

export const getAllSchedules       = listSchedules(() => ({}));
export const getUpcomingSchedules  = listSchedules(() => ({ testDate: { $gte: toDateStr(new Date()) }, status: { $in: ['SCHEDULED', 'IN_PROGRESS'] } }), { testDate: 1, _id: 1 });
export const getScheduledSchedules = listSchedules(() => ({ status: 'SCHEDULED' }));
export const getCompletedSchedules = listSchedules(() => ({ status: 'COMPLETED' }));

export const getSchedulesPaged = asyncHandler(async (req, res) => {
  const p = pageParams(req.query);
  const { search = '', status = 'ALL', interviewer = 'ALL', quickFilter = 'ALL' } = req.query;
  const query = {};

  if (search) {
    const re = containsRegex(search);
    query.$or = [{ candidateName: re }, { candidateEmail: re }];
  }
  if (status !== 'ALL') {
    if (!SCHEDULE_STATUSES.includes(status)) return badRequest(res, 'Invalid status');
    query.status = status;
  }
  if (interviewer !== 'ALL') query.interviewerName = sameNameQuery(String(interviewer).trim());
  const range = quickFilterRange(quickFilter);
  if (range) query.testDate = range;

  const total = await InterviewSchedule.countDocuments(query);
  const data  = await populateSchedule(InterviewSchedule.find(query)).sort(NEWEST_FIRST).skip(p.skip).limit(p.size);
  res.json(pageResponse(data.map(mapSchedule), total, p));
});

export const getScheduleById = asyncHandler(async (req, res) => {
  const s = await populateSchedule(InterviewSchedule.findById(req.params.id));
  if (!s) return res.status(404).json({ message: 'Schedule not found' });
  res.json(mapSchedule(s));
});

/**
 * Candidate test portal login. Returns the ONE active schedule (SCHEDULED / IN_PROGRESS)
 * for this email, newest first, or 404 when there is none. (It used to return an array,
 * which the portal read as a single object — and an empty array is truthy, so people
 * without any scheduled test got through.)
 */
export const getScheduleByEmail = asyncHandler(async (req, res) => {
  const emailRe = sameNameQuery(String(req.params.email).trim());
  const candidate = await Candidate.findOne({ email: emailRe }).select('_id');

  const s = await populateSchedule(InterviewSchedule.findOne({
    status: { $in: ['SCHEDULED', 'IN_PROGRESS'] },
    $or: [{ candidateEmail: emailRe }, ...(candidate ? [{ candidateId: candidate._id }] : [])],
  }).sort(NEWEST_FIRST));

  if (!s) return res.status(404).json({ message: 'No active test is scheduled for this email' });
  res.json(mapSchedule(s));
});

export const getScheduleByCandidate = asyncHandler(async (req, res) => {
  const data = await populateSchedule(InterviewSchedule.find({ candidateId: req.params.candidateId })).sort(NEWEST_FIRST);
  res.json(data.map(mapSchedule));
});

const cleanIdList = (list) => (Array.isArray(list) ? list.filter(isValidId).map(String) : []);
const cleanDifficulties = (list) => (Array.isArray(list) ? list.filter(d => DIFFICULTIES.includes(d)) : []);

export const createSchedule = asyncHandler(async (req, res) => {
  const {
    candidateId, testDate, testTime, testDurationMinutes,
    interviewerName, interviewLocation, remarks,
    categoryIds, difficultyLevels, maxQuestion,
  } = req.body;

  if (!isValidId(candidateId)) return badRequest(res, 'A valid candidate is required');
  if (!DATE_RE.test(String(testDate || ''))) return badRequest(res, 'Test date is required (YYYY-MM-DD)');

  const candidate = await Candidate.findById(candidateId);
  if (!candidate) return res.status(404).json({ message: 'Candidate not found' });

  const s = await InterviewSchedule.create({
    candidateId,
    candidateName:       candidate.name  || '',
    candidateEmail:      candidate.email || '',
    categoryIds:         cleanIdList(categoryIds),
    difficultyLevels:    cleanDifficulties(difficultyLevels),
    testDate,
    testTime:            testTime || '10:00',
    testDurationMinutes: Math.max(1, numOr(testDurationMinutes, 60)),
    maxQuestion:         Math.max(1, numOr(maxQuestion, 10)),
    interviewerName:     interviewerName || '',
    interviewLocation:   interviewLocation || 'Online',
    remarks:             remarks || '',
    status:              'SCHEDULED',
  });

  res.status(201).json(mapSchedule(await populateSchedule(InterviewSchedule.findById(s._id))));
});

export const updateSchedule = asyncHandler(async (req, res) => {
  const {
    candidateId, testDate, testTime, testDurationMinutes,
    interviewerName, interviewLocation, remarks,
    categoryIds, difficultyLevels, maxQuestion, status,
  } = req.body;

  const update = {};
  if (testDate !== undefined) {
    if (!DATE_RE.test(String(testDate))) return badRequest(res, 'Test date must be YYYY-MM-DD');
    update.testDate = testDate;
  }
  if (testTime            !== undefined) update.testTime            = testTime;
  if (testDurationMinutes !== undefined) update.testDurationMinutes = Math.max(1, numOr(testDurationMinutes, 60));
  if (interviewerName     !== undefined) update.interviewerName     = interviewerName;
  if (interviewLocation   !== undefined) update.interviewLocation   = interviewLocation;
  if (remarks             !== undefined) update.remarks             = remarks;
  if (Array.isArray(categoryIds))        update.categoryIds         = cleanIdList(categoryIds);
  if (Array.isArray(difficultyLevels))   update.difficultyLevels    = cleanDifficulties(difficultyLevels);
  if (maxQuestion         !== undefined) update.maxQuestion         = Math.max(1, numOr(maxQuestion, 10));
  if (status !== undefined) {
    if (!SCHEDULE_STATUSES.includes(status)) return badRequest(res, 'Invalid status');
    update.status = status;
  }

  // Re-resolve the candidate snapshot if the candidate changed
  if (candidateId !== undefined) {
    if (!isValidId(candidateId)) return badRequest(res, 'A valid candidate is required');
    const candidate = await Candidate.findById(candidateId);
    if (!candidate) return res.status(404).json({ message: 'Candidate not found' });
    update.candidateId    = candidateId;
    update.candidateName  = candidate.name  || '';
    update.candidateEmail = candidate.email || '';
  }

  const s = await populateSchedule(InterviewSchedule.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true }));
  if (!s) return res.status(404).json({ message: 'Schedule not found' });
  res.json(mapSchedule(s));
});

export const updateScheduleStatus = asyncHandler(async (req, res) => {
  const { status } = req.query;
  if (!SCHEDULE_STATUSES.includes(status)) return badRequest(res, 'Invalid status');
  const s = await populateSchedule(InterviewSchedule.findByIdAndUpdate(req.params.id, { status }, { new: true }));
  if (!s) return res.status(404).json({ message: 'Schedule not found' });
  res.json(mapSchedule(s));
});

/**
 * POST /interview-schedules/:id/start
 * The candidate pressed "Start Test": SCHEDULED -> IN_PROGRESS. Calling it again while the test is
 * already in progress (page reload) changes nothing. A finished or cancelled schedule is refused,
 * so a completed test can never be reopened.
 */
export const startSchedule = asyncHandler(async (req, res) => {
  const s = await InterviewSchedule.findOneAndUpdate(
    { _id: req.params.id, status: 'SCHEDULED' },
    { status: 'IN_PROGRESS' },
    { new: true },
  );
  const current = await populateSchedule(InterviewSchedule.findById(s?._id || req.params.id));
  if (!current) return res.status(404).json({ message: 'Schedule not found' });
  if (current.status !== 'IN_PROGRESS') {
    return res.status(409).json({ message: `This test is ${current.status.toLowerCase().replace('_', ' ')} and cannot be started.` });
  }
  res.json(mapSchedule(current));
});

export const deleteSchedule = asyncHandler(async (req, res) => {
  const s = await InterviewSchedule.findByIdAndDelete(req.params.id);
  if (!s) return res.status(404).json({ message: 'Schedule not found' });
  res.json({ message: 'Schedule deleted' });
});

// ─── Test Results ──────────────────────────────────────────────────────────────

// Transform a TestResult doc → the shape the Dashboard / Results tabs read.
// Older documents (written by the previous submit logic) are missing some fields,
// so every derived value has a fallback.
const mapResult = (r) => {
  const doc = r.toObject ? r.toObject() : r;
  const attempted   = doc.attempted || 0;
  const unattempted = doc.unattempted ?? Math.max(0, (doc.totalQuestions || 0) - attempted);
  const total       = doc.totalQuestions || attempted + unattempted;
  const endTime     = doc.testEndTime || doc.createdAt;
  const startTime   = doc.testStartTime ||
    (endTime ? new Date(new Date(endTime).getTime() - (doc.timeTaken || 0) * 1000) : undefined);
  const candidateId = refId(doc.candidateId);

  return {
    resultId:             refId(doc._id),
    id:                   refId(doc._id),
    interviewId:          refId(doc.interviewScheduleId),
    candidateId,
    categoryIds:          (doc.categoryIds || []).map(refId),
    user:                 { id: candidateId, name: doc.candidateName || '', email: doc.candidateEmail || '' },
    totalQuestions:       total,
    correctAnswers:       doc.correct || 0,
    incorrectAnswers:     doc.wrong || 0,
    unattemptedQuestions: unattempted,
    obtainedMarks:        doc.score || 0,
    totalMarks:           doc.totalMarks || 0,
    percentageScore:      doc.percentage || 0,
    passPercentage:       doc.passPercentage ?? 40,
    passStatus:           doc.passed ? 'PASS' : 'FAIL',
    testDurationSeconds:  doc.timeTaken || 0,
    testStartTime:        startTime,
    testEndTime:          endTime,
    submissionReason:     doc.submissionReason || 'MANUAL_SUBMIT',
    createdDate:          doc.createdAt,
  };
};

const listResults = (filterFn, sort = NEWEST_FIRST, limit = 0) => asyncHandler(async (req, res) => {
  let q = TestResult.find(filterFn(req)).sort(sort);
  if (limit) q = q.limit(limit);
  res.json((await q).map(mapResult));
});

export const getAllResults    = listResults(() => ({}));
export const getPassedResults = listResults(() => ({ passed: true }));
export const getFailedResults = listResults(() => ({ passed: false }));
export const getResultsByCandidate = listResults(req => ({ candidateId: req.params.candidateId }));
export const getResultsByInterview = listResults(req => ({ interviewScheduleId: req.params.interviewId }));

export const getTopPerformers = asyncHandler(async (req, res) => {
  const limit = Math.min(100, parseInt(req.query.limit, 10) || 10);
  const data = await TestResult.find({ passed: true }).sort({ percentage: -1, _id: -1 }).limit(limit);
  res.json(data.map(mapResult));
});

export const getResultsPaged = asyncHandler(async (req, res) => {
  const p = pageParams(req.query);
  const { search = '', passStatus = 'ALL' } = req.query;
  const query = {};
  if (search) {
    const re = containsRegex(search);
    query.$or = [{ candidateName: re }, { candidateEmail: re }];
  }
  if (passStatus === 'PASS') query.passed = true;
  if (passStatus === 'FAIL') query.passed = false;

  const total = await TestResult.countDocuments(query);
  const data  = await TestResult.find(query).sort(NEWEST_FIRST).skip(p.skip).limit(p.size);
  res.json(pageResponse(data.map(mapResult), total, p));
});

export const getResultById = asyncHandler(async (req, res) => {
  const r = await TestResult.findById(req.params.id);
  if (!r) return res.status(404).json({ message: 'Result not found' });
  res.json(mapResult(r));
});

/** Per-question breakdown for the "Exam" modal. */
export const getResultDetails = asyncHandler(async (req, res) => {
  const r = await TestResult.findById(req.params.id);
  if (!r) return res.status(404).json({ message: 'Result not found' });

  const questions = await Question.find({ _id: { $in: r.answers.map(a => a.questionId).filter(Boolean) } });
  const qMap = new Map(questions.map(q => [q._id.toString(), q]));

  const details = [];
  for (const a of r.answers) {
    const q = qMap.get(String(a.questionId));
    if (!q) continue; // question was deleted after the test — nothing to show
    const options = mapQuestion(q).options;
    const picked  = a.selected >= 0 ? options[a.selected] : null;
    const correct = options.find(o => o.isCorrect) || null;
    const pick = (o) => (o ? { optionId: o.optionId, optionLabel: o.optionLabel, optionText: o.optionText } : null);

    details.push({
      resultDetailId: refId(a._id),
      question: {
        questionId:      q._id.toString(),
        questionText:    q.text,
        difficultyLevel: q.difficultyLevel,
        options,
      },
      candidateAnswer: pick(picked),
      correctAnswer:   pick(correct),
      isCorrect:       !!a.isCorrect,
      marksObtained:   a.marksObtained ?? (a.isCorrect ? q.marks : 0),
    });
  }
  res.json(details);
});

// Dashboard cards expect plain numbers
export const getAverageScore = asyncHandler(async (req, res) => {
  const agg = await TestResult.aggregate([{ $group: { _id: null, avg: { $avg: '$percentage' } } }]);
  res.json(Math.round((agg[0]?.avg || 0) * 10) / 10);
});

export const getPassRate = asyncHandler(async (req, res) => {
  const total = await TestResult.countDocuments();
  const passed = await TestResult.countDocuments({ passed: true });
  res.json(total ? Math.round((passed / total) * 1000) / 10 : 0);
});

// ─── Test Submission ──────────────────────────────────────────────────────────

/**
 * POST /test/submit-test
 * Portal payload: { interviewId, candidateId, testDurationSeconds, submissionReason,
 *                   answers: [{ questionId, selectedOptionId (1-based, A=1) | null }] }
 * Older payload:  { interviewScheduleId, candidateId, timeTaken, answers: [{ questionId, selected (0-based) }] }
 *
 * Scoring is based on the questions that were actually in the test (the ones in `answers`),
 * not on every question of a category.
 */
export const submitTest = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const { candidateId } = body;
  const scheduleId = body.interviewScheduleId ?? body.interviewId;
  const rawAnswers = Array.isArray(body.answers) ? body.answers : [];

  if (!isValidId(candidateId)) return badId(res, 'candidate ID');
  if (rawAnswers.length === 0) return badRequest(res, 'No answers were submitted');

  const candidate = await Candidate.findById(candidateId);
  if (!candidate) return res.status(404).json({ message: 'Candidate not found' });

  // The portal sends 99 when it has no schedule; anything that is not an id is simply "no schedule"
  const schedule = isValidId(scheduleId)
    ? await InterviewSchedule.findById(scheduleId).populate('categoryIds', 'passingMarks')
    : null;

  const questionIds = [...new Set(rawAnswers.map(a => a?.questionId).filter(isValidId).map(String))];
  const questions = await Question.find({ _id: { $in: questionIds } });
  const qMap = new Map(questions.map(q => [q._id.toString(), q]));

  let correct = 0, attempted = 0, totalMarks = 0, obtained = 0;
  const processed = [];
  for (const a of rawAnswers) {
    const q = qMap.get(String(a?.questionId));
    if (!q) continue; // unknown / deleted question: not part of the scoring

    let idx = -1;
    if (a.selectedOptionId != null) idx = Number(a.selectedOptionId) - 1;
    else if (a.selected != null)    idx = Number(a.selected);
    if (!Number.isInteger(idx) || idx < 0 || idx >= q.options.length) idx = -1;

    const marks = q.marks || 1;
    const isCorrect = idx >= 0 && q.options[idx].isCorrect === true;
    totalMarks += marks;
    if (idx >= 0) attempted++;
    if (isCorrect) { correct++; obtained += marks; }
    processed.push({ questionId: q._id, selected: idx, isCorrect, marksObtained: isCorrect ? marks : 0 });
  }
  if (processed.length === 0) return badRequest(res, 'None of the submitted questions exist');

  const percentage = totalMarks > 0 ? Math.round((obtained / totalMarks) * 1000) / 10 : 0;

  // Pass mark: the strictest passing % among the scheduled categories (40 when there are none)
  const thresholds = (schedule?.categoryIds || []).map(c => c?.passingMarks).filter(Number.isFinite);
  const passPercentage = thresholds.length ? Math.max(...thresholds) : 40;

  const timeTaken = Math.max(0, Math.round(Number(body.testDurationSeconds ?? body.timeTaken) || 0));
  const testEndTime = new Date();
  const categoryIds = [...new Set(questions.map(q => q.categoryId.toString()))];

  const result = await TestResult.create({
    candidateId:         candidate._id,
    interviewScheduleId: schedule?._id,
    categoryId:          categoryIds[0],
    categoryIds,
    candidateName:       candidate.name  || '',
    candidateEmail:      candidate.email || '',
    totalQuestions:      processed.length,
    attempted,
    correct,
    wrong:               attempted - correct,
    unattempted:         processed.length - attempted,
    score:               obtained,
    totalMarks,
    percentage,
    passPercentage,
    passed:              percentage >= passPercentage,
    timeTaken,
    submissionReason:    SUBMISSION_REASONS.includes(body.submissionReason) ? body.submissionReason : 'MANUAL_SUBMIT',
    testStartTime:       new Date(testEndTime.getTime() - timeTaken * 1000),
    testEndTime,
    answers:             processed,
  });

  if (schedule) await InterviewSchedule.findByIdAndUpdate(schedule._id, { status: 'COMPLETED' });

  res.status(201).json(mapResult(result));
});

// ─── Randomized questions for interview ──────────────────────────────────────

export const getRandomizedQuestions = asyncHandler(async (req, res) => {
  const schedule = await InterviewSchedule.findById(req.params.interviewId)
    .populate('categoryIds', 'name');
  if (!schedule) return res.status(404).json({ message: 'Schedule not found' });

  const catIds = (schedule.categoryIds || []).filter(Boolean).map(c => c._id);

  const query = { isActive: true };
  if (catIds.length > 0) query.categoryId = { $in: catIds };
  if (schedule.difficultyLevels?.length > 0) query.difficultyLevel = { $in: schedule.difficultyLevels };

  const questions = await Question.find(query).populate('categoryId', 'name');

  // Shuffle and limit to maxQuestion
  const shuffled = questions.sort(() => Math.random() - 0.5);
  const limited  = shuffled.slice(0, schedule.maxQuestion || 10);
  res.json(limited.map(mapQuestion));
});

export const getQuestionsByTest = asyncHandler(async (req, res) => {
  const questions = await Question.find({ categoryId: req.params.categoryId, isActive: true })
    .populate('categoryId', 'name');
  res.json(questions.map(mapQuestion));
});

// ─── Test Candidates (alias for Candidates) ───────────────────────────────────

// The candidate test portal reads id / candidateId / candidateName / phoneNumber.
// A raw Candidate doc only has _id, so without this mapping the portal ends up
// calling /profile-image/undefined, concludes "no photo" and asks for an upload
// even when the candidate already has one.
export const mapTestCandidate = (c) => {
  const doc = c.toObject ? c.toObject() : c;
  const id = doc._id?.toString();
  return {
    ...doc,
    _id: id,
    id,
    candidateId: id,
    candidateName: doc.name,
    phoneNumber: doc.phone || '',
  };
};

export const getAllTestCandidates = asyncHandler(async (req, res) => {
  const candidates = await Candidate.find().sort(NEWEST_FIRST);
  res.json(candidates.map(mapTestCandidate));
});

export const getTestCandidateById = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) return badId(res, 'candidate ID');
  const c = await Candidate.findById(req.params.id);
  if (!c) return res.status(404).json({ message: 'Candidate not found' });
  res.json(mapTestCandidate(c));
});

// Case-insensitive: the portal lower-cases what the candidate types
export const getTestCandidateByEmail = asyncHandler(async (req, res) => {
  const c = await Candidate.findOne({ email: sameNameQuery(String(req.params.email).trim()) });
  if (!c) return res.status(404).json({ message: 'Candidate not found' });
  res.json(mapTestCandidate(c));
});

// ─── Send Test Link via Email ─────────────────────────────────────────────────

export const sendTestLink = asyncHandler(async (req, res) => {
  // Load schedule with populated fields
  const schedule = await InterviewSchedule.findById(req.params.id)
    .populate('candidateId', 'name email phone')
    .populate('categoryIds', 'name');

  if (!schedule) return res.status(404).json({ message: 'Schedule not found' });

  // Resolve candidate email
  const candidateEmail =
    schedule.candidateId?.email ||
    schedule.candidateEmail;

  if (!candidateEmail) {
    return res.status(400).json({ message: 'Candidate email not found. Please update the candidate profile with an email address.' });
  }

  const candidateName =
    schedule.candidateId?.name ||
    schedule.candidateName ||
    'Candidate';

  // Build test URL — frontend test portal route
  const frontendUrl =
    process.env.FRONTEND_URL ||
    (process.env.FRONTEND_URLS || 'http://localhost:5173').split(',').map(u => u.trim()).find(u => u.includes('5173')) ||
    'http://localhost:5173';

  const testLink = `${frontendUrl}/test?scheduleId=${schedule._id}`;

  // Category names from populated docs
  const categoryNames = (schedule.categoryIds || [])
    .map(c => (typeof c === 'object' ? c.name : ''))
    .filter(Boolean);

  // Build the HTML email
  const html = buildTestLinkEmail({
    candidateName,
    interviewerName:    schedule.interviewerName || 'HR Team',
    testDate:           schedule.testDate,
    testTime:           schedule.testTime,
    testDurationMinutes: schedule.testDurationMinutes || 60,
    categoryNames,
    difficultyLevels:   schedule.difficultyLevels || [],
    maxQuestion:        schedule.maxQuestion || 10,
    testLink,
    companyName:        process.env.COMPANY_NAME || 'Talent Pool',
  });

  // Send the email
  await sendEmail({
    to:      candidateEmail,
    subject: `🎯 Online Test Invitation — ${new Date(schedule.testDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
    html,
  });

  // Mark testLinkSent = true
  await InterviewSchedule.findByIdAndUpdate(schedule._id, {
    testLinkSent: true,
    status: schedule.status === 'SCHEDULED' ? 'SCHEDULED' : schedule.status,
  });

  res.json({
    message: 'Test link sent successfully',
    email:   candidateEmail,
    testLink,
    sentAt:  new Date().toISOString(),
  });
});
