import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileDown,
  FileText,
  Save,
  Trash2,
} from 'lucide-react';
import { useTournamentData } from '../../context/TournamentDataContext';
import { supabase } from '../../lib/supabase';
import { getErrorMessage } from '../../lib/errors';
import { EmptyState, ErrorBanner } from '../../components/UI';
import { getRegulationLinks, normalizeRegulationUrl } from '../../lib/regulations';
import type { Category } from '../../types';

function RegulationCard({
  category,
  onChanged,
  notify,
}: {
  category: Category;
  onChanged: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const savedUrl = category.regulation_url ?? '';
  const savedLinks = getRegulationLinks(savedUrl);
  const [value, setValue] = useState(savedUrl);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setValue(savedUrl);
  }, [savedUrl]);

  const trimmed = value.trim();
  const normalized = trimmed ? normalizeRegulationUrl(trimmed) : null;
  const invalidLink = trimmed !== '' && normalized === null;
  const dirty = trimmed !== savedUrl.trim();

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (invalidLink) {
      setError(
        'Link non valido: incolla un link di condivisione Google Docs (es. https://docs.google.com/document/d/ID/edit).',
      );
      return;
    }
    setSaving(true);
    const { error: updErr } = await supabase
      .from('categories')
      .update({ regulation_url: normalized })
      .eq('id', category.id);
    setSaving(false);
    if (updErr) {
      const message = getErrorMessage(updErr, 'Errore nel salvataggio del regolamento.');
      const lower = message.toLowerCase();
      if (
        lower.includes('regulation_url') ||
        (lower.includes('schema cache') && lower.includes('categories'))
      ) {
        setError(
          'Il database non è ancora aggiornato: esegui la migration SQL su Supabase per aggiungere la colonna categories.regulation_url, poi riprova.',
        );
      } else {
        setError(message);
      }
      return;
    }
    setValue(normalized ?? '');
    await onChanged();
    notify(
      normalized
        ? `Regolamento salvato per ${category.name}.`
        : `Regolamento rimosso per ${category.name}.`,
    );
  }

  async function copyPdfLink() {
    if (!savedLinks) return;
    try {
      await navigator.clipboard.writeText(savedLinks.pdfUrl);
      setCopied(true);
      notify('Link PDF copiato negli appunti.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Impossibile copiare negli appunti: seleziona e copia il link manualmente.');
    }
  }

  const inputId = `reg-url-${category.id}`;
  const hintId = `reg-url-hint-${category.id}`;

  return (
    <form
      onSubmit={save}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-pitch-100 px-2 py-0.5 text-xs font-extrabold text-pitch-900">
              {category.short_code}
            </span>
            {!category.is_active && (
              <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-600">
                Inattiva
              </span>
            )}
          </div>
          <h3 className="mt-1.5 font-display text-base font-bold text-slate-900">{category.name}</h3>
          <p className="text-xs text-slate-500">
            {category.birth_years ? `Annate ${category.birth_years} · ` : ''}
            {category.format}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
            savedLinks
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-slate-100 text-slate-500'
          }`}
        >
          {savedLinks ? 'PDF disponibile' : 'Nessun regolamento'}
        </span>
      </div>

      {error && (
        <div className="mt-3">
          <ErrorBanner message={error} />
        </div>
      )}

      <div className="mt-3">
        <label htmlFor={inputId} className="field-label">
          Link documento Google Docs
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id={inputId}
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            data-normal-case="true"
            className="field-input min-w-0 flex-1"
            aria-describedby={hintId}
            aria-invalid={invalidLink || undefined}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            placeholder="https://docs.google.com/document/d/.../edit?usp=sharing"
          />
          <button
            type="submit"
            disabled={saving || !dirty || invalidLink}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-pitch-900 px-4 py-2 text-xs font-bold text-white hover:bg-pitch-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {savedLinks && trimmed === '' ? (
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {saving
              ? 'Salvataggio...'
              : savedLinks && trimmed === ''
                ? 'Rimuovi'
                : 'Salva link'}
          </button>
        </div>
        <p id={hintId} className="mt-1 text-xs text-slate-500">
          Incolla il link da Google Docs (Condividi → Copia link). Lascia vuoto e salva per
          rimuovere il regolamento dalla categoria.
        </p>
        {invalidLink && (
          <p className="mt-1 text-xs font-semibold text-rose-700">
            Link Google Docs non riconosciuto. Usa un link del tipo
            https://docs.google.com/document/d/ID/edit (non il link “Pubblica sul web”).
          </p>
        )}
      </div>

      {savedLinks && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <a
            href={savedLinks.openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-200"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Apri documento
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
          <a
            href={savedLinks.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-pitch-50 px-2.5 py-1.5 text-xs font-bold text-pitch-900 ring-1 ring-pitch-200 hover:bg-pitch-100"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            Scarica PDF
          </a>
          <button
            type="button"
            onClick={() => void copyPdfLink()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-petal-100 px-2.5 py-1.5 text-xs font-bold text-pitch-950 ring-1 ring-petal-300 hover:bg-petal-200 cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? 'Copiato' : 'Copia link PDF'}
          </button>
        </div>
      )}
    </form>
  );
}

export function RegulationsTab({
  onChanged,
  notify,
}: {
  onChanged: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const { categories } = useTournamentData();
  const configuredCount = categories.filter((c) => getRegulationLinks(c.regulation_url)).length;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-petal-300 bg-petal-100/60 p-4 text-pitch-950 sm:p-5">
        <h2 className="font-display text-base font-bold">Regolamenti per categoria</h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">
          Ogni categoria può avere il proprio regolamento in formato Google Docs. Il PDF viene
          generato automaticamente da Google: nessun file da caricare.
        </p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-slate-700 sm:text-sm">
          <li>
            Apri il documento in Google Docs e clicca <strong>Condividi</strong> →{' '}
            <strong>Chiunque abbia il link</strong> (accesso <strong>Visualizzatore</strong>).
          </li>
          <li>
            Copia il link del documento e incollalo nel campo della categoria, poi clicca{' '}
            <strong>Salva link</strong>.
          </li>
          <li>
            Nella Home, nella card della categoria, compariranno i pulsanti{' '}
            <strong>Regolamento PDF</strong> e <strong>Apri documento</strong>.
          </li>
        </ol>
        <p className="mt-2 text-xs text-slate-600">
          Regolamenti pubblicati: <strong>{configuredCount}</strong> su {categories.length}{' '}
          categorie. Verifica sempre il download del PDF in una finestra anonima per controllare
          che il documento sia condiviso pubblicamente.
        </p>
      </div>

      {categories.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" aria-hidden="true" />}
          title="Nessuna categoria configurata"
          description="Crea prima le categorie nella sezione Categorie & Campi: potrai poi associare a ciascuna il regolamento Google Docs."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {categories.map((category) => (
            <RegulationCard
              key={category.id}
              category={category}
              onChanged={onChanged}
              notify={notify}
            />
          ))}
        </div>
      )}
    </div>
  );
}
