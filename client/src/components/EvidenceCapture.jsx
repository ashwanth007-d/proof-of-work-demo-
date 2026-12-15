import { useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2 } from 'lucide-react';

export function EvidenceCapture({ file, onChange }) {
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const handleSelect = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (selected.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(selected));
    } else {
      setPreviewUrl('');
    }
    onChange(selected);
  };

  const clearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    onChange(null);
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-sm font-semibold text-sky-900 active:scale-[0.99]"
        >
          <Camera className="h-4 w-4 text-sky-600" />
          Take Job Photo
        </button>

        <button
          type="button"
          onClick={() => galleryInputRef.current?.click()}
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.99]"
        >
          <ImagePlus className="h-4 w-4 text-slate-500" />
          Upload File
        </button>
      </div>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleSelect}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        onChange={handleSelect}
        className="hidden"
      />

      {file && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-navy-900">{file.name}</p>
              <p className="text-[11px] text-slate-500">
                {(file.size / 1024).toFixed(0)} KB • SHA-256 hash stored off-chain & anchored
              </p>
            </div>
            <button
              type="button"
              onClick={clearFile}
              className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
              aria-label="Remove evidence"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Job evidence preview"
              className="mt-2.5 max-h-44 w-full rounded-lg object-cover"
            />
          )}
        </div>
      )}
    </div>
  );
}
