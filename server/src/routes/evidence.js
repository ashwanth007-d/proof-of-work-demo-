import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { config } from '../config.js';

export function createEvidenceRouter(uploadDir = config.uploadDir) {
  const router = express.Router();

  router.get('/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename || '');
    const fullPath = path.join(uploadDir, safeName);
    if (!safeName || !fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'Evidence file not found.' });
    }
    res.sendFile(path.resolve(fullPath));
  });

  return router;
}
