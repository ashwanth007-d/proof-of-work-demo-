import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';

let dbInstance = null;

export function getDb(customPath) {
  if (dbInstance && !customPath) {
    return dbInstance;
  }

  const targetPath = customPath || config.dbPath;
  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  initializeSchema(db);

  if (!customPath) {
    dbInstance = db;
  }
  return db;
}

export function initializeSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('worker', 'contractor', 'employer', 'admin')),
      full_name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      wallet_address TEXT DEFAULT '',
      is_sample_data INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS worker_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      passport_code TEXT UNIQUE NOT NULL,
      occupation TEXT NOT NULL,
      years_experience INTEGER NOT NULL DEFAULT 0,
      city TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      worker_did_hash TEXT NOT NULL,
      self_reported_skills_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contractor_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      company_name TEXT NOT NULL,
      trade_license_no TEXT NOT NULL,
      city TEXT DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'pending' CHECK(verification_status IN ('pending', 'verified', 'suspended')),
      verified_by TEXT DEFAULT '',
      verified_at TEXT DEFAULT '',
      business_id_hash TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS credentials (
      id TEXT PRIMARY KEY,
      credential_hash_id TEXT UNIQUE NOT NULL,
      worker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      contractor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      job_title TEXT NOT NULL,
      skill_tags_json TEXT NOT NULL DEFAULT '[]',
      job_description TEXT NOT NULL,
      job_location TEXT DEFAULT '',
      completion_date TEXT NOT NULL,
      hours_worked INTEGER DEFAULT 0,
      participation_confirmed INTEGER NOT NULL DEFAULT 0,
      evidence_filename TEXT DEFAULT '',
      evidence_mime TEXT DEFAULT '',
      evidence_sha256 TEXT DEFAULT '',
      metadata_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'valid' CHECK(status IN ('valid', 'disputed', 'revoked')),
      revocation_reason TEXT DEFAULT '',
      revoked_at TEXT DEFAULT '',
      blockchain_mode TEXT NOT NULL DEFAULT 'simulated',
      is_on_chain INTEGER NOT NULL DEFAULT 0,
      chain_id INTEGER DEFAULT 80002,
      contract_address TEXT DEFAULT '',
      tx_hash TEXT DEFAULT '',
      block_number INTEGER DEFAULT 0,
      issued_at TEXT NOT NULL,
      is_sample_data INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS disputes (
      id TEXT PRIMARY KEY,
      credential_id TEXT NOT NULL REFERENCES credentials(id) ON DELETE CASCADE,
      worker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      details TEXT DEFAULT '',
      dispute_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'upheld', 'revoked_by_resolution')),
      resolution_note TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      resolved_at TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      action TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );
  `);
}

export function recordAuditLog(db, { id, entityType, entityId, action, actorId, actorRole, payload }) {
  const stmt = db.prepare(`
    INSERT INTO audit_logs (id, entity_type, entity_id, action, actor_id, actor_role, payload_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    id,
    entityType,
    entityId,
    action,
    actorId,
    actorRole,
    JSON.stringify(payload || {}),
    new Date().toISOString()
  );
}
