import { useEffect, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { TEAM_LOGO_ACCEPT, validateTeamLogoFile } from '../lib/teamLogo';

interface TeamLogoFieldProps {
  id: string;
  existingUrl?: string | null;
  file: File | null;
  removedExisting: boolean;
  onChangeFile: (file: File | null) => void;
  onRemove: () => void;
  disabled?: boolean;
}

/**
 * File picker with preview used both in the public registration form and in the
 * admin team editor. Supports PNG/JPG/WEBP up to 2 MB.
 */
export function TeamLogoField({
  id,
  existingUrl,
  file,
  removedExisting,
  onChangeFile,
  onRemove,
  disabled = false,
}: TeamLogoFieldProps) {
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setFilePreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setFilePreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const previewUrl = filePreview ?? (!removedExisting ? (existingUrl ?? null) : null);

  return (
    <div>
      <label htmlFor={id} className="field-label">
        Logo squadra (facoltativo)
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Anteprima logo squadra"
              className="h-full w-full object-contain p-1.5"
            />
          ) : (
            <ImagePlus className="h-6 w-6 text-slate-400" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <input
            id={id}
            type="file"
            accept={TEAM_LOGO_ACCEPT}
            disabled={disabled}
            className="field-input"
            onChange={(e) => {
              const selected = e.target.files?.[0] ?? null;
              // Reset the native value so selecting the same file again still fires onChange.
              e.target.value = '';
              if (!selected) return;
              const validation = validateTeamLogoFile(selected);
              if (validation) {
                setError(validation);
                return;
              }
              setError(null);
              onChangeFile(selected);
            }}
          />
          <p className="text-xs text-slate-500">PNG, JPG o WEBP — massimo 2 MB.</p>
          {previewUrl && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                onRemove();
              }}
              disabled={disabled}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Rimuovi logo
            </button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-xs font-semibold text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
