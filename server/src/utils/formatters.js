export function safeJsonParse(str, fallback = []) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export function formatCredentialRow(row, disputeRows = []) {
  const skillTags = safeJsonParse(row.skill_tags_json, []);
  const latestDispute = disputeRows.find((d) => d.credential_id === row.id) || null;

  return {
    id: row.id,
    credentialHashId: row.credential_hash_id,
    workerId: row.worker_id,
    workerName: row.worker_name || undefined,
    workerPassportCode: row.worker_passport_code || undefined,
    contractorId: row.contractor_id,
    issuer: {
      id: row.contractor_id,
      name: row.contractor_name,
      companyName: row.company_name,
      tradeLicenseNo: row.trade_license_no,
      verificationStatus: row.contractor_verification_status,
      walletAddress: row.contractor_wallet_address || null
    },
    jobTitle: row.job_title,
    skillTags,
    jobDescription: row.job_description,
    jobLocation: row.job_location,
    completionDate: row.completion_date,
    hoursWorked: Number(row.hours_worked || 0),
    participationConfirmed: Boolean(row.participation_confirmed),
    evidence: row.evidence_filename
      ? {
          url: `/api/evidence/${row.evidence_filename}`,
          mimeType: row.evidence_mime,
          sha256: row.evidence_sha256
        }
      : null,
    metadataHash: row.metadata_hash,
    status: row.status, // 'valid' | 'disputed' | 'revoked'
    revocationReason: row.revocation_reason || '',
    revokedAt: row.revoked_at || '',
    dispute: latestDispute
      ? {
          id: latestDispute.id,
          reason: latestDispute.reason,
          details: latestDispute.details,
          status: latestDispute.status,
          resolutionNote: latestDispute.resolution_note,
          createdAt: latestDispute.created_at,
          resolvedAt: latestDispute.resolved_at
        }
      : null,
    blockchain: {
      mode: row.blockchain_mode,
      isOnChain: Boolean(row.is_on_chain),
      chainId: row.chain_id,
      contractAddress: row.contract_address || null,
      txHash: row.tx_hash || null,
      blockNumber: row.block_number || null,
      nonTransferable: true
    },
    issuedAt: row.issued_at,
    isSampleData: Boolean(row.is_sample_data)
  };
}

export function buildWorkerPassport(db, workerUser, { includePrivate = false } = {}) {
  const profile = db
    .prepare('SELECT * FROM worker_profiles WHERE user_id = ?')
    .get(workerUser.id);

  if (!profile) {
    return null;
  }

  const credRows = db
    .prepare(`
      SELECT
        c.*,
        cu.full_name AS contractor_name,
        cu.wallet_address AS contractor_wallet_address,
        cp.company_name,
        cp.trade_license_no,
        cp.verification_status AS contractor_verification_status
      FROM credentials c
      JOIN users cu ON cu.id = c.contractor_id
      JOIN contractor_profiles cp ON cp.user_id = c.contractor_id
      WHERE c.worker_id = ?
      ORDER BY c.completion_date DESC, c.issued_at DESC
    `)
    .all(workerUser.id);

  const disputeRows = db
    .prepare('SELECT * FROM disputes WHERE worker_id = ? ORDER BY created_at DESC')
    .all(workerUser.id);

  const credentials = credRows.map((row) => formatCredentialRow(row, disputeRows));

  // Aggregate verified skills ONLY from 'valid' credentials issued by verified contractors
  const verifiedSkillMap = new Map();
  let totalVerifiedHours = 0;
  let validCount = 0;
  let disputedCount = 0;
  let revokedCount = 0;

  for (const cred of credentials) {
    if (cred.status === 'valid') {
      validCount += 1;
      totalVerifiedHours += cred.hoursWorked;
      for (const tag of cred.skillTags) {
        const current = verifiedSkillMap.get(tag) || {
          name: tag,
          verifiedJobsCount: 0,
          verifiedHours: 0,
          level: 'Foundation'
        };
        current.verifiedJobsCount += 1;
        current.verifiedHours += cred.hoursWorked;
        if (current.verifiedJobsCount >= 4 || current.verifiedHours >= 120) {
          current.level = 'Master';
        } else if (current.verifiedJobsCount >= 2 || current.verifiedHours >= 40) {
          current.level = 'Proficient';
        } else {
          current.level = 'Verified';
        }
        verifiedSkillMap.set(tag, current);
      }
    } else if (cred.status === 'disputed') {
      disputedCount += 1;
    } else if (cred.status === 'revoked') {
      revokedCount += 1;
    }
  }

  const selfReportedSkills = safeJsonParse(profile.self_reported_skills_json, []).filter(
    (skill) => !verifiedSkillMap.has(skill)
  );

  const passport = {
    worker: {
      id: workerUser.id,
      passportCode: profile.passport_code,
      fullName: workerUser.full_name,
      occupation: profile.occupation,
      yearsExperience: profile.years_experience,
      city: profile.city,
      bio: profile.bio,
      workerDidHash: profile.worker_did_hash,
      walletAddress: workerUser.wallet_address || null,
      isSampleData: Boolean(workerUser.is_sample_data),
      ...(includePrivate
        ? {
            email: workerUser.email,
            phone: workerUser.phone
          }
        : {})
    },
    trustSummary: {
      validCredentials: validCount,
      disputedCredentials: disputedCount,
      revokedCredentials: revokedCount,
      totalVerifiedHours,
      verifiedSkillCount: verifiedSkillMap.size,
      selfReportedSkillCount: selfReportedSkills.length
    },
    verifiedSkills: Array.from(verifiedSkillMap.values()),
    selfReportedSkills, // Explicitly unverified profile claims
    credentials
  };

  return passport;
}
