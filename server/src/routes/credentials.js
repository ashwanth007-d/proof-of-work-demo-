import express from 'express';
import { buildWorkerPassport, formatCredentialRow } from '../utils/formatters.js';
import { getBlockchainStatus } from '../services/blockchain.js';

export function createCredentialsRouter(db) {
  const router = express.Router();

  // Public system & blockchain mode status (honest reporting)
  router.get('/system/status', (_req, res) => {
    res.json({
      service: 'Proof-of-Real-Work API',
      blockchain: getBlockchainStatus(),
      trustModel: {
        offChainPii: true,
        nonTransferableCredentials: true,
        disclaimer:
          'Blockchain records anchor tamper-evident credential hashes and revocation events. Real-world work authenticity depends on verified contractor identity and supporting evidence.'
      }
    });
  });

  // Public directory of sample/public passports for quick employer testing
  router.get('/directory', (_req, res) => {
    const workers = db
      .prepare(`
        SELECT u.id, u.full_name, u.is_sample_data, wp.passport_code, wp.occupation, wp.city, wp.years_experience
        FROM users u
        JOIN worker_profiles wp ON wp.user_id = u.id
        WHERE u.role = 'worker'
        ORDER BY u.is_sample_data DESC, u.created_at DESC
      `)
      .all();

    res.json({
      workers: workers.map((w) => ({
        id: w.id,
        fullName: w.full_name,
        passportCode: w.passport_code,
        occupation: w.occupation,
        city: w.city,
        yearsExperience: w.years_experience,
        isSampleData: Boolean(w.is_sample_data)
      }))
    });
  });

  // Public Skill Passport lookup by worker ID OR passport code (scanned from QR code)
  router.get('/passport/:identifier', (req, res) => {
    const identifier = decodeURIComponent(req.params.identifier || '').trim();
    if (!identifier) {
      return res.status(400).json({ error: 'Worker passport identifier is required.' });
    }

    const row = db
      .prepare(`
        SELECT u.id, u.email, u.role, u.full_name, u.phone, u.wallet_address, u.is_sample_data, u.created_at
        FROM users u
        JOIN worker_profiles wp ON wp.user_id = u.id
        WHERE (u.id = ? OR UPPER(wp.passport_code) = UPPER(?)) AND u.role = 'worker'
      `)
      .get(identifier, identifier);

    if (!row) {
      return res.status(404).json({ error: 'Skill Passport not found for this QR code or ID.' });
    }

    const passport = buildWorkerPassport(db, row, { includePrivate: false });
    res.json({
      ...passport,
      blockchainStatus: getBlockchainStatus(),
      trustNotice:
        'Verified work credentials are issued only by identity-checked contractors. Self-reported profile skills are unverified. Blockchain proofs establish tamper-evidence, not independent physical proof.'
    });
  });

  // Single credential verification endpoint
  router.get('/:credentialId', (req, res) => {
    const row = db
      .prepare(`
        SELECT
          c.*,
          wu.full_name AS worker_name,
          wp.passport_code AS worker_passport_code,
          cu.full_name AS contractor_name,
          cu.wallet_address AS contractor_wallet_address,
          cp.company_name,
          cp.trade_license_no,
          cp.verification_status AS contractor_verification_status
        FROM credentials c
        JOIN users wu ON wu.id = c.worker_id
        JOIN worker_profiles wp ON wp.user_id = c.worker_id
        JOIN users cu ON cu.id = c.contractor_id
        JOIN contractor_profiles cp ON cp.user_id = c.contractor_id
        WHERE c.id = ? OR c.credential_hash_id = ?
      `)
      .get(req.params.credentialId, req.params.credentialId);

    if (!row) {
      return res.status(404).json({ error: 'Credential not found.' });
    }

    const disputes = db.prepare('SELECT * FROM disputes WHERE credential_id = ? ORDER BY created_at DESC').all(row.id);
    res.json({ credential: formatCredentialRow(row, disputes) });
  });

  return router;
}
