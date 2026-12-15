import crypto from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import { requireAuth, signToken } from '../middleware/auth.js';
import { computeBusinessIdHash, computeWorkerDidHash } from '../services/blockchain.js';
import { recordAuditLog } from '../db/database.js';

function makePassportCode(fullName) {
  const clean = (fullName || 'WRK')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6) || 'WRK';
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `PORW-${clean}-${suffix}`;
}

export function createAuthRouter(db) {
  const router = express.Router();

  router.post('/register', (req, res) => {
    try {
      const {
        email,
        password,
        role,
        fullName,
        phone = '',
        walletAddress = '',
        occupation = 'Skilled Technician',
        yearsExperience = 0,
        city = '',
        bio = '',
        selfReportedSkills = [],
        companyName = '',
        tradeLicenseNo = ''
      } = req.body || {};

      if (!email || !password || !fullName || !role) {
        return res.status(400).json({ error: 'Email, password, full name, and role are required.' });
      }
      if (!['worker', 'contractor', 'employer'].includes(role)) {
        return res.status(400).json({ error: 'Role must be worker, contractor, or employer.' });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters.' });
      }
      if (role === 'contractor' && (!companyName.trim() || !tradeLicenseNo.trim())) {
        return res.status(400).json({
          error: 'Contractors must provide a company name and trade license / registration number.'
        });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const userId = `${role}-${crypto.randomUUID()}`;
      const passwordHash = bcrypt.hashSync(password, 10);
      const now = new Date().toISOString();

      db.prepare(`
        INSERT INTO users (id, email, password_hash, role, full_name, phone, wallet_address, is_sample_data, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
      `).run(userId, normalizedEmail, passwordHash, role, fullName.trim(), phone.trim(), walletAddress.trim(), now);

      if (role === 'worker') {
        const passportCode = makePassportCode(fullName);
        const didHash = computeWorkerDidHash(userId);
        const skillsArr = Array.isArray(selfReportedSkills)
          ? selfReportedSkills.map((s) => String(s).trim()).filter(Boolean)
          : [];

        db.prepare(`
          INSERT INTO worker_profiles (
            user_id, passport_code, occupation, years_experience, city, bio,
            worker_did_hash, self_reported_skills_json, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          userId,
          passportCode,
          occupation.trim(),
          Number(yearsExperience) || 0,
          city.trim(),
          bio.trim(),
          didHash,
          JSON.stringify(skillsArr),
          now
        );
      } else if (role === 'contractor') {
        db.prepare(`
          INSERT INTO contractor_profiles (
            user_id, company_name, trade_license_no, city, verification_status,
            verified_by, verified_at, business_id_hash, updated_at
          ) VALUES (?, ?, ?, ?, 'pending', '', '', ?, ?)
        `).run(
          userId,
          companyName.trim(),
          tradeLicenseNo.trim().toUpperCase(),
          city.trim(),
          computeBusinessIdHash(tradeLicenseNo),
          now
        );
      }

      recordAuditLog(db, {
        id: `audit-${crypto.randomUUID()}`,
        entityType: 'user',
        entityId: userId,
        action: 'USER_REGISTERED',
        actorId: userId,
        actorRole: role,
        payload: { role, email: normalizedEmail }
      });

      const user = db
        .prepare('SELECT id, email, role, full_name, phone, wallet_address, is_sample_data, created_at FROM users WHERE id = ?')
        .get(userId);
      const token = signToken(user);

      res.status(201).json({
        token,
        user: formatSessionUser(db, user)
      });
    } catch (error) {
      res.status(500).json({ error: error.message || 'Registration failed.' });
    }
  });

  router.post('/login', (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email.trim().toLowerCase());

    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    res.json({
      token,
      user: formatSessionUser(db, user)
    });
  });

  router.get('/me', requireAuth(db), (req, res) => {
    res.json({ user: formatSessionUser(db, req.user) });
  });

  router.patch('/me/wallet', requireAuth(db), (req, res) => {
    const { walletAddress } = req.body || {};
    if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress.trim())) {
      return res.status(400).json({ error: 'Valid EVM wallet address (0x...) is required.' });
    }
    db.prepare('UPDATE users SET wallet_address = ? WHERE id = ?').run(walletAddress.trim(), req.user.id);
    const updated = db
      .prepare('SELECT id, email, role, full_name, phone, wallet_address, is_sample_data, created_at FROM users WHERE id = ?')
      .get(req.user.id);
    res.json({ user: formatSessionUser(db, updated) });
  });

  router.get('/demo-accounts', (_req, res) => {
    const sampleUsers = db
      .prepare(`
        SELECT u.id, u.email, u.role, u.full_name, u.is_sample_data,
               wp.passport_code, wp.occupation,
               cp.company_name, cp.verification_status
        FROM users u
        LEFT JOIN worker_profiles wp ON wp.user_id = u.id
        LEFT JOIN contractor_profiles cp ON cp.user_id = u.id
        WHERE u.is_sample_data = 1
        ORDER BY u.role ASC, u.full_name ASC
      `)
      .all();

    res.json({
      isSampleData: true,
      note: 'Clearly labeled sample demo accounts for testing the MVP workflow.',
      defaultPassword: 'DemoPass123!',
      accounts: sampleUsers.map((u) => ({
        id: u.id,
        email: u.email,
        role: u.role,
        fullName: u.full_name,
        passportCode: u.passport_code || null,
        occupation: u.occupation || null,
        companyName: u.company_name || null,
        verificationStatus: u.verification_status || null
      }))
    });
  });

  return router;
}

function formatSessionUser(db, user) {
  const base = {
    id: user.id,
    email: user.email,
    role: user.role,
    fullName: user.full_name,
    phone: user.phone,
    walletAddress: user.wallet_address || null,
    isSampleData: Boolean(user.is_sample_data),
    createdAt: user.created_at
  };

  if (user.role === 'worker') {
    const wp = db.prepare('SELECT * FROM worker_profiles WHERE user_id = ?').get(user.id);
    if (wp) {
      base.workerProfile = {
        passportCode: wp.passport_code,
        occupation: wp.occupation,
        yearsExperience: wp.years_experience,
        city: wp.city,
        bio: wp.bio,
        workerDidHash: wp.worker_did_hash
      };
    }
  } else if (user.role === 'contractor') {
    const cp = db.prepare('SELECT * FROM contractor_profiles WHERE user_id = ?').get(user.id);
    if (cp) {
      base.contractorProfile = {
        companyName: cp.company_name,
        tradeLicenseNo: cp.trade_license_no,
        city: cp.city,
        verificationStatus: cp.verification_status,
        verifiedAt: cp.verified_at || null,
        businessIdHash: cp.business_id_hash
      };
    }
  }

  return base;
}
