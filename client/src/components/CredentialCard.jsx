import {
  AlertTriangle,
  Building2,
  Calendar,
  Clock,
  FileCheck2,
  MapPin,
  ShieldAlert,
  ShieldX
} from 'lucide-react';
import {
  BlockchainModeBadge,
  ContractorVerificationBadge,
  CredentialStatusBadge,
  NonTransferableBadge,
  SampleDataBadge
} from './StatusBadge.jsx';

export function CredentialCard({
  credential,
  onDispute,
  onRevoke,
  showWorkerName = false
}) {
  const isRevoked = credential.status === 'revoked';
  const isDisputed = credential.status === 'disputed';

  return (
    <article
      className={`card-elevated overflow-hidden transition ${
        isRevoked
          ? 'border-rose-200 bg-rose-50/25'
          : isDisputed
          ? 'border-amber-200'
          : 'border-slate-200'
      }`}
    >
      <div className="space-y-3.5 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <CredentialStatusBadge status={credential.status} />
              <NonTransferableBadge />
              {credential.isSampleData && <SampleDataBadge />}
            </div>
            <h4 className="pt-1 text-base font-bold text-navy-900">{credential.jobTitle}</h4>
            {showWorkerName && credential.workerName && (
              <p className="text-xs font-medium text-slate-600">
                Worker: <span className="font-semibold text-navy-900">{credential.workerName}</span>{' '}
                {credential.workerPassportCode && (
                  <span className="font-mono text-[11px] text-slate-500">
                    ({credential.workerPassportCode})
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        {isRevoked && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
            <ShieldX className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">Credential Revoked by Issuer</p>
              <p className="mt-0.5">{credential.revocationReason || 'Marked invalid by issuing contractor.'}</p>
            </div>
          </div>
        )}

        {isDisputed && credential.dispute && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">Dispute Under Review</p>
              <p className="mt-0.5">{credential.dispute.reason}</p>
              {credential.dispute.details && (
                <p className="mt-0.5 text-[11px] text-amber-800">{credential.dispute.details}</p>
              )}
            </div>
          </div>
        )}

        <p className="text-sm leading-relaxed text-slate-700">{credential.jobDescription}</p>

        <div className="flex flex-wrap gap-1.5">
          {credential.skillTags.map((tag) => (
            <span
              key={tag}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                isRevoked
                  ? 'bg-slate-100 text-slate-500 line-through'
                  : 'bg-sky-50 text-sky-900 ring-1 ring-sky-200/80'
              }`}
            >
              {tag}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600 sm:grid-cols-3">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>{credential.completionDate}</span>
          </div>
          {credential.hoursWorked > 0 && (
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>{credential.hoursWorked} hrs verified</span>
            </div>
          )}
          {credential.jobLocation && (
            <div className="col-span-2 flex items-center gap-1.5 sm:col-span-1">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{credential.jobLocation}</span>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-slate-50 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-navy-700" />
              <div>
                <p className="font-semibold text-navy-900">{credential.issuer.companyName}</p>
                <p className="text-[11px] text-slate-500">
                  Supervisor: {credential.issuer.name} • License {credential.issuer.tradeLicenseNo}
                </p>
              </div>
            </div>
            <ContractorVerificationBadge status={credential.issuer.verificationStatus} />
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2">
            <BlockchainModeBadge blockchain={credential.blockchain} />
            <span className="font-mono text-[10px] text-slate-500">
              Proof: {credential.metadataHash.slice(0, 12)}...{credential.metadataHash.slice(-6)}
            </span>
          </div>

          {credential.blockchain?.txHash && (
            <p className="mt-1 font-mono text-[10px] text-sky-700 break-all">
              Tx: {credential.blockchain.txHash}
            </p>
          )}
        </div>

        {credential.evidence && (
          <div className="rounded-xl border border-slate-200 bg-white p-2.5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-navy-900">
                <FileCheck2 className="h-3.5 w-3.5 text-teal-600" />
                Supporting Job Evidence
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                SHA-256 {credential.evidence.sha256.slice(0, 10)}...
              </span>
            </div>
            {credential.evidence.mimeType?.startsWith('image/') ? (
              <img
                src={credential.evidence.url}
                alt={`Evidence for ${credential.jobTitle}`}
                className="max-h-52 w-full rounded-lg object-cover"
                loading="lazy"
              />
            ) : (
              <a
                href={credential.evidence.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-electric-600 hover:underline"
              >
                Open attached PDF evidence
              </a>
            )}
          </div>
        )}

        {(onDispute || onRevoke) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {onDispute && credential.status === 'valid' && (
              <button
                type="button"
                onClick={() => onDispute(credential)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Dispute Record
              </button>
            )}
            {onRevoke && credential.status !== 'revoked' && (
              <button
                type="button"
                onClick={() => onRevoke(credential)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Revoke Credential
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
