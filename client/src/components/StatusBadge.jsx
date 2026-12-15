import {
  AlertTriangle,
  BadgeCheck,
  Clock,
  Cpu,
  Database,
  HelpCircle,
  Lock,
  ShieldAlert,
  ShieldCheck,
  XCircle
} from 'lucide-react';

export function CredentialStatusBadge({ status }) {
  if (status === 'valid') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-inset ring-teal-600/25">
        <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
        Verified Valid
      </span>
    );
  }
  if (status === 'disputed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/30">
        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
        Disputed by Worker
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800 ring-1 ring-inset ring-rose-600/30">
      <XCircle className="h-3.5 w-3.5 text-rose-600" />
      Revoked
    </span>
  );
}

export function BlockchainModeBadge({ blockchain }) {
  if (blockchain?.isOnChain) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800 ring-1 ring-sky-200">
        <Cpu className="h-3 w-3 text-sky-600" />
        Polygon Amoy On-Chain
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200">
      <Database className="h-3 w-3 text-slate-500" />
      Simulated Ledger (Off-Chain)
    </span>
  );
}

export function NonTransferableBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-navy-900/5 px-2 py-0.5 text-[11px] font-semibold text-navy-900 ring-1 ring-navy-900/15">
      <Lock className="h-3 w-3 text-navy-700" />
      Non-Transferable
    </span>
  );
}

export function SampleDataBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100/80 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-900">
      Sample Data
    </span>
  );
}

export function ContractorVerificationBadge({ status }) {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-sky-600/20">
        <BadgeCheck className="h-3.5 w-3.5 text-sky-600" />
        Verified Issuer
      </span>
    );
  }
  if (status === 'suspended') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800 ring-1 ring-rose-600/20">
        <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
        Suspended
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-600/25">
      <Clock className="h-3.5 w-3.5 text-amber-600" />
      Pending Identity Check
    </span>
  );
}

export function SelfReportedSkillChip({ name }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
      <HelpCircle className="h-3.5 w-3.5 text-slate-400" />
      {name}
      <span className="text-[10px] uppercase tracking-wide text-slate-400">(Unverified)</span>
    </span>
  );
}
