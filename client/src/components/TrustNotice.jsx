import { Info, ShieldCheck } from 'lucide-react';

export function TrustNotice({ systemStatus }) {
  const mode = systemStatus?.blockchain?.mode || 'simulated';
  const isLive = mode === 'polygon_amoy';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-xs">
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
            isLive ? 'bg-sky-50 text-sky-700' : 'bg-navy-900/5 text-navy-800'
          }`}
        >
          {isLive ? <ShieldCheck className="h-4 w-4" /> : <Info className="h-4 w-4" />}
        </div>
        <div className="space-y-1.5">
          <p className="font-semibold text-navy-900">
            {isLive
              ? 'Polygon Amoy Testnet Anchoring Active'
              : 'Simulated Ledger Mode (Honest Preview)'}
          </p>
          <p className="leading-relaxed">
            {systemStatus?.blockchain?.honestyNotice ||
              'Cryptographic hashes are computed for every attestation. When Polygon Amoy RPC and contract address are not configured, records run in Simulated Off-Chain Mode rather than faking blockchain transactions.'}
          </p>
          <p className="text-[11px] text-slate-500">
            Trust boundary: Blockchain proofs make records tamper-evident and non-transferable, while real-world work authenticity depends on verified contractor identity and job evidence. Personal worker data stays off-chain.
          </p>
        </div>
      </div>
    </div>
  );
}
