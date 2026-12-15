import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, QrCode, Upload, X } from 'lucide-react';

export function extractPassportIdentifier(rawText) {
  const value = String(rawText || '').trim();
  if (!value) return '';
  try {
    if (value.startsWith('http://') || value.startsWith('https://')) {
      const url = new URL(value);
      const parts = url.pathname.split('/').filter(Boolean);
      const passportIndex = parts.indexOf('passport');
      if (passportIndex !== -1 && parts[passportIndex + 1]) {
        return decodeURIComponent(parts[passportIndex + 1]);
      }
      return parts[parts.length - 1] || value;
    }
  } catch {
    // not a URL
  }
  if (value.includes('/passport/')) {
    return value.split('/passport/').pop().split(/[?#]/)[0];
  }
  return value;
}

export function QrScannerModal({ isOpen, onClose, onDetected }) {
  const regionId = useId().replace(/:/g, '_');
  const scannerRef = useRef(null);
  const fileInputRef = useRef(null);
  const [cameraError, setCameraError] = useState('');
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setCameraError('');

    const startScanner = async () => {
      try {
        const html5Qr = new Html5Qrcode(regionId);
        scannerRef.current = html5Qr;
        setScanning(true);
        await html5Qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            if (!active) return;
            const id = extractPassportIdentifier(decodedText);
            if (id) {
              stopScanner().then(() => onDetected(id));
            }
          },
          () => {}
        );
      } catch (err) {
        if (active) {
          setScanning(false);
          setCameraError(
            err?.message ||
              'Camera access unavailable or denied. You can upload a QR screenshot or type a Passport ID below.'
          );
        }
      }
    };

    const stopScanner = async () => {
      const inst = scannerRef.current;
      scannerRef.current = null;
      if (inst) {
        try {
          if (inst.isScanning) {
            await inst.stop();
          }
          await inst.clear();
        } catch {
          // ignore cleanup issues
        }
      }
      if (active) setScanning(false);
    };

    startScanner();

    return () => {
      active = false;
      stopScanner();
    };
  }, [isOpen, regionId, onDetected]);

  const handleQrImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    try {
      const html5Qr = scannerRef.current || new Html5Qrcode(regionId);
      const decoded = await html5Qr.scanFile(file, true);
      const id = extractPassportIdentifier(decoded);
      if (id) {
        onDetected(id);
      }
    } catch {
      setCameraError('Could not detect a valid QR code in that image.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/75 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between bg-navy-900 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <QrCode className="h-5 w-5 text-teal-400" />
            <div>
              <h3 className="text-base font-bold">Scan Skill Passport QR</h3>
              <p className="text-xs text-slate-300">Point your phone camera at a worker’s QR code</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="Close scanner"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="relative overflow-hidden rounded-2xl bg-navy-950">
            <div id={regionId} className="min-h-60 w-full" />
            {!scanning && !cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300">
                <Camera className="h-8 w-8 animate-pulse text-sky-400" />
                <p className="text-xs">Starting rear camera...</p>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {cameraError}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-navy-900 hover:bg-slate-100"
            >
              <Upload className="h-4 w-4 text-electric-600" />
              Scan QR from Photo
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleQrImageUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
