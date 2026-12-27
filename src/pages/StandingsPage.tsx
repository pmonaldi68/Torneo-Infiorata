import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Trophy, Users } from 'lucide-react';
import { useTournamentData } from '../context/TournamentDataContext';
import { EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/UI';
import { PitchLines } from '../components/PitchLines';
import { Reveal } from '../components/Reveal';
import { TeamLogo } from '../components/TeamLogo';
import { computeStandings } from '../lib/tournament';

export function StandingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    categories,
    groups,
    groupTeams,
    teams,
    matches,
    disciplineEvents,
    loading,
    error,
    refresh,
  } = useTournamentData();

  const activeCategories = useMemo(() => categories.filter((c) => c.is_active), [categories]);
  const [selectedCatId, setSelectedCatId] = useState<string>(searchParams.get('cat') ?? '');

  useEffect(() => {
    if (activeCategories.length === 0) return;
    // Fall back to the first active category when the URL points to a missing/disabled one.
    if (!activeCategories.some((c) => c.id === selectedCatId)) {
      setSelectedCatId(activeCategories[0].id);
    }
  }, [activeCategories, selectedCatId]);

  const selectedCategory =
    activeCategories.find((c) => c.id === selectedCatId) ?? activeCategories[0] ?? null;
  const effectiveCatId = selectedCategory?.id ?? '';

  const categoryGroups = useMemo(
    () => groups.filter((g) => g.category_id === effectiveCatId),
    [groups, effectiveCatId],
  );

  const categoryTeams = useMemo(
    () => teams.filter((t) => t.category_id === effectiveCatId),
    [teams, effectiveCatId],
  );

  if (loading && activeCategories.length === 0) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Classifiche live"
        title="Gironi e classifiche"
        description="Calcolo automatico dai risultati ufficiali. Criteri in caso di parità: punti, classifica avulsa tra le squadre appaiate (scontro diretto), differenza reti, gol fatti, fair play."
      />

      {error && <ErrorBanner message={error} onRetry={() => void refresh()} />}

      {/* Category tabs */}
      {activeCategories.length > 0 && (
        <div
          role="tablist"
          aria-label="Seleziona categoria"
          className="tab-scroller border-b border-slate-200"
        >
          {activeCategories.map((cat) => {
            const selected = cat.id === effectiveCatId;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setSelectedCatId(cat.id);
                  setSearchParams({ cat: cat.id });
                }}
                className="tab-btn"
              >
                {cat.name}{' '}
                <span className="ml-1 text-xs font-normal text-slate-500">({cat.format})</span>
              </button>
            );
          })}
        </div>
      )}

      {!selectedCategory ? (
        <EmptyState
          icon={<Trophy className="h-6 w-6" aria-hidden="true" />}
          title="Nessuna categoria attiva"
          description="Le categorie del torneo saranno disponibili non appena pubblicate dagli organizzatori."
        />
      ) : (
        <div className="space-y-6">
          <Reveal className="flex flex-wrap gap-2 text-xs font-semibold text-slate-600">
            <span className="rounded-lg bg-white px-3 py-1.5 ring-1 ring-slate-200">
              Vittoria: <strong className="text-pitch-900">{selectedCategory.win_points} pt</strong>
            </span>
            <span className="rounded-lg bg-white px-3 py-1.5 ring-1 ring-slate-200">
              Pareggio: <strong className="text-pitch-900">{selectedCategory.draw_points} pt</strong>
            </span>
            <span className="rounded-lg bg-white px-3 py-1.5 ring-1 ring-slate-200">
              Sconfitta: <strong className="text-pitch-900">{selectedCategory.loss_points} pt</strong>
            </span>
            <span className="rounded-lg bg-white px-3 py-1.5 ring-1 ring-slate-200">
              Durata gara: <strong className="text-pitch-900">{selectedCategory.match_duration_min} min</strong>
            </span>
          </Reveal>

          {categoryGroups.length === 0 ? (
            <div className="space-y-4">
              <EmptyState
                icon={<Users className="h-6 w-6" aria-hidden="true" />}
                title="Gironi non ancora sorteggiati"
                description={`Sono presenti ${categoryTeams.length} squadre confermate nella categoria ${selectedCategory.name}. I gironi e le classifiche appariranno qui appena pubblicati.`}
              />
              {categoryTeams.length > 0 && (
                <Reveal className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-8 -bottom-12 h-36 w-44 text-pitch-900/5"
                  >
                    <PitchLines className="h-full w-full" />
                  </div>
                  <div className="relative">
                    <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                      <span
                        aria-hidden="true"
                        className="h-4 w-1 rounded-full bg-gradient-to-b from-petal-500 to-pitch-600"
                      />
                      Squadre iscritte e confermate ({categoryTeams.length})
                    </h2>
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {categoryTeams.map((t, index) => (
                        <Reveal
                          key={t.id}
                          delay={Math.min(index * 50, 300)}
                          className="card-lift flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 hover:border-pitch-300"
                        >
                          <TeamLogo
                            url={t.logo_url}
                            alt={`Logo ${t.name}`}
                            className="h-10 w-10 rounded-lg border border-slate-200 bg-white p-1"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900">{t.name}</div>
                            <div className="text-xs text-slate-500">
                              {t.club_name}
                              {t.city ? ` · ${t.city}` : ''}
                            </div>
                          </div>
                        </Reveal>
                      ))}
                    </div>
                  </div>
                </Reveal>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {categoryGroups.map((group, groupIndex) => {
                const assignedIds = new Set(
                  groupTeams.filter((gt) => gt.group_id === group.id).map((gt) => gt.team_id),
                );
                const groupTeamList = teams.filter((t) => assignedIds.has(t.id));
                const groupMatches = matches.filter((m) => m.group_id === group.id);
                const rows = computeStandings(
                  groupTeamList,
                  groupMatches,
                  selectedCategory,
                  disciplineEvents.filter((e) => e.published),
                );
                const captionId = `standing-${group.id}`;

                return (
                  <Reveal
                    key={group.id}
                    as="section"
                    delay={Math.min(groupIndex * 70, 280)}
                    className="space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h2
                        id={captionId}
                        className="flex items-center gap-2 font-display text-lg font-bold text-slate-900"
                      >
                        <span
                          aria-hidden="true"
                          className="h-5 w-1 rounded-full bg-gradient-to-b from-petal-500 to-pitch-600"
                        />
                        {selectedCategory.name} — {group.name}
                      </h2>
                      <span className="shrink-0 text-xs font-medium text-slate-500">
                        {groupMatches.filter((m) => m.status === 'finished').length}/
                        {groupMatches.length} gare giocate
                      </span>
                    </div>

                    {rows.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
                        Nessuna squadra assegnata a questo girone.
                      </div>
                    ) : (
                      <div
                        tabIndex={0}
                        role="region"
                        aria-labelledby={captionId}
                        className="table-wrapper shadow-xs transition-shadow duration-300 hover:shadow-md"
                      >
                        <table className="data-table">
                          <caption className="visually-hidden">
                            Classifica {selectedCategory.name} {group.name}
                          </caption>
                          <thead>
                            <tr>
                              <th className="num w-12">#</th>
                              <th>Squadra</th>
                              <th className="num">Pti</th>
                              <th className="num">G</th>
                              <th className="num">V</th>
                              <th className="num">N</th>
                              <th className="num">P</th>
                              <th className="num">GF</th>
                              <th className="num">GS</th>
                              <th className="num">DR</th>
                              <th className="num" title="Fair Play (penalità: giallo=1, 2° giallo=2, rosso=3)">
                                FP
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((r, idx) => (
                              <tr key={r.team.id}>
                                <td className="num">
                                  <span
                                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                                      idx < 2
                                        ? 'bg-pitch-100 text-pitch-900'
                                        : 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {idx + 1}
                                  </span>
                                </td>
                                <th scope="row" className="sticky-col">
                                  <div className="flex items-center gap-2">
                                    <TeamLogo
                                      url={r.team.logo_url}
                                      alt={`Logo ${r.team.name}`}
                                      className="h-7 w-7 rounded-md border border-slate-200 bg-white p-0.5"
                                    />
                                    <span>{r.team.name}</span>
                                  </div>
                                  <div className="text-xs font-normal text-slate-500">
                                    {r.team.city ?? r.team.club_name}
                                  </div>
                                </th>
                                <td className="num font-display text-base font-extrabold text-pitch-900">
                                  {r.points}
                                </td>
                                <td className="num">{r.played}</td>
                                <td className="num text-emerald-700">{r.won}</td>
                                <td className="num text-slate-600">{r.drawn}</td>
                                <td className="num text-rose-700">{r.lost}</td>
                                <td className="num">{r.goalsFor}</td>
                                <td className="num">{r.goalsAgainst}</td>
                                <td className="num font-semibold">
                                  {r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}
                                </td>
                                <td className="num text-xs text-slate-600">
                                  {r.yellowCards > 0 || r.redCards > 0 ? (
                                    <span title={`Gialli: ${r.yellowCards}, Rossi: ${r.redCards}`}>
                                      -{r.fairPlayPenalty}
                                    </span>
                                  ) : (
                                    <span className="text-emerald-700">0</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Reveal>
                );
              })}

              <p className="text-xs text-slate-500">
                Legenda: <strong>Pti</strong> Punti · <strong>G</strong> Giocate · <strong>V</strong>{' '}
                Vinte · <strong>N</strong> Pareggiate · <strong>P</strong> Perse ·{' '}
                <strong>GF/GS</strong> Gol Fatti/Subiti · <strong>DR</strong> Differenza Reti ·{' '}
                <strong>FP</strong> Penalità Fair Play (minore è migliore).
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
