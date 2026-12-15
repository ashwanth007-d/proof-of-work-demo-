import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Camera, MapPin, QrCode, Search } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { QrScannerModal, extractPassportIdentifier } from '../components/QrScannerModal.jsx';
import { SampleDataBadge } from '../components/StatusBadge.jsx';

export function EmployerScanPage() {
  const [scannerOpen, setScannerOpen] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [directory, setDirectory] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    apiRequest('/credentials/directory')
      .then((res) => setDirectory(res.workers || []))
      .catch(() => {});
  }, []);

  const handleLookup = (e) => {
    e.preventDefault();
    const id = extractPassportIdentifier(manualInput);
    if (id) {
      navigate(`/passport/${encodeURIComponent(id)}`);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <section className="rounded-3xl bg-navy-900 p-6 text-white shadow-md">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/20 px-3 py-1 text-[11px] font-semibold text-teal-300">
              <QrCode className="h-3.5 w-3.5" />
              Employer Verification Portal
            </span>
            <h1 className="text-xl font-extrabold sm:text-2xl">
              Verify a Worker’s Skill Passport
            </h1>
            <p className="text-xs text-slate-300 sm:text-sm">
              Scan a worker’s QR code with your phone camera or enter their Passport ID to check verified jobs, skills, and revocation status.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          className="mt-5 flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-electric-500 px-5 text-sm font-bold text-white shadow-sm hover:bg-electric-600 active:scale-[0.99]"
        >
          <Camera className="h-5 w-5" />
          Open Camera to Scan QR Code
        </button>

        <form onSubmit={handleLookup} className="mt-3 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Or enter Passport ID (e.g. PORW-RAVI-01)"
              className="min-h-12 w-full rounded-xl border border-white/15 bg-white/10 pl-10 pr-3 text-sm text-white placeholder:text-slate-400 focus:border-teal-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="min-h-12 rounded-xl bg-white px-4 text-xs font-bold text-navy-900 hover:bg-slate-100"
          >
            Verify
          </button>
        </form>
      </section>

      <section className="card-elevated space-y-3 p-5">
        <div>
          <h2 className="text-sm font-bold text-navy-900">Registered Skill Passports</h2>
          <p className="text-xs text-slate-500">
            Tap any passport below to preview the employer verification screen.
          </p>
        </div>

        <div className="space-y-2.5">
          {directory.map((w) => (
            <Link
              key={w.id}
              to={`/passport/${w.passportCode}`}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 transition hover:border-electric-500 hover:bg-sky-50/40"
            >
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-navy-900">{w.fullName}</span>
                  {w.isSampleData && <SampleDataBadge />}
                </div>
                <p className="text-xs font-medium text-slate-600">{w.occupation}</p>
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <span className="font-mono font-semibold text-electric-600">{w.passportCode}</span>
                  {w.city && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {w.city}
                    </span>
                  )}
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
            </Link>
          ))}
        </div>
      </section>

      <QrScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(identifier) => {
          setScannerOpen(false);
          navigate(`/passport/${encodeURIComponent(identifier)}`);
        }}
      />
    </div>
  );
}
