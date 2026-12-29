import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  ClipboardPen,
  ExternalLink,
  FileDown,
  FileText,
  MapPin,
  Pin,
  ShieldAlert,
  Trophy,
  Users,
} from 'lucide-react';
import { useTournamentData } from '../context/TournamentDataContext';
import sfondoCampi from '../assets/sfondo-campi.jpg';
import { BrandLogo } from '../components/BrandLogo';
import { PitchLines } from '../components/PitchLines';
import { Reveal } from '../components/Reveal';
import { Badge, ErrorBanner, LoadingState } from '../components/UI';
import {
  BULLETIN_TYPE_META,
  DEFAULT_LOCATION,
  formatDate,
  formatDateTime,
  MATCH_STATUS_META,
} from '../lib/format';
import { getPitchMapsUrl } from '../lib/maps';
import { getRegulationLinks } from '../lib/regulations';
import { computeDisciplineSummaries } from '../lib/tournament';

function heroDelay(ms: number): CSSProperties {
  return { '--hero-delay': `${ms}ms` } as CSSProperties;
}

export function HomePage() {
  const {
    settings,
    categories,
    teams,
    pitches,
    matches,
    disciplineEvents,
    bulletins,
    loading,
    error,
    refresh,
    categoryMap,
    teamMap,
    pitchMap,
    groupMap,
  } = useTournamentData();

  if (loading && !settings) return <LoadingState />;

  const activeCategories = categories.filter((c) => c.is_active);
  const regulatedCount = activeCategories.filter((c) => getRegulationLinks(c.regulation_url)).length;
  const finishedCount = matches.filter((m) => m.status === 'finished').length;
  const liveMatches = matches.filter((m) => m.status === 'live');
  const now = Date.now();
  const upcomingMatches = matches
    .filter((m) => m.status === 'scheduled' && (!m.kickoff_at || new Date(m.kickoff_at).getTime() >= now))
    .sort((a, b) => {
      if (!a.kickoff_at) return 1;
      if (!b.kickoff_at) return -1;
      return a.kickoff_at.localeCompare(b.kickoff_at);
    })
    .slice(0, 5);
  const recentResults = [...matches]
    .filter((m) => m.status === 'finished')
    .sort((a, b) => (b.kickoff_at ?? '').localeCompare(a.kickoff_at ?? ''))
    .slice(0, 5);

  const publishedBulletins = bulletins.filter((b) => b.is_published).slice(0, 3);
  const disciplineSummaries = computeDisciplineSummaries(
    disciplineEvents.filter((e) => e.published),
    categories,
  );
  const suspendedCount = disciplineSummaries.filter((s) => s.isSuspended).length;

  const heroStats = [
    { label: 'Categorie', value: activeCategories.length, icon: Trophy },
    { label: 'Squadre', value: teams.length, icon: Users },
    { label: 'Gare giocate', value: `${finishedCount}/${matches.length}`, icon: CalendarDays },
    { label: 'Squalificati', value: suspendedCount, icon: ShieldAlert },
  ];

  return (
    <div className="space-y-8">
      {error && <ErrorBanner message={error} onRetry={() => void refresh()} />}

      {/* Hero */}
      <section className="relative isolate overflow-hidden rounded-[2rem] border border-petal-500/40 bg-gradient-to-br from-pitch-950 via-pitch-900 to-pitch-700 px-6 py-10 text-white shadow-xl shadow-pitch-950/15 sm:rounded-[2.5rem] sm:px-10 sm:py-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[linear-gradient(115deg,rgb(255_255_255/0.08),transparent_42%)]" />
          <div
            className="absolute inset-0 bg-cover opacity-45"
            style={{ backgroundImage: `url(${sfondoCampi})`, backgroundPosition: 'center 42%' }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-pitch-950/60 via-pitch-950/20 to-transparent" />
          <div className="absolute -top-24 -right-20 h-80 w-80 rounded-full bg-pitch-600/40 blur-3xl" />
          <div className="absolute -bottom-28 left-1/4 h-72 w-72 rounded-full bg-petal-500/25 blur-3xl" />
          <div className="absolute -right-24 -bottom-28 h-[135%] w-auto text-white/15 sm:-right-10 lg:top-1/2 lg:right-0 lg:bottom-auto lg:h-[155%] lg:-translate-y-1/2">
            <PitchLines className="pitch-float h-full w-auto" />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-r from-petal-500 via-pitch-600 to-petal-400" />
        </div>

        <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="max-w-2xl">
            <div className="hero-anim flex flex-wrap items-center gap-3" style={heroDelay(0)}>
              <BrandLogo className="h-16 w-auto object-contain drop-shadow-[0_4px_12px_rgba(7,13,62,0.55)] sm:h-20" />
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold tracking-wider text-petal-200 uppercase ring-1 ring-petal-400/50 backdrop-blur-sm">
                {settings?.registrations_open && (
                  <span
                    className="h-2 w-2 rounded-full bg-petal-300 shadow-[0_0_0_3px_rgb(202_183_106/0.25)]"
                    aria-hidden="true"
                  />
                )}
                {settings?.edition ?? 'Edizione 2026'}
                {settings?.registrations_open ? ' · Iscrizioni aperte' : ' · Iscrizioni chiuse'}
              </span>
            </div>

            <h1
              className="hero-title mt-5 font-display text-4xl leading-[0.95] font-extrabold tracking-tight text-balance uppercase sm:text-6xl lg:text-7xl"
              style={heroDelay(90)}
            >
              {settings?.name ?? "Torneo dell'Infiorata"}
            </h1>

            <div
              aria-hidden="true"
              className="hero-anim mt-5 h-1 w-20 rounded-full bg-gradient-to-r from-petal-400 to-petal-600"
              style={heroDelay(170)}
            />

            <p
              className="hero-anim mt-4 max-w-xl text-base leading-relaxed text-pitch-100/90 sm:text-lg"
              style={heroDelay(220)}
            >
              {settings?.hero_note ??
                'Calcio giovanile, fair play e comunità: segui gironi, calendario, risultati, classifiche live, provvedimenti disciplinari e comunicati ufficiali.'}
            </p>

            <div
              className="hero-anim mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-petal-100"
              style={heroDelay(300)}
            >
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-petal-300" aria-hidden="true" />
                {settings?.dates_label ?? '6 - 8 Giugno 2026'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-petal-300" aria-hidden="true" />
                {settings?.location ?? DEFAULT_LOCATION}
              </span>
            </div>

            <div
              className="hero-anim mt-8 flex flex-wrap items-center gap-3"
              style={heroDelay(380)}
            >
              {settings?.registrations_open && (
                <Link
                  to="/iscrizione"
                  className="group inline-flex items-center gap-2.5 rounded-full bg-petal-500 py-2 pr-2 pl-5 text-sm font-bold text-pitch-950 shadow-lg shadow-pitch-950/25 transition hover:bg-petal-400"
                >
                  <ClipboardPen className="h-4 w-4" aria-hidden="true" />
                  Iscrivi la tua squadra
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-pitch-950 text-petal-300 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-rotate-6"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              )}
              <Link
                to="/classifiche"
                className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-3 text-sm font-semibold text-white ring-1 ring-white/25 backdrop-blur-xs transition hover:bg-white/20"
              >
                <Trophy className="h-4 w-4" aria-hidden="true" />
                Classifiche live
              </Link>
              <Link
                to="/calendario"
                className="group inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-pitch-100 transition hover:bg-white/10 hover:text-white"
              >
                Calendario gare
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          <div className="relative grid grid-cols-2 gap-3 sm:gap-4 lg:w-80">
            {heroStats.map(({ label, value, icon: Icon }, index) => (
              <div
                key={label}
                className="hero-anim group rounded-2xl border border-white/10 bg-white/10 p-4 ring-1 ring-petal-300/25 backdrop-blur-md transition duration-300 hover:-translate-y-1 hover:bg-white/15"
                style={heroDelay(440 + index * 70)}
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon
                    className="h-5 w-5 text-petal-300 transition-transform duration-300 group-hover:scale-110"
                    aria-hidden="true"
                  />
                  <span className="h-1.5 w-1.5 rounded-full bg-petal-400/80" aria-hidden="true" />
                </div>
                <div className="mt-3 font-display text-3xl font-extrabold tracking-tight tabular-nums">
                  {value}
                </div>
                <div className="mt-0.5 text-[0.68rem] font-semibold tracking-wider text-pitch-100/80 uppercase">
                  {label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live matches alert */}
      {liveMatches.length > 0 && (
        <Reveal
          as="section"
          className="relative overflow-hidden rounded-2xl border border-red-200 bg-red-50 p-5"
        >
          <h2 className="flex items-center gap-2.5 font-display text-base font-bold text-red-900">
            <span className="live-dot inline-block h-2.5 w-2.5 rounded-full bg-red-600" aria-hidden="true" />
            Gare in corso ora
          </h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {liveMatches.map((m) => (
              <div
                key={m.id}
                className="card-lift flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-white px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-500">
                    {categoryMap.get(m.category_id)?.short_code} · {m.round_name}
                  </div>
                  <div className="truncate font-semibold text-slate-900">
                    {m.home_team_id ? teamMap.get(m.home_team_id)?.name : m.home_label} vs{' '}
                    {m.away_team_id ? teamMap.get(m.away_team_id)?.name : m.away_label}
                  </div>
                  {(() => {
                    const pitch = m.pitch_id ? pitchMap.get(m.pitch_id) : undefined;
                    const mapsUrl = getPitchMapsUrl(pitch, settings?.location);
                    if (!pitch) return null;
                    return mapsUrl ? (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-pitch-800 hover:underline"
                      >
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                        {pitch.name}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                        {pitch.name}
                      </span>
                    );
                  })()}
                </div>
                <div className="font-display text-xl font-extrabold text-red-700 tabular-nums">
                  {m.home_score ?? 0} - {m.away_score ?? 0}
                </div>
              </div>
            ))}
          </div>
        </Reveal>
      )}

      {/* Categories strip */}
      <section>
        <Reveal className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-5 w-1.5 rounded-full bg-gradient-to-b from-petal-500 to-pitch-600"
            />
            <h2 className="font-display text-xl font-bold text-slate-900">Categorie del torneo</h2>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {regulatedCount > 0 && (
              <Link to="/regolamenti" className="text-sm font-semibold text-pitch-800 hover:underline">
                Regolamenti PDF →
              </Link>
            )}
            <Link to="/classifiche" className="text-sm font-semibold text-pitch-800 hover:underline">
              Vedi gironi e classifiche →
            </Link>
          </div>
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeCategories.map((cat, index) => {
            const catTeams = teams.filter((t) => t.category_id === cat.id).length;
            const regulationLinks = getRegulationLinks(cat.regulation_url);
            const occupancy =
              cat.max_teams > 0 ? Math.min(100, Math.round((catTeams / cat.max_teams) * 100)) : 0;
            const remaining = Math.max(0, cat.max_teams - catTeams);
            return (
              <Reveal
                key={cat.id}
                as="article"
                delay={Math.min(index * 70, 350)}
                className="group card-lift relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-pitch-300"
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
                  <h3 className="mt-3 font-display text-lg font-bold text-slate-900">{cat.name}</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Annate {cat.birth_years ?? 'aperte'} · {cat.match_duration_min} min · Diffida a{' '}
                    {cat.yellow_cards_suspension} gialli
                  </p>
                  {regulationLinks && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <a
                        href={regulationLinks.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-petal-100 px-2.5 py-1.5 text-xs font-bold text-pitch-950 ring-1 ring-petal-300 transition hover:bg-petal-200"
                      >
                        <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                        Regolamento PDF
                      </a>
                      <a
                        href={regulationLinks.openUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-pitch-800 hover:underline"
                      >
                        Apri documento
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      {catTeams}/{cat.max_teams} squadre
                    </span>
                    <span
                      className={
                        remaining === 0 ? 'font-semibold text-petal-700' : 'text-slate-500'
                      }
                    >
                      {remaining === 0
                        ? 'Completa'
                        : `${remaining} ${remaining === 1 ? 'posto' : 'posti'}`}
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="occupancy-bar mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"
                  >
                    <span
                      style={
                        {
                          width: `${occupancy}%`,
                          '--bar-delay': `${Math.min(index * 70 + 150, 500)}ms`,
                        } as CSSProperties
                      }
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-end text-sm">
                    <Link
                      to={`/classifiche?cat=${cat.id}`}
                      className="group/link inline-flex items-center gap-1 font-semibold text-pitch-800 hover:underline"
                    >
                      Classifica
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform duration-300 group-hover/link:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Pitches */}
      {pitches.length > 0 && (
        <section>
          <Reveal className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-5 w-1.5 rounded-full bg-gradient-to-b from-petal-500 to-pitch-600"
              />
              <h2 className="font-display text-xl font-bold text-slate-900">Campi di gioco</h2>
            </div>
            <Link to="/campi" className="text-sm font-semibold text-pitch-800 hover:underline">
              Tutti i campi e le mappe →
            </Link>
          </Reveal>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pitches.map((p, index) => {
              const mapsUrl = getPitchMapsUrl(p, settings?.location);
              return (
                <Reveal
                  key={p.id}
                  as="article"
                  delay={Math.min(index * 60, 300)}
                  className="card-lift group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs hover:border-pitch-300"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-8 -bottom-10 h-28 w-32 text-pitch-900/5 transition-transform duration-500 group-hover:scale-105"
                  >
                    <PitchLines className="h-full w-full" />
                  </div>
                  <div className="relative">
                    <div className="flex items-start gap-2 font-semibold text-slate-900">
                      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-pitch-50 text-pitch-800 ring-1 ring-pitch-200">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span>{p.name}</span>
                    </div>
                    <p className="mt-2 text-xs text-slate-600">
                      {p.surface ?? 'Superficie n/d'}
                      {p.location ? ` · ${p.location}` : ''}
                    </p>
                  </div>
                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="relative mt-3 inline-flex items-center gap-1.5 self-start rounded-full bg-pitch-50 px-3 py-1.5 text-xs font-bold text-pitch-900 ring-1 ring-pitch-200 transition hover:bg-pitch-100"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {p.maps_url ? 'Apri in Google Maps' : 'Cerca su Google Maps'}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </Reveal>
              );
            })}
          </div>
        </section>
      )}

      {/* Matches grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Reveal
          as="section"
          className="card-lift rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-4 w-1 rounded-full bg-gradient-to-b from-petal-500 to-pitch-600"
              />
              <h2 className="font-display text-lg font-bold text-slate-900">Ultimi risultati</h2>
            </div>
            <Link
              to="/calendario?status=finished"
              className="text-xs font-semibold text-pitch-800 hover:underline"
            >
              Tutti →
            </Link>
          </div>
          {recentResults.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Ancora nessuna gara conclusa.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentResults.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-lg px-1 py-3 transition-colors hover:bg-pitch-50/60"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className="font-bold text-pitch-800">
                        {categoryMap.get(m.category_id)?.short_code}
                      </span>
                      <span>
                        · {m.group_id ? groupMap.get(m.group_id)?.name : m.round_name}
                      </span>
                      <span>· {formatDateTime(m.kickoff_at)}</span>
                      {(() => {
                        const pitch = m.pitch_id ? pitchMap.get(m.pitch_id) : undefined;
                        const mapsUrl = getPitchMapsUrl(pitch, settings?.location);
                        if (!pitch) return null;
                        return mapsUrl ? (
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 font-semibold text-pitch-800 hover:underline"
                          >
                            · {pitch.name}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ) : (
                          <span>· {pitch.name}</span>
                        );
                      })()}
                    </div>
                    <div className="mt-0.5 truncate text-sm font-semibold text-slate-900">
                      {m.home_team_id ? teamMap.get(m.home_team_id)?.name : m.home_label} —{' '}
                      {m.away_team_id ? teamMap.get(m.away_team_id)?.name : m.away_label}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end">
                    <span className="rounded-lg bg-gradient-to-br from-pitch-900 to-pitch-700 px-2.5 py-1 font-display text-base font-extrabold text-white shadow-sm tabular-nums">
                      {m.home_score} - {m.away_score}
                    </span>
                    {m.home_penalties !== null && m.away_penalties !== null && (
                      <span className="mt-0.5 text-[0.68rem] font-semibold text-slate-500">
                        rig. {m.home_penalties}-{m.away_penalties}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Reveal>

        <Reveal
          as="section"
          delay={100}
          className="card-lift rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-4 w-1 rounded-full bg-gradient-to-b from-petal-500 to-pitch-600"
              />
              <h2 className="font-display text-lg font-bold text-slate-900">Prossime gare</h2>
            </div>
            <Link
              to="/calendario?status=scheduled"
              className="text-xs font-semibold text-pitch-800 hover:underline"
            >
              Calendario completo →
            </Link>
          </div>
          {upcomingMatches.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Nessuna gara in programma.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingMatches.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-lg px-1 py-3 transition-colors hover:bg-pitch-50/60"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className="font-bold text-pitch-800">
                        {categoryMap.get(m.category_id)?.short_code}
                      </span>
                      <span>
                        · {m.group_id ? groupMap.get(m.group_id)?.name : m.round_name}
                      </span>
                      {(() => {
                        const pitch = m.pitch_id ? pitchMap.get(m.pitch_id) : undefined;
                        const mapsUrl = getPitchMapsUrl(pitch, settings?.location);
                        if (!pitch) return null;
                        return mapsUrl ? (
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 font-semibold text-pitch-800 hover:underline"
                          >
                            · {pitch.name}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ) : (
                          <span>· {pitch.name}</span>
                        );
                      })()}
                    </div>
                    <div className="mt-0.5 truncate text-sm font-semibold text-slate-900">
                      {m.home_team_id ? teamMap.get(m.home_team_id)?.name : m.home_label} vs{' '}
                      {m.away_team_id ? teamMap.get(m.away_team_id)?.name : m.away_label}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end">
                    <Badge className={MATCH_STATUS_META[m.status].className}>
                      {formatDateTime(m.kickoff_at)}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Reveal>
      </div>

      {/* Bulletins */}
      <section>
        <Reveal className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-5 w-1.5 rounded-full bg-gradient-to-b from-petal-500 to-pitch-600"
            />
            <h2 className="font-display text-xl font-bold text-slate-900">Comunicati ufficiali</h2>
          </div>
          <Link to="/comunicati" className="text-sm font-semibold text-pitch-800 hover:underline">
            Tutti i comunicati →
          </Link>
        </Reveal>
        {publishedBulletins.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-8 text-center text-sm text-slate-500">
            Nessun comunicato pubblicato al momento.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {publishedBulletins.map((b, index) => (
              <Reveal
                key={b.id}
                as="article"
                delay={Math.min(index * 70, 210)}
                className="card-lift group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-pitch-300"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch-900 via-pitch-600 to-petal-500 opacity-60 transition-opacity group-hover:opacity-100"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={BULLETIN_TYPE_META[b.bulletin_type].className}>
                      {BULLETIN_TYPE_META[b.bulletin_type].label}
                    </Badge>
                    {b.is_pinned && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-petal-700">
                        <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                        In evidenza
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs font-bold text-slate-500">{b.number}</p>
                  <h3 className="mt-1 font-display text-base font-bold text-slate-900">
                    {b.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm text-slate-600">{b.body}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>{formatDate(b.published_at ?? b.created_at)}</span>
                  <Link
                    to={`/comunicati?id=${b.id}`}
                    className="inline-flex items-center gap-1 font-semibold text-pitch-800 hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    Leggi
                  </Link>
                </div>
              </Reveal>
            ))}
          </div>
        )}
      </section>

      {/* Rules summary */}
      {settings?.rules_summary && (
        <Reveal
          as="section"
          className="relative overflow-hidden rounded-2xl border border-petal-300 bg-petal-100/60 p-5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 -bottom-10 h-36 w-44 text-pitch-900/5"
          >
            <PitchLines className="h-full w-full" />
          </div>
          <div className="relative">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-pitch-950">
              <span
                aria-hidden="true"
                className="h-4 w-1 rounded-full bg-gradient-to-b from-petal-500 to-pitch-600"
              />
              Sintesi regolamento
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
              {settings.rules_summary}
            </p>
          </div>
        </Reveal>
      )}
    </div>
  );
}
