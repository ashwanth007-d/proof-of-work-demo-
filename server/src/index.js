import { config } from './config.js';
import { createApp } from './app.js';

const app = createApp();

app.listen(config.port, () => {
  console.log(`Proof-of-Real-Work API listening on http://localhost:${config.port}`);
  if (config.isDefaultJwtSecret) {
    console.warn('[WARN] Using default development JWT_SECRET. Set JWT_SECRET in .env before production use.');
  }
});
