import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, Shuffle, Trash2, UserPlus, X } from 'lucide-react';
import { useTournamentData } from '../../context/TournamentDataContext';
import { supabase } from '../../lib/supabase';
import { ErrorBanner } from '../../components/UI';
import { ExportButtons } from '../../components/ExportButtons';
import { ModalDialog } from '../../components/ModalDialog';
import { buildTeamsExport } from '../../lib/export';

export function TeamsGroupsTab({
  onChanged,
  notify,
}: {
  onChanged: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const { categories, teams, groups, groupTeams, categoryMap } = useTournamentData();
  const [selectedCatId, setSelectedCatId] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Add team modal
  const [teamModal, setTeamModal] = useState(false);
  const [teamForm, setTeamForm] = useState({ name: '', club_name: '', city: '', colors: '', coach_name: '' });

  // Add group name inline
  const [newGroupName, setNewGroupName] = useState('');

  useEffect(() => {
    if (!selectedCatId && categories.length > 0) {
      setSelectedCatId(categories[0].id);
    }
  }, [categories, selectedCatId]);

  const catTeams = useMemo(
    () => teams.filter((t) => t.category_id === selectedCatId),
    [teams, selectedCatId],
  );
  const catGroups = useMemo(
    () => groups.filter((g) => g.category_id === selectedCatId),
    [groups, selectedCatId],
  );

  const assignedMap = useMemo(() => {
    const map = new Map<string, string>(); // teamId -> groupId
    const catGroupIds = new Set(catGroups.map((g) => g.id));
    for (const gt of groupTeams) {
      if (catGroupIds.has(gt.group_id)) map.set(gt.team_id, gt.group_id);
    }
    return map;
  }, [groupTeams, catGroups]);

  const unassignedTeams = catTeams.filter((t) => !assignedMap.has(t.id));

  async function addTeam(e: FormEvent) {
    e.preventDefault();
    if (!selectedCatId) return;
    setError(null);
    const { error: insErr } = await supabase.from('teams').insert({
      category_id: selectedCatId,
      name: teamForm.name.trim(),
      club_name: teamForm.club_name.trim() || teamForm.name.trim(),
      city: teamForm.city.trim() || null,
      colors: teamForm.colors.trim() || null,
      coach_name: teamForm.coach_name.trim() || null,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setTeamModal(false);
    setTeamForm({ name: '', club_name: '', city: '', colors: '', coach_name: '' });
    await onChanged();
    notify('Squadra aggiunta.');
  }

  async function deleteTeam(id: string, name: string) {
    if (!window.confirm(`Eliminare la squadra "${name}"?`)) return;
    setError(null);
    const { error: delErr } = await supabase.from('teams').delete().eq('id', id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await onChanged();
    notify('Squadra eliminata.');
  }

  async function createGroup(e: FormEvent) {
    e.preventDefault();
    if (!selectedCatId || !newGroupName.trim()) return;
    setError(null);
    const { error: insErr } = await supabase.from('groups').insert({
      category_id: selectedCatId,
      name: newGroupName.trim(),
      sort_order: catGroups.length + 1,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setNewGroupName('');
    await onChanged();
    notify('Girone creato.');
  }

  async function deleteGroup(id: string, name: string) {
    if (!window.confirm(`Eliminare "${name}"? Le squadre torneranno tra le non assegnate.`)) return;
    setError(null);
    const { error: delErr } = await supabase.from('groups').delete().eq('id', id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await onChanged();
    notify('Girone eliminato.');
  }

  async function assignTeamToGroup(teamId: string, groupId: string) {
    if (!groupId) return;
    setError(null);
    // Remove from any previous group in this category
    const prevGroupId = assignedMap.get(teamId);
    if (prevGroupId) {
      await supabase.from('group_teams').delete().eq('group_id', prevGroupId).eq('team_id', teamId);
    }
    const { error: insErr } = await supabase.from('group_teams').insert({
      group_id: groupId,
      team_id: teamId,
      seed_order: 0,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    await onChanged();
    notify('Squadra assegnata al girone.');
  }

  async function removeTeamFromGroup(teamId: string, groupId: string) {
    setError(null);
    const { error: delErr } = await supabase
      .from('group_teams')
      .delete()
      .eq('group_id', groupId)
      .eq('team_id', teamId);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await onChanged();
  }

  async function randomDraw() {
    if (catGroups.length === 0 || catTeams.length === 0) {
      setError('Crea almeno un girone e aggiungi squadre prima del sorteggio.');
      return;
    }
    if (!window.confirm('Distribuire casualmente TUTTE le squadre di questa categoria nei gironi esistenti?')) {
      return;
    }
    setError(null);
    try {
      const groupIds = catGroups.map((g) => g.id);
      const { error: clearErr } = await supabase
        .from('group_teams')
        .delete()
        .in('group_id', groupIds);
      if (clearErr) throw clearErr;

      // Fisher-Yates shuffle
      const shuffled = [...catTeams];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }

      const rows = shuffled.map((t, idx) => ({
        group_id: groupIds[idx % groupIds.length],
        team_id: t.id,
        seed_order: Math.floor(idx / groupIds.length) + 1,
      }));
      const { error: insErr } = await supabase.from('group_teams').insert(rows);
      if (insErr) throw insErr;

      await onChanged();
      notify('Sorteggio casuale completato!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel sorteggio.');
    }
  }

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} />}

      <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="min-w-60">
          <label htmlFor="tg-cat" className="field-label">
            Categoria
          </label>
          <select
            id="tg-cat"
            className="field-select"
            value={selectedCatId}
            onChange={(e) => setSelectedCatId(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({teams.filter((t) => t.category_id === c.id).length} squadre)
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <ExportButtons
            compact
            getData={() => buildTeamsExport(catTeams, categoryMap, catGroups, groupTeams)}
            notify={notify}
          />
          <button
            type="button"
            onClick={() => setTeamModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Aggiungi squadra
          </button>
          <button
            type="button"
            onClick={() => void randomDraw()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 px-4 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-200 cursor-pointer"
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
            Sorteggio casuale
          </button>
        </div>
      </div>

      {/* Create Group inline */}
      <form onSubmit={createGroup} className="flex flex-wrap items-end gap-2">
        <div className="min-w-56">
          <label htmlFor="new-grp" className="field-label">
            Nuovo girone
          </label>
          <input
            id="new-grp"
            className="field-input"
            placeholder="Es. Girone A, Girone B..."
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
          />
        </div>
        <button
          type="submit"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-white hover:bg-slate-700 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Crea girone
        </button>
      </form>

      {/* Unassigned teams */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-display text-base font-bold text-slate-900">
          Squadre non ancora assegnate a un girone ({unassignedTeams.length})
        </h2>
        {unassignedTeams.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">
            Tutte le squadre della categoria sono assegnate a un girone.
          </p>
        ) : (
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {unassignedTeams.map((t) => (
              <div
                key={t.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{t.name}</div>
                    <div className="text-xs text-slate-500">{t.city ?? t.club_name}</div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Elimina ${t.name}`}
                    onClick={() => void deleteTeam(t.id, t.name)}
                    className="rounded p-1 text-rose-600 hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {catGroups.length > 0 && (
                  <select
                    aria-label={`Assegna ${t.name} a un girone`}
                    defaultValue=""
                    onChange={(e) => void assignTeamToGroup(t.id, e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium"
                  >
                    <option value="">Assegna a girone...</option>
                    {catGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Groups */}
      <div className="grid gap-4 md:grid-cols-2">
        {catGroups.map((g) => {
          const members = catTeams.filter((t) => assignedMap.get(t.id) === g.id);
          return (
            <section key={g.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-display text-base font-bold text-pitch-950">
                  {g.name}{' '}
                  <span className="text-xs font-semibold text-slate-500">
                    ({members.length} squadre)
                  </span>
                </h3>
                <button
                  type="button"
                  aria-label={`Elimina ${g.name}`}
                  onClick={() => void deleteGroup(g.id, g.name)}
                  className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {members.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">Nessuna squadra assegnata.</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100">
                  {members.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{t.name}</div>
                        <div className="text-xs text-slate-500">
                          {t.club_name}
                          {t.colors ? ` · ${t.colors}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Rimuovi ${t.name} da ${g.name}`}
                        onClick={() => void removeTeamFromGroup(t.id, g.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {/* Add Team Modal */}
      <ModalDialog
        open={teamModal}
        onClose={() => setTeamModal(false)}
        title="Aggiungi squadra manualmente"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={addTeam} className="space-y-4">
          <div>
            <label htmlFor="t-name" className="field-label">Nome squadra *</label>
            <input id="t-name" required className="field-input" value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} placeholder="Es. Infiorata Spello Blu" />
          </div>
          <div>
            <label htmlFor="t-club" className="field-label">Società sportiva *</label>
            <input id="t-club" required className="field-input" value={teamForm.club_name} onChange={(e) => setTeamForm({ ...teamForm, club_name: e.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="t-city" className="field-label">Città</label>
              <input id="t-city" className="field-input" value={teamForm.city} onChange={(e) => setTeamForm({ ...teamForm, city: e.target.value })} />
            </div>
            <div>
              <label htmlFor="t-colors" className="field-label">Colori</label>
              <input id="t-colors" className="field-input" value={teamForm.colors} onChange={(e) => setTeamForm({ ...teamForm, colors: e.target.value })} />
            </div>
          </div>
          <div>
            <label htmlFor="t-coach" className="field-label">Allenatore</label>
            <input id="t-coach" className="field-input" value={teamForm.coach_name} onChange={(e) => setTeamForm({ ...teamForm, coach_name: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTeamModal(false)} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer">Annulla</button>
            <button type="submit" className="rounded-xl bg-pitch-900 px-5 py-2 text-sm font-bold text-white hover:bg-pitch-800 cursor-pointer">Aggiungi</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
