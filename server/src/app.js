import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { getDb } from './db/database.js';
import { seedDemoData } from './db/seed.js';
import { createAuthRouter } from './routes/auth.js';
import { createWorkersRouter } from './routes/workers.js';
import { createContractorsRouter } from './routes/contractors.js';
import { createCredentialsRouter } from './routes/credentials.js';
import { createEvidenceRouter } from './routes/evidence.js';

export function createApp({ db = getDb(), uploadDir = config.uploadDir, seed = config.seedDemoData } = {}) {
  if (seed) {
    seedDemoData(db);
  }

  const app = express();

  app.use(
    cors({
      origin: config.corsOrigin === '*' ? true : config.corsOrigin,
      credentials: true
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'proof-of-real-work-api' });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/workers', createWorkersRouter(db));
  app.use('/api/contractors', createContractorsRouter(db, uploadDir));
  app.use('/api/credentials', createCredentialsRouter(db));
  app.use('/api/evidence', createEvidenceRouter(uploadDir));

  app.use((err, _req, res, _next) => {
    if (err && err.name === 'MulterError') {
      return res.status(400).json({ error: `Upload error: ${err.message}` });
    }
    if (err) {
      return res.status(400).json({ error: err.message || 'Unexpected server error.' });
    }
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
