import { useMemo, useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useTournamentData } from '../context/TournamentDataContext';
import { Badge, EmptyState, ErrorBanner, LoadingState, PageHeader } from '../components/UI';
import { PitchLines } from '../components/PitchLines';
import { Reveal } from '../components/Reveal';
import { CARD_META, formatDate, ROLE_TYPE_LABELS } from '../lib/format';
import { computeDisciplineSummaries } from '../lib/tournament';

export function DisciplinePage() {
  const {
    categories,
    disciplineEvents,
    loading,
    error,
    refresh,
    categoryMap,
    teamMap,
  } = useTournamentData();

  const [categoryId, setCategoryId] = useState('all');
  const [cardFilter, setCardFilter] = useState('all');

  const publishedEvents = useMemo(
    () =>
      disciplineEvents.filter(
        (e) =>
          e.published &&
          (categoryId === 'all' || e.category_id === categoryId) &&
          (cardFilter === 'all' || e.card_type === cardFilter),
      ),
    [disciplineEvents, categoryId, cardFilter],
  );

  const summaries = useMemo(() => {
    const scoped = disciplineEvents.filter(
      (e) => e.published && (categoryId === 'all' || e.category_id === categoryId),
    );
    return computeDisciplineSummaries(scoped, categories);
  }, [disciplineEvents, categories, categoryId]);

  const suspended = summaries.filter((s) => s.isSuspended);
  const diffidati = summaries.filter((s) => s.isDiffidato);

  if (loading && disciplineEvents.length === 0) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Fair play e giudice sportivo"
        title="Disciplina: squalifiche e cartellini"
        description="Elenco pubblico dei provvedimenti disciplinari ufficiali: squalificati in corso, diffidati e storico ammonizioni/espulsioni."
      />

      {error && <ErrorBanner message={error} onRetry={() => void refresh()} />}

      <Reveal className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2">
        <div>
          <label htmlFor="disc-cat" className="field-label">
            Categoria
          </label>
          <select
            id="disc-cat"
            className="field-select"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="all">Tutte le categorie</option>
            {categories.filter((c) => c.is_active).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}{' '}
                {c.yellow_cards_suspension > 0
                  ? `(squalifica ogni ${c.yellow_cards_suspension} gialli)`
                  : '(nessuna squalifica automatica)'}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="disc-card" className="field-label">
            Tipo provvedimento (storico)
          </label>
          <select
            id="disc-card"
            className="field-select"
            value={cardFilter}
            onChange={(e) => setCardFilter(e.target.value)}
          >
            <option value="all">Tutti i provvedimenti</option>
            <option value="yellow">Ammonizioni</option>
            <option value="double_yellow">Doppie ammonizioni</option>
            <option value="red">Espulsioni dirette</option>
            <option value="warning">Richiami / Diffide</option>
          </select>
        </div>
      </Reveal>

      {/* Suspended & Diffidati summary */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Reveal
          as="section"
          className="card-lift relative overflow-hidden rounded-2xl border border-rose-200 bg-white p-5 shadow-xs"
        >
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-rose-900">
            <span className="inline-block h-4 w-3 rounded-[2px] border border-red-800 bg-red-600" aria-hidden="true" />
            Squalificati in corso ({suspended.length})
          </h2>
          {suspended.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-emerald-700">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Nessuna squalifica attiva al momento.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-rose-100">
              {suspended.map((s) => (
                <li key={s.key} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {s.playerName}
                      {s.shirtNumber !== null ? ` (#${s.shirtNumber})` : ''}
                    </div>
                    <div className="text-xs text-slate-600">
                      {teamMap.get(s.teamId)?.name ?? '—'} ·{' '}
                      {categoryMap.get(s.categoryId)?.short_code} · {ROLE_TYPE_LABELS[s.roleType]}
                    </div>
                  </div>
                  <Badge className="border-rose-300 bg-rose-100 text-rose-900">
                    {s.remainingSuspension} giorn. da scontare
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Reveal>

        <Reveal
          as="section"
          delay={80}
          className="card-lift relative overflow-hidden rounded-2xl border border-petal-300 bg-white p-5 shadow-xs"
        >
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-pitch-950">
            <span className="inline-block h-4 w-3 rounded-[2px] border border-petal-700 bg-petal-500" aria-hidden="true" />
            Diffidati ({diffidati.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Alla prossima ammonizione scatta la squalifica automatica.
          </p>
          {diffidati.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Nessun atleta/tecnico in diffida.</p>
          ) : (
            <ul className="mt-3 divide-y divide-petal-200">
              {diffidati.map((d) => (
                <li key={d.key} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {d.playerName}
                      {d.shirtNumber !== null ? ` (#${d.shirtNumber})` : ''}
                    </div>
                    <div className="text-xs text-slate-600">
                      {teamMap.get(d.teamId)?.name ?? '—'} ·{' '}
                      {categoryMap.get(d.categoryId)?.short_code}
                    </div>
                  </div>
                  <Badge className="border-petal-300 bg-petal-100 text-pitch-900">
                    {d.yellows} gialli
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Reveal>
      </div>

      {/* Full history */}
      <Reveal as="section" delay={120} className="relative space-y-2">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-6 -right-4 h-28 w-36 text-pitch-900/5"
        >
          <PitchLines className="h-full w-full" />
        </div>
        <h2
          id="disc-history-heading"
          className="relative flex items-center gap-2 font-display text-lg font-bold text-slate-900"
        >
          <span
            aria-hidden="true"
            className="h-5 w-1 rounded-full bg-gradient-to-b from-petal-500 to-pitch-600"
          />
          Storico provvedimenti ({publishedEvents.length})
        </h2>
        {publishedEvents.length === 0 ? (
          <EmptyState
            icon={<ShieldAlert className="h-6 w-6" aria-hidden="true" />}
            title="Nessun provvedimento registrato"
            description="Non risultano ammonizioni o espulsioni pubblicate per i filtri selezionati."
          />
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="disc-history-heading"
            className="table-wrapper relative shadow-xs transition-shadow duration-300 hover:shadow-md"
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Provvedimento</th>
                  <th>Atleta / Tecnico</th>
                  <th>Squadra</th>
                  <th>Categoria</th>
                  <th>Motivazione</th>
                  <th className="num">Squalifica</th>
                </tr>
              </thead>
              <tbody>
                {publishedEvents.map((ev) => {
                  const meta = CARD_META[ev.card_type];
                  return (
                    <tr key={ev.id}>
                      <td className="whitespace-nowrap text-xs text-slate-600">
                        {formatDate(ev.event_date)}
                      </td>
                      <td>
                        <Badge className={meta.className}>
                          <span
                            aria-hidden="true"
                            className={`inline-block h-3.5 w-2.5 rounded-[2px] border ${meta.swatch}`}
                          />
                          {meta.short}
                        </Badge>
                      </td>
                      <th scope="row" className="sticky-col">
                        {ev.player_name}
                        {ev.shirt_number !== null && (
                          <span className="ml-1 text-xs font-normal text-slate-500">
                            #{ev.shirt_number}
                          </span>
                        )}
                        <div className="text-xs font-normal text-slate-500">
                          {ROLE_TYPE_LABELS[ev.role_type]}
                          {ev.minute !== null ? ` · ${ev.minute}'` : ''}
                        </div>
                      </th>
                      <td className="text-slate-800">{teamMap.get(ev.team_id)?.name ?? '—'}</td>
                      <td className="text-xs font-semibold text-pitch-800">
                        {categoryMap.get(ev.category_id)?.short_code ?? '—'}
                      </td>
                      <td className="max-w-xs text-xs text-slate-600">{ev.reason ?? '—'}</td>
                      <td className="num text-xs font-semibold">
                        {ev.suspension_matches > 0 ? (
                          <span className={ev.suspension_served >= ev.suspension_matches ? 'text-emerald-700' : 'text-rose-700'}>
                            {ev.suspension_matches} g. ({ev.suspension_served} sc.)
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Reveal>
    </div>
  );
}
