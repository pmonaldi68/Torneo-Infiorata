import { Link } from 'react-router-dom';
import { ClipboardPen, ExternalLink, FileDown, FileText } from 'lucide-react';
import { useTournamentData } from '../context/TournamentDataContext';
import { Reveal } from '../components/Reveal';
import { EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/UI';
import { getRegulationLinks } from '../lib/regulations';

export function RegulationsPage() {
  const { categories, loading, error, refresh } = useTournamentData();

  if (loading && categories.length === 0) return <LoadingState />;

  const activeCategories = categories.filter((c) => c.is_active);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Documenti ufficiali"
        title="Regolamenti del torneo"
        description="Regolamenti ufficiali per categoria: apri il documento Google Docs o scaricalo direttamente in PDF."
        actions={
          <Link
            to="/iscrizione"
            className="inline-flex items-center gap-2 rounded-xl bg-pitch-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-pitch-800"
          >
            <ClipboardPen className="h-4 w-4" aria-hidden="true" />
            Vai all&apos;iscrizione
          </Link>
        }
      />

      {error && <ErrorBanner message={error} onRetry={() => void refresh()} />}

      {activeCategories.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" aria-hidden="true" />}
          title="Nessuna categoria disponibile"
          description="Le categorie e i relativi regolamenti saranno pubblicati qui appena configurati dagli organizzatori."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeCategories.map((cat, index) => {
              const links = getRegulationLinks(cat.regulation_url);
              return (
                <Reveal
                  key={cat.id}
                  as="article"
                  delay={Math.min(index * 70, 350)}
                  className="card-lift group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-pitch-300"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch-900 via-pitch-600 to-petal-500"
                  />
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-pitch-100 px-2.5 py-1 text-xs font-extrabold text-pitch-900">
                        {cat.short_code}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">{cat.format}</span>
                    </div>
                    <h2 className="mt-3 font-display text-lg font-bold text-slate-900">
                      {cat.name}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Annate {cat.birth_years ?? 'aperte'} · {cat.match_duration_min} min
                    </p>
                  </div>
                  {links ? (
                    <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
                      <a
                        href={links.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-pitch-900 px-4 py-2.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-pitch-800"
                      >
                        <FileDown className="h-4 w-4" aria-hidden="true" />
                        Scarica regolamento PDF
                      </a>
                      <a
                        href={links.openUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-200"
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        Apri documento Google Docs
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  ) : (
                    <p className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
                      Regolamento non ancora pubblicato.
                    </p>
                  )}
                </Reveal>
              );
            })}
          </div>

          <p className="text-xs text-slate-500">
            Il pulsante “Scarica regolamento PDF” scarica direttamente il documento in PDF. Trovi i
            link ai regolamenti anche nella{' '}
            <Link to="/" className="font-semibold text-pitch-800 hover:underline">
              pagina iniziale
            </Link>{' '}
            accanto a ogni categoria.
          </p>
        </>
      )}
    </div>
  );
}
