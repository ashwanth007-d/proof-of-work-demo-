import { useCallback, useEffect, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  FilePlus2,
  HardHat,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  ShieldX,
  UserPlus,
  X
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { CredentialCard } from '../components/CredentialCard.jsx';
import { EvidenceCapture } from '../components/EvidenceCapture.jsx';
import { ContractorVerificationBadge, SampleDataBadge } from '../components/StatusBadge.jsx';

const QUICK_SKILLS = [
  '3-Phase Panel Wiring',
  'Industrial Earthing',
  'Motor Control Circuit',
  'Conduit Bending',
  'Load Testing',
  'Safety Lockout/Tagout',
  'TIG Pipe Welding',
  'Plumbing Rough-In',
  'HVAC Commissioning'
];

export function ContractorDashboard() {
  const { refreshMe } = useAuth();
  const [contractorData, setContractorData] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [issuedCreds, setIssuedCreds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeTab, setActiveTab] = useState('issue'); // 'issue' | 'issued' | 'workers'

  // Identity verification form
  const [verifyLicense, setVerifyLicense] = useState('');
  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // Attestation form
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [customSkill, setCustomSkill] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [jobLocation, setJobLocation] = useState('');
  const [completionDate, setCompletionDate] = useState(new Date().toISOString().slice(0, 10));
  const [hoursWorked, setHoursWorked] = useState('8');
  const [participationConfirmed, setParticipationConfirmed] = useState(false);
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [submittingAttest, setSubmittingAttest] = useState(false);

  // Worker search & create worker form
  const [workerSearch, setWorkerSearch] = useState('');
  const [newWorkerName, setNewWorkerName] = useState('');
  const [newWorkerEmail, setNewWorkerEmail] = useState('');
  const [newWorkerPhone, setNewWorkerPhone] = useState('');
  const [newWorkerOccupation, setNewWorkerOccupation] = useState('Electrician');
  const [newWorkerCity, setNewWorkerCity] = useState('');
  const [creatingWorker, setCreatingWorker] = useState(false);

  // Revoke modal
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [revoking, setRevoking] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [meRes, workersRes, credsRes] = await Promise.all([
        apiRequest('/contractors/me'),
        apiRequest('/contractors/workers'),
        apiRequest('/contractors/attestations')
      ]);
      setContractorData(meRes);
      setVerifyLicense(meRes.contractor.tradeLicenseNo || '');
      setWorkers(workersRes.workers || []);
      setIssuedCreds(credsRes.credentials || []);
      if (!selectedWorkerId && workersRes.workers?.length) {
        setSelectedWorkerId(workersRes.workers[0].id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load contractor workspace.');
    } finally {
      setLoading(false);
    }
  }, [selectedWorkerId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleVerifyIdentity = async (e) => {
    e.preventDefault();
    setError('');
    setVerifying(true);
    try {
      const res = await apiRequest('/contractors/me/verify-identity', {
        method: 'POST',
        body: {
          tradeLicenseNo: verifyLicense,
          declarationAccepted
        }
      });
      setNotice(res.notice);
      await refreshMe();
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setVerifying(false);
    }
  };

  const toggleSkill = (skill) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const addCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (!trimmed) return;
    if (!selectedSkills.includes(trimmed)) {
      setSelectedSkills([...selectedSkills, trimmed]);
    }
    setCustomSkill('');
  };

  const handleSubmitAttestation = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!selectedWorkerId) {
      setError('Select a worker first.');
      return;
    }
    if (selectedSkills.length === 0) {
      setError('Select or add at least one verified skill tag.');
      return;
    }

    setSubmittingAttest(true);
    try {
      const formData = new FormData();
      formData.append('workerId', selectedWorkerId);
      formData.append('jobTitle', jobTitle);
      formData.append('skillTags', JSON.stringify(selectedSkills));
      formData.append('jobDescription', jobDescription);
      formData.append('jobLocation', jobLocation);
      formData.append('completionDate', completionDate);
      formData.append('hoursWorked', hoursWorked);
      formData.append('participationConfirmed', String(participationConfirmed));
      if (evidenceFile) {
        formData.append('evidence', evidenceFile);
      }

      const res = await apiRequest('/contractors/attestations', {
        method: 'POST',
        body: formData,
        isFormData: true
      });

      setNotice(
        `Credential issued to ${res.credential.workerName} (${res.credential.workerPassportCode}).`
      );
      setJobTitle('');
      setJobDescription('');
      setSelectedSkills([]);
      setParticipationConfirmed(false);
      setEvidenceFile(null);
      await loadAll();
      setActiveTab('issued');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingAttest(false);
    }
  };

  const handleCreateWorker = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setCreatingWorker(true);
    try {
      const res = await apiRequest('/contractors/workers', {
        method: 'POST',
        body: {
          fullName: newWorkerName,
          email: newWorkerEmail,
          phone: newWorkerPhone,
          occupation: newWorkerOccupation,
          city: newWorkerCity
        }
      });
      setNotice(
        `Worker record created: ${res.worker.fullName} (${res.worker.passportCode}).`
      );
      setNewWorkerName('');
      setNewWorkerEmail('');
      setNewWorkerPhone('');
      setNewWorkerCity('');
      setSelectedWorkerId(res.worker.id);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreatingWorker(false);
    }
  };

  const handleRevokeCredential = async (e) => {
    e.preventDefault();
    if (!revokeTarget || !revokeReason.trim()) return;
    setRevoking(true);
    setError('');
    try {
      await apiRequest(`/contractors/attestations/${revokeTarget.id}/revoke`, {
        method: 'POST',
        body: { reason: revokeReason.trim() }
      });
      setNotice(`Credential "${revokeTarget.jobTitle}" marked as REVOKED.`);
      setRevokeTarget(null);
      setRevokeReason('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setRevoking(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-60 items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-electric-600" />
        Loading Contractor Portal...
      </div>
    );
  }

  if (!contractorData) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
        {error || 'Contractor profile unavailable.'}
      </div>
    );
  }

  const { contractor, stats } = contractorData;
  const isVerified = contractor.verificationStatus === 'verified';
  const filteredWorkers = workers.filter((w) => {
    const q = workerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      w.fullName.toLowerCase().includes(q) ||
      w.passportCode.toLowerCase().includes(q) ||
      w.occupation.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Contractor Banner */}
      <section className="rounded-3xl bg-navy-900 p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ContractorVerificationBadge status={contractor.verificationStatus} />
              {contractor.isSampleData && <SampleDataBadge />}
            </div>
            <h1 className="mt-2 text-xl font-extrabold sm:text-2xl">{contractor.companyName}</h1>
            <p className="text-xs text-slate-300">
              Supervisor: {contractor.fullName} • License: {contractor.tradeLicenseNo}
            </p>
          </div>
          <HardHat className="hidden h-10 w-10 text-teal-400 sm:block" />
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[11px] text-slate-300">Issued Total</p>
            <p className="mt-0.5 text-xl font-extrabold">{stats.totalIssued}</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[11px] text-slate-300">Valid Active</p>
            <p className="mt-0.5 text-xl font-extrabold text-teal-300">{stats.validCount}</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[11px] text-slate-300">Disputed / Revoked</p>
            <p className="mt-0.5 text-xl font-extrabold text-amber-300">
              {stats.disputedCount} / {stats.revokedCount}
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs font-medium text-teal-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
          <span>{notice}</span>
        </div>
      )}

      {/* Identity Verification Gate */}
      {!isVerified && (
        <section className="card-elevated border-amber-300 bg-amber-50/40 p-5">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
            <div className="flex-1 space-y-3">
              <div>
                <h2 className="text-base font-bold text-navy-900">
                  Contractor Verification Required Before Issuing Credentials
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Ordinary or unverified users are blocked from issuing verified work attestations.
                  Complete the MVP identity verification check below to authorize your contractor account.
                </p>
              </div>

              <form onSubmit={handleVerifyIdentity} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-navy-900">
                    Confirm Trade License / Registration No.
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={verifyLicense}
                    onChange={(e) => setVerifyLicense(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm uppercase"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={declarationAccepted}
                    onChange={(e) => setDeclarationAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300"
                  />
                  <span>
                    I declare that I am an authorized contractor/supervisor and will only attest to real completed jobs with verified worker participation. (MVP Simulated KYB Check)
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={verifying}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-900 px-5 text-xs font-bold text-white hover:bg-navy-800"
                >
                  {verifying ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <BadgeCheck className="h-4 w-4 text-teal-400" />
                  )}
                  Verify Contractor Identity
                </button>
              </form>
            </div>
          </div>
        </section>
      )}

      {/* Workspace Tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5">
        {[
          { id: 'issue', label: 'Issue Attestation' },
          { id: 'issued', label: `Issued (${issuedCreds.length})` },
          { id: 'workers', label: `Workers (${workers.length})` }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-11 rounded-xl text-xs font-bold transition sm:text-sm ${
              activeTab === tab.id ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'issue' && (
        <form onSubmit={handleSubmitAttestation} className="card-elevated space-y-4 p-5">
          <div className="flex items-center gap-2">
            <FilePlus2 className="h-5 w-5 text-electric-600" />
            <div>
              <h2 className="text-base font-bold text-navy-900">Submit Verified Work Attestation</h2>
              <p className="text-xs text-slate-500">
                Creates a non-transferable work credential bound to the worker’s Skill Passport.
              </p>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-navy-900">Select Worker</label>
            <select
              value={selectedWorkerId}
              onChange={(e) => setSelectedWorkerId(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.fullName} — {w.passportCode} ({w.occupation})
                  {w.isSampleData ? ' [Sample]' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-navy-900">Job Title</label>
              <input
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. 3-Phase DB Panel Installation"
                className="min-h-12 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-navy-900">Job Location</label>
              <input
                type="text"
                value={jobLocation}
                onChange={(e) => setJobLocation(e.target.value)}
                placeholder="e.g. Baner Commercial Complex, Pune"
                className="min-h-12 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-navy-900">
                Completion Date
              </label>
              <input
                type="date"
                required
                value={completionDate}
                onChange={(e) => setCompletionDate(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-navy-900">
                Verified Hours Worked
              </label>
              <input
                type="number"
                min="1"
                max="1000"
                value={hoursWorked}
                onChange={(e) => setHoursWorked(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-navy-900">
              Skills Demonstrated (tap to select)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SKILLS.map((sk) => {
                const active = selectedSkills.includes(sk);
                return (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => toggleSkill(sk)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-electric-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {sk}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                placeholder="Add another verified skill..."
                className="min-h-10 flex-1 rounded-xl border border-slate-200 px-3 text-xs"
              />
              <button
                type="button"
                onClick={addCustomSkill}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-navy-900 px-3 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
            {selectedSkills.length > 0 && (
              <p className="text-[11px] font-medium text-teal-700">
                Selected: {selectedSkills.join(', ')}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-navy-900">
              Completed Work Description
            </label>
            <textarea
              required
              rows={3}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Describe the scope of work, safety checks passed, and equipment installed..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-navy-900">
              Job Evidence Photo (Optional — stored off-chain with SHA-256 hash)
            </label>
            <EvidenceCapture file={evidenceFile} onChange={setEvidenceFile} />
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs text-navy-900">
            <input
              type="checkbox"
              required
              checked={participationConfirmed}
              onChange={(e) => setParticipationConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300"
            />
            <span className="font-medium">
              I confirm that I supervised or verified this worker’s direct participation on the completed job described above.
            </span>
          </label>

          <button
            type="submit"
            disabled={!isVerified || submittingAttest}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-electric-600 text-sm font-bold text-white hover:bg-electric-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submittingAttest && <Loader2 className="h-4 w-4 animate-spin" />}
            {isVerified ? 'Issue Non-Transferable Credential' : 'Verify Contractor Identity First'}
          </button>
        </form>
      )}

      {activeTab === 'issued' && (
        <div className="space-y-3">
          {issuedCreds.length === 0 ? (
            <div className="card-elevated p-6 text-center text-sm text-slate-500">
              You have not issued any work credentials yet.
            </div>
          ) : (
            issuedCreds.map((cred) => (
              <CredentialCard
                key={cred.id}
                credential={cred}
                showWorkerName
                onRevoke={(c) => setRevokeTarget(c)}
              />
            ))
          )}
        </div>
      )}

      {activeTab === 'workers' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card-elevated space-y-3 p-5">
            <div className="relative">
              <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={workerSearch}
                onChange={(e) => setWorkerSearch(e.target.value)}
                placeholder="Search worker by name, occupation, or PORW code..."
                className="min-h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-xs"
              />
            </div>

            <div className="max-h-96 space-y-2 overflow-y-auto">
              {filteredWorkers.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-navy-900">{w.fullName}</p>
                      {w.isSampleData && <SampleDataBadge />}
                    </div>
                    <p className="text-[11px] text-slate-600">
                      {w.occupation} • {w.city || 'Location N/A'}
                    </p>
                    <p className="font-mono text-[10px] text-slate-500">{w.passportCode}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedWorkerId(w.id);
                      setActiveTab('issue');
                    }}
                    className="min-h-9 rounded-lg bg-navy-900 px-3 text-[11px] font-bold text-white"
                  >
                    Attest Job
                  </button>
                </div>
              ))}
            </div>
          </section>

          <form onSubmit={handleCreateWorker} className="card-elevated space-y-3 p-5">
            <div className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-teal-600" />
              <div>
                <h3 className="text-sm font-bold text-navy-900">Create Worker Record</h3>
                <p className="text-xs text-slate-500">
                  Onboard a worker on-site so they can immediately receive verified credentials.
                </p>
              </div>
            </div>

            <input
              type="text"
              required
              value={newWorkerName}
              onChange={(e) => setNewWorkerName(e.target.value)}
              placeholder="Worker Full Name"
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
            <input
              type="email"
              required
              value={newWorkerEmail}
              onChange={(e) => setNewWorkerEmail(e.target.value)}
              placeholder="Worker Email"
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={newWorkerOccupation}
                onChange={(e) => setNewWorkerOccupation(e.target.value)}
                placeholder="Trade (e.g. Welder)"
                className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
              <input
                type="text"
                value={newWorkerCity}
                onChange={(e) => setNewWorkerCity(e.target.value)}
                placeholder="City"
                className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <input
              type="tel"
              value={newWorkerPhone}
              onChange={(e) => setNewWorkerPhone(e.target.value)}
              placeholder="Phone (kept off-chain)"
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />

            <button
              type="submit"
              disabled={!isVerified || creatingWorker}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-600 text-xs font-bold text-white hover:bg-teal-500 disabled:opacity-50"
            >
              {creatingWorker && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Worker Passport
            </button>
          </form>
        </div>
      )}

      {/* Revoke Modal */}
      {revokeTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/75 p-0 sm:items-center sm:p-4">
          <form
            onSubmit={handleRevokeCredential}
            className="w-full max-w-md space-y-4 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldX className="h-5 w-5 text-rose-600" />
                <div>
                  <h3 className="text-base font-bold text-navy-900">Revoke Credential</h3>
                  <p className="text-xs text-slate-500">{revokeTarget.jobTitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="rounded-xl bg-rose-50 p-3 text-xs text-rose-900">
              Revoking immediately updates the worker’s public Skill Passport so employers see this credential is no longer valid.
            </p>

            <div>
              <label className="mb-1 block text-xs font-semibold text-navy-900">
                Mandatory Revocation Reason
              </label>
              <textarea
                required
                rows={3}
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="e.g. Incorrect hours attested / Fraudulent submission / Duplicate record"
                className="w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className="min-h-12 flex-1 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={revoking}
                className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-500"
              >
                {revoking && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm Revocation
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
