import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getDb } from '../src/db/database.js';
import { createApp } from '../src/app.js';

describe('Proof-of-Real-Work API MVP workflow', () => {
  let server;
  let baseUrl;
  let tmpUploadDir;

  before(async () => {
    tmpUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'porw-uploads-'));
    const db = getDb(':memory:');
    const app = createApp({ db, uploadDir: tmpUploadDir, seed: true });
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    fs.rmSync(tmpUploadDir, { recursive: true, force: true });
  });

  async function api(route, { method = 'GET', token, body } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const res = await fetch(`${baseUrl}${route}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const data = await res.json();
    return { status: res.status, data };
  }

  it('blocks unverified contractors and workers from issuing credentials', async () => {
    const workerLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'ravi@demo.porw.in', password: 'DemoPass123!' }
    });
    assert.equal(workerLogin.status, 200);

    const workerAttestAttempt = await api('/api/contractors/attestations', {
      method: 'POST',
      token: workerLogin.data.token,
      body: {
        workerId: workerLogin.data.user.id,
        jobTitle: 'Self-issued fake job',
        skillTags: ['Wiring'],
        jobDescription: 'Should fail',
        completionDate: '2026-12-01',
        participationConfirmed: true
      }
    });
    assert.equal(workerAttestAttempt.status, 403);

    const pendingLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'pending.contractor@demo.porw.in', password: 'DemoPass123!' }
    });
    assert.equal(pendingLogin.status, 200);

    const pendingAttestAttempt = await api('/api/contractors/attestations', {
      method: 'POST',
      token: pendingLogin.data.token,
      body: {
        workerId: workerLogin.data.user.id,
        jobTitle: 'Unverified contractor job',
        skillTags: ['Wiring'],
        jobDescription: 'Should fail until verified',
        completionDate: '2026-12-01',
        participationConfirmed: true
      }
    });
    assert.equal(pendingAttestAttempt.status, 403);
  });

  it('completes the full MVP workflow: register worker -> verify contractor -> attest -> QR passport -> dispute & revoke', async () => {
    // 1. Register new electrician Ravi Jr.
    const regWorker = await api('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'ravi.mvp@example.com',
        password: 'Password123!',
        role: 'worker',
        fullName: 'Ravi Electrician MVP',
        occupation: 'Electrician',
        yearsExperience: 3,
        city: 'Pune',
        selfReportedSkills: ['Solar Inverter Setup']
      }
    });
    assert.equal(regWorker.status, 201);
    const workerToken = regWorker.data.token;
    const workerId = regWorker.data.user.id;
    const passportCode = regWorker.data.user.workerProfile.passportCode;

    // 2. Register contractor and verify identity
    const regContractor = await api('/api/auth/register', {
      method: 'POST',
      body: {
        email: 'contractor.mvp@example.com',
        password: 'Password123!',
        role: 'contractor',
        fullName: 'Arjun Patel',
        companyName: 'Patel Power Systems',
        tradeLicenseNo: 'MH-ELEC-99210',
        city: 'Pune'
      }
    });
    assert.equal(regContractor.status, 201);
    const contractorToken = regContractor.data.token;

    const verifyRes = await api('/api/contractors/me/verify-identity', {
      method: 'POST',
      token: contractorToken,
      body: {
        tradeLicenseNo: 'MH-ELEC-99210',
        declarationAccepted: true
      }
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.contractorProfile.verificationStatus, 'verified');

    // 3 & 4. Submit completed-job attestation
    const attestRes = await api('/api/contractors/attestations', {
      method: 'POST',
      token: contractorToken,
      body: {
        workerId,
        jobTitle: 'Main LT Switchgear Commissioning',
        skillTags: ['LT Switchgear', 'Earthing Test'],
        jobDescription: 'Commissioned 415V LT switchgear panel and verified earth resistance.',
        jobLocation: 'Hinjewadi Phase 2, Pune',
        completionDate: '2026-12-10',
        hoursWorked: 16,
        participationConfirmed: true
      }
    });
    assert.equal(attestRes.status, 201);
    const credId = attestRes.data.credential.id;
    assert.equal(attestRes.data.credential.status, 'valid');
    assert.equal(attestRes.data.credential.blockchain.mode, 'simulated');
    assert.equal(attestRes.data.credential.blockchain.isOnChain, false);

    // 7 & 8. Employer scans QR -> reads public passport
    const publicPassport = await api(`/api/credentials/passport/${passportCode}`);
    assert.equal(publicPassport.status, 200);
    assert.equal(publicPassport.data.trustSummary.validCredentials, 1);
    assert.equal(publicPassport.data.verifiedSkills.length, 2);
    assert.deepEqual(publicPassport.data.selfReportedSkills, ['Solar Inverter Setup']);
    assert.equal(publicPassport.data.worker.email, undefined); // No private PII on public passport

    // Worker raises dispute
    const disputeRes = await api('/api/workers/me/disputes', {
      method: 'POST',
      token: workerToken,
      body: {
        credentialId: credId,
        reason: 'Hours worked recorded as 16 instead of 24'
      }
    });
    assert.equal(disputeRes.status, 201);

    const disputedPassport = await api(`/api/credentials/passport/${passportCode}`);
    assert.equal(disputedPassport.data.trustSummary.disputedCredentials, 1);
    assert.equal(disputedPassport.data.credentials[0].status, 'disputed');

    // 9. Contractor revokes credential and employer sees updated status
    const revokeRes = await api(`/api/contractors/attestations/${credId}/revoke`, {
      method: 'POST',
      token: contractorToken,
      body: {
        reason: 'Issued with incorrect work hours; re-issuing corrected record.'
      }
    });
    assert.equal(revokeRes.status, 200);
    assert.equal(revokeRes.data.credential.status, 'revoked');

    const revokedPassport = await api(`/api/credentials/passport/${passportCode}`);
    assert.equal(revokedPassport.data.trustSummary.revokedCredentials, 1);
    assert.equal(revokedPassport.data.trustSummary.validCredentials, 0);
    assert.equal(revokedPassport.data.credentials[0].status, 'revoked');
    assert.match(revokedPassport.data.credentials[0].revocationReason, /incorrect work hours/);
  });
});
