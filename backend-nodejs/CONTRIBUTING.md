# Contributing Guide - TPMS Backend

Thank you for contributing to TPMS Backend! This guide will help you understand our code structure and contribute effectively.

---

## 📋 Before You Start

1. **Read**: IMPLEMENTATION_GUIDE.md for code patterns
2. **Setup**: Follow QUICKSTART.md to get running
3. **Review**: Check existing code in `src/services/` and `src/controllers/`

---

## 🏗️ Project Architecture

```
Request → Route → Controller → Service → Model → Database

Each layer has a specific responsibility:
- Route: Maps HTTP method to controller
- Controller: Handles request/response
- Service: Contains business logic
- Model: Defines data structure
- Database: Persists data
```

---

## 📝 Adding a New Endpoint

### Step 1: Add Model (if needed)
**File**: `src/models/NewFeature.js`

```javascript
const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('NewFeature', schema);
```

### Step 2: Create Service
**File**: `src/services/newfeature.service.js`

```javascript
const NewFeature = require('../models/NewFeature');

class NewFeatureService {
  static async getAll(options = {}) {
    const { page = 1, limit = 10 } = options;
    const skip = (page - 1) * limit;

    const total = await NewFeature.countDocuments();
    const items = await NewFeature.find()
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    return { items, pagination: { total, page, limit } };
  }

  static async create(data) {
    const item = new NewFeature(data);
    return await item.save();
  }

  static async getById(id) {
    const item = await NewFeature.findById(id);
    if (!item) throw new Error('Item not found');
    return item;
  }

  static async update(id, data) {
    return await NewFeature.findByIdAndUpdate(
      id,
      { ...data, updatedAt: new Date() },
      { new: true, runValidators: true }
    );
  }

  static async delete(id) {
    return await NewFeature.findByIdAndDelete(id);
  }
}

module.exports = NewFeatureService;
```

### Step 3: Create Controller
**File**: `src/controllers/newfeature.controller.js`

```javascript
const NewFeatureService = require('../services/newfeature.service');
const { asyncHandler } = require('../middleware/errorHandler');

class NewFeatureController {
  static getAll = asyncHandler(async (req, res) => {
    const { page, limit } = req.query;
    const result = await NewFeatureService.getAll({
      page: parseInt(page) || 1,
      limit: parseInt(limit) || 10
    });
    res.json({ message: 'Items retrieved', data: result });
  });

  static create = asyncHandler(async (req, res) => {
    const result = await NewFeatureService.create(req.body);
    res.status(201).json({ message: 'Item created', data: result });
  });

  static getById = asyncHandler(async (req, res) => {
    const result = await NewFeatureService.getById(req.params.id);
    res.json({ message: 'Item retrieved', data: result });
  });

  static update = asyncHandler(async (req, res) => {
    const result = await NewFeatureService.update(req.params.id, req.body);
    res.json({ message: 'Item updated', data: result });
  });

  static delete = asyncHandler(async (req, res) => {
    await NewFeatureService.delete(req.params.id);
    res.json({ message: 'Item deleted' });
  });
}

module.exports = NewFeatureController;
```

### Step 4: Create Routes
**File**: `src/routes/newfeature.routes.js`

```javascript
const express = require('express');
const router = express.Router();
const NewFeatureController = require('../controllers/newfeature.controller');
const { authenticateToken, authorize } = require('../middleware/auth.middleware');

// All routes require authentication
router.use(authenticateToken);

// Admin-only routes
router.post('/', authorize('ADMIN'), NewFeatureController.create);
router.delete('/:id', authorize('ADMIN'), NewFeatureController.delete);

// All authenticated users
router.get('/', NewFeatureController.getAll);
router.get('/:id', NewFeatureController.getById);
router.put('/:id', NewFeatureController.update);

module.exports = router;
```

### Step 5: Register Route
**File**: `src/app.js`

```javascript
// Add to routes section:
app.use('/api/newfeature', require('./routes/newfeature.routes'));
```

---

## 🔧 Code Style & Standards

### Naming Conventions
- **Files**: camelCase (e.g., `user.service.js`)
- **Classes**: PascalCase (e.g., `UserService`)
- **Functions**: camelCase (e.g., `getUserById()`)
- **Constants**: UPPER_SNAKE_CASE (e.g., `JWT_SECRET`)

### File Organization
```
Each feature folder should contain:
- model.js
- service.js
- controller.js
- routes.js
```

### Comments
Use JSDoc for functions:
```javascript
/**
 * Get user by ID
 * @param {string} userId - The user ID
 * @returns {Promise<Object>} User object
 * @throws {Error} If user not found
 */
static async getUserById(userId) {
  // Implementation
}
```

---

## ✅ Error Handling

Always use try-catch with proper error messages:

```javascript
try {
  const result = await User.findById(id);
  if (!result) throw new Error('User not found');
  return result;
} catch (error) {
  throw new Error(`Failed to get user: ${error.message}`);
}
```

Use the asyncHandler wrapper in controllers to catch errors:

```javascript
const createUser = asyncHandler(async (req, res) => {
  // Errors are automatically caught and passed to error handler
  const result = await UserService.createUser(req.body);
  res.status(201).json({ data: result });
});
```

---

## 🔐 Authorization

### Levels:
- **Public**: No authentication needed
- **Authenticated**: Requires valid JWT
- **Role-based**: Specific roles only

