import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getErrorMessage } from '../lib/errors';
import { useAuth } from './AuthContext';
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
  refresh: (options?: { silent?: boolean }) => Promise<void>;
  categoryMap: Map<string, Category>;
  teamMap: Map<string, Team>;
  groupMap: Map<string, Group>;
  pitchMap: Map<string, Pitch>;
  matchMap: Map<string, Match>;
}

const TournamentDataContext = createContext<TournamentDataContextValue | undefined>(undefined);

/** Auto-refresh interval for public data (ms). */
const AUTO_REFRESH_MS = 60_000;

export function TournamentDataProvider({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();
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
  const requestSeq = useRef(0);

  const refresh = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent === true;
    if (!isSupabaseConfigured) {
      setError('Configurazione Supabase mancante (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY).');
      setLoading(false);
      return;
    }

    // Ignore responses from older requests (e.g. public fetch resolving after admin login).
    const seq = ++requestSeq.current;
    // Background auto-refreshes do not toggle `loading`, avoiding full-page loading flashes
    // on empty pages and keeping the spinner meaningful for explicit refresh clicks.
    if (!silent) setLoading(true);
    try {
      setError(null);

      // Draft bulletins / unpublished discipline events are only requested for admins.
      // This is a defence-in-depth on top of the database RLS policies.
      let disciplineQuery = supabase
        .from('discipline_events')
        .select('*')
        .order('event_date', { ascending: false })
        .order('created_at', { ascending: false });
      if (!isAdmin) disciplineQuery = disciplineQuery.eq('published', true);

      let bulletinsQuery = supabase
        .from('bulletins')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('published_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });
      if (!isAdmin) bulletinsQuery = bulletinsQuery.eq('is_published', true);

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
        disciplineQuery,
        bulletinsQuery,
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
      if (seq !== requestSeq.current) return;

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
      if (seq !== requestSeq.current) return;
      setError(getErrorMessage(err, 'Errore nel caricamento dei dati del torneo.'));
    } finally {
      // Always clear a possible loading state left by an older, now superseded manual refresh.
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void refresh();

    const timer = window.setInterval(() => {
      if (!document.hidden) void refresh({ silent: true });
    }, AUTO_REFRESH_MS);

    const onVisibilityChange = () => {
      if (!document.hidden) void refresh({ silent: true });
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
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
