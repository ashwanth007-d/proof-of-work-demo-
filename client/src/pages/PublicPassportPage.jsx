import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  XCircle
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { CredentialCard } from '../components/CredentialCard.jsx';
import { SampleDataBadge, SelfReportedSkillChip } from '../components/StatusBadge.jsx';
import { TrustNotice } from '../components/TrustNotice.jsx';

export function PublicPassportPage() {
  const { identifier } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    apiRequest(`/credentials/passport/${encodeURIComponent(identifier || '')}`)
      .then((res) => setData(res))
      .catch((err) => setError(err.message || 'Skill Passport not found.'))
      .finally(() => setLoading(false));
  }, [identifier]);

  if (loading) {
    return (
      <div className="flex min-h-60 items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-electric-600" />
        Verifying Skill Passport...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
          <XCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-2 text-base font-bold text-rose-900">Passport Not Found</h1>
          <p className="mt-1 text-xs text-rose-800">{error}</p>
          <Link
            to="/scan"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-900 px-4 text-xs font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Scan Another QR Code
          </Link>
        </div>
      </div>
    );
  }

  const { worker, trustSummary, verifiedSkills, selfReportedSkills, credentials, blockchainStatus } =
    data;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link
        to="/scan"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-900 hover:text-electric-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to QR Scanner
      </Link>

      {/* Public Identity Card */}
      <section className="rounded-3xl bg-navy-900 p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-teal-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Public Employer Verification
              </span>
              <span className="rounded-lg bg-white/10 px-2.5 py-0.5 font-mono text-xs text-sky-300">
                {worker.passportCode}
              </span>
              {worker.isSampleData && <SampleDataBadge />}
            </div>

            <h1 className="mt-2.5 text-2xl font-extrabold">{worker.fullName}</h1>
            <p className="text-sm font-medium text-sky-200">{worker.occupation}</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-300">
              <MapPin className="h-3.5 w-3.5" />
              {worker.city || 'Location not listed'} • {worker.yearsExperience} years experience
            </p>
            {worker.bio && <p className="mt-3 max-w-xl text-xs leading-relaxed text-slate-300">{worker.bio}</p>}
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
            <p className="mt-0.5 text-xl font-extrabold">{trustSummary.totalVerifiedHours}h</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[11px] text-slate-300">Disputed</p>
            <p className="mt-0.5 text-xl font-extrabold text-amber-300">
              {trustSummary.disputedCredentials}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[11px] text-slate-300">Revoked</p>
            <p className="mt-0.5 text-xl font-extrabold text-rose-300">
              {trustSummary.revokedCredentials}
            </p>
          </div>
        </div>
      </section>

      {trustSummary.revokedCredentials > 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p>
            <strong>Notice for Employers:</strong> This passport contains{' '}
            {trustSummary.revokedCredentials} revoked credential(s). Review individual status badges and revocation reasons below before making hiring decisions.
          </p>
        </div>
      )}

      {/* Clear Distinction: Verified vs Unverified Claims */}
      <section className="card-elevated space-y-4 p-5">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
            <ShieldCheck className="h-4 w-4 text-teal-600" />
            Verified Practical Skills
          </h2>
          <p className="text-xs text-slate-500">
            Earned exclusively from valid work attestations signed by verified contractors.
          </p>
        </div>

        {verifiedSkills.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            No valid contractor-verified skills currently active on this passport.
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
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
            Self-Reported Profile Claims (Unverified)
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

      {/* Verified Work History */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-navy-900">
          Work Attestations & Issuer Records ({credentials.length})
        </h2>
        {credentials.length === 0 ? (
          <div className="card-elevated p-6 text-center text-sm text-slate-500">
            No work credentials have been issued to this passport yet.
          </div>
        ) : (
          credentials.map((cred) => <CredentialCard key={cred.id} credential={cred} />)
        )}
      </section>

      <TrustNotice systemStatus={{ blockchain: blockchainStatus }} />
    </div>
  );
}
