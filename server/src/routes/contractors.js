import crypto from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import {
  requireAuth,
  requireRole,
  requireVerifiedContractor
} from '../middleware/auth.js';
import { createUploadMiddleware, hashFileSha256 } from '../middleware/upload.js';
import {
  anchorCredentialIssuance,
  computeCredentialHashId,
  computeMetadataHash,
  computeWorkerDidHash,
  verifyClientTransaction
} from '../services/blockchain.js';
import { formatCredentialRow, safeJsonParse } from '../utils/formatters.js';
import { recordAuditLog } from '../db/database.js';
import { config } from '../config.js';

export function createContractorsRouter(db, uploadDir = config.uploadDir) {
  const router = express.Router();
  const upload = createUploadMiddleware(uploadDir);

  // Get contractor profile + stats
  router.get('/me', requireAuth(db), requireRole('contractor'), (req, res) => {
    const profile = db
      .prepare('SELECT * FROM contractor_profiles WHERE user_id = ?')
      .get(req.user.id);

    if (!profile) {
      return res.status(404).json({ error: 'Contractor profile not found.' });
    }

    const stats = db
      .prepare(`
        SELECT
          COUNT(*) AS totalIssued,
          SUM(CASE WHEN status = 'valid' THEN 1 ELSE 0 END) AS validCount,
          SUM(CASE WHEN status = 'disputed' THEN 1 ELSE 0 END) AS disputedCount,
          SUM(CASE WHEN status = 'revoked' THEN 1 ELSE 0 END) AS revokedCount
        FROM credentials
        WHERE contractor_id = ?
      `)
      .get(req.user.id);

    res.json({
      contractor: {
        id: req.user.id,
        fullName: req.user.full_name,
        email: req.user.email,
        walletAddress: req.user.wallet_address || null,
        companyName: profile.company_name,
        tradeLicenseNo: profile.trade_license_no,
        city: profile.city,
        verificationStatus: profile.verification_status,
        verifiedAt: profile.verified_at || null,
        businessIdHash: profile.business_id_hash,
        isSampleData: Boolean(req.user.is_sample_data)
      },
      stats: {
        totalIssued: Number(stats.totalIssued || 0),
        validCount: Number(stats.validCount || 0),
        disputedCount: Number(stats.disputedCount || 0),
        revokedCount: Number(stats.revokedCount || 0)
      }
    });
  });

  // MVP Identity Verification workflow for newly registered contractors.
  // Clearly distinguishes simulated KYB check from real government registry integration.
  router.post('/me/verify-identity', requireAuth(db), requireRole('contractor'), (req, res) => {
    const { tradeLicenseNo, declarationAccepted, clientTxHash } = req.body || {};
    const profile = db
      .prepare('SELECT * FROM contractor_profiles WHERE user_id = ?')
      .get(req.user.id);

    if (!profile) {
      return res.status(404).json({ error: 'Contractor profile not found.' });
    }
    if (!declarationAccepted) {
      return res.status(400).json({
        error: 'You must accept the authorized issuer declaration before verification.'
      });
    }

    const licenseToCheck = (tradeLicenseNo || profile.trade_license_no || '').trim().toUpperCase();
    if (licenseToCheck.length < 6) {
      return res.status(400).json({
        error: 'Trade license / business registration number must be at least 6 characters.'
      });
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE contractor_profiles
      SET trade_license_no = ?, verification_status = 'verified', verified_by = ?, verified_at = ?, updated_at = ?
      WHERE user_id = ?
    `).run(licenseToCheck, 'mvp-kyb-verifier', now, now, req.user.id);

    recordAuditLog(db, {
      id: `audit-${crypto.randomUUID()}`,
      entityType: 'contractor',
      entityId: req.user.id,
      action: 'CONTRACTOR_IDENTITY_VERIFIED_MVP',
      actorId: req.user.id,
      actorRole: 'contractor',
      payload: {
        tradeLicenseNo: licenseToCheck,
        mode: clientTxHash ? 'on_chain_plus_mvp_kyb' : 'simulated_mvp_kyb',
        clientTxHash: clientTxHash || null
      }
    });

    const updated = db
      .prepare('SELECT * FROM contractor_profiles WHERE user_id = ?')
      .get(req.user.id);

    res.json({
      verified: true,
      verificationMode: 'simulated_mvp_kyb',
      notice:
        'Contractor identity verified for MVP demonstration. Production deployment integrates government trade registry / admin multi-sig approval.',
      contractorProfile: {
        companyName: updated.company_name,
        tradeLicenseNo: updated.trade_license_no,
        city: updated.city,
        verificationStatus: updated.verification_status,
        verifiedAt: updated.verified_at,
        businessIdHash: updated.business_id_hash
      }
    });
  });

  // Admin-only verification endpoint for production governance
  router.post('/:contractorId/verify', requireAuth(db), requireRole('admin'), (req, res) => {
    const { contractorId } = req.params;
    const { status = 'verified' } = req.body || {};
    if (!['verified', 'pending', 'suspended'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Must be verified, pending, or suspended.' });
    }

    const existing = db.prepare('SELECT * FROM contractor_profiles WHERE user_id = ?').get(contractorId);
    if (!existing) {
      return res.status(404).json({ error: 'Contractor not found.' });
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE contractor_profiles
      SET verification_status = ?, verified_by = ?, verified_at = ?, updated_at = ?
      WHERE user_id = ?
    `).run(status, req.user.id, status === 'verified' ? now : '', now, contractorId);

    res.json({ contractorId, verificationStatus: status, verifiedAt: status === 'verified' ? now : null });
  });

  // List/search registered workers so contractors can manage worker records
  router.get('/workers', requireAuth(db), requireRole('contractor', 'admin'), (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const rows = db
      .prepare(`
        SELECT u.id, u.full_name, u.is_sample_data, wp.passport_code, wp.occupation, wp.years_experience, wp.city, wp.worker_did_hash
        FROM users u
        JOIN worker_profiles wp ON wp.user_id = u.id
        WHERE u.role = 'worker'
        ORDER BY u.is_sample_data DESC, u.created_at DESC
      `)
      .all();

    const filtered = q
      ? rows.filter(
          (r) =>
            r.full_name.toLowerCase().includes(q) ||
            r.passport_code.toLowerCase().includes(q) ||
            r.occupation.toLowerCase().includes(q) ||
            (r.city || '').toLowerCase().includes(q)
        )
      : rows;

    res.json({
      workers: filtered.map((r) => ({
        id: r.id,
        fullName: r.full_name,
        passportCode: r.passport_code,
        occupation: r.occupation,
        yearsExperience: r.years_experience,
        city: r.city,
        workerDidHash: r.worker_did_hash,
        isSampleData: Boolean(r.is_sample_data)
      }))
    });
  });

  // Contractor creates a worker record (for workers with limited smartphone/digital access)
  router.post('/workers', requireAuth(db), requireVerifiedContractor(db), (req, res) => {
    const {
      fullName,
      email,
      phone = '',
      occupation,
      yearsExperience = 0,
      city = '',
      temporaryPassword = 'WorkerPass123!'
    } = req.body || {};

    if (!fullName || !email || !occupation) {
      return res.status(400).json({ error: 'Full name, email, and occupation are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (exists) {
      return res.status(409).json({ error: 'A worker with this email is already registered.' });
    }

    const workerId = `worker-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const cleanSlug = fullName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'WRK';
    const passportCode = `PORW-${cleanSlug}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const workerDidHash = computeWorkerDidHash(workerId);
    const passwordHash = bcrypt.hashSync(temporaryPassword, 10);

    db.prepare(`
      INSERT INTO users (id, email, password_hash, role, full_name, phone, wallet_address, is_sample_data, created_at)
      VALUES (?, ?, ?, 'worker', ?, ?, '', 0, ?)
    `).run(workerId, normalizedEmail, passwordHash, fullName.trim(), phone.trim(), now);

    db.prepare(`
      INSERT INTO worker_profiles (
        user_id, passport_code, occupation, years_experience, city, bio,
        worker_did_hash, self_reported_skills_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, '', ?, '[]', ?)
    `).run(workerId, passportCode, occupation.trim(), Number(yearsExperience) || 0, city.trim(), workerDidHash, now);

    recordAuditLog(db, {
      id: `audit-${crypto.randomUUID()}`,
      entityType: 'worker',
      entityId: workerId,
      action: 'WORKER_RECORD_CREATED_BY_CONTRACTOR',
      actorId: req.user.id,
      actorRole: 'contractor',
      payload: { passportCode, occupation: occupation.trim() }
    });

    res.status(201).json({
      worker: {
        id: workerId,
        fullName: fullName.trim(),
        passportCode,
        occupation: occupation.trim(),
        yearsExperience: Number(yearsExperience) || 0,
        city: city.trim(),
        workerDidHash,
        isSampleData: false
      }
    });
  });

  // List credentials issued by this contractor
  router.get('/attestations', requireAuth(db), requireRole('contractor'), (req, res) => {
    const rows = db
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
        WHERE c.contractor_id = ?
        ORDER BY c.issued_at DESC
      `)
      .all(req.user.id);

    const disputes = db.prepare('SELECT * FROM disputes ORDER BY created_at DESC').all();
    res.json({
      credentials: rows.map((row) => formatCredentialRow(row, disputes))
    });
  });

  // Submit a verified completed-job attestation (strictly requires verified contractor!)
  router.post(
    '/attestations',
    requireAuth(db),
    requireVerifiedContractor(db),
    upload.single('evidence'),
    async (req, res) => {
      try {
        const {
          workerId,
          jobTitle,
          skillTags,
          jobDescription,
          jobLocation = '',
          completionDate,
          hoursWorked = 0,
          participationConfirmed,
          clientTxHash = ''
        } = req.body || {};

        const confirmed =
          participationConfirmed === true ||
          participationConfirmed === 'true' ||
          participationConfirmed === '1';

        if (!confirmed) {
          return res.status(400).json({
            error: 'Contractor must explicitly verify worker participation before issuing a credential.'
          });
        }

        if (!workerId || !jobTitle || !jobDescription || !completionDate) {
          return res.status(400).json({
            error: 'Worker, job title, job description, and completion date are required.'
          });
        }

        const worker = db
          .prepare(`
            SELECT u.id, u.full_name, wp.passport_code, wp.worker_did_hash
            FROM users u
            JOIN worker_profiles wp ON wp.user_id = u.id
            WHERE (u.id = ? OR wp.passport_code = ?) AND u.role = 'worker'
          `)
          .get(workerId.trim(), workerId.trim());

        if (!worker) {
          return res.status(404).json({ error: 'Target worker record not found.' });
        }

        let parsedSkills = [];
        if (Array.isArray(skillTags)) {
          parsedSkills = skillTags.map((s) => String(s).trim()).filter(Boolean);
        } else if (typeof skillTags === 'string') {
          const trimmed = skillTags.trim();
          parsedSkills = trimmed.startsWith('[')
            ? safeJsonParse(trimmed, [])
            : trimmed.split(',').map((s) => s.trim()).filter(Boolean);
        }

        if (parsedSkills.length === 0) {
          return res.status(400).json({ error: 'At least one skill tag is required for the attestation.' });
        }

        const evidenceFilename = req.file ? req.file.filename : '';
        const evidenceMime = req.file ? req.file.mimetype : '';
        const evidenceSha256 = req.file ? hashFileSha256(req.file.path) : '';

        const credentialId = `cred-${crypto.randomUUID()}`;
        const credentialHashId = computeCredentialHashId(credentialId);
        const metadataHash = computeMetadataHash({
          workerDidHash: worker.worker_did_hash,
          contractorId: req.user.id,
          jobTitle: jobTitle.trim(),
          skillTags: parsedSkills,
          completionDate,
          hoursWorked: Number(hoursWorked) || 0,
          evidenceSha256
        });

        const anchor = await anchorCredentialIssuance({
          credentialHashId,
          workerDidHash: worker.worker_did_hash,
          metadataHash,
          evidenceSha256,
          clientTxHash: clientTxHash.trim()
        });

        const issuedAt = new Date().toISOString();

        db.prepare(`
          INSERT INTO credentials (
            id, credential_hash_id, worker_id, contractor_id, job_title, skill_tags_json,
            job_description, job_location, completion_date, hours_worked, participation_confirmed,
            evidence_filename, evidence_mime, evidence_sha256, metadata_hash, status,
            revocation_reason, revoked_at, blockchain_mode, is_on_chain, chain_id,
            contract_address, tx_hash, block_number, issued_at, is_sample_data
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, 'valid', '', '', ?, ?, ?, ?, ?, ?, ?, 0)
        `).run(
          credentialId,
          credentialHashId,
          worker.id,
          req.user.id,
          jobTitle.trim(),
          JSON.stringify(parsedSkills),
          jobDescription.trim(),
          jobLocation.trim(),
          completionDate,
          Math.max(0, Number(hoursWorked) || 0),
          evidenceFilename,
          evidenceMime,
          evidenceSha256,
          metadataHash,
          anchor.blockchainMode,
          anchor.isOnChain ? 1 : 0,
          anchor.chainId,
          anchor.contractAddress,
          anchor.txHash,
          anchor.blockNumber,
          issuedAt
        );

        recordAuditLog(db, {
          id: `audit-${crypto.randomUUID()}`,
          entityType: 'credential',
          entityId: credentialId,
          action: 'CREDENTIAL_ISSUED',
          actorId: req.user.id,
          actorRole: 'contractor',
          payload: {
            workerId: worker.id,
            credentialHashId,
            metadataHash,
            evidenceSha256,
            blockchainMode: anchor.blockchainMode,
            txHash: anchor.txHash || null
          }
        });

        const createdRow = db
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
            WHERE c.id = ?
          `)
          .get(credentialId);

        res.status(201).json({
          credential: formatCredentialRow(createdRow, [])
        });
      } catch (error) {
        res.status(500).json({ error: error.message || 'Failed to issue work attestation.' });
      }
    }
  );

  // Revoke a previously issued credential with a mandatory reason
  router.post(
    '/attestations/:credentialId/revoke',
    requireAuth(db),
    requireRole('contractor', 'admin'),
    async (req, res) => {
      const { credentialId } = req.params;
      const { reason, clientTxHash = '' } = req.body || {};

      if (!reason || !reason.trim()) {
        return res.status(400).json({ error: 'A revocation reason is required for audit transparency.' });
      }

      const cred = db.prepare('SELECT * FROM credentials WHERE id = ?').get(credentialId);
      if (!cred) {
        return res.status(404).json({ error: 'Credential not found.' });
      }
      if (req.user.role !== 'admin' && cred.contractor_id !== req.user.id) {
        return res.status(403).json({ error: 'Only the original issuing contractor or admin can revoke this credential.' });
      }
      if (cred.status === 'revoked') {
        return res.status(400).json({ error: 'Credential is already revoked.' });
      }

      let revokeTxHash = cred.tx_hash;
      let isOnChain = Boolean(cred.is_on_chain);
      let blockchainMode = cred.blockchain_mode;

      if (clientTxHash.trim()) {
        const check = await verifyClientTransaction(clientTxHash.trim());
        if (check.verified) {
          revokeTxHash = check.txHash;
          isOnChain = true;
          blockchainMode = 'polygon_amoy';
        }
      }

      const now = new Date().toISOString();
      db.prepare(`
        UPDATE credentials
        SET status = 'revoked', revocation_reason = ?, revoked_at = ?, tx_hash = ?, is_on_chain = ?, blockchain_mode = ?
        WHERE id = ?
      `).run(reason.trim(), now, revokeTxHash, isOnChain ? 1 : 0, blockchainMode, credentialId);

      // Close open disputes if any
      db.prepare(`
        UPDATE disputes
        SET status = 'revoked_by_resolution', resolution_note = ?, resolved_at = ?
        WHERE credential_id = ? AND status = 'open'
      `).run(`Revoked by issuer: ${reason.trim()}`, now, credentialId);

      recordAuditLog(db, {
        id: `audit-${crypto.randomUUID()}`,
        entityType: 'credential',
        entityId: credentialId,
        action: 'CREDENTIAL_REVOKED',
        actorId: req.user.id,
        actorRole: req.user.role,
        payload: { reason: reason.trim(), revokeTxHash: revokeTxHash || null }
      });

      const updatedRow = db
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
          WHERE c.id = ?
        `)
        .get(credentialId);

      const disputes = db.prepare('SELECT * FROM disputes WHERE credential_id = ?').all(credentialId);
      res.json({ credential: formatCredentialRow(updatedRow, disputes) });
    }
  );

  return router;
}
