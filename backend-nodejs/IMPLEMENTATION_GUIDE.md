# Implementation Guide - Complete Endpoint Development

This guide shows how to implement the remaining endpoints following the established patterns.

## Pattern Overview

All endpoints follow this structure:

```
Route → Controller → Service → Model → Database
```

### Example: User Creation

1. **Route** (`src/routes/users.routes.js`)
   ```javascript
   router.post('/', authorize('ADMIN'), UserController.createUser);
   ```

2. **Controller** (`src/controllers/user.controller.js`)
   ```javascript
   static createUser = asyncHandler(async (req, res) => {
     const result = await UserService.createUser(req.body);
     res.status(201).json({ data: result });
   });
   ```

3. **Service** (`src/services/user.service.js`)
   ```javascript
   static async createUser(userData) {
     const user = new User(userData);
     return await user.save();
   }
   ```

4. **Model** (`src/models/User.js`)
   ```javascript
   // Schema already defined with all fields
   ```

---

## Implementing Candidate Management

### 1. Create Candidate Service

**File**: `src/services/candidate.service.js`

```javascript
const Candidate = require('../models/Candidate');
const User = require('../models/User');

class CandidateService {
  // Get all candidates with pagination
  static async getAllCandidates(options = {}) {
    const { page = 1, limit = 10, search, threadType, source } = options;
    const skip = (page - 1) * limit;

    let query = {};
    if (search) {
      // Search in user's name or email via population
      // Will need to handle this with aggregation
    }
    if (threadType) query.threadType = threadType;
    if (source) query.source = source;

    const total = await Candidate.countDocuments(query);
    const candidates = await Candidate.find(query)
      .populate('userId', 'username email phone role')
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    return {
      candidates,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) }
    };
  }

  // Create candidate
  static async createCandidate(candidateData) {
    // Create user first if not exists
    if (candidateData.userDetails) {
      const user = new User(candidateData.userDetails);
      await user.save();
      candidateData.userId = user._id;
    }

    const candidate = new Candidate(candidateData);
    return await candidate.save();
  }

  // Get candidate by ID with full profile
  static async getCandidateById(candidateId) {
    return await Candidate.findById(candidateId)
      .populate('userId')
      .lean();
  }

  // Update candidate
  static async updateCandidate(candidateId, updateData) {
    return await Candidate.findByIdAndUpdate(
      candidateId,
      { ...updateData, updatedAt: new Date() },
      { new: true, runValidators: true }
    ).populate('userId');
  }

  // Delete candidate
  static async deleteCandidate(candidateId) {
    return await Candidate.findByIdAndDelete(candidateId);
  }

  // Get candidates by source
  static async getCandidatesBySource(source, options = {}) {
    const { page = 1, limit = 10 } = options;
    const skip = (page - 1) * limit;

    const total = await Candidate.countDocuments({ source });
    const candidates = await Candidate.find({ source })
      .populate('userId')
      .skip(skip)
      .limit(limit);

    return { candidates, total };
  }
}

module.exports = CandidateService;
```

### 2. Create Candidate Controller

**File**: `src/controllers/candidate.controller.js`

```javascript
const CandidateService = require('../services/candidate.service');
const { asyncHandler } = require('../middleware/errorHandler');

class CandidateController {
  static getAllCandidates = asyncHandler(async (req, res) => {
    const { page, limit, search, threadType, source } = req.query;
    const result = await CandidateService.getAllCandidates({
      page: parseInt(page) || 1,
      limit: parseInt(limit) || 10,
      search,
      threadType,
      source
    });
    res.json({ message: 'Candidates retrieved', data: result });
  });

  static createCandidate = asyncHandler(async (req, res) => {
    const result = await CandidateService.createCandidate(req.body);
    res.status(201).json({ message: 'Candidate created', data: result });
  });

  static getCandidateById = asyncHandler(async (req, res) => {
    const result = await CandidateService.getCandidateById(req.params.id);
    res.json({ message: 'Candidate retrieved', data: result });
  });

  static updateCandidate = asyncHandler(async (req, res) => {
    const result = await CandidateService.updateCandidate(req.params.id, req.body);
    res.json({ message: 'Candidate updated', data: result });
  });

  static deleteCandidate = asyncHandler(async (req, res) => {
    await CandidateService.deleteCandidate(req.params.id);
    res.json({ message: 'Candidate deleted' });
  });
}

module.exports = CandidateController;
```

