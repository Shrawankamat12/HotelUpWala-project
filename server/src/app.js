import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import env from './config/env.js';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middlewares/errorHandler.js';
import { sanitizeInput } from './middlewares/sanitize.js';
import { globalLimiter } from './middlewares/rateLimit.js';

const app = express();
app.disable('x-powered-by');
if (env.isProd) app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin(origin, cb) { // same-origin / server-to-server requests have no Origin header
    if (!origin || env.clientOrigins.includes(origin)) return cb(null, true);
    return cb(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
}));
app.use(compression());
app.use(cookieParser(env.COOKIE_SECRET));
app.use(express.json({
  limit: '1mb',
  verify: (req, _res, buf) => { if (req.originalUrl.startsWith('/api/v1/payments/webhook')) req.rawBody = buf; }, // HMAC needs the exact bytes
}));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(sanitizeInput);
if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev'));
app.use(globalLimiter);

// Only PUBLIC uploads (hotel/room/profile images) are served statically; KYC documents live outside this path.
const publicUploadsPath = fileURLToPath(new URL('../uploads/public', import.meta.url));
app.use('/uploads/public', express.static(publicUploadsPath, { maxAge: '7d', fallthrough: true, index: false, dotfiles: 'deny' }));
app.get('/health', (_req, res) => res.json({
  status: 'ok', uptime: process.uptime(), db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
}));
app.use('/api/v1', routes);

app.use(notFound);
app.use(errorHandler);
export default app;
