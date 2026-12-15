import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Loader2,
  MapPin,
  Plus,
  ShieldCheck,
  Sparkles,
  X
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { CredentialCard } from '../components/CredentialCard.jsx';
import { QrPassportCard } from '../components/QrPassportCard.jsx';
import { SampleDataBadge, SelfReportedSkillChip } from '../components/StatusBadge.jsx';

export function WorkerDashboard() {
  const [passport, setPassport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('passport'); // 'passport' | 'qr' | 'profile'

  // Profile editing state
  const [occupation, setOccupation] = useState('');
  const [yearsExperience, setYearsExperience] = useState(0);
  const [city, setCity] = useState('');
  const [bio, setBio] = useState('');
  const [newSkill, setNewSkill] = useState('');
  const [selfSkills, setSelfSkills] = useState([]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');

  // Dispute modal state
  const [disputeTarget, setDisputeTarget] = useState(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeDetails, setDisputeDetails] = useState('');
  const [submittingDispute, setSubmittingDispute] = useState(false);

  const loadPassport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/workers/me/passport');
      setPassport(data);
      setOccupation(data.worker.occupation || '');
      setYearsExperience(data.worker.yearsExperience || 0);
      setCity(data.worker.city || '');
      setBio(data.worker.bio || '');
      setSelfSkills(data.selfReportedSkills || []);
    } catch (err) {
      setError(err.message || 'Could not load worker Skill Passport.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPassport();
  }, [loadPassport]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setSaveNotice('');
    try {
      const updated = await apiRequest('/workers/me/profile', {
        method: 'PUT',
        body: {
          occupation,
          yearsExperience: Number(yearsExperience) || 0,
          city,
          bio,
          selfReportedSkills: selfSkills
        }
      });
      setPassport(updated);
      setSelfSkills(updated.selfReportedSkills || []);
      setSaveNotice('Profile updated. Self-reported skills remain labeled unverified until attested.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const addSelfSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    if (!selfSkills.includes(trimmed)) {
      setSelfSkills([...selfSkills, trimmed]);
    }
    setNewSkill('');
  };

  const handleSubmitDispute = async (e) => {
    e.preventDefault();
    if (!disputeTarget || !disputeReason.trim()) return;
    setSubmittingDispute(true);
    try {
      await apiRequest('/workers/me/disputes', {
        method: 'POST',
        body: {
          credentialId: disputeTarget.id,
          reason: disputeReason.trim(),
          details: disputeDetails.trim()
        }
      });
      setDisputeTarget(null);
      setDisputeReason('');
      setDisputeDetails('');
      await loadPassport();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingDispute(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-60 items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-electric-600" />
        Loading your Skill Passport...
      </div>
    );
  }

  if (!passport) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
        {error || 'Worker passport unavailable.'}
      </div>
    );
  }

  const { worker, trustSummary, verifiedSkills, selfReportedSkills, credentials } = passport;

  return (
    <div className="space-y-5">
      {/* Worker Header & Trust Dashboard */}
      <section className="rounded-3xl bg-navy-900 p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-teal-500/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-teal-300">
                {worker.passportCode}
              </span>
              {worker.isSampleData && <SampleDataBadge />}
            </div>
            <h1 className="mt-2 text-xl font-extrabold sm:text-2xl">{worker.fullName}</h1>
            <p className="text-sm text-sky-200">{worker.occupation}</p>
            {worker.city && (
              <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-300">
                <MapPin className="h-3.5 w-3.5" />
                {worker.city} • {worker.yearsExperience} yrs experience
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[11px] text-slate-300">Verified Jobs</p>
            <p className="mt-0.5 text-xl font-extrabold text-teal-300">
              {trustSummary.validCredentials}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[11px] text-slate-300">Verified Hours</p>
            <p className="mt-0.5 text-xl font-extrabold text-white">
              {trustSummary.totalVerifiedHours}h
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[11px] text-slate-300">Verified Skills</p>
            <p className="mt-0.5 text-xl font-extrabold text-sky-300">
              {trustSummary.verifiedSkillCount}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[11px] text-slate-300">Disputed / Revoked</p>
            <p className="mt-0.5 text-xl font-extrabold text-amber-300">
              {trustSummary.disputedCredentials} / {trustSummary.revokedCredentials}
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* Mobile-friendly Tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5">
        {[
          { id: 'passport', label: 'Credentials' },
          { id: 'qr', label: 'My QR Code' },
          { id: 'profile', label: 'Edit Skills' }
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

      {activeTab === 'qr' && (
        <div className="mx-auto max-w-md">
          <QrPassportCard worker={worker} />
        </div>
      )}

      {activeTab === 'passport' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            {/* Verified vs Self-Reported Skills */}
            <section className="card-elevated space-y-4 p-5">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
                  <ShieldCheck className="h-4 w-4 text-teal-600" />
                  Contractor-Verified Skills
                </h2>
                <p className="text-xs text-slate-500">
                  Earned from valid, non-transferable work attestations.
                </p>
              </div>

              {verifiedSkills.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                  No verified skills yet. Ask an authorized contractor to submit a completed-job attestation for your work.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {verifiedSkills.map((sk) => (
                    <div
                      key={sk.name}
                      className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/50 px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-xs font-bold text-navy-900">{sk.name}</p>
                        <p className="text-[11px] text-teal-800">
                          {sk.verifiedJobsCount} verified job{sk.verifiedJobsCount > 1 ? 's' : ''} •{' '}
                          {sk.verifiedHours}h
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        <Award className="h-3 w-3" />
                        {sk.level}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-slate-100 pt-3">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <Sparkles className="h-3.5 w-3.5 text-slate-400" />
                  Self-Reported Profile Skills (Unverified)
                </p>
                {selfReportedSkills.length === 0 ? (
                  <p className="text-xs text-slate-400">None listed.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {selfReportedSkills.map((sk) => (
                      <SelfReportedSkillChip key={sk} name={sk} />
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Credentials List */}
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-navy-900">
                Work History & Credentials ({credentials.length})
              </h2>
              {credentials.length === 0 ? (
                <div className="card-elevated p-6 text-center text-sm text-slate-500">
                  No work credentials issued yet. Share your Passport Code{' '}
                  <span className="font-mono font-bold text-navy-900">{worker.passportCode}</span>{' '}
                  with your supervisor or contractor after finishing a job.
                </div>
              ) : (
                credentials.map((cred) => (
                  <CredentialCard
                    key={cred.id}
                    credential={cred}
                    onDispute={(c) => setDisputeTarget(c)}
                  />
                ))
              )}
            </section>
          </div>

          <div className="hidden lg:block">
            <QrPassportCard worker={worker} />
          </div>
        </div>
      )}

      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="card-elevated space-y-4 p-5">
          <div>
            <h2 className="text-base font-bold text-navy-900">Profile & Self-Reported Skills</h2>
            <p className="text-xs text-slate-500">
              Self-reported skills are clearly marked unverified until a verified contractor attests to a completed job.
            </p>
          </div>

          {saveNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs font-medium text-teal-900">
              <CheckCircle2 className="h-4 w-4 text-teal-600" />
              {saveNotice}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-navy-900">Occupation</label>
              <input
                type="text"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-navy-900">
                Years of Experience
              </label>
              <input
                type="number"
                min="0"
                max="60"
                value={yearsExperience}
                onChange={(e) => setYearsExperience(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-navy-900">City / Work Area</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-navy-900">Short Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-navy-900">
              Add Self-Reported Skill (Unverified)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                placeholder="e.g. Solar Panel Wiring"
                className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
              />
              <button
                type="button"
                onClick={addSelfSkill}
                className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-navy-900 px-4 text-xs font-bold text-white"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {selfSkills.map((sk) => (
                <span
                  key={sk}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
                >
                  {sk}
                  <button
                    type="button"
                    onClick={() => setSelfSkills(selfSkills.filter((x) => x !== sk))}
                    className="text-slate-400 hover:text-rose-600"
                    aria-label={`Remove ${sk}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-electric-600 text-sm font-bold text-white hover:bg-electric-500"
          >
            {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Profile Changes
          </button>
        </form>
      )}

      {/* Dispute Modal */}
      {disputeTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/70 p-0 sm:items-center sm:p-4">
          <form
            onSubmit={handleSubmitDispute}
            className="w-full max-w-md space-y-4 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                <div>
                  <h3 className="text-base font-bold text-navy-900">Dispute Work Credential</h3>
                  <p className="text-xs text-slate-500">{disputeTarget.jobTitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDisputeTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-navy-900">
                Reason for Dispute
              </label>
              <input
                type="text"
                required
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="e.g. Incorrect hours, wrong job scope, or unauthorized issuer"
                className="min-h-12 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-navy-900">
                Additional Details (optional)
              </label>
              <textarea
                rows={3}
                value={disputeDetails}
                onChange={(e) => setDisputeDetails(e.target.value)}
                placeholder="Explain what needs correction..."
                className="w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDisputeTarget(null)}
                className="min-h-12 flex-1 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingDispute}
                className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-600 text-xs font-bold text-white hover:bg-amber-500"
              >
                {submittingDispute && <Loader2 className="h-4 w-4 animate-spin" />}
                Submit Dispute
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