### 3. Update Candidate Routes

**File**: `src/routes/candidates.routes.js`

```javascript
const express = require('express');
const router = express.Router();
const CandidateController = require('../controllers/candidate.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

// Public routes
router.get('/public/stats', CandidateController.getCandidateStats);

// Protected routes
router.use(authenticateToken);

router.get('/all', CandidateController.getAllCandidates);
router.post('/manual', CandidateController.createCandidate);
router.get('/:id', CandidateController.getCandidateById);
router.put('/:id', CandidateController.updateCandidate);
router.delete('/:id', CandidateController.deleteCandidate);

module.exports = router;
```

---

## Implementing Online Test System

### 1. Create Question Service

**File**: `src/services/question.service.js`

```javascript
const Question = require('../models/Question');
const QuestionOption = require('../models/QuestionOption');

class QuestionService {
  // Create question with options
  static async createQuestion(questionData) {
    const question = new Question({
      categoryId: questionData.categoryId,
      text: questionData.text,
      marks: questionData.marks,
      difficultyLevel: questionData.difficultyLevel
    });
    await question.save();

    // Create options
    if (questionData.options && Array.isArray(questionData.options)) {
      const optionLetters = ['A', 'B', 'C', 'D'];
      for (let i = 0; i < questionData.options.length; i++) {
        await QuestionOption.create({
          questionId: question._id,
          optionLetter: optionLetters[i],
          optionText: questionData.options[i].text,
          isCorrect: questionData.options[i].isCorrect
        });
      }
    }

    return this.getQuestionWithOptions(question._id);
  }

  // Get question with options
  static async getQuestionWithOptions(questionId) {
    const question = await Question.findById(questionId);
    const options = await QuestionOption.find({ questionId });
    return { ...question.toObject(), options };
  }

  // Get questions by category
  static async getQuestionsByCategory(categoryId, options = {}) {
    const { page = 1, limit = 10 } = options;
    const skip = (page - 1) * limit;

    const questions = await Question.find({
      categoryId,
      active: true
    }).skip(skip).limit(limit);

    const total = await Question.countDocuments({ categoryId, active: true });

    return { questions, total };
  }

  // Get randomized questions for candidate
  static async getRandomizedQuestions(categoryId, count = 10) {
    const questions = await Question.aggregate([
      { $match: { categoryId, active: true } },
      { $sample: { size: count } }
    ]);

    return questions;
  }
}

module.exports = QuestionService;
```

### 2. Create Test Result Service

**File**: `src/services/test.service.js`

```javascript
const TestResult = require('../models/TestResult');
const { calculateTestPercentage, determinePassStatus } = require('../utils/helpers');

class TestService {
  // Submit test result
  static async submitTestResult(resultData) {
    const {
      candidateId,
      interviewScheduleId,
      categoryId,
      totalQuestions,
      totalMarks,
      passingPercentage = 60
    } = resultData;

    // Calculate scores
    let correctAnswers = 0;
    let totalObtainedMarks = 0;

    const details = resultData.details.map(detail => {
      if (detail.isCorrect) correctAnswers++;
      totalObtainedMarks += detail.marksObtained || 0;
      return detail;
    });

    const percentage = calculateTestPercentage(totalObtainedMarks, totalMarks);
    const passed = determinePassStatus(percentage, passingPercentage);

    const result = new TestResult({
      candidateId,
      interviewScheduleId,
      categoryId,
      totalQuestions,
      correctAnswers,
      incorrectAnswers: totalQuestions - correctAnswers,
      unattempted: 0,
      totalMarks,
      obtainedMarks: totalObtainedMarks,
      percentage,
      passed,
      details,
      testDuration: resultData.testDuration
    });

    await result.save();
    return result;
  }

  // Get test result
  static async getTestResult(resultId) {
    return await TestResult.findById(resultId)
      .populate('candidateId')
      .populate('categoryId');
  }
}

module.exports = TestService;
```

---

## Implementing Hiring Pipeline

### 1. Create Hiring Progress Service

**File**: `src/services/hiring.service.js`

