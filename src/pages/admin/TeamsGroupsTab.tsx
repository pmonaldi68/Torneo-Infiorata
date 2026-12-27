import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Shuffle, Trash2, UserPlus, X } from 'lucide-react';
import { useTournamentData } from '../../context/TournamentDataContext';
import { supabase } from '../../lib/supabase';
import { getErrorMessage } from '../../lib/errors';
import { toUpper } from '../../lib/format';
import { uploadTeamLogo } from '../../lib/teamLogo';
import { ErrorBanner } from '../../components/UI';
import { ExportButtons } from '../../components/ExportButtons';
import { ModalDialog } from '../../components/ModalDialog';
import { TeamLogo } from '../../components/TeamLogo';
import { TeamLogoField } from '../../components/TeamLogoField';
import { buildTeamsExport } from '../../lib/export';
import type { Team } from '../../types';

const EMPTY_TEAM_FORM = { name: '', club_name: '', city: '', colors: '', coach_name: '' };

export function TeamsGroupsTab({
  onChanged,
  notify,
  initialCategoryId = null,
}: {
  onChanged: () => Promise<void>;
  notify: (msg: string) => void;
  initialCategoryId?: string | null;
}) {
  const { categories, teams, groups, groupTeams, matches, categoryMap } = useTournamentData();
  const [selectedCatId, setSelectedCatId] = useState(initialCategoryId ?? '');
  const [error, setError] = useState<string | null>(null);

  // Add / edit team modal
  const [teamModal, setTeamModal] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [teamForm, setTeamForm] = useState({ ...EMPTY_TEAM_FORM });
  const [teamLogoFile, setTeamLogoFile] = useState<File | null>(null);
  const [teamLogoRemoved, setTeamLogoRemoved] = useState(false);
  const [teamModalError, setTeamModalError] = useState<string | null>(null);
  const [savingTeam, setSavingTeam] = useState(false);

  // Add group name inline
  const [newGroupName, setNewGroupName] = useState('');

  useEffect(() => {
    if (categories.length === 0) return;
    if (selectedCatId && categories.some((c) => c.id === selectedCatId)) return;
    if (initialCategoryId && categories.some((c) => c.id === initialCategoryId)) {
      setSelectedCatId(initialCategoryId);
      return;
    }
    // Se non è stata scelta una categoria, apri la prima che contiene già squadre
    // così le squadre esistenti sono subito visibili.
    const firstWithTeams = categories.find((c) => teams.some((t) => t.category_id === c.id));
    setSelectedCatId(firstWithTeams?.id ?? categories[0].id);
  }, [categories, teams, initialCategoryId, selectedCatId]);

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

  function openNewTeam() {
    setEditingTeam(null);
    setTeamForm({ ...EMPTY_TEAM_FORM });
    setTeamLogoFile(null);
    setTeamLogoRemoved(false);
    setTeamModalError(null);
    setTeamModal(true);
  }

  function openEditTeam(team: Team) {
    setEditingTeam(team);
    setTeamForm({
      name: toUpper(team.name),
      club_name: toUpper(team.club_name),
      city: toUpper(team.city ?? ''),
      colors: toUpper(team.colors ?? ''),
      coach_name: toUpper(team.coach_name ?? ''),
    });
    setTeamLogoFile(null);
    setTeamLogoRemoved(false);
    setTeamModalError(null);
    setTeamModal(true);
  }

  function closeTeamModal() {
    if (savingTeam) return;
    setTeamModal(false);
    setEditingTeam(null);
    setTeamLogoFile(null);
    setTeamLogoRemoved(false);
    setTeamModalError(null);
  }

  async function saveTeam(e: FormEvent) {
    e.preventDefault();
    if (!selectedCatId) return;
    setTeamModalError(null);
    setSavingTeam(true);
    try {
      const name = toUpper(teamForm.name.trim());
      const fields = {
        name,
        club_name: toUpper(teamForm.club_name.trim()) || name,
        city: toUpper(teamForm.city.trim()) || null,
        colors: toUpper(teamForm.colors.trim()) || null,
        coach_name: toUpper(teamForm.coach_name.trim()) || null,
      };

      let logoUrl: string | null = editingTeam?.logo_url ?? null;
      let logoChanged = teamLogoRemoved;
      if (teamLogoFile) {
        logoUrl = await uploadTeamLogo(teamLogoFile, 'teams');
        logoChanged = true;
      } else if (teamLogoRemoved) {
        logoUrl = null;
      }

      if (editingTeam) {
        const updates = {
          ...fields,
          ...(logoChanged ? { logo_url: logoUrl } : {}),
        };
        const { error: updErr } = await supabase
          .from('teams')
          .update(updates)
          .eq('id', editingTeam.id);
        if (updErr) throw updErr;
        await onChanged();
        notify('Squadra aggiornata.');
      } else {
        const { error: insErr } = await supabase.from('teams').insert({
          category_id: selectedCatId,
          ...fields,
          ...(logoUrl ? { logo_url: logoUrl } : {}),
        });
        if (insErr) throw insErr;
        await onChanged();
        notify('Squadra aggiunta.');
      }

      setTeamModal(false);
      setEditingTeam(null);
      setTeamForm({ ...EMPTY_TEAM_FORM });
      setTeamLogoFile(null);
      setTeamLogoRemoved(false);
    } catch (err) {
      setTeamModalError(getErrorMessage(err, 'Errore nel salvataggio della squadra.'));
    } finally {
      setSavingTeam(false);
    }
  }

  async function deleteTeam(id: string, name: string) {
    if (!window.confirm(`Eliminare la squadra "${name}" e tutte le sue gare in calendario?`)) return;
    setError(null);
    // Remove its matches first: otherwise they would remain in the calendar with a missing team.
    const { error: matchErr } = await supabase
      .from('matches')
      .delete()
      .or(`home_team_id.eq.${id},away_team_id.eq.${id}`);
    if (matchErr) {
      setError(matchErr.message);
      return;
    }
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
      name: toUpper(newGroupName.trim()),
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
    if (
      !window.confirm(
        `Eliminare "${name}"? Le squadre torneranno tra le non assegnate e le gare del girone verranno rimosse dal calendario.`,
      )
    )
      return;
    setError(null);
    // Delete the group's matches explicitly: depending on FK rules they could otherwise become
    // orphan "Fase Finale" matches after the group is removed.
    const { error: matchErr } = await supabase.from('matches').delete().eq('group_id', id);
    if (matchErr) {
      setError(matchErr.message);
      return;
    }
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
    const prevMembership = groupTeams.find((gt) => gt.team_id === teamId);
    if (prevMembership) {
      const { error: delPrevErr } = await supabase
        .from('group_teams')
        .delete()
        .eq('group_id', prevMembership.group_id)
        .eq('team_id', teamId);
      if (delPrevErr) {
        setError(delPrevErr.message);
        return;
      }
    }
    const { error: insErr } = await supabase.from('group_teams').insert({
      group_id: groupId,
      team_id: teamId,
      seed_order: 0,
    });
    if (insErr) {
      // Best-effort rollback: restore the previous group assignment if the new insert failed.
      if (prevMembership) {
        await supabase.from('group_teams').insert({
          group_id: prevMembership.group_id,
          team_id: teamId,
          seed_order: prevMembership.seed_order,
        });
      }
      setError(getErrorMessage(insErr, 'Impossibile assegnare la squadra al girone.'));
      return;
    }
    // Matches of the previous group that involved this team are no longer valid.
    if (prevMembership && prevMembership.group_id !== groupId) {
      const { error: matchErr } = await supabase
        .from('matches')
        .delete()
        .eq('group_id', prevMembership.group_id)
        .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`);
      if (matchErr) {
        setError(
          `Squadra assegnata, ma impossibile aggiornare le gare del girone precedente: ${matchErr.message}`,
        );
      }
    }
    await onChanged();
    notify('Squadra assegnata al girone.');
  }

  async function removeTeamFromGroup(teamId: string, groupId: string) {
    setError(null);
    const relatedMatches = matches.filter(
      (m) => m.group_id === groupId && (m.home_team_id === teamId || m.away_team_id === teamId),
    );
    if (
      relatedMatches.length > 0 &&
      !window.confirm(
        `La squadra ha ${relatedMatches.length} gare nel girone: verranno rimosse dal calendario. Continuare?`,
      )
    ) {
      return;
    }
    // Remove related group matches first, so a failure leaves the team in the group and allows retry.
    if (relatedMatches.length > 0) {
      const { error: matchErr } = await supabase
        .from('matches')
        .delete()
        .in(
          'id',
          relatedMatches.map((m) => m.id),
        );
      if (matchErr) {
        setError(matchErr.message);
        return;
      }
    }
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
    if (
      !window.confirm(
        'Distribuire casualmente TUTTE le squadre di questa categoria nei gironi esistenti? Le gare dei gironi di questa categoria verranno rimosse dal calendario.',
      )
    ) {
      return;
    }
    setError(null);
    const groupIds = catGroups.map((g) => g.id);
    const previousMemberships = groupTeams.filter((gt) => groupIds.includes(gt.group_id));
    try {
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
      if (insErr) {
        // Best-effort rollback of the previous draw.
        if (previousMemberships.length > 0) {
          await supabase.from('group_teams').insert(
            previousMemberships.map((gt) => ({
              group_id: gt.group_id,
              team_id: gt.team_id,
              seed_order: gt.seed_order,
            })),
          );
        }
        throw insErr;
      }

      // The draw changes group compositions: existing group matches are no longer valid.
      const { error: matchErr } = await supabase.from('matches').delete().in('group_id', groupIds);
      if (matchErr) {
        setError(
          `Sorteggio salvato, ma impossibile rimuovere le vecchie gare dei gironi: ${matchErr.message}`,
        );
        await onChanged();
        return;
      }

      await onChanged();
      notify('Sorteggio casuale completato!');
    } catch (err) {
      setError(getErrorMessage(err, 'Errore nel sorteggio.'));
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
            onClick={openNewTeam}
            className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Aggiungi squadra
          </button>
          <button
            type="button"
            onClick={() => void randomDraw()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-petal-100 px-4 py-2.5 text-xs font-bold text-pitch-950 ring-1 ring-petal-300 hover:bg-petal-200 cursor-pointer"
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
            onChange={(e) => setNewGroupName(toUpper(e.target.value))}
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
                  <div className="flex min-w-0 items-start gap-2.5">
                    <TeamLogo
                      url={t.logo_url}
                      alt={`Logo ${t.name}`}
                      className="mt-0.5 h-10 w-10 rounded-lg border border-slate-200 bg-white p-1"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900">{t.name}</div>
                      <div className="text-xs text-slate-500">{t.city ?? t.club_name}</div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Modifica ${t.name}`}
                      onClick={() => openEditTeam(t)}
                      className="rounded p-1 text-pitch-800 hover:bg-pitch-100 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Elimina ${t.name}`}
                      onClick={() => void deleteTeam(t.id, t.name)}
                      className="rounded p-1 text-rose-600 hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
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
                      <div className="flex min-w-0 items-center gap-2.5">
                        <TeamLogo
                          url={t.logo_url}
                          alt={`Logo ${t.name}`}
                          className="h-8 w-8 rounded-md border border-slate-200 bg-white p-0.5"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900">{t.name}</div>
                          <div className="text-xs text-slate-500">
                            {t.club_name}
                            {t.colors ? ` · ${t.colors}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Modifica ${t.name}`}
                          onClick={() => openEditTeam(t)}
                          className="rounded-lg p-1 text-pitch-800 hover:bg-pitch-100 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Rimuovi ${t.name} da ${g.name}`}
                          onClick={() => void removeTeamFromGroup(t.id, g.id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {/* Add / Edit Team Modal */}
      <ModalDialog
        open={teamModal}
        onClose={closeTeamModal}
        title={editingTeam ? 'Modifica squadra' : 'Aggiungi squadra manualmente'}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={saveTeam} className="space-y-4">
          {teamModalError && <ErrorBanner message={teamModalError} />}
          <div>
            <label htmlFor="t-name" className="field-label">Nome squadra *</label>
            <input id="t-name" required disabled={savingTeam} className="field-input" value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: toUpper(e.target.value) })} placeholder="Es. Cynthia Genzano Blu" />
          </div>
          <div>
            <label htmlFor="t-club" className="field-label">Società sportiva *</label>
            <input id="t-club" required disabled={savingTeam} className="field-input" value={teamForm.club_name} onChange={(e) => setTeamForm({ ...teamForm, club_name: toUpper(e.target.value) })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="t-city" className="field-label">Città</label>
              <input id="t-city" disabled={savingTeam} className="field-input" value={teamForm.city} onChange={(e) => setTeamForm({ ...teamForm, city: toUpper(e.target.value) })} />
            </div>
            <div>
              <label htmlFor="t-colors" className="field-label">Colori</label>
              <input id="t-colors" disabled={savingTeam} className="field-input" value={teamForm.colors} onChange={(e) => setTeamForm({ ...teamForm, colors: toUpper(e.target.value) })} />
            </div>
          </div>
          <div>
            <label htmlFor="t-coach" className="field-label">Allenatore</label>
            <input id="t-coach" disabled={savingTeam} className="field-input" value={teamForm.coach_name} onChange={(e) => setTeamForm({ ...teamForm, coach_name: toUpper(e.target.value) })} />
          </div>
          <TeamLogoField
            id="t-logo"
            existingUrl={editingTeam?.logo_url ?? null}
            file={teamLogoFile}
            removedExisting={teamLogoRemoved}
            onChangeFile={(file) => {
              setTeamLogoFile(file);
              if (file) setTeamLogoRemoved(false);
            }}
            onRemove={() => {
              setTeamLogoFile(null);
              setTeamLogoRemoved(true);
            }}
            disabled={savingTeam}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeTeamModal} disabled={savingTeam} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60 cursor-pointer">Annulla</button>
            <button type="submit" disabled={savingTeam} className="rounded-xl bg-pitch-900 px-5 py-2 text-sm font-bold text-white hover:bg-pitch-800 disabled:opacity-60 cursor-pointer">
              {savingTeam ? 'Salvataggio...' : editingTeam ? 'Salva modifiche' : 'Aggiungi'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
