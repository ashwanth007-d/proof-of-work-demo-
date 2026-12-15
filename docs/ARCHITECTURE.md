# Architecture — Proof-of-Real-Work

**Tagline:** *Proof of Work, Not Proof of Paper.*

## 1. High-Level System Overview

Proof-of-Real-Work separates **off-chain personal data & job evidence** from **on-chain cryptographic proofs & audit states**:

```
┌───────────────────────────┐
│  React Mobile-First PWA   │
│  - Worker Skill Passport  │
│  - Contractor Attestation │
│  - Employer QR Scanner    │
│  - MetaMask (Amoy 80002)  │
└─────────────┬─────────────┘
              │ HTTPS / JSON + Multipart Evidence
              ▼
┌───────────────────────────┐      ┌────────────────────────────────┐
│   Node.js + Express API   │─────▶│  SQLite (node:sqlite)          │
│  - JWT Auth & RBAC        │      │  - Users & Roles               │
│  - Contractor Verify Gate │      │  - Worker & Contractor Profiles│
│  - SHA-256 Evidence Store │      │  - Credentials, Disputes, Audit│
└─────────────┬─────────────┘      └────────────────────────────────┘
              │ Keccak256 Proofs (if RPC + Contract configured)
              ▼
┌───────────────────────────────────────────┐
│  Polygon Amoy Testnet (Chain ID 80002)    │
│  SkillPassportRegistry.sol (Solidity)     │
│  - Authorized Contractor Registry         │
│  - Non-Transferable Credential Anchors    │
│  - Revocation Reason & Dispute Events     │
└───────────────────────────────────────────┘
```

## 2. On-Chain vs. Off-Chain Data Boundary

| Data Category | Stored Off-Chain (SQLite + Uploads) | Stored On-Chain (`SkillPassportRegistry.sol`) |
|---|---|---|
| Worker Name, Phone, Email, City | Yes | **Never** (only `workerIdHash = keccak256("porw:worker:" + workerId)`) |
| Job Title, Description, Location | Yes | **Never** (only `metadataHash` of canonical JSON) |
| Job Evidence Photos / PDFs | Yes (`server/uploads/` with SHA-256) | **Never** (only `evidenceHash = keccak256("sha256:" + sha256Hex)`) |
| Contractor Authorization | Yes (`verification_status`) | Yes (`contractors[address].isVerified`) |
| Credential Validity / Revocation / Dispute | Yes (synced & queryable) | Yes (`CredentialStatus`: `Valid`, `Disputed`, `Revoked` + `revocationReason`) |

## 3. Trust & Integrity Controls

1. **Issuer Authorization Gate:** `requireVerifiedContractor` middleware on Express and `onlyVerifiedContractor` modifier in Solidity prevent ordinary users, workers, or unverified contractors from issuing credentials.
2. **Non-Transferability:** Credentials are permanently bound to `workerIdHash`. `SkillPassportRegistry.sol` contains no ERC-20/721 transfer paths, exposes `isLocked()` returning `true`, and explicitly reverts `transferCredential()` with `NonTransferableCredential()`.
3. **Verified vs. Self-Reported Claims:** Worker-entered profile skills are stored in `self_reported_skills_json` and rendered as dashed `Unverified` badges. `verifiedSkills` are computed strictly from `valid` contractor-attested credentials.
4. **Honest Blockchain Mode Reporting:** If `POLYGON_AMOY_RPC_URL` and `CONTRACT_ADDRESS` (and optionally `RELAYER_PRIVATE_KEY`) are not configured, the API runs in **Simulated Ledger Mode** (`blockchainMode: "simulated"`, `isOnChain: false`, `txHash: null`) and surfaces this status clearly in the UI.
5. **Revocation & Dispute Auditability:** Contractors can revoke erroneous or fraudulent credentials with a mandatory reason; workers can raise disputes against inaccurate records. Both actions immediately update the Employer Public Passport view.

## 4. Database Schema (`server/src/db/database.js`)

- `users`: Core identity and role (`worker`, `contractor`, `employer`, `admin`).
- `worker_profiles`: `passport_code`, `occupation`, `years_experience`, `worker_did_hash`, `self_reported_skills_json`.
- `contractor_profiles`: `company_name`, `trade_license_no`, `verification_status`, `business_id_hash`.
- `credentials`: `credential_hash_id`, `worker_id`, `contractor_id`, `skill_tags_json`, `evidence_sha256`, `metadata_hash`, `status`, `revocation_reason`, `blockchain_mode`, `tx_hash`.
- `disputes`: Worker dispute submissions and resolution tracking.
- `audit_logs`: Append-only audit events for registrations, verifications, issuances, disputes, and revocations.
