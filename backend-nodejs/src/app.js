const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');

dotenv.config();

const app = express();

// ===============================
// Middleware
// ===============================

// Security
app.use(helmet());

// CORS Configuration
const allowedOrigins = (process.env.FRONTEND_URLS || 'http://localhost:3000').split(',');
app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Body Parser
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Static Files
app.use('/uploads', express.static('uploads'));

// ===============================
// Database Connection & Initialization
// ===============================
const connectDB = require('./config/database');
const AuthService = require('./services/auth.service');

(async () => {
  await connectDB();
  // Initialize default admin user
  await AuthService.initializeDefaultAdmin();
})();

// ===============================
// Routes
// ===============================
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/users', require('./routes/users.routes'));
app.use('/api/candidates', require('./routes/candidates.routes'));
app.use('/api/jd', require('./routes/jd.routes'));
app.use('/api/onlinetest', require('./routes/onlinetest.routes'));
app.use('/api/hiring', require('./routes/hiring.routes'));
app.use('/api/email', require('./routes/email.routes'));

// ===============================
// Health Check
// ===============================
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// ===============================
// API Documentation
// ===============================
app.get('/api/docs', (req, res) => {
  res.json({
    name: 'TPMS Backend API',
    version: '1.0.0',
    description: 'Talent Pool Management System - Node.js Backend',
    baseUrl: `http://localhost:${process.env.PORT || 3000}/api`,
    routes: {
      auth: '/auth',
      users: '/users',
      candidates: '/candidates',
      jobs: '/jd',
      tests: '/onlinetest',
      hiring: '/hiring',
      email: '/email'
    }
  });
});

// ===============================
// 404 Handler
// ===============================
app.use('*', (req, res) => {
  res.status(404).json({
    message: 'Route not found',
    path: req.originalUrl,
    method: req.method
  });
});

// ===============================
// Error Handling Middleware
// ===============================
app.use((err, req, res, next) => {
  console.error('❌ Error:', err);

  const status = err.status || err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  res.status(status).json({
    error: {
      message,
      status,
      timestamp: new Date().toISOString()
    }
  });
});

module.exports = app;
