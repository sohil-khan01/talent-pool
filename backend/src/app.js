import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { connectDB } from './config/database.js';
import { AuthService } from './services/authService.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import candidateRoutes from './routes/candidateRoutes.js';
import resumeRoutes from './routes/resumeRoutes.js';
import jdRoutes from './routes/jdRoutes.js';
import memberRoutes from './routes/memberRoutes.js';
import emailTemplateRoutes from './routes/emailTemplateRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import testRoutes from './routes/testRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import aiRoutes from './routes/aiRoutes.js';

const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const allowedOrigins = (process.env.FRONTEND_URLS || 'http://localhost:3000,http://localhost:5173,http://localhost:5174,https://tpms.8bit.co.in').split(',');
app.use(cors({
  origin: (origin, cb) => (!origin || allowedOrigins.includes(origin.trim()) ? cb(null, true) : cb(Object.assign(new Error('CORS blocked'), { status: 403 }))),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Files come in as multipart (multer, limits in the routes); JSON/form bodies are text only.
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ limit: '1mb', extended: true }));
app.use(express.text());
app.use('/uploads', express.static('uploads'));

await connectDB();
await AuthService.initializeDefaultAdmin();

app.use('/api/auth', authRoutes);
app.use('/api/candidate', candidateRoutes);
app.use('/api/resumes', resumeRoutes);
app.use('/api/jd', jdRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/email-templates', emailTemplateRoutes);
app.use('/api/settings', settingsRoutes);
// Public (no admin login) endpoints must be mounted before testRoutes, which requires an admin token for everything under /api
app.use('/api/public', publicRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api', testRoutes);

app.get('/health', (req, res) => res.json({ status: 'OK', timestamp: new Date().toISOString() }));
app.use('*', (req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` }));
app.use(errorHandler);

export default app;
