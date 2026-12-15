import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(serverRoot, '..');

dotenv.config({ path: path.join(repoRoot, '.env') });
dotenv.config({ path: path.join(serverRoot, '.env') });

const jwtSecret = process.env.JWT_SECRET || 'dev-only-insecure-secret-change-in-production';

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret,
  isDefaultJwtSecret: !process.env.JWT_SECRET,
  dbPath: process.env.DB_PATH || path.join(serverRoot, 'data', 'proof_of_real_work.db'),
  uploadDir: process.env.UPLOAD_DIR || path.join(serverRoot, 'uploads'),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  clientBaseUrl: process.env.CLIENT_BASE_URL || 'http://localhost:5173',
  polygonAmoyRpcUrl: process.env.POLYGON_AMOY_RPC_URL || '',
  contractAddress: process.env.CONTRACT_ADDRESS || '',
  relayerPrivateKey: process.env.RELAYER_PRIVATE_KEY || '',
  seedDemoData: process.env.SEED_DEMO_DATA !== 'false'
};
