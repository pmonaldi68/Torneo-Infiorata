import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText, Pin, Printer } from 'lucide-react';
import { useTournamentData } from '../context/TournamentDataContext';
import { Badge, EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/UI';
import { BrandLogo } from '../components/BrandLogo';
import { Reveal } from '../components/Reveal';
import { ModalDialog } from '../components/ModalDialog';
import {
  BULLETIN_TYPE_META,
  DEFAULT_ORGANIZER,
  formatDate,
  formatOrganizerLine,
} from '../lib/format';
import type { Bulletin, BulletinType } from '../types';

export function BulletinsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { settings, categories, bulletins, loading, error, refresh, categoryMap } =
    useTournamentData();

  const [typeFilter, setTypeFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('id'));

  const published = useMemo(
    () =>
      bulletins.filter(
        (b) =>
          b.is_published &&
          (typeFilter === 'all' || b.bulletin_type === typeFilter) &&
          (catFilter === 'all' || b.category_id === catFilter || (catFilter === 'general' && !b.category_id)),
      ),
    [bulletins, typeFilter, catFilter],
  );

  // Only published bulletins can be opened publicly (even via #/comunicati?id=...).
  // The lookup intentionally ignores the type/category filters.
  const selectedBulletin: Bulletin | null = useMemo(
    () =>
      selectedId
        ? bulletins.find((b) => b.id === selectedId && b.is_published) ?? null
        : null,
    [bulletins, selectedId],
  );

  if (loading && bulletins.length === 0) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Albo ufficiale"
        title="Comunicati ufficiali"
        description="Note organizzative, comunicati del giudice sportivo, variazioni calendario e resoconti pubblicati dagli organizzatori."
      />

      {error && <ErrorBanner message={error} onRetry={() => void refresh()} />}

      <Reveal className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 no-print">
        <div>
          <label htmlFor="bul-type" className="field-label">
            Tipologia
          </label>
          <select
            id="bul-type"
            className="field-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">Tutti i comunicati</option>
            {(Object.keys(BULLETIN_TYPE_META) as BulletinType[]).map((t) => (
              <option key={t} value={t}>
                {BULLETIN_TYPE_META[t].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bul-cat" className="field-label">
            Categoria
          </label>
          <select
            id="bul-cat"
            className="field-select"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
          >
            <option value="all">Tutte</option>
            <option value="general">Solo comunicati generali</option>
            {categories.filter((c) => c.is_active).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </Reveal>

      {published.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" aria-hidden="true" />}
          title="Nessun comunicato disponibile"
          description="Non ci sono comunicati ufficiali pubblicati per i filtri selezionati."
        />
      ) : (
        <div className="grid gap-4">
          {published.map((b, index) => {
            const cat = b.category_id ? categoryMap.get(b.category_id) : null;
            return (
              <Reveal
                key={b.id}
                as="article"
                delay={Math.min(index * 60, 300)}
                className={`card-lift group relative overflow-hidden rounded-2xl border bg-white p-5 shadow-xs hover:border-pitch-300 ${
                  b.is_pinned ? 'border-petal-400 ring-1 ring-petal-200/70' : 'border-slate-200'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch-900 via-pitch-600 to-petal-500 transition-opacity ${
                    b.is_pinned ? 'opacity-100' : 'opacity-60 group-hover:opacity-100'
                  }`}
                />
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-slate-800">
                      {b.number}
                    </span>
                    <Badge className={BULLETIN_TYPE_META[b.bulletin_type].className}>
                      {BULLETIN_TYPE_META[b.bulletin_type].label}
                    </Badge>
                    {cat && (
                      <Badge className="border-pitch-200 bg-pitch-50 text-pitch-900">
                        {cat.name}
                      </Badge>
                    )}
                    {b.is_pinned && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-petal-700">
                        <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                        In evidenza
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    {formatDate(b.published_at ?? b.created_at)}
                  </span>
                </div>

                <h2 className="mt-3 font-display text-lg font-bold text-slate-900">{b.title}</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700 line-clamp-4">
                  {b.body}
                </p>

                <div className="mt-4 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(b.id);
                      setSearchParams({ id: b.id });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-900 px-4 py-2 text-xs font-bold text-white transition hover:-translate-y-0.5 hover:bg-pitch-800 cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    Apri e stampa comunicato
                  </button>
                </div>
              </Reveal>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={Boolean(selectedBulletin)}
        onClose={() => {
          setSelectedId(null);
          setSearchParams({});
        }}
        title={selectedBulletin ? `${selectedBulletin.number} — Comunicato ufficiale` : 'Comunicato'}
        maxWidthClass="max-w-3xl"
      >
        {selectedBulletin && (
          <div className="print-sheet space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <BrandLogo className="h-14 w-auto shrink-0 object-contain" />
                <div>
                  <p className="text-xs font-bold tracking-wider text-pitch-900 uppercase">
                    {settings?.name ?? "Torneo dell'Infiorata"} · {settings?.edition ?? 'Edizione 2026'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatOrganizerLine(settings?.organizer, settings?.location)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800 ring-1 ring-slate-200 hover:bg-slate-200 cursor-pointer"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Stampa / PDF
              </button>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-slate-600">
                  {selectedBulletin.number}
                </span>
                <Badge className={BULLETIN_TYPE_META[selectedBulletin.bulletin_type].className}>
                  {BULLETIN_TYPE_META[selectedBulletin.bulletin_type].label}
                </Badge>
                {selectedBulletin.category_id && (
                  <Badge className="border-pitch-200 bg-pitch-50 text-pitch-900">
                    {categoryMap.get(selectedBulletin.category_id)?.name}
                  </Badge>
                )}
              </div>
              <h3 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
                {selectedBulletin.title}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Pubblicato il {formatDate(selectedBulletin.published_at ?? selectedBulletin.created_at)}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-5 whitespace-pre-line text-sm leading-7 text-slate-800 ring-1 ring-slate-200/80">
              {selectedBulletin.body}
            </div>

            <div className="border-t border-slate-200 pt-3 text-right text-xs text-slate-500">
              {settings?.organizer?.trim() || DEFAULT_ORGANIZER} -{' '}
              {settings?.name ?? "Torneo dell'Infiorata"}
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
