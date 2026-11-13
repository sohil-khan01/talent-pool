# Quick Start Guide - TPMS Backend

## 🚀 30-Second Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Setup MongoDB
Choose one:

**Option A: Docker (Recommended)**
```bash
docker run -d -p 27017:27017 --name mongodb mongo:latest
```

**Option B: Local MongoDB**
```bash
mongod
```

### 3. Configure Environment
```bash
cp .env.example .env
```

Edit `.env` file - update these (optional):
```env
GMAIL_USER=your-email@gmail.com
GMAIL_APP_PASSWORD=your-app-password
GROQ_API_KEY=your-api-key
```

### 4. Start Server
```bash
npm run dev
```

✅ Server running at `http://localhost:3000`

---

## 🔐 Test Authentication

### 1. Login with Admin Account
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username":"admin",
    "password":"admin@1234"
  }'
```

**Response:**
```json
{
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzUxMiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "...",
    "username": "admin",
    "email": "admin@tpms.local",
    "role": "ADMIN"
  }
}
```

### 2. Use Token in Headers
```bash
curl -X GET http://localhost:3000/api/users/all \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

---

## 📁 Project Structure

```
src/
├── config/        # Database, JWT, Email, CORS setup
├── models/        # Mongoose schemas (User, Candidate, etc.)
├── controllers/   # Request handlers
├── services/      # Business logic
├── routes/        # API routes
├── middleware/    # Auth, validation, error handling
├── utils/         # Helper functions
└── app.js         # Express setup
```

---

## 🛣️ Available Endpoints

### Authentication
- `POST /api/auth/signup` - Register
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/verify` - Verify token

### Users
- `GET /api/users/all` - All users (admin)
- `GET /api/users/profile/me` - Your profile
- `POST /api/users` - Create user (admin)
- `GET /api/users/:id` - Get user
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user (admin)

### Health
- `GET /health` - Health check
- `GET /api/docs` - API documentation

---

## 🗄️ Database Collections

All created and ready:
- ✅ `users` - User accounts
- ✅ `candidates` - Candidate profiles
- ✅ `jobdescriptions` - Job postings
- ✅ `interviewschedules` - Interview scheduling
- ✅ `questions` - Assessment questions
- ✅ `questionoptions` - Multiple choice options
- ✅ `testcategories` - Test categories
- ✅ `testresults` - Test results
- ✅ `emailtemplates` - Email templates
- ✅ `candidatehiringprogresses` - Pipeline tracking

---

## 🐳 Using Docker

Run everything in containers:

```bash
docker-compose up --build
```

This starts:
- MongoDB on port 27017
- Backend API on port 3000

---

## 🆘 Troubleshooting

### MongoDB Connection Failed
```
Error: connect ECONNREFUSED 127.0.0.1:27017
```
✅ Start MongoDB: `mongod` or `docker run -d -p 27017:27017 mongo`

### Port Already in Use
```
Error: listen EADDRINUSE: address already in use :::3000
```
✅ Change PORT in `.env` or kill process on 3000

### JWT Token Invalid
```
Error: Token verification failed
```
✅ Check JWT_SECRET matches in `.env`
✅ Token may have expired (24h expiration)

### Email Service Not Working
```
Error: Invalid login credentials
```
✅ Use **app password**, not regular Gmail password
✅ Enable IMAP in Gmail settings
✅ Update GMAIL_USER and GMAIL_APP_PASSWORD in `.env`

---

## 📝 Creating a User

### Via API
```bash
curl -X POST http://localhost:3000/api/users \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "username": "john_doe",
    "email": "john@example.com",
    "password": "password@123",
    "role": "RECRUITER",
    "department": "HR"
  }'
```

---

## 🔄 Development Workflow

### Watch for Changes
```bash
npm run dev
```
Auto-restarts on file changes

### Run Tests
```bash
npm test
```

### Code Linting
```bash
npx eslint src/
```

### Format Code
```bash
npx prettier --write src/
```

---

## 📚 Next Steps

After running successfully:

1. **Explore the code**: Check `src/controllers/` and `src/services/`
2. **Create more users**: Test with different roles
3. **Implement candidates**: Check `src/routes/candidates.routes.js`
4. **Add online tests**: Expand `src/routes/onlinetest.routes.js`
5. **Integrate AI**: Use Groq API (setup in `src/services/`)

---

## 🚀 Production Deployment

### Build Image
```bash
docker build -t tpms-backend:latest .
```

### Run Container
```bash
docker run -p 3000:3000 \
  -e NODE_ENV=production \
  -e MONGODB_URI=mongodb+srv://... \
  -e JWT_SECRET=your-secret-key \
  tpms-backend:latest
```

---

## 📞 Need Help?

Check:
- ✅ `README.md` - Full documentation
- ✅ `.env.example` - Configuration options
- ✅ `src/` - Code comments
- ✅ `docker-compose.yml` - Container setup

---

## 🎉 You're All Set!

Your Node.js backend is ready. Happy coding! 🚀
