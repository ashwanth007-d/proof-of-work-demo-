# Proof-of-Real-Work

**Tagline:** *Proof of Work, Not Proof of Paper.*

A mobile-first, blockchain-powered **Verified Skill Passport** platform built for skilled blue-collar workers (electricians, plumbers, welders, mechanics, and construction trades). Contractors verify completed jobs with optional camera evidence, workers receive non-transferable digital credentials, and employers scan a QR code to verify real-world work history and credential status.

---

## Core Capabilities

- **Worker Experience:** Register, maintain occupation and self-reported skills (clearly labeled unverified), track contractor-verified skills and hours on a Trust Dashboard, generate and share a unique **Skill Passport QR Code**, and raise disputes against inaccurate records.
- **Contractor / Supervisor Experience:** Register with business/trade license details, complete identity verification before issuing, search or create worker records, submit completed-job attestations with mobile camera evidence, and revoke erroneous or fraudulent credentials with a mandatory reason.
- **Employer Experience:** Scan worker QR codes using a mobile camera (`html5-qrcode`) or look up Passport IDs (e.g., `PORW-RAVI-01`) to inspect verified jobs, issuers, supporting evidence, and `Valid` / `Disputed` / `Revoked` credential status.
- **Smart Contract (`contracts/contracts/SkillPassportRegistry.sol`):** Non-transferable Solidity credential registry targeting **Polygon Amoy Testnet (`chainId: 80002`)** that stores only hashed proofs and verification/revocation/dispute states while keeping PII and evidence files off-chain.

---

## Project Structure

```text
proof-of-real-work/
├── contracts/               # Solidity smart contract, Hardhat config, Amoy deploy script, tests
├── server/                  # Node.js + Express REST API, node:sqlite DB, evidence uploads
├── client/                  # React + Vite + Tailwind mobile-first frontend
├── docs/ARCHITECTURE.md     # System architecture, privacy boundary, trust model
├── .env.example             # Root environment variables template
└── package.json             # Monorepo convenience scripts
```

---

## Prerequisites

- **Node.js 24+** (uses built-in `node:sqlite` and `node:test`)
- **npm 10+**

---

## Setup & Run Instructions

### 1. Configure Environment Variables

Copy `.env.example` to `.env` (and optionally `server/.env.example` to `server/.env`):

```bash
cp .env.example .env
```

> **Simulated vs. Polygon Amoy Mode:**
> By default (`CONTRACT_ADDRESS` empty), the platform runs honestly in **Simulated Ledger Mode** — computing deterministic `keccak256` and `SHA-256` proofs without pretending to broadcast Polygon transactions. To anchor credentials on Polygon Amoy Testnet, deploy `SkillPassportRegistry.sol` and set `POLYGON_AMOY_RPC_URL`, `CONTRACT_ADDRESS`, and `RELAYER_PRIVATE_KEY`.

### 2. Install Dependencies

```bash
npm run install:all
```

### 3. Start Backend & Frontend

Open two terminals:

**Terminal 1 — Backend API (`http://localhost:4000`):**
```bash
npm run dev:server
```

**Terminal 2 — Mobile-First React Frontend (`http://localhost:5173`):**
```bash
npm run dev:client
```

---

## Sample Demo Data & MVP Walkthrough

When `SEED_DEMO_DATA=true` (default), the database seeds **clearly labeled Sample Demo Data** (password for all demo accounts: `DemoPass123!`):

| Role | Name | Email | Notes |
|---|---|---|---|
| Worker | **Ravi Kumar** | `ravi@demo.porw.in` | Passport `PORW-RAVI-01`, 2 verified jobs + unverified self-claims |
| Worker | **Aisha Begum** | `aisha@demo.porw.in` | Passport `PORW-AISHA-02`, TIG & Structural Welder |
| Contractor (Verified) | **Vikram Mehta (Apex Electrical)** | `contractor@demo.porw.in` | Authorized to issue & revoke credentials |
| Contractor (Pending) | **Suresh Verma** | `pending.contractor@demo.porw.in` | Unverified — blocked from issuing until verified |
| Employer | **Meera Nair** | `employer@demo.porw.in` | Employer verification portal |

### Testing the 9-Step MVP Scenario

1. Sign in as **Ravi Kumar** (or register a new electrician) and open **My Passport** → **My QR Code**.
2. Sign in as **Vikram Mehta** (or register a new contractor and complete the **Verify Contractor Identity** step).
3. In the Contractor Portal, select **Ravi Kumar**, enter a completed electrical job, attach a camera/file photo, confirm participation, and click **Issue Non-Transferable Credential**.
4. Open **Scan QR** as an Employer (or visit `/passport/PORW-RAVI-01`) to see the newly verified skill and job attestation.
5. Return to the Contractor Portal → **Issued**, click **Revoke Credential**, enter a reason, and reload Ravi’s public passport to verify the **Revoked** status and reason appear immediately.

---

## Running Tests & Builds

```bash
# Solidity smart contract unit tests
npm run test:contracts

# Backend API integration tests (end-to-end MVP workflow + RBAC)
npm run test:server

# Production frontend build
npm run build:client
```

---

## Deploying the Smart Contract to Polygon Amoy

1. Add `POLYGON_AMOY_RPC_URL` and a funded Amoy `DEPLOYER_PRIVATE_KEY` to `.env`.
2. Deploy:
   ```bash
   npm run compile:contracts
   npm run deploy:amoy --prefix contracts
   ```
3. Copy the deployed contract address into `CONTRACT_ADDRESS` in `.env` and restart the server.
