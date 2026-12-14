import {Router} from 'express';
import * as tc from '../controllers/testController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();
router.use(authenticateToken);

// Reject malformed ids (e.g. "undefined") with a 400 before they reach MongoDB,
// instead of letting Mongoose throw a CastError that surfaces as a 500.
const OBJECT_ID_RE = /^[a-f\d]{24}$/i;
for (const param of ['id', 'categoryId', 'candidateId', 'interviewId', 'questionId']) {
  router.param(param, (req, res, next, value) =>
    OBJECT_ID_RE.test(value) ? next() : res.status(400).json({ message: `Invalid ${param}` }));
}

// Test Categories
router.get('/test-categories',                   tc.getAllCategories);
router.get('/test-categories/paged',             tc.getCategoriesPaged);
router.get('/test-categories/:id',               tc.getCategoryById);
router.post('/test-categories',                  tc.createCategory);
router.put('/test-categories/:id',               tc.updateCategory);
router.delete('/test-categories/:id',            tc.deleteCategory);

// Questions
router.get('/questions',                         tc.getAllQuestions);
router.get('/questions/paged',                   tc.getQuestionsPaged);
router.get('/questions/active',                  tc.getActiveQuestions);
router.get('/questions/category/:categoryId',    tc.getQuestionsByCategory);
router.get('/questions/:id',                     tc.getQuestionById);
router.post('/questions',                        tc.createQuestion);
router.put('/questions/:id',                     tc.updateQuestion);
router.delete('/questions/:id',                  tc.deleteQuestion);

// Question Options — options are embedded in the Question document and are saved
// together with it (POST/PUT /questions), so only the read endpoint is needed.
router.get('/question-options/question/:questionId', tc.getQuestionOptions);

// Interview Schedules
router.get('/interview-schedules',                             tc.getAllSchedules);
router.get('/interview-schedules/paged',                       tc.getSchedulesPaged);
router.get('/interview-schedules/upcoming',                    tc.getUpcomingSchedules);
router.get('/interview-schedules/scheduled',                   tc.getScheduledSchedules);
router.get('/interview-schedules/completed',                   tc.getCompletedSchedules);
router.get('/interview-schedules/by-email/:email',             tc.getScheduleByEmail);
router.get('/interview-schedules/user/:candidateId',           tc.getScheduleByCandidate);
router.get('/interview-schedules/:id',                         tc.getScheduleById);
router.post('/interview-schedules',                            tc.createSchedule);
router.put('/interview-schedules/:id',                         tc.updateSchedule);
router.patch('/interview-schedules/:id/status',                tc.updateScheduleStatus);
router.delete('/interview-schedules/:id',                      tc.deleteSchedule);
router.post('/interview-schedules/:id/send-test-link',         tc.sendTestLink);
router.post('/interview-schedules/:id/start',                  tc.startSchedule);

// Test Candidates
router.get('/testcandidates',                    tc.getAllTestCandidates);
router.get('/testcandidates/email/:email',        tc.getTestCandidateByEmail);
router.get('/testcandidates/:id',                tc.getTestCandidateById);
router.post('/testcandidates',                   (req, res) => res.status(201).json(req.body));
router.put('/testcandidates/:id',                (req, res) => res.json(req.body));
router.delete('/testcandidates/:id',             (req, res) => res.json({ message: 'Deleted' }));

// Test execution
router.get('/test/questions/:categoryId',                                   tc.getQuestionsByTest);
router.get('/test/questions/interview/:interviewId/randomized',             tc.getRandomizedQuestions);
router.post('/test/submit-test',                                            tc.submitTest);
router.get('/test/result/:interviewId',                                     tc.getResultsByInterview);

// Test Results
router.get('/test-results',                      tc.getAllResults);
router.get('/test-results/paged',                tc.getResultsPaged);
router.get('/test-results/passed',               tc.getPassedResults);
router.get('/test-results/failed',               tc.getFailedResults);
router.get('/test-results/top-performers',       tc.getTopPerformers);
router.get('/test-results/statistics/average-score', tc.getAverageScore);
router.get('/test-results/statistics/pass-rate',     tc.getPassRate);
router.get('/test-results/candidate/:candidateId',   tc.getResultsByCandidate);
router.get('/test-results/interview/:interviewId',   tc.getResultsByInterview);
router.get('/test-results/:id/details',          tc.getResultDetails);
router.get('/test-results/:id',                  tc.getResultById);

export default router;
