import { Link } from 'react-router-dom';
import { CalendarDays, ExternalLink, MapPin } from 'lucide-react';
import { useTournamentData } from '../context/TournamentDataContext';
import { PitchLines } from '../components/PitchLines';
import { Reveal } from '../components/Reveal';
import { EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/UI';
import { getPitchMapsUrl } from '../lib/maps';

export function PitchesPage() {
  const { settings, pitches, matches, loading, error, refresh } = useTournamentData();

  if (loading && pitches.length === 0) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Dove si gioca"
        title="Campi di gioco"
        description="Tutti gli impianti del torneo con indirizzo e link diretti per raggiungerli su Google Maps."
        actions={
          <Link
            to="/calendario"
            className="inline-flex items-center gap-2 rounded-xl bg-pitch-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-pitch-800"
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            Vai al calendario gare
          </Link>
        }
      />

      {error && <ErrorBanner message={error} onRetry={() => void refresh()} />}

      {pitches.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-6 w-6" aria-hidden="true" />}
          title="Campi non ancora pubblicati"
          description="Gli impianti del torneo saranno disponibili qui non appena inseriti dagli organizzatori."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pitches.map((p, index) => {
              const mapsUrl = getPitchMapsUrl(p, settings?.location);
              const scheduledMatches = matches.filter((m) => m.pitch_id === p.id).length;
              return (
                <Reveal
                  key={p.id}
                  as="article"
                  delay={Math.min(index * 60, 300)}
                  className="card-lift group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-pitch-300"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-8 -bottom-10 h-28 w-32 text-pitch-900/5 transition-transform duration-500 group-hover:scale-105"
                  >
                    <PitchLines className="h-full w-full" />
                  </div>
                  <div className="relative">
                    <h2 className="flex items-start gap-2 font-display text-lg font-bold text-slate-900">
                      <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-pitch-700" aria-hidden="true" />
                      <span>{p.name}</span>
                    </h2>
                    {p.location && (
                      <p className="mt-2 text-sm leading-relaxed font-medium text-slate-700">
                        {p.location}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-slate-500">
                      {p.surface ?? 'Superficie non indicata'}
                      {scheduledMatches > 0
                        ? ` · ${scheduledMatches} ${scheduledMatches === 1 ? 'gara in calendario' : 'gare in calendario'}`
                        : ''}
                    </p>
                    {p.notes && <p className="mt-2 text-xs text-slate-500">{p.notes}</p>}
                  </div>
                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="relative mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-pitch-900 px-4 py-2.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-pitch-800"
                    >
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                      {p.maps_url ? 'Apri in Google Maps' : 'Cerca su Google Maps'}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </Reveal>
              );
            })}
          </div>

          <p className="text-xs text-slate-500">
            I pulsanti “Apri in Google Maps” aprono le indicazioni stradali in una nuova scheda. Puoi
            ritrovare i campi anche nel{' '}
            <Link to="/calendario" className="font-semibold text-pitch-800 hover:underline">
              calendario gare
            </Link>{' '}
            accanto a ogni partita.
          </p>
        </>
      )}
    </div>
  );
}
