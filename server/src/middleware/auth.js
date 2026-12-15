import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      email: user.email
    },
    config.jwtSecret,
    { expiresIn: '7d' }
  );
}

export function requireAuth(db) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    try {
      const decoded = jwt.verify(token, config.jwtSecret);
      const user = db
        .prepare('SELECT id, email, role, full_name, phone, wallet_address, is_sample_data, created_at FROM users WHERE id = ?')
        .get(decoded.sub);

      if (!user) {
        return res.status(401).json({ error: 'Account no longer exists.' });
      }

      req.user = user;
      next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }
  };
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`
      });
    }
    next();
  };
}

export function requireVerifiedContractor(db) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== 'contractor') {
      return res.status(403).json({ error: 'Only authorized contractors can perform this action.' });
    }

    const profile = db
      .prepare('SELECT * FROM contractor_profiles WHERE user_id = ?')
      .get(req.user.id);

    if (!profile) {
      return res.status(403).json({ error: 'Contractor profile not found.' });
    }

    if (profile.verification_status !== 'verified') {
      return res.status(403).json({
        error: 'Contractor identity is not verified yet. Complete contractor verification before issuing credentials.',
        verificationStatus: profile.verification_status
      });
    }

    req.contractorProfile = profile;
    next();
  };
}