### Implementation:
```javascript
// Public route
router.get('/public/stats', controller.getStats);

// Authenticated only
router.use(authenticateToken);
router.get('/', controller.getAll);

// Admin only
router.post('/', authorize('ADMIN'), controller.create);

// Multiple roles
router.delete('/:id', authorize('ADMIN', 'MANAGER'), controller.delete);
```

---

## 📊 Validation

Always validate input:

```javascript
// In controller
if (!username || !email) {
  return res.status(400).json({ error: 'Missing required fields' });
}

// Using utils
const { isValidEmail } = require('../utils/validators');
if (!isValidEmail(email)) {
  return res.status(400).json({ error: 'Invalid email format' });
}
```

---

## 🧪 Testing

Run tests before committing:

```bash
npm test
```

Write tests for:
- Service layer functions
- Route handlers
- Utility functions

---

## 📝 Git Workflow

### Before Committing:
1. Test your changes: `npm run dev`
2. Check code style: `npx eslint src/`
3. Update documentation if needed

### Commit Messages:
```
feat: Add user search functionality
fix: Correct password validation error
docs: Update authentication guide
refactor: Simplify error handling middleware
```

### Branch Naming:
```
feature/user-management
fix/jwt-validation
docs/api-documentation
```

---

## 🚀 Performance Tips

1. **Use Pagination**: Always paginate large result sets
```javascript
const skip = (page - 1) * limit;
const results = await Model.find().skip(skip).limit(limit);
```

2. **Select Fields**: Don't return all fields if not needed
```javascript
User.findById(id).select('name email -password');
```

3. **Use Indexes**: Index frequently queried fields
```javascript
schema.index({ email: 1 });
schema.index({ createdAt: -1 });
```

4. **Caching**: Consider Redis for frequent queries
```javascript
const cacheKey = `user:${id}`;
// Check cache first
// If miss, fetch and cache
```

---

## 🔍 Common Mistakes to Avoid

❌ **Don't**: Hardcode values
```javascript
// Bad
router.post('/', async (req, res) => {
  const token = 'hardcoded-token';
});

// Good
const token = generateToken(user);
```

❌ **Don't**: Return passwords
```javascript
// Bad
return user; // Contains password!

// Good
return {
  id: user._id,
  username: user.username,
  email: user.email
};
```

❌ **Don't**: Use `var`
```javascript
// Bad
var x = 10;

// Good
const x = 10; // or let if reassignment needed
```

❌ **Don't**: Ignore errors
```javascript
// Bad
user.findById(id); // No error handling

// Good
try {
  await user.findById(id);
} catch (error) {
  throw new Error(`Failed: ${error.message}`);
}
```

---

## 📚 Useful Resources

- **Node.js**: https://nodejs.org/docs/
- **Express**: https://expressjs.com/
- **Mongoose**: https://mongoosejs.com/
- **JWT**: https://jwt.io/
- **ESLint**: https://eslint.org/

---

## 👥 Code Review Checklist

Before submitting PR:

- [ ] Code follows project style
- [ ] Added/updated JSDoc comments
- [ ] Proper error handling
- [ ] Validation on inputs
- [ ] Authorization checks where needed
- [ ] No hardcoded values
- [ ] Tests pass: `npm test`
- [ ] Linting passes: `npx eslint src/`
- [ ] Documentation updated
- [ ] No console.log statements (use logging)

---

## 🤝 Getting Help

If you're stuck:

1. Check IMPLEMENTATION_GUIDE.md for patterns
2. Review similar implementations in `src/services/`
3. Read error messages carefully
4. Check MongoDB documentation
5. Ask questions in comments

---

## 🎯 Quality Standards

### Code Quality
- ✅ ESLint passes
- ✅ No unused variables
- ✅ Proper error handling
- ✅ Comments where complex

### Security
- ✅ Input validation
- ✅ Authorization checks
- ✅ No sensitive data in logs
- ✅ Passwords never returned

### Performance
- ✅ Pagination implemented
- ✅ Unnecessary queries avoided
- ✅ Indexes used properly
- ✅ Response times acceptable

### Reliability
- ✅ Comprehensive error handling
- ✅ Graceful degradation
- ✅ Data integrity maintained
- ✅ No memory leaks

---

## 📋 Pull Request Template

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Feature
- [ ] Bug Fix
- [ ] Documentation
- [ ] Performance
- [ ] Refactoring

## Testing
How to test the changes

## Screenshots (if applicable)

## Checklist
- [ ] Tests pass
- [ ] Code follows style guidelines
- [ ] Documentation updated
- [ ] No breaking changes
```

---

## 🎓 Learning Path

New to the project? Follow this order:

1. Read README.md
2. Run QUICKSTART.md
3. Review IMPLEMENTATION_GUIDE.md
4. Look at `src/services/auth.service.js`
5. Look at `src/controllers/auth.controller.js`
6. Look at `src/routes/auth.routes.js`
7. Try implementing a simple endpoint
8. Review existing tests
9. Submit your first PR!

---

## 🚀 Contributing Features

### Feature Ideas:
- Email service integration
- File upload handling
- Groq AI integration
- WebSocket notifications
- Advanced search
- Reporting dashboard
- Performance optimization
- Additional test coverage

---

Thank you for contributing! 🎉

Your improvements make TPMS better for everyone.

Questions? Open an issue or start a discussion!
