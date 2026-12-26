import { useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useTournamentData } from '../../context/TournamentDataContext';
import { supabase } from '../../lib/supabase';
import { Badge, ErrorBanner } from '../../components/UI';
import { ExportButtons } from '../../components/ExportButtons';
import { ModalDialog } from '../../components/ModalDialog';
import { buildDisciplineExport } from '../../lib/export';
import { CARD_META, formatDate, ROLE_TYPE_LABELS } from '../../lib/format';
import { computeDisciplineSummaries } from '../../lib/tournament';
import type { CardType, DisciplineEvent, DisciplineRole } from '../../types';

export function DisciplineTab({
  onChanged,
  notify,
}: {
  onChanged: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const { categories, teams, matches, disciplineEvents, categoryMap, teamMap } = useTournamentData();
  const [catFilter, setCatFilter] = useState('all');
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    category_id: categories[0]?.id ?? '',
    match_id: '',
    team_id: '',
    player_name: '',
    shirt_number: '',
    role_type: 'player' as DisciplineRole,
    card_type: 'yellow' as CardType,
    minute: '',
    reason: '',
    suspension_matches: 0,
    published: true,
    event_date: new Date().toISOString().slice(0, 10),
  });

  const scopedEvents = useMemo(
    () => disciplineEvents.filter((e) => catFilter === 'all' || e.category_id === catFilter),
    [disciplineEvents, catFilter],
  );

  const summaries = useMemo(
    () => computeDisciplineSummaries(scopedEvents, categories),
    [scopedEvents, categories],
  );

  const catTeams = teams.filter((t) => t.category_id === form.category_id);
  const catMatches = matches.filter((m) => m.category_id === form.category_id);

  // Detect if player would hit yellow-card suspension threshold
  const yellowWarningHint = useMemo(() => {
    if (form.card_type !== 'yellow' || !form.team_id || !form.player_name.trim()) return null;
    const cat = categoryMap.get(form.category_id);
    if (!cat) return null;
    const norm = form.player_name.trim().toLowerCase();
    const prevYellows = disciplineEvents.filter(
      (e) =>
        e.category_id === form.category_id &&
        e.team_id === form.team_id &&
        e.card_type === 'yellow' &&
        e.player_name.trim().toLowerCase() === norm,
    ).length;
    const nextTotal = prevYellows + 1;
    if (nextTotal > 0 && nextTotal % cat.yellow_cards_suspension === 0) {
      return `Attenzione: questa è la ${nextTotal}ª ammonizione! Scatta la squalifica automatica (soglia: ${cat.yellow_cards_suspension}).`;
    }
    return null;
  }, [form, disciplineEvents, categoryMap]);

  function openNew() {
    const defaultCat = catFilter !== 'all' ? catFilter : categories[0]?.id ?? '';
    setForm({
      category_id: defaultCat,
      match_id: '',
      team_id: teams.find((t) => t.category_id === defaultCat)?.id ?? '',
      player_name: '',
      shirt_number: '',
      role_type: 'player',
      card_type: 'yellow',
      minute: '',
      reason: '',
      suspension_matches: 0,
      published: true,
      event_date: new Date().toISOString().slice(0, 10),
    });
    setModalOpen(true);
  }

  async function saveEvent(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      category_id: form.category_id,
      match_id: form.match_id || null,
      team_id: form.team_id,
      player_name: form.player_name.trim(),
      shirt_number: form.shirt_number === '' ? null : Number(form.shirt_number),
      role_type: form.role_type,
      card_type: form.card_type,
      minute: form.minute === '' ? null : Number(form.minute),
      reason: form.reason.trim() || null,
      suspension_matches: Number(form.suspension_matches),
      suspension_served: 0,
      published: form.published,
      event_date: form.event_date,
    };
    const { error: insErr } = await supabase.from('discipline_events').insert(payload);
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setModalOpen(false);
    await onChanged();
    notify('Provvedimento disciplinare registrato.');
  }

  async function markServed(ev: DisciplineEvent) {
    if (ev.suspension_served >= ev.suspension_matches) return;
    setError(null);
    const { error: updErr } = await supabase
      .from('discipline_events')
      .update({ suspension_served: ev.suspension_served + 1 })
      .eq('id', ev.id);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    await onChanged();
    notify('Giornata di squalifica segnata come scontata.');
  }

  async function togglePublished(ev: DisciplineEvent) {
    setError(null);
    const { error: updErr } = await supabase
      .from('discipline_events')
      .update({ published: !ev.published })
      .eq('id', ev.id);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    await onChanged();
    notify(ev.published ? 'Evento nascosto dal sito pubblico.' : 'Evento pubblicato online.');
  }

  async function deleteEvent(id: string) {
    if (!window.confirm('Eliminare questo provvedimento disciplinare?')) return;
    setError(null);
    const { error: delErr } = await supabase.from('discipline_events').delete().eq('id', id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await onChanged();
    notify('Provvedimento eliminato.');
  }

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} />}

      <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="min-w-60">
          <label htmlFor="adm-d-cat" className="field-label">Categoria</label>
          <select id="adm-d-cat" className="field-select" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="all">Tutte le categorie</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <ExportButtons
            compact
            getData={() => buildDisciplineExport(scopedEvents, categoryMap, teamMap)}
            notify={notify}
          />
          <button
            type="button"
            onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
            Nuovo provvedimento
          </button>
        </div>
      </div>

      {/* Live alert summary */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
          <h3 className="text-sm font-bold text-rose-900">
            Squalificati in corso ({summaries.filter((s) => s.isSuspended).length})
          </h3>
          <ul className="mt-2 space-y-1 text-xs text-rose-950">
            {summaries.filter((s) => s.isSuspended).length === 0 ? (
              <li>Nessuna squalifica attiva.</li>
            ) : (
              summaries.filter((s) => s.isSuspended).map((s) => (
                <li key={s.key}>
                  <strong>{s.playerName}</strong> ({teamMap.get(s.teamId)?.name}) — {s.remainingSuspension} giorn. residua/e
                </li>
              ))
            )}
          </ul>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <h3 className="text-sm font-bold text-amber-900">
            Diffidati ({summaries.filter((s) => s.isDiffidato).length})
          </h3>
          <ul className="mt-2 space-y-1 text-xs text-amber-950">
            {summaries.filter((s) => s.isDiffidato).length === 0 ? (
              <li>Nessun diffidato.</li>
            ) : (
              summaries.filter((s) => s.isDiffidato).map((d) => (
                <li key={d.key}>
                  <strong>{d.playerName}</strong> ({teamMap.get(d.teamId)?.name}) — {d.yellows} gialli
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      {/* Events table */}
      <div className="table-wrapper shadow-xs">
        <table className="data-table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Cartellino</th>
              <th>Atleta / Tecnico</th>
              <th>Squadra</th>
              <th>Squalifica</th>
              <th>Visibilità</th>
              <th>Azioni</th>
            </tr>
          </thead>
          <tbody>
            {scopedEvents.map((ev) => {
              const meta = CARD_META[ev.card_type];
              const remaining = ev.suspension_matches - ev.suspension_served;
              return (
                <tr key={ev.id}>
                  <td className="text-xs text-slate-600">{formatDate(ev.event_date)}</td>
                  <td>
                    <Badge className={meta.className}>
                      <span className={`inline-block h-3 w-2 rounded-[2px] border ${meta.swatch}`} aria-hidden="true" />
                      {meta.short}
                    </Badge>
                  </td>
                  <th scope="row" className="sticky-col">
                    {ev.player_name} {ev.shirt_number !== null ? `#${ev.shirt_number}` : ''}
                    <div className="text-xs font-normal text-slate-500">
                      {ROLE_TYPE_LABELS[ev.role_type]}
                      {ev.minute !== null ? ` · ${ev.minute}'` : ''}
                    </div>
                  </th>
                  <td className="text-xs">
                    <div className="font-semibold text-slate-800">{teamMap.get(ev.team_id)?.name}</div>
                    <div className="text-slate-500">{categoryMap.get(ev.category_id)?.short_code}</div>
                  </td>
                  <td className="text-xs">
                    {ev.suspension_matches > 0 ? (
                      <div className="flex items-center gap-2">
                        <span className={remaining > 0 ? 'font-bold text-rose-700' : 'font-semibold text-emerald-700'}>
                          {ev.suspension_served}/{ev.suspension_matches} scont.
                        </span>
                        {remaining > 0 && (
                          <button
                            type="button"
                            onClick={() => void markServed(ev)}
                            className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800 hover:bg-emerald-200 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            +1
                          </button>
                        )}
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => void togglePublished(ev)}
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold cursor-pointer ${
                        ev.published ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {ev.published ? 'Pubblicato' : 'Bozza'}
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      aria-label={`Elimina provvedimento ${ev.player_name}`}
                      onClick={() => void deleteEvent(ev.id)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add event modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registra provvedimento disciplinare"
      >
        <form onSubmit={saveEvent} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="de-cat" className="field-label">Categoria *</label>
              <select
                id="de-cat"
                required
                className="field-select"
                value={form.category_id}
                onChange={(e) => {
                  const cid = e.target.value;
                  setForm({
                    ...form,
                    category_id: cid,
                    team_id: teams.find((t) => t.category_id === cid)?.id ?? '',
                    match_id: '',
                  });
                }}
              >
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="de-team" className="field-label">Squadra *</label>
              <select id="de-team" required className="field-select" value={form.team_id} onChange={(e) => setForm({ ...form, team_id: e.target.value })}>
                <option value="">Seleziona squadra...</option>
                {catTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="de-player" className="field-label">Nome / Iniziale atleta o tecnico *</label>
              <input id="de-player" required className="field-input" placeholder="Es. L. Moretti" value={form.player_name} onChange={(e) => setForm({ ...form, player_name: e.target.value })} />
            </div>
            <div>
              <label htmlFor="de-shirt" className="field-label">N° maglia</label>
              <input id="de-shirt" type="number" min={0} max={99} className="field-input" value={form.shirt_number} onChange={(e) => setForm({ ...form, shirt_number: e.target.value })} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="de-role" className="field-label">Ruolo</label>
              <select id="de-role" className="field-select" value={form.role_type} onChange={(e) => setForm({ ...form, role_type: e.target.value as DisciplineRole })}>
                <option value="player">Calciatore</option>
                <option value="coach">Allenatore</option>
                <option value="staff">Dirigente / Staff</option>
              </select>
            </div>
            <div>
              <label htmlFor="de-card" className="field-label">Provvedimento *</label>
              <select
                id="de-card"
                className="field-select"
                value={form.card_type}
                onChange={(e) => {
                  const next = e.target.value as CardType;
                  setForm({
                    ...form,
                    card_type: next,
                    suspension_matches: next === 'red' || next === 'double_yellow' ? 1 : form.suspension_matches,
                  });
                }}
              >
                <option value="yellow">Ammonizione (Giallo)</option>
                <option value="double_yellow">Doppia ammonizione (Rosso)</option>
                <option value="red">Espulsione diretta (Rosso)</option>
                <option value="warning">Richiamo / Diffida</option>
              </select>
            </div>
            <div>
              <label htmlFor="de-susp" className="field-label">Giorn. squalifica</label>
              <input id="de-susp" type="number" min={0} className="field-input" value={form.suspension_matches} onChange={(e) => setForm({ ...form, suspension_matches: Number(e.target.value) })} />
            </div>
          </div>

          {yellowWarningHint && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
              {yellowWarningHint}{' '}
              <button
                type="button"
                onClick={() => setForm({ ...form, suspension_matches: 1 })}
                className="ml-2 underline cursor-pointer"
              >
                Imposta 1 giornata di squalifica
              </button>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="de-match" className="field-label">Gara collegata (opzionale)</label>
              <select id="de-match" className="field-select" value={form.match_id} onChange={(e) => setForm({ ...form, match_id: e.target.value })}>
                <option value="">Nessuna gara specifica</option>
                {catMatches.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.round_name}: {(m.home_team_id ? teamMap.get(m.home_team_id)?.name : m.home_label) ?? 'TBD'} vs {(m.away_team_id ? teamMap.get(m.away_team_id)?.name : m.away_label) ?? 'TBD'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="de-min" className="field-label">Minuto</label>
              <input id="de-min" type="number" min={0} max={150} className="field-input" value={form.minute} onChange={(e) => setForm({ ...form, minute: e.target.value })} />
            </div>
          </div>

          <div>
            <label htmlFor="de-reason" className="field-label">Motivazione / Note referto</label>
            <textarea id="de-reason" className="field-textarea" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Es. fallo tattico, proteste, condotta antisportiva..." />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800">
              <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} className="h-4 w-4 accent-pitch-800" />
              Pubblica subito nell&apos;albo disciplina
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer">Annulla</button>
              <button type="submit" className="rounded-xl bg-pitch-900 px-5 py-2 text-sm font-bold text-white hover:bg-pitch-800 cursor-pointer">Salva</button>
            </div>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
