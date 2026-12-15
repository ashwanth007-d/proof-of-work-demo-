import crypto from 'node:crypto';
import express from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { buildWorkerPassport, safeJsonParse } from '../utils/formatters.js';
import { computeDisputeHash } from '../services/blockchain.js';
import { recordAuditLog } from '../db/database.js';

export function createWorkersRouter(db) {
  const router = express.Router();

  // Authenticated worker views their full private+public Skill Passport dashboard
  router.get('/me/passport', requireAuth(db), requireRole('worker'), (req, res) => {
    const passport = buildWorkerPassport(db, req.user, { includePrivate: true });
    if (!passport) {
      return res.status(404).json({ error: 'Worker profile not found.' });
    }
    res.json(passport);
  });

  // Update worker profile and self-reported skills (never overwrites verified skills)
  router.put('/me/profile', requireAuth(db), requireRole('worker'), (req, res) => {
    const {
      fullName,
      phone,
      occupation,
      yearsExperience,
      city,
      bio,
      selfReportedSkills
    } = req.body || {};

    const now = new Date().toISOString();

    if (fullName || phone !== undefined) {
      db.prepare('UPDATE users SET full_name = COALESCE(?, full_name), phone = COALESCE(?, phone) WHERE id = ?').run(
        fullName ? fullName.trim() : null,
        phone !== undefined ? phone.trim() : null,
        req.user.id
      );
    }

    const existingProfile = db.prepare('SELECT * FROM worker_profiles WHERE user_id = ?').get(req.user.id);
    if (!existingProfile) {
      return res.status(404).json({ error: 'Worker profile not found.' });
    }

    const updatedSkills = Array.isArray(selfReportedSkills)
      ? Array.from(new Set(selfReportedSkills.map((s) => String(s).trim()).filter(Boolean)))
      : safeJsonParse(existingProfile.self_reported_skills_json, []);

    db.prepare(`
      UPDATE worker_profiles
      SET occupation = ?, years_experience = ?, city = ?, bio = ?, self_reported_skills_json = ?, updated_at = ?
      WHERE user_id = ?
    `).run(
      occupation !== undefined ? occupation.trim() : existingProfile.occupation,
      yearsExperience !== undefined ? Math.max(0, Number(yearsExperience) || 0) : existingProfile.years_experience,
      city !== undefined ? city.trim() : existingProfile.city,
      bio !== undefined ? bio.trim() : existingProfile.bio,
      JSON.stringify(updatedSkills),
      now,
      req.user.id
    );

    const updatedUser = db
      .prepare('SELECT id, email, role, full_name, phone, wallet_address, is_sample_data, created_at FROM users WHERE id = ?')
      .get(req.user.id);

    res.json(buildWorkerPassport(db, updatedUser, { includePrivate: true }));
  });

  // Worker raises a dispute against an inaccurate or fraudulent credential
  router.post('/me/disputes', requireAuth(db), requireRole('worker'), (req, res) => {
    const { credentialId, reason, details = '' } = req.body || {};
    if (!credentialId || !reason || !reason.trim()) {
      return res.status(400).json({ error: 'Credential ID and dispute reason are required.' });
    }

    const cred = db
      .prepare('SELECT * FROM credentials WHERE id = ? AND worker_id = ?')
      .get(credentialId, req.user.id);

    if (!cred) {
      return res.status(404).json({ error: 'Credential not found on your passport.' });
    }
    if (cred.status === 'revoked') {
      return res.status(400).json({ error: 'This credential is already revoked.' });
    }

    const disputeId = `dispute-${crypto.randomUUID()}`;
    const disputeHash = computeDisputeHash(credentialId, reason.trim(), details.trim());
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO disputes (id, credential_id, worker_id, reason, details, dispute_hash, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'open', ?)
    `).run(disputeId, credentialId, req.user.id, reason.trim(), details.trim(), disputeHash, now);

    db.prepare(`
      UPDATE credentials SET status = 'disputed' WHERE id = ?
    `).run(credentialId);

    recordAuditLog(db, {
      id: `audit-${crypto.randomUUID()}`,
      entityType: 'credential',
      entityId: credentialId,
      action: 'WORKER_DISPUTE_RAISED',
      actorId: req.user.id,
      actorRole: 'worker',
      payload: { disputeId, reason: reason.trim(), disputeHash }
    });

    res.status(201).json({
      dispute: {
        id: disputeId,
        credentialId,
        reason: reason.trim(),
        details: details.trim(),
        disputeHash,
        status: 'open',
        createdAt: now
      }
    });
  });

  return router;
}
