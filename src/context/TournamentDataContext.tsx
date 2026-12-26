import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  Bulletin,
  Category,
  DisciplineEvent,
  Group,
  GroupTeam,
  Match,
  Pitch,
  Team,
  TournamentSettings,
} from '../types';

interface TournamentDataContextValue {
  settings: TournamentSettings | null;
  categories: Category[];
  teams: Team[];
  groups: Group[];
  groupTeams: GroupTeam[];
  pitches: Pitch[];
  matches: Match[];
  disciplineEvents: DisciplineEvent[];
  bulletins: Bulletin[];
  loading: boolean;
  error: string | null;
  lastUpdated: Date | null;
  refresh: () => Promise<void>;
  categoryMap: Map<string, Category>;
  teamMap: Map<string, Team>;
  groupMap: Map<string, Group>;
  pitchMap: Map<string, Pitch>;
  matchMap: Map<string, Match>;
}

const TournamentDataContext = createContext<TournamentDataContextValue | undefined>(undefined);

export function TournamentDataProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<TournamentSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupTeams, setGroupTeams] = useState<GroupTeam[]>([]);
  const [pitches, setPitches] = useState<Pitch[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [disciplineEvents, setDisciplineEvents] = useState<DisciplineEvent[]>([]);
  const [bulletins, setBulletins] = useState<Bulletin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError('Configurazione Supabase mancante (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY).');
      setLoading(false);
      return;
    }

    try {
      setError(null);
      const [
        settingsRes,
        categoriesRes,
        teamsRes,
        groupsRes,
        groupTeamsRes,
        pitchesRes,
        matchesRes,
        disciplineRes,
        bulletinsRes,
      ] = await Promise.all([
        supabase.from('tournament_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('categories').select('*').order('sort_order', { ascending: true }).order('name'),
        supabase.from('teams').select('*').order('name'),
        supabase.from('groups').select('*').order('sort_order', { ascending: true }).order('name'),
        supabase.from('group_teams').select('*').order('seed_order', { ascending: true }),
        supabase.from('pitches').select('*').order('name'),
        supabase.from('matches').select('*').order('kickoff_at', { ascending: true, nullsFirst: false }).order('round_number'),
        supabase.from('discipline_events').select('*').order('event_date', { ascending: false }).order('created_at', { ascending: false }),
        supabase.from('bulletins').select('*').order('is_pinned', { ascending: false }).order('published_at', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }),
      ]);

      const firstError = [
        settingsRes.error,
        categoriesRes.error,
        teamsRes.error,
        groupsRes.error,
        groupTeamsRes.error,
        pitchesRes.error,
        matchesRes.error,
        disciplineRes.error,
        bulletinsRes.error,
      ].find(Boolean);

      if (firstError) throw firstError;

      setSettings(settingsRes.data as TournamentSettings | null);
      setCategories((categoriesRes.data ?? []) as Category[]);
      setTeams((teamsRes.data ?? []) as Team[]);
      setGroups((groupsRes.data ?? []) as Group[]);
      setGroupTeams((groupTeamsRes.data ?? []) as GroupTeam[]);
      setPitches((pitchesRes.data ?? []) as Pitch[]);
      setMatches((matchesRes.data ?? []) as Match[]);
      setDisciplineEvents((disciplineRes.data ?? []) as DisciplineEvent[]);
      setBulletins((bulletinsRes.data ?? []) as Bulletin[]);
      setLastUpdated(new Date());
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Errore nel caricamento dei dati del torneo.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const pitchMap = useMemo(() => new Map(pitches.map((p) => [p.id, p])), [pitches]);
  const matchMap = useMemo(() => new Map(matches.map((m) => [m.id, m])), [matches]);

  return (
    <TournamentDataContext.Provider
      value={{
        settings,
        categories,
        teams,
        groups,
        groupTeams,
        pitches,
        matches,
        disciplineEvents,
        bulletins,
        loading,
        error,
        lastUpdated,
        refresh,
        categoryMap,
        teamMap,
        groupMap,
        pitchMap,
        matchMap,
      }}
    >
      {children}
    </TournamentDataContext.Provider>
  );
}

export function useTournamentData(): TournamentDataContextValue {
  const ctx = useContext(TournamentDataContext);
  if (!ctx) throw new Error('useTournamentData deve essere usato dentro TournamentDataProvider');
  return ctx;
}
