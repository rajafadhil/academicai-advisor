import './config/env.js';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import courseRoutes from './routes/courseRoutes.js';
import consultRoutes from './routes/consultRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { notFoundHandler, errorHandler } from './middlewares/errorHandler.js';
import { isGoogleAIAvailable, GEMMA_MODEL } from './config/googleAI.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Request timing logger (NFR-02 monitoring)
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`);
    });
    next();
});

// Health check
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'AcademicAI Advisor API is running 🚀',
        version: '1.0.0',
        aiMode: isGoogleAIAvailable() ? 'google-gemma' : 'local-fallback',
        aiModel: isGoogleAIAvailable() ? GEMMA_MODEL : 'local-semantic',
    });
});

app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        status: 'ok',
        aiMode: isGoogleAIAvailable() ? 'google-gemma' : 'local-fallback',
        aiModel: isGoogleAIAvailable() ? GEMMA_MODEL : 'local-semantic',
        timestamp: new Date().toISOString(),
    });
});

// Core API Routes
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/consult', consultRoutes);
app.use('/api/admin', adminRoutes);

// Error handlers
app.use(notFoundHandler);
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 5000;

export { app };

if (process.env.NODE_ENV !== 'test') {
    app.listen(PORT, () => {
        console.log(`🚀 AcademicAI Advisor Backend running on http://localhost:${PORT}`);
        console.log(
            `🤖 AI Mode: ${
                isGoogleAIAvailable()
                    ? `Google AI Studio (${GEMMA_MODEL})`
                    : 'Local Semantic Fallback'
            }`
        );
    });
}
