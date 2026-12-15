import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, Share2 } from 'lucide-react';
import { Link } from 'react-router-dom';

export function QrPassportCard({ worker }) {
  const [copied, setCopied] = useState(false);
  const qrWrapperRef = useRef(null);

  if (!worker) return null;

  const passportPath = `/passport/${worker.passportCode}`;
  const fullUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${passportPath}`
      : passportPath;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${worker.fullName} — Verified Skill Passport`,
          text: `View verified work credentials for ${worker.fullName} (${worker.occupation}) on Proof-of-Real-Work.`,
          url: fullUrl
        });
        return;
      } catch {
        // user cancelled or unsupported
      }
    }
    handleCopy();
  };

  return (
    <div className="card-elevated overflow-hidden">
      <div className="bg-navy-900 px-5 py-4 text-white">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-400">
              Verified Skill Passport QR
            </p>
            <h3 className="text-base font-bold">{worker.fullName}</h3>
            <p className="text-xs text-slate-300">{worker.occupation}</p>
          </div>
          <span className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs font-semibold text-sky-300">
            {worker.passportCode}
          </span>
        </div>
      </div>

      <div className="flex flex-col items-center gap-4 p-5">
        <div
          ref={qrWrapperRef}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
        >
          <QRCodeSVG
            value={fullUrl}
            size={196}
            level="M"
            fgColor="#0B192C"
            bgColor="#FFFFFF"
          />
        </div>

        <p className="text-center text-xs text-slate-500">
          Employers can scan this QR code to inspect your verified jobs, skills, and revocation status.
        </p>

        <div className="grid w-full grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleShare}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-electric-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-electric-500 active:scale-[0.99]"
          >
            <Share2 className="h-4 w-4" />
            Share Passport
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 hover:bg-slate-50 active:scale-[0.99]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-teal-600" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-slate-500" />
                Copy Link
              </>
            )}
          </button>
        </div>

        <Link
          to={passportPath}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-electric-600 hover:underline"
        >
          Preview Employer Public View
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