```javascript
const CandidateHiringProgress = require('../models/CandidateHiringProgress');

class HiringService {
  // Get pipeline for job
  static async getJobPipeline(jobId) {
    const stages = ['APPLIED', 'SCREENING', 'ONLINE_TEST', 'INTERVIEW', 'SELECTED', 'REJECTED'];
    
    const stageCounts = {};
    for (const stage of stages) {
      stageCounts[stage] = await CandidateHiringProgress.countDocuments({
        jobId,
        currentStage: stage
      });
    }

    return stageCounts;
  }

  // Advance candidate to next stage
  static async advanceCandidateStage(progressId, feedback = null) {
    const progress = await CandidateHiringProgress.findById(progressId);
    
    const stages = ['APPLIED', 'SCREENING', 'ONLINE_TEST', 'INTERVIEW', 'SELECTED', 'REJECTED'];
    const currentIndex = stages.indexOf(progress.currentStage);
    
    if (currentIndex < stages.length - 1) {
      progress.currentStage = stages[currentIndex + 1];
      progress.stageRecords.push({
        stage: progress.currentStage,
        startDate: new Date(),
        feedback
      });
      await progress.save();
    }

    return progress;
  }

  // Reject candidate
  static async rejectCandidate(progressId, reason) {
    const progress = await CandidateHiringProgress.findByIdAndUpdate(
      progressId,
      {
        currentStage: 'REJECTED',
        status: 'REJECTED',
        rejectionReason: reason
      },
      { new: true }
    );
    return progress;
  }

  // Put candidate on hold
  static async holdCandidate(progressId, reason) {
    const progress = await CandidateHiringProgress.findByIdAndUpdate(
      progressId,
      {
        status: 'ON_HOLD',
        holdReason: reason
      },
      { new: true }
    );
    return progress;
  }
}

module.exports = HiringService;
```

---

## File Upload Implementation

### Add Multer Configuration

**File**: `src/config/multer.js`

```javascript
const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  }
});

module.exports = upload;
```

### Add Resume Upload Endpoint

```javascript
const express = require('express');
const router = express.Router();
const upload = require('../config/multer');
const { authenticateToken } = require('../middleware/auth.middleware');

router.post('/upload-resume', authenticateToken, upload.single('resume'), async (req, res) => {
  try {
    const candidate = await Candidate.findByIdAndUpdate(
      req.params.candidateId,
      {
        resume: req.file.buffer,
        resumeFileName: req.file.originalname,
        resumeFileType: req.file.mimetype
      },
      { new: true }
    );
    res.json({ message: 'Resume uploaded', data: candidate });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
```

---

## Email Service Implementation

### Email Service

**File**: `src/services/email.service.js`

```javascript
const { sendEmail } = require('../config/email');
const EmailTemplate = require('../models/EmailTemplate');
const { replacePlaceholders } = require('../utils/helpers');

class EmailService {
  // Send bulk email
  static async sendBulkEmail(emailData) {
    const { templateId, recipients, data } = emailData;
    
    const template = await EmailTemplate.findById(templateId);
    
    for (const recipient of recipients) {
      const personalizedContent = replacePlaceholders(template.htmlContent, {
        ...data,
        candidateEmail: recipient.email,
        candidateName: recipient.name
      });

      await sendEmail({
        to: recipient.email,
        subject: template.subject,
        html: personalizedContent
      });
    }

    return { sent: recipients.length };
  }

  // Create email template
  static async createTemplate(templateData) {
    const template = new EmailTemplate(templateData);
    return await template.save();
  }
}

module.exports = EmailService;
```

---

## Summary - Quick Checklist

To implement each feature:

1. ✅ Create Service (`src/services/`)
2. ✅ Create Controller (`src/controllers/`)
3. ✅ Update Routes (`src/routes/`)
4. ✅ Add Error Handling
5. ✅ Test Endpoints

All models are already created and ready to use!

---

## Testing Implementation

Use Postman or cURL to test:

```bash
# Create candidate
curl -X POST http://localhost:3000/api/candidates/manual \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"userId":"...", "source":"DIRECT_APPLY"}'

# Get all candidates
curl -X GET http://localhost:3000/api/candidates/all \
  -H "Authorization: Bearer TOKEN"
```

Ready to implement? Follow these patterns for all remaining endpoints!
