import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  HardHat,
  Lock,
  QrCode,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { TrustNotice } from '../components/TrustNotice.jsx';

export function LandingPage() {
  const { user, systemStatus } = useAuth();

  const roles = [
    {
      title: 'Skilled Worker',
      subtitle: 'Build a portable, tamper-evident Skill Passport',
      icon: UserCheck,
      accent: 'bg-teal-50 text-teal-700',
      bullets: [
        'Receive non-transferable work credentials',
        'Generate & share your Skill Passport QR',
        'Dispute inaccurate or fraudulent records'
      ],
      cta: user?.role === 'worker' ? 'Open My Passport' : 'Worker Sign In / Register',
      to: user?.role === 'worker' ? '/worker' : '/auth?role=worker'
    },
    {
      title: 'Contractor / Supervisor',
      subtitle: 'Verify real completed jobs with photo evidence',
      icon: HardHat,
      accent: 'bg-sky-50 text-sky-700',
      bullets: [
        'Complete contractor identity verification',
        'Submit attestations with camera evidence',
        'Revoke erroneous credentials with a reason'
      ],
      cta: user?.role === 'contractor' ? 'Open Contractor Portal' : 'Contractor Sign In / Register',
      to: user?.role === 'contractor' ? '/contractor' : '/auth?role=contractor'
    },
    {
      title: 'Employer / Hirer',
      subtitle: 'Scan QR codes to verify real trade experience',
      icon: Briefcase,
      accent: 'bg-navy-900/5 text-navy-800',
      bullets: [
        'Scan worker QR with your mobile camera',
        'Check verified skills vs unverified claims',
        'Spot valid, disputed, or revoked status instantly'
      ],
      cta: 'Scan or Lookup Passport',
      to: '/scan'
    }
  ];

  const mvpSteps = [
    'Ravi registers as an electrician',
    'Contractor registers and verifies identity',
    'Ravi completes an electrical installation job',
    'Contractor submits verified work attestation + evidence',
    'Ravi receives a non-transferable credential',
    'Ravi generates his Skill Passport QR code',
    'Employer scans the QR code on mobile',
    'Employer inspects verified skills & issuers',
    'If revoked, employer immediately sees updated status'
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="overflow-hidden rounded-3xl bg-navy-900 p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
              <Lock className="h-3.5 w-3.5" />
              Non-Transferable Verified Skill Passport
            </div>

            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-4xl">
              Proof of Work, Not Proof of Paper.
            </h1>

            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Turning real-world electrical, plumbing, welding, mechanical, and construction work
              into portable digital credentials that employers can verify in seconds via QR code.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row">
              <Link
                to="/scan"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-electric-500 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-electric-600"
              >
                <QrCode className="h-4 w-4" />
                Scan Worker QR Code
              </Link>
              <Link
                to="/passport/PORW-RAVI-01"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/15"
              >
                <BadgeCheck className="h-4 w-4 text-teal-300" />
                View Ravi’s Sample Passport
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-navy-800/70 p-4 text-xs sm:min-w-72">
            <div className="rounded-xl bg-white/5 p-3">
              <p className="text-[11px] text-slate-400">Off-Chain Privacy</p>
              <p className="mt-1 font-bold text-white">PII Never On-Chain</p>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <p className="text-[11px] text-slate-400">Credential Type</p>
              <p className="mt-1 font-bold text-teal-300">Soulbound / Locked</p>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <p className="text-[11px] text-slate-400">Issuance Gate</p>
              <p className="mt-1 font-bold text-sky-300">Verified Contractors</p>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <p className="text-[11px] text-slate-400">Audit Controls</p>
              <p className="mt-1 font-bold text-amber-300">Revoke & Dispute</p>
            </div>
          </div>
        </div>
      </section>

      {/* Role Cards */}
      <section className="grid gap-4 md:grid-cols-3">
        {roles.map((role) => {
          const Icon = role.icon;
          return (
            <div key={role.title} className="card-elevated flex flex-col justify-between p-5">
              <div className="space-y-3">
                <div className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${role.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-navy-900">{role.title}</h2>
                  <p className="text-xs text-slate-500">{role.subtitle}</p>
                </div>
                <ul className="space-y-2 pt-1 text-xs text-slate-700">
                  {role.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2">
                      <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to={role.to}
                className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-navy-800"
              >
                {role.cta}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          );
        })}
      </section>

      {/* MVP Scenario Guide */}
      <section className="card-elevated p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-navy-900">End-to-End Verification Flow</h2>
            <p className="text-xs text-slate-500">
              Try the complete 9-step MVP workflow using our sample accounts or by registering fresh profiles.
            </p>
          </div>
          <Link
            to="/auth"
            className="text-xs font-bold text-electric-600 hover:underline"
          >
            Launch Demo Accounts →
          </Link>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          {mvpSteps.map((step, idx) => (
            <div
              key={step}
              className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-navy-900 text-[10px] font-bold text-white">
                {idx + 1}
              </span>
              <span className="font-medium text-slate-700">{step}</span>
            </div>
          ))}
        </div>
      </section>

      <TrustNotice systemStatus={systemStatus} />
    </div>
  );
}
