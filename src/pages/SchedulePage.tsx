import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, ExternalLink, MapPin, Search, User } from 'lucide-react';
import { useTournamentData } from '../context/TournamentDataContext';
import { Badge, EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/UI';
import { Reveal } from '../components/Reveal';
import { TeamLogo } from '../components/TeamLogo';
import { formatDateTime, MATCH_STATUS_META } from '../lib/format';
import { getPitchMapsUrl } from '../lib/maps';
import type { MatchStatus } from '../types';

export function SchedulePage() {
  const [searchParams] = useSearchParams();
  const {
    settings,
    categories,
    groups,
    matches,
    loading,
    error,
    refresh,
    categoryMap,
    teamMap,
    groupMap,
    pitchMap,
  } = useTournamentData();

  const [categoryId, setCategoryId] = useState(searchParams.get('cat') ?? 'all');
  const [groupId, setGroupId] = useState('all');
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') ?? 'all');
  const [query, setQuery] = useState('');

  const availableGroups = useMemo(
    () => (categoryId === 'all' ? groups : groups.filter((g) => g.category_id === categoryId)),
    [groups, categoryId],
  );

  const filteredMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      if (categoryId !== 'all' && m.category_id !== categoryId) return false;
      if (groupId !== 'all') {
        if (groupId === 'knockout') {
          if (m.group_id !== null) return false;
        } else if (m.group_id !== groupId) return false;
      }
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (q) {
        const homeName = (m.home_team_id ? teamMap.get(m.home_team_id)?.name : m.home_label) ?? '';
        const awayName = (m.away_team_id ? teamMap.get(m.away_team_id)?.name : m.away_label) ?? '';
        const pitchName = m.pitch_id ? pitchMap.get(m.pitch_id)?.name ?? '' : '';
        const hay = `${homeName} ${awayName} ${pitchName} ${m.round_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, categoryId, groupId, statusFilter, query, teamMap, pitchMap]);

  const groupedByRound = useMemo(() => {
    const map = new Map<string, typeof filteredMatches>();
    for (const m of filteredMatches) {
      const catShort = categoryMap.get(m.category_id)?.short_code ?? '';
      const groupName = m.group_id ? groupMap.get(m.group_id)?.name ?? '' : 'Fase Finale';
      const key = `${catShort} — ${groupName} · ${m.round_name}`;
      const list = map.get(key) ?? [];
      list.push(m);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filteredMatches, categoryMap, groupMap]);

  if (loading && matches.length === 0) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Programma e risultati"
        title="Calendario gare"
        description="Consulta tutte le partite del torneo filtrate per categoria, girone, stato o squadra. Clicca sul nome del campo per aprirlo su Google Maps."
        actions={
          <Link
            to="/campi"
            className="inline-flex items-center gap-2 rounded-xl bg-pitch-50 px-4 py-2.5 text-xs font-bold text-pitch-900 ring-1 ring-pitch-200 hover:bg-pitch-100"
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
            Tutti i campi e le mappe
          </Link>
        }
      />

      {error && <ErrorBanner message={error} onRetry={() => void refresh()} />}

      <search>
        <Reveal className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="sch-cat" className="field-label">
              Categoria
            </label>
            <select
              id="sch-cat"
              className="field-select"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setGroupId('all');
              }}
            >
              <option value="all">Tutte le categorie</option>
              {categories.filter((c) => c.is_active).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sch-grp" className="field-label">
              Girone / Fase
            </label>
            <select
              id="sch-grp"
              className="field-select"
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
            >
              <option value="all">Tutti i gironi e finali</option>
              {availableGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {categoryId === 'all' ? `${categoryMap.get(g.category_id)?.short_code} - ${g.name}` : g.name}
                </option>
              ))}
              <option value="knockout">Solo Fase Finale</option>
            </select>
          </div>

          <div>
            <label htmlFor="sch-status" className="field-label">
              Stato gara
            </label>
            <select
              id="sch-status"
              className="field-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Tutti gli stati</option>
              {(Object.keys(MATCH_STATUS_META) as MatchStatus[]).map((st) => (
                <option key={st} value={st}>
                  {MATCH_STATUS_META[st].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sch-search" className="field-label">
              Cerca squadra o campo
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="sch-search"
                type="search"
                className="field-input pl-9"
                placeholder="Es. Foligno, Campo 1..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        </Reveal>
      </search>

      {groupedByRound.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" aria-hidden="true" />}
          title="Nessuna gara trovata"
          description="Modifica i filtri selezionati oppure attendi la pubblicazione del calendario per questa categoria."
        />
      ) : (
        <div className="space-y-6">
          {groupedByRound.map(([heading, list], sectionIndex) => (
            <Reveal
              key={heading}
              as="section"
              delay={Math.min(sectionIndex * 60, 300)}
              className="card-lift overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs hover:border-pitch-300"
            >
              <h2 className="flex items-center gap-2.5 border-b border-slate-200 bg-pitch-50 px-5 py-3 font-display text-sm font-bold tracking-wide text-pitch-950 uppercase">
                <span
                  aria-hidden="true"
                  className="h-4 w-1 shrink-0 rounded-full bg-gradient-to-b from-petal-500 to-pitch-600"
                />
                {heading}
              </h2>
              <ul className="divide-y divide-slate-100">
                {list.map((m) => {
                  const homeTeam = m.home_team_id ? teamMap.get(m.home_team_id) : undefined;
                  const awayTeam = m.away_team_id ? teamMap.get(m.away_team_id) : undefined;
                  const homeName = (homeTeam?.name ?? m.home_label) ?? 'TBD';
                  const awayName = (awayTeam?.name ?? m.away_label) ?? 'TBD';
                  const pitch = m.pitch_id ? pitchMap.get(m.pitch_id) : undefined;
                  const pitchName = pitch?.name ?? null;
                  const pitchMapsUrl = getPitchMapsUrl(pitch, settings?.location);
                  const showScore = m.status === 'finished' || m.status === 'live';

                  return (
                    <li
                      key={m.id}
                      className="grid gap-3 px-5 py-4 transition-colors hover:bg-pitch-50/50 sm:grid-cols-[12rem_1fr_auto] sm:items-center"
                    >
                      <div className="text-xs text-slate-600">
                        <div className="font-semibold text-slate-900">{formatDateTime(m.kickoff_at)}</div>
                        {pitchName && (
                          <div className="mt-0.5">
                            {pitchMapsUrl ? (
                              <a
                                href={pitchMapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={`Apri ${pitchName} in Google Maps`}
                                className="inline-flex items-center gap-1 font-medium text-pitch-800 hover:underline"
                              >
                                <MapPin className="h-3.5 w-3.5 text-pitch-700" aria-hidden="true" />
                                {pitchName}
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5 text-pitch-700" aria-hidden="true" />
                                {pitchName}
                              </span>
                            )}
                          </div>
                        )}
                        {m.referee_name && (
                          <div className="mt-0.5 inline-flex items-center gap-1 text-slate-500">
                            <User className="h-3.5 w-3.5" aria-hidden="true" />
                            {m.referee_name}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-sm sm:text-base">
                        <span className="flex items-center justify-end gap-2 text-right font-semibold text-slate-900">
                          <span className="min-w-0">{homeName}</span>
                          <TeamLogo
                            url={homeTeam?.logo_url}
                            alt={`Logo ${homeName}`}
                            className="h-7 w-7 rounded-md border border-slate-200 bg-white p-0.5 sm:h-8 sm:w-8"
                          />
                        </span>
                        <div className="flex flex-col items-center">
                          {showScore ? (
                            <span
                              className={`min-w-18 rounded-xl px-3 py-1 text-center font-display text-lg font-extrabold tabular-nums ring-1 ${
                                m.status === 'live'
                                  ? 'bg-red-50 text-red-700 ring-red-200'
                                  : 'bg-pitch-50 text-pitch-900 ring-pitch-200'
                              }`}
                            >
                              {m.home_score ?? 0} - {m.away_score ?? 0}
                            </span>
                          ) : (
                            <span className="min-w-18 rounded-xl bg-slate-100 px-3 py-1 text-center text-xs font-bold text-slate-500">
                              VS
                            </span>
                          )}
                          {m.home_penalties !== null && m.away_penalties !== null && (
                            <span className="mt-0.5 text-[0.68rem] font-semibold text-slate-500">
                              d.c.r. {m.home_penalties}-{m.away_penalties}
                            </span>
                          )}
                        </div>
                        <span className="flex items-center justify-start gap-2 text-left font-semibold text-slate-900">
                          <TeamLogo
                            url={awayTeam?.logo_url}
                            alt={`Logo ${awayName}`}
                            className="h-7 w-7 rounded-md border border-slate-200 bg-white p-0.5 sm:h-8 sm:w-8"
                          />
                          <span className="min-w-0">{awayName}</span>
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <Badge className={MATCH_STATUS_META[m.status].className}>
                          {MATCH_STATUS_META[m.status].label}
                        </Badge>
                      </div>

                      {m.notes && (
                        <p className="text-xs text-slate-500 sm:col-span-3">{m.notes}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
