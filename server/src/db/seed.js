import bcrypt from 'bcryptjs';
import {
  computeBusinessIdHash,
  computeCredentialHashId,
  computeMetadataHash,
  computeWorkerDidHash
} from '../services/blockchain.js';
import { recordAuditLog } from './database.js';

export function seedDemoData(db) {
  const existing = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (existing.count > 0) {
    return;
  }

  const now = new Date().toISOString();
  const demoPasswordHash = bcrypt.hashSync('DemoPass123!', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (id, email, password_hash, role, full_name, phone, wallet_address, is_sample_data, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  const raviId = 'worker-ravi-001';
  const aishaId = 'worker-aisha-002';
  const verifiedContractorId = 'contractor-apex-001';
  const pendingContractorId = 'contractor-metro-002';
  const employerId = 'employer-metro-001';
  const adminId = 'admin-registry-001';

  insertUser.run(
    raviId,
    'ravi@demo.porw.in',
    demoPasswordHash,
    'worker',
    'Ravi Kumar',
    '+91-98000-00101',
    '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
    now
  );
  insertUser.run(
    aishaId,
    'aisha@demo.porw.in',
    demoPasswordHash,
    'worker',
    'Aisha Begum',
    '+91-98000-00102',
    '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
    now
  );
  insertUser.run(
    verifiedContractorId,
    'contractor@demo.porw.in',
    demoPasswordHash,
    'contractor',
    'Vikram Mehta',
    '+91-98000-00201',
    '0x90F79bf6EB2c4f870365E785982E1f101E93b906',
    now
  );
  insertUser.run(
    pendingContractorId,
    'pending.contractor@demo.porw.in',
    demoPasswordHash,
    'contractor',
    'Suresh Verma',
    '+91-98000-00202',
    '',
    now
  );
  insertUser.run(
    employerId,
    'employer@demo.porw.in',
    demoPasswordHash,
    'employer',
    'Meera Nair',
    '+91-98000-00301',
    '',
    now
  );
  insertUser.run(
    adminId,
    'admin@demo.porw.in',
    demoPasswordHash,
    'admin',
    'Registry Verifier',
    '',
    '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
    now
  );

  const insertWorker = db.prepare(`
    INSERT INTO worker_profiles (
      user_id, passport_code, occupation, years_experience, city, bio,
      worker_did_hash, self_reported_skills_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const raviDidHash = computeWorkerDidHash(raviId);
  const aishaDidHash = computeWorkerDidHash(aishaId);

  insertWorker.run(
    raviId,
    'PORW-RAVI-01',
    'Industrial & Residential Electrician',
    6,
    'Pune, MH',
    '6 years field experience in 3-phase LT panel wiring, industrial earthing, and commercial distribution boards.',
    raviDidHash,
    JSON.stringify(['Solar Inverter Setup', 'EV Charger Mounting']),
    now
  );

  insertWorker.run(
    aishaId,
    'PORW-AISHA-02',
    'TIG & Structural Welder',
    4,
    'Bengaluru, KA',
    'Pipe fabrication, structural steel TIG welding, and safety-inspected warehouse trusses.',
    aishaDidHash,
    JSON.stringify(['Underwater Cutting']),
    now
  );

  const insertContractor = db.prepare(`
    INSERT INTO contractor_profiles (
      user_id, company_name, trade_license_no, city, verification_status,
      verified_by, verified_at, business_id_hash, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertContractor.run(
    verifiedContractorId,
    'Apex Electrical & Infra Co.',
    'MH-ELEC-CL1-88412',
    'Pune, MH',
    'verified',
    adminId,
    now,
    computeBusinessIdHash('MH-ELEC-CL1-88412'),
    now
  );

  insertContractor.run(
    pendingContractorId,
    'Verma Local Contracting',
    'KA-UNVERIFIED-1042',
    'Bengaluru, KA',
    'pending',
    '',
    '',
    computeBusinessIdHash('KA-UNVERIFIED-1042'),
    now
  );

  const insertCred = db.prepare(`
    INSERT INTO credentials (
      id, credential_hash_id, worker_id, contractor_id, job_title, skill_tags_json,
      job_description, job_location, completion_date, hours_worked, participation_confirmed,
      evidence_filename, evidence_mime, evidence_sha256, metadata_hash, status,
      revocation_reason, revoked_at, blockchain_mode, is_on_chain, chain_id,
      contract_address, tx_hash, block_number, issued_at, is_sample_data
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, '', '', '', ?, ?, ?, ?, 'simulated', 0, 80002, '', '', 0, ?, 1)
  `);

  const cred1Id = 'cred-sample-ravi-001';
  const cred1Skills = ['3-Phase Panel Wiring', 'Industrial Earthing', 'Load Testing'];
  const cred1Meta = computeMetadataHash({
    workerDidHash: raviDidHash,
    contractorId: verifiedContractorId,
    jobTitle: 'Commercial 3-Phase Distribution Board Upgrade',
    skillTags: cred1Skills,
    completionDate: '2026-10-14',
    hoursWorked: 36,
    evidenceSha256: ''
  });

  insertCred.run(
    cred1Id,
    computeCredentialHashId(cred1Id),
    raviId,
    verifiedContractorId,
    'Commercial 3-Phase Distribution Board Upgrade',
    JSON.stringify(cred1Skills),
    'Installed and balanced a 250A 3-phase main distribution panel, busbar terminations, and copper chemical earthing pit at Chakan Industrial Unit 4.',
    'Chakan MIDC, Pune',
    '2026-10-14',
    36,
    cred1Meta,
    'valid',
    '',
    '',
    '2026-10-15T09:30:00.000Z'
  );

  const cred2Id = 'cred-sample-ravi-002';
  const cred2Skills = ['Motor Control Circuit', 'Conduit Bending', 'Safety Lockout/Tagout'];
  const cred2Meta = computeMetadataHash({
    workerDidHash: raviDidHash,
    contractorId: verifiedContractorId,
    jobTitle: 'Warehouse Conveyor Motor Starter & Conduit Run',
    skillTags: cred2Skills,
    completionDate: '2026-11-22',
    hoursWorked: 24,
    evidenceSha256: ''
  });

  insertCred.run(
    cred2Id,
    computeCredentialHashId(cred2Id),
    raviId,
    verifiedContractorId,
    'Warehouse Conveyor Motor Starter & Conduit Run',
    JSON.stringify(cred2Skills),
    'Wired star-delta starters for 4 conveyor drives, installed galvanized rigid conduits, and passed insulation resistance check.',
    'Pimpri Logistics Hub, Pune',
    '2026-11-22',
    24,
    cred2Meta,
    'valid',
    '',
    '',
    '2026-11-23T14:15:00.000Z'
  );

  const cred3Id = 'cred-sample-aisha-001';
  const cred3Skills = ['TIG Pipe Welding', 'Blueprint Reading'];
  const cred3Meta = computeMetadataHash({
    workerDidHash: aishaDidHash,
    contractorId: verifiedContractorId,
    jobTitle: 'SS304 Chilled Water Header Fabrication',
    skillTags: cred3Skills,
    completionDate: '2026-11-10',
    hoursWorked: 40,
    evidenceSha256: ''
  });

  insertCred.run(
    cred3Id,
    computeCredentialHashId(cred3Id),
    aishaId,
    verifiedContractorId,
    'SS304 Chilled Water Header Fabrication',
    JSON.stringify(cred3Skills),
    'Completed argon-purged TIG root and cap welds on 150mm stainless steel chiller manifolds with zero dye-penetrant defects.',
    'Whitefield Tech Park, Bengaluru',
    '2026-11-10',
    40,
    cred3Meta,
    'valid',
    '',
    '',
    '2026-11-11T11:00:00.000Z'
  );

  recordAuditLog(db, {
    id: 'audit-seed-001',
    entityType: 'system',
    entityId: 'seed',
    action: 'SAMPLE_DATA_INITIALIZED',
    actorId: adminId,
    actorRole: 'admin',
    payload: { note: 'Sample demo accounts and credentials seeded for MVP walkthrough.' }
  });
}
