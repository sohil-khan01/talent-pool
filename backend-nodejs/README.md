# TPMS Backend - Node.js + Express + MongoDB

Talent Pool Management System backend migrated from Java Spring Boot to Node.js with Express and MongoDB.

## Features

- ✅ JWT-based authentication and authorization
- ✅ Role-based access control (6 roles)
- ✅ Candidate management and profile enrichment
- ✅ Online assessment system with question randomization
- ✅ Hiring pipeline tracking
- ✅ Email integration with Gmail SMTP and IMAP polling
- ✅ Resume parsing and extraction
- ✅ AI-powered candidate scoring via Groq API
- ✅ File upload handling (profiles, resumes)
- ✅ Bulk email campaigns with template personalization

## Installation

1. Clone the repository
```bash
git clone <repo-url>
cd backend-nodejs
```

2. Install dependencies
```bash
npm install
```

3. Configure environment variables
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Start MongoDB
```bash
# Using Docker
docker run -d -p 27017:27017 --name mongodb mongo:latest

# Or use local MongoDB installation
mongod
```

5. Run the server
```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm start
```

The server will be available at `http://localhost:3000`

## Project Structure

```
src/
├── config/           # Configuration files (DB, JWT, Email, CORS)
├── models/           # Mongoose schemas
├── controllers/      # Route handlers
├── routes/           # Express route definitions
├── services/         # Business logic layer
├── middleware/       # Custom middleware (auth, validation, errors)
├── utils/            # Utility functions and helpers
└── app.js           # Express app setup
```

## API Documentation

### Authentication
- `POST /api/auth/signup` - Register new user
- `POST /api/auth/login` - Login and get JWT token
- `POST /api/auth/logout` - Logout user
- `PUT /api/auth/deactivate/:username` - Deactivate user account

### Candidates
- `GET /api/candidates/all` - List all candidates (paginated)
- `POST /api/candidates/manual` - Create candidate manually
- `GET /api/candidates/:id` - Get candidate by ID
- `PUT /api/candidates/:id` - Update candidate
- `GET /api/candidates/profile/:id` - Get full candidate profile
- `POST /api/candidates/score` - AI score candidate against JD
- `POST /api/candidates/map-to-jd` - Map candidates to job

### Job Descriptions
- `POST /api/jd/optimize` - Extract and optimize job description
- `GET /api/jd/all` - List all job descriptions
- `GET /api/jd/:id` - Get job description by ID
- `PUT /api/jd/:id` - Update job description
- `DELETE /api/jd/:id` - Delete job description

### Online Tests
- `POST /api/onlinetest/questions` - Create question
- `GET /api/onlinetest/questions/:id` - Get question
- `POST /api/onlinetest/categories` - Create test category
- `GET /api/onlinetest/interview-schedule` - List schedules
- `POST /api/onlinetest/results` - Submit test result
- `GET /api/onlinetest/results/:id` - Get test result

### Users
- `GET /api/users/all` - List all users
- `POST /api/users` - Create user
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update user

### Email
- `POST /api/email/templates` - Create email template
- `POST /api/email/send-bulk` - Send bulk emails
- `GET /api/email/templates` - List email templates

## Database Schema

### Collections

- **users** - User accounts with roles and profiles
- **candidates** - Candidate profiles with resumes
- **jobDescriptions** - Job postings and descriptions
- **hiringProgress** - Candidate progression through pipeline
- **interviewSchedules** - Scheduled interviews
- **questions** - Assessment questions
- **questionOptions** - Multiple choice options
- **testCategories** - Test/category groupings
- **testResults** - Test submissions and scores
- **emailTemplates** - Reusable email templates

## Environment Variables

See `.env.example` for all required configuration options including:
- MongoDB connection string
- JWT secret key
- Gmail credentials
- Groq API key
- Frontend URLs for CORS
- File upload limits

## Development

Run with nodemon for auto-reload on file changes:
```bash
npm run dev
```

## Testing

Run test suite:
```bash
npm test
```

## Deployment

### Docker Deployment

```bash
# Build image
docker build -t tpms-backend .

# Run container with MongoDB
docker-compose up
```

### Environment Setup for Production

Update `.env` with production values:
- MongoDB Atlas connection string
- Secure JWT secret
- Gmail app password
- Groq API key
- Production frontend URLs

## Migration from Java

This backend is a port of the original Spring Boot Java application. Key changes:

| Component | Java | Node.js |
|-----------|------|---------|
| ORM | Hibernate/JPA | Mongoose |
| Database | MySQL | MongoDB |
| Framework | Spring Boot | Express.js |
| Authentication | Spring Security | Custom JWT middleware |
| File Upload | MultipartFile | Multer |
| Email | Spring Mail | Nodemailer |
| Async | @Async | async/await |

## Troubleshooting

### MongoDB Connection Issues
- Ensure MongoDB is running on port 27017
- Check MONGODB_URI in .env

### JWT Token Errors
- Verify JWT_SECRET is set correctly
- Check token expiration (default 24 hours)

### Email Service Issues
- Verify Gmail credentials and app password
- Ensure "Less secure app access" is enabled or using app passwords
- Check IMAP is enabled in Gmail account

### File Upload Issues
- Check MAX_FILE_SIZE matches multipart middleware configuration
- Verify UPLOAD_DIR directory has write permissions

## License

ISC
