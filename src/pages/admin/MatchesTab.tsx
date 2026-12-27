import { useMemo, useState, type FormEvent } from 'react';
import { Check, ExternalLink, MapPin, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useTournamentData } from '../../context/TournamentDataContext';
import { supabase } from '../../lib/supabase';
import { Badge, ErrorBanner } from '../../components/UI';
import { ExportButtons } from '../../components/ExportButtons';
import { ModalDialog } from '../../components/ModalDialog';
import { buildMatchesExport } from '../../lib/export';
import { formatDateTime, MATCH_STATUS_META, toLocalDatetimeInput, toUpper } from '../../lib/format';
import { getPitchMapsUrl } from '../../lib/maps';
import { generateRoundRobin } from '../../lib/tournament';
import type { Match, MatchStatus } from '../../types';

export function MatchesTab({
  onChanged,
  notify,
}: {
  onChanged: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const { settings, categories, groups, groupTeams, teams, pitches, matches, categoryMap, teamMap, groupMap, pitchMap } =
    useTournamentData();

  const [catFilter, setCatFilter] = useState('all');
  const [groupFilter, setGroupFilter] = useState('all');
  const [error, setError] = useState<string | null>(null);

  // Quick score inline map
  const [draftScores, setDraftScores] = useState<Record<string, { home: string; away: string; status: MatchStatus }>>({});

  // Match modal
  const [matchModal, setMatchModal] = useState(false);
  const [editing, setEditing] = useState<Match | null>(null);
  const [form, setForm] = useState({
    category_id: '',
    group_id: '',
    round_name: 'GIORNATA 1',
    round_number: 1,
    home_team_id: '',
    away_team_id: '',
    home_label: '',
    away_label: '',
    pitch_id: '',
    kickoff_at: '',
    home_score: '',
    away_score: '',
    home_penalties: '',
    away_penalties: '',
    status: 'scheduled' as MatchStatus,
    referee_name: '',
    notes: '',
  });

  // Round-robin generator modal
  const [genModal, setGenModal] = useState(false);
  const [genGroupId, setGenGroupId] = useState('');
  const [genStart, setGenStart] = useState('2026-06-06T09:00');
  const [genInterval, setGenInterval] = useState(60);
  const [genPitchId, setGenPitchId] = useState('');

  const filteredMatches = useMemo(
    () =>
      matches.filter(
        (m) =>
          (catFilter === 'all' || m.category_id === catFilter) &&
          (groupFilter === 'all' ||
            (groupFilter === 'knockout' ? m.group_id === null : m.group_id === groupFilter)),
      ),
    [matches, catFilter, groupFilter],
  );

  const visibleGroups = useMemo(
    () => (catFilter === 'all' ? groups : groups.filter((g) => g.category_id === catFilter)),
    [groups, catFilter],
  );

  function openNewMatch() {
    setEditing(null);
    const defaultCat = catFilter !== 'all' ? catFilter : categories[0]?.id ?? '';
    setForm({
      category_id: defaultCat,
      group_id: '',
      round_name: 'GIORNATA 1',
      round_number: 1,
      home_team_id: '',
      away_team_id: '',
      home_label: '',
      away_label: '',
      pitch_id: pitches[0]?.id ?? '',
      kickoff_at: '',
      home_score: '',
      away_score: '',
      home_penalties: '',
      away_penalties: '',
      status: 'scheduled',
      referee_name: '',
      notes: '',
    });
    setMatchModal(true);
  }

  function openEditMatch(m: Match) {
    setEditing(m);
    setForm({
      category_id: m.category_id,
      group_id: m.group_id ?? '',
      round_name: toUpper(m.round_name),
      round_number: m.round_number,
      home_team_id: m.home_team_id ?? '',
      away_team_id: m.away_team_id ?? '',
      home_label: toUpper(m.home_label ?? ''),
      away_label: toUpper(m.away_label ?? ''),
      pitch_id: m.pitch_id ?? '',
      kickoff_at: toLocalDatetimeInput(m.kickoff_at),
      home_score: m.home_score !== null ? String(m.home_score) : '',
      away_score: m.away_score !== null ? String(m.away_score) : '',
      home_penalties: m.home_penalties !== null ? String(m.home_penalties) : '',
      away_penalties: m.away_penalties !== null ? String(m.away_penalties) : '',
      status: m.status,
      referee_name: toUpper(m.referee_name ?? ''),
      notes: toUpper(m.notes ?? ''),
    });
    setMatchModal(true);
  }

  async function saveMatch(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      category_id: form.category_id,
      group_id: form.group_id || null,
      round_name: toUpper(form.round_name.trim()),
      round_number: Number(form.round_number),
      home_team_id: form.home_team_id || null,
      away_team_id: form.away_team_id || null,
      home_label: toUpper(form.home_label.trim()) || null,
      away_label: toUpper(form.away_label.trim()) || null,
      pitch_id: form.pitch_id || null,
      kickoff_at: form.kickoff_at ? new Date(form.kickoff_at).toISOString() : null,
      home_score: form.home_score === '' ? null : Number(form.home_score),
      away_score: form.away_score === '' ? null : Number(form.away_score),
      home_penalties: form.home_penalties === '' ? null : Number(form.home_penalties),
      away_penalties: form.away_penalties === '' ? null : Number(form.away_penalties),
      status: form.status,
      referee_name: toUpper(form.referee_name.trim()) || null,
      notes: toUpper(form.notes.trim()) || null,
    };

    const res = editing
      ? await supabase.from('matches').update(payload).eq('id', editing.id)
      : await supabase.from('matches').insert(payload);

    if (res.error) {
      setError(res.error.message);
      return;
    }
    setMatchModal(false);
    await onChanged();
    notify(editing ? 'Gara aggiornata.' : 'Gara creata.');
  }

  async function saveQuickScore(m: Match) {
    const draft = draftScores[m.id];
    if (!draft) return;
    setError(null);
    const { error: updErr } = await supabase
      .from('matches')
      .update({
        home_score: draft.home === '' ? null : Number(draft.home),
        away_score: draft.away === '' ? null : Number(draft.away),
        status: draft.status,
      })
      .eq('id', m.id);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    setDraftScores((prev) => {
      const next = { ...prev };
      delete next[m.id];
      return next;
    });
    await onChanged();
    notify('Risultato salvato e classifica aggiornata!');
  }

  async function deleteMatch(m: Match) {
    if (!window.confirm('Eliminare questa gara dal calendario?')) return;
    setError(null);
    const { error: delErr } = await supabase.from('matches').delete().eq('id', m.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await onChanged();
    notify('Gara eliminata.');
  }

  async function runGenerator(e: FormEvent) {
    e.preventDefault();
    const grp = groupMap.get(genGroupId);
    if (!grp) return;
    const assignedIds = groupTeams
      .filter((gt) => gt.group_id === grp.id)
      .map((gt) => gt.team_id);

    if (assignedIds.length < 2) {
      setError('Il girone deve avere almeno 2 squadre assegnate.');
      return;
    }

    const oldGroupMatches = matches.filter((m) => m.group_id === grp.id);
    if (oldGroupMatches.length > 0) {
      const confirmed = window.confirm(
        `Il girone "${grp.name}" ha già ${oldGroupMatches.length} gare: verranno eliminate e rigenerate (inclusi eventuali risultati inseriti). Continuare?`,
      );
      if (!confirmed) return;
    }

    setError(null);
    const cat = categoryMap.get(grp.category_id);
    const pairs = generateRoundRobin(assignedIds);
    const startMs = new Date(genStart).getTime();
    const hasStart = !Number.isNaN(startMs);
    const stepMs = Math.max(15, Number(genInterval) || 60) * 60_000;
    const durationMs = Math.max(10, cat?.match_duration_min ?? 40) * 60_000;
    // Each slot must be long enough to contain a whole match plus a short buffer.
    const slotMs = Math.max(stepMs, durationMs + 5 * 60_000);

    // A specific pitch is respected; otherwise matches are distributed across all pitches.
    const pitchIds: Array<string | null> = genPitchId
      ? [genPitchId]
      : pitches.length > 0
        ? pitches.map((p) => p.id)
        : [null];

    // Only matches outside the group being regenerated can conflict.
    const occupied = matches
      .filter((m) => m.id && m.group_id !== grp.id && m.kickoff_at)
      .map((m) => ({
        start: new Date(m.kickoff_at as string).getTime(),
        end: new Date(m.kickoff_at as string).getTime() + durationMs,
        pitch_id: m.pitch_id,
        home_team_id: m.home_team_id,
        away_team_id: m.away_team_id,
      }))
      .filter((m) => Number.isFinite(m.start));

    const roundNumbers = Array.from(new Set(pairs.map((p) => p.roundNumber))).sort((a, b) => a - b);
    const rows: Array<Record<string, unknown>> = [];
    let cursor = hasStart ? startMs : null;

    for (const roundNumber of roundNumbers) {
      const roundPairs = pairs.filter((p) => p.roundNumber === roundNumber);
      // Teams in the same round never meet twice: schedule the round in waves across pitches.
      for (let i = 0; i < roundPairs.length; i += pitchIds.length) {
        const wave = roundPairs.slice(i, i + pitchIds.length);
        if (cursor === null) {
          wave.forEach((p, j) => {
            rows.push({
              category_id: grp.category_id,
              group_id: grp.id,
              round_name: `GIORNATA ${roundNumber}`,
              round_number: roundNumber,
              home_team_id: p.homeTeamId,
              away_team_id: p.awayTeamId,
              pitch_id: pitchIds[j],
              kickoff_at: null,
              status: 'scheduled' as MatchStatus,
            });
          });
          continue;
        }

        // Find the first free slot (no pitch overlap, no team already playing).
        let guard = 0;
        let conflict = true;
        while (conflict && guard++ < 2000) {
          conflict = false;
          const slotEnd = cursor + durationMs;
          for (let j = 0; j < wave.length && !conflict; j++) {
            const p = wave[j];
            const pitchId = pitchIds[j];
            for (const o of occupied) {
              if (!(cursor < o.end && o.start < slotEnd)) continue;
              const samePitch = pitchId !== null && o.pitch_id === pitchId;
              const sameTeam =
                o.home_team_id === p.homeTeamId ||
                o.home_team_id === p.awayTeamId ||
                o.away_team_id === p.homeTeamId ||
                o.away_team_id === p.awayTeamId;
              if (samePitch || sameTeam) {
                conflict = true;
                break;
              }
            }
          }
          if (conflict) cursor += stepMs;
        }

        wave.forEach((p, j) => {
          rows.push({
            category_id: grp.category_id,
            group_id: grp.id,
            round_name: `GIORNATA ${roundNumber}`,
            round_number: roundNumber,
            home_team_id: p.homeTeamId,
            away_team_id: p.awayTeamId,
            pitch_id: pitchIds[j],
            kickoff_at: new Date(cursor as number).toISOString(),
            status: 'scheduled' as MatchStatus,
          });
        });
        cursor += slotMs;
      }
    }

    // Insert the new calendar first, then remove the old one; if the delete fails,
    // roll back the inserted rows so no duplicate calendar is left behind.
    const { data: inserted, error: insErr } = await supabase.from('matches').insert(rows).select('id');
    if (insErr) {
      setError(insErr.message);
      return;
    }
    if (oldGroupMatches.length > 0) {
      const { error: delErr } = await supabase
        .from('matches')
        .delete()
        .in(
          'id',
          oldGroupMatches.map((m) => m.id),
        );
      if (delErr) {
        const insertedIds = (inserted ?? []).map((r) => r.id as string);
        if (insertedIds.length > 0) {
          await supabase.from('matches').delete().in('id', insertedIds);
        }
        setError(delErr.message);
        return;
      }
    }
    setGenModal(false);
    await onChanged();
    notify(`Generate ${rows.length} gare per ${grp.name}!`);
  }

  const formCatTeams = teams.filter((t) => t.category_id === form.category_id);
  const formCatGroups = groups.filter((g) => g.category_id === form.category_id);

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} />}

      <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap gap-3">
          <div className="min-w-48">
            <label htmlFor="mt-cat" className="field-label">Categoria</label>
            <select id="mt-cat" className="field-select" value={catFilter} onChange={(e) => { setCatFilter(e.target.value); setGroupFilter('all'); }}>
              <option value="all">Tutte le categorie</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="min-w-48">
            <label htmlFor="mt-grp" className="field-label">Girone / Fase</label>
            <select id="mt-grp" className="field-select" value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)}>
              <option value="all">Tutti</option>
              {visibleGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {catFilter === 'all' ? `${categoryMap.get(g.category_id)?.short_code} - ${g.name}` : g.name}
                </option>
              ))}
              <option value="knockout">Solo Fase Finale</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <ExportButtons
            compact
            getData={() => buildMatchesExport(filteredMatches, categoryMap, groupMap, teamMap, pitchMap)}
            notify={notify}
          />
          <button
            type="button"
            onClick={() => {
              setGenGroupId(groups[0]?.id ?? '');
              setGenPitchId(pitches[0]?.id ?? '');
              setGenModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-petal-100 px-4 py-2.5 text-xs font-bold text-pitch-950 ring-1 ring-petal-300 hover:bg-petal-200 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Genera calendario girone
          </button>
          <button
            type="button"
            onClick={openNewMatch}
            className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nuova gara
          </button>
        </div>
      </div>

      {/* Matches list with inline quick score */}
      <div className="space-y-3">
        {filteredMatches.map((m) => {
          const home = (m.home_team_id ? teamMap.get(m.home_team_id)?.name : m.home_label) ?? 'TBD';
          const away = (m.away_team_id ? teamMap.get(m.away_team_id)?.name : m.away_label) ?? 'TBD';
          const pitch = m.pitch_id ? pitchMap.get(m.pitch_id) : undefined;
          const pitchMapsUrl = getPitchMapsUrl(pitch, settings?.location);
          const draft = draftScores[m.id] ?? {
            home: m.home_score !== null ? String(m.home_score) : '',
            away: m.away_score !== null ? String(m.away_score) : '',
            status: m.status,
          };
          const dirty = Boolean(draftScores[m.id]);

          return (
            <div key={m.id} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-bold text-pitch-800">{categoryMap.get(m.category_id)?.short_code}</span>
                  <span>· {m.group_id ? groupMap.get(m.group_id)?.name : 'Fase Finale'}</span>
                  <span>· {m.round_name}</span>
                  <span>· {formatDateTime(m.kickoff_at)}</span>
                  {pitch && (pitchMapsUrl ? (
                    <a
                      href={pitchMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 font-semibold text-pitch-800 hover:underline"
                      title={`Apri ${pitch.name} in Google Maps`}
                    >
                      · <MapPin className="h-3 w-3" aria-hidden="true" />
                      {pitch.name}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ) : (
                    <span>· {pitch.name}</span>
                  ))}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                  <span>{home}</span>
                  <span className="text-slate-400">vs</span>
                  <span>{away}</span>
                  <Badge className={MATCH_STATUS_META[m.status].className}>
                    {MATCH_STATUS_META[m.status].label}
                  </Badge>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={0}
                  aria-label={`Gol ${home}`}
                  className="h-9 w-14 rounded-lg border border-slate-300 text-center text-sm font-bold tabular-nums"
                  value={draft.home}
                  onChange={(e) => {
                    const home = e.target.value;
                    setDraftScores((prev) => ({
                      ...prev,
                      // Only auto-complete when both scores are present; typing the first goal must not finish the match.
                      [m.id]: {
                        ...draft,
                        home,
                        status:
                          draft.status === 'scheduled' && home !== '' && draft.away !== ''
                            ? 'finished'
                            : draft.status,
                      },
                    }));
                  }}
                />
                <span className="font-bold text-slate-400">-</span>
                <input
                  type="number"
                  min={0}
                  aria-label={`Gol ${away}`}
                  className="h-9 w-14 rounded-lg border border-slate-300 text-center text-sm font-bold tabular-nums"
                  value={draft.away}
                  onChange={(e) => {
                    const away = e.target.value;
                    setDraftScores((prev) => ({
                      ...prev,
                      [m.id]: {
                        ...draft,
                        away,
                        status:
                          draft.status === 'scheduled' && draft.home !== '' && away !== ''
                            ? 'finished'
                            : draft.status,
                      },
                    }));
                  }}
                />
                <select
                  aria-label="Stato gara"
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold"
                  value={draft.status}
                  onChange={(e) =>
                    setDraftScores((prev) => ({
                      ...prev,
                      [m.id]: { ...draft, status: e.target.value as MatchStatus },
                    }))
                  }
                >
                  {(Object.keys(MATCH_STATUS_META) as MatchStatus[]).map((st) => (
                    <option key={st} value={st}>{MATCH_STATUS_META[st].label}</option>
                  ))}
                </select>
                {dirty && (
                  <button
                    type="button"
                    onClick={() => void saveQuickScore(m)}
                    className="inline-flex h-9 items-center gap-1 rounded-lg bg-pitch-900 px-3 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Salva
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Modifica gara completa"
                  onClick={() => openEditMatch(m)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Elimina gara"
                  onClick={() => void deleteMatch(m)}
                  className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Match Modal */}
      <ModalDialog
        open={matchModal}
        onClose={() => setMatchModal(false)}
        title={editing ? 'Modifica gara' : 'Nuova gara'}
      >
        <form onSubmit={saveMatch} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mf-cat" className="field-label">Categoria *</label>
              <select id="mf-cat" required className="field-select" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value, group_id: '', home_team_id: '', away_team_id: '' })}>
                <option value="">Seleziona...</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="mf-grp" className="field-label">Girone (vuoto = Fase Finale)</label>
              <select id="mf-grp" className="field-select" value={form.group_id} onChange={(e) => setForm({ ...form, group_id: e.target.value })}>
                <option value="">Fase Finale / Nessun girone</option>
                {formCatGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="mf-round" className="field-label">Turno / Etichetta *</label>
              <input id="mf-round" required className="field-input" value={form.round_name} onChange={(e) => setForm({ ...form, round_name: toUpper(e.target.value) })} placeholder="Giornata 1 / Semifinale" />
            </div>
            <div>
              <label htmlFor="mf-rnum" className="field-label">N° ordine</label>
              <input id="mf-rnum" type="number" className="field-input" value={form.round_number} onChange={(e) => setForm({ ...form, round_number: Number(e.target.value) })} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mf-home" className="field-label">Squadra casa</label>
              <select id="mf-home" className="field-select" value={form.home_team_id} onChange={(e) => setForm({ ...form, home_team_id: e.target.value })}>
                <option value="">Usa etichetta placeholder...</option>
                {formCatTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              {!form.home_team_id && (
                <input aria-label="Etichetta casa" className="field-input mt-2" placeholder="Es. 1ª Girone A" value={form.home_label} onChange={(e) => setForm({ ...form, home_label: toUpper(e.target.value) })} />
              )}
            </div>
            <div>
              <label htmlFor="mf-away" className="field-label">Squadra ospite</label>
              <select id="mf-away" className="field-select" value={form.away_team_id} onChange={(e) => setForm({ ...form, away_team_id: e.target.value })}>
                <option value="">Usa etichetta placeholder...</option>
                {formCatTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              {!form.away_team_id && (
                <input aria-label="Etichetta ospite" className="field-input mt-2" placeholder="Es. 2ª Girone B" value={form.away_label} onChange={(e) => setForm({ ...form, away_label: toUpper(e.target.value) })} />
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mf-pitch" className="field-label">Campo</label>
              <select id="mf-pitch" className="field-select" value={form.pitch_id} onChange={(e) => setForm({ ...form, pitch_id: e.target.value })}>
                <option value="">Da definire</option>
                {pitches.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="mf-kick" className="field-label">Data e ora</label>
              <input id="mf-kick" type="datetime-local" className="field-input" value={form.kickoff_at} onChange={(e) => setForm({ ...form, kickoff_at: e.target.value })} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-5">
            <div>
              <label htmlFor="mf-hs" className="field-label">Gol Casa</label>
              <input id="mf-hs" type="number" min={0} className="field-input" value={form.home_score} onChange={(e) => setForm({ ...form, home_score: e.target.value })} />
            </div>
            <div>
              <label htmlFor="mf-as" className="field-label">Gol Osp.</label>
              <input id="mf-as" type="number" min={0} className="field-input" value={form.away_score} onChange={(e) => setForm({ ...form, away_score: e.target.value })} />
            </div>
            <div>
              <label htmlFor="mf-hp" className="field-label">Rig. Casa</label>
              <input id="mf-hp" type="number" min={0} className="field-input" value={form.home_penalties} onChange={(e) => setForm({ ...form, home_penalties: e.target.value })} />
            </div>
            <div>
              <label htmlFor="mf-ap" className="field-label">Rig. Osp.</label>
              <input id="mf-ap" type="number" min={0} className="field-input" value={form.away_penalties} onChange={(e) => setForm({ ...form, away_penalties: e.target.value })} />
            </div>
            <div>
              <label htmlFor="mf-st" className="field-label">Stato</label>
              <select id="mf-st" className="field-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as MatchStatus })}>
                {(Object.keys(MATCH_STATUS_META) as MatchStatus[]).map((st) => (
                  <option key={st} value={st}>{MATCH_STATUS_META[st].label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mf-ref" className="field-label">Arbitro</label>
              <input id="mf-ref" className="field-input" value={form.referee_name} onChange={(e) => setForm({ ...form, referee_name: toUpper(e.target.value) })} />
            </div>
            <div>
              <label htmlFor="mf-notes" className="field-label">Note</label>
              <input id="mf-notes" className="field-input" value={form.notes} onChange={(e) => setForm({ ...form, notes: toUpper(e.target.value) })} />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMatchModal(false)} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer">Annulla</button>
            <button type="submit" className="rounded-xl bg-pitch-900 px-5 py-2 text-sm font-bold text-white hover:bg-pitch-800 cursor-pointer">Salva gara</button>
          </div>
        </form>
      </ModalDialog>

      {/* Generator Modal */}
      <ModalDialog
        open={genModal}
        onClose={() => setGenModal(false)}
        title="Genera calendario girone all'italiana"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={runGenerator} className="space-y-4">
          <p className="text-sm text-slate-600">
            Crea automaticamente tutte le partite di sola andata usando le squadre assegnate al
            girone selezionato. Le gare sono distribuite per giornata su tutti i campi disponibili
            (o solo sul campo scelto), evitando sovrapposizioni di campo o squadra. Se il girone ha
            già un calendario, verrà sostituito.
          </p>
          <div>
            <label htmlFor="gen-grp" className="field-label">Girone *</label>
            <select id="gen-grp" required className="field-select" value={genGroupId} onChange={(e) => setGenGroupId(e.target.value)}>
              <option value="">Seleziona girone...</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {categoryMap.get(g.category_id)?.name} — {g.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="gen-start" className="field-label">Prima gara (data/ora)</label>
              <input id="gen-start" type="datetime-local" className="field-input" value={genStart} onChange={(e) => setGenStart(e.target.value)} />
            </div>
            <div>
              <label htmlFor="gen-int" className="field-label">Intervallo (minuti)</label>
              <input id="gen-int" type="number" min={15} className="field-input" value={genInterval} onChange={(e) => setGenInterval(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <label htmlFor="gen-pitch" className="field-label">Campo</label>
            <select id="gen-pitch" className="field-select" value={genPitchId} onChange={(e) => setGenPitchId(e.target.value)}>
              <option value="">Tutti i campi disponibili (distribuzione automatica)</option>
              {pitches.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setGenModal(false)} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer">Annulla</button>
            <button type="submit" className="rounded-xl bg-pitch-900 px-5 py-2 text-sm font-bold text-white hover:bg-pitch-800 cursor-pointer">Genera partite</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
