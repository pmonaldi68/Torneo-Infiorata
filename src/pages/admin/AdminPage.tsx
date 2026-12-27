import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Layers,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldAlert,
  Table2,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTournamentData } from '../../context/TournamentDataContext';
import { supabase } from '../../lib/supabase';
import { BrandLogo } from '../../components/BrandLogo';
import { ErrorBanner, LoadingState, PageHeader } from '../../components/UI';
import { PitchLines } from '../../components/PitchLines';
import { Reveal } from '../../components/Reveal';
import { ExportButtons } from '../../components/ExportButtons';
import {
  buildBulletinsExport,
  buildDisciplineExport,
  buildMatchesExport,
  buildRegistrationsExport,
  buildStandingsExport,
  buildTeamsExport,
} from '../../lib/export';
import { computeDisciplineSummaries } from '../../lib/tournament';
import type { Registration } from '../../types';
import { RegistrationsTab } from './RegistrationsTab';
import { CategoriesPitchesTab } from './CategoriesPitchesTab';
import { TeamsGroupsTab } from './TeamsGroupsTab';
import { MatchesTab } from './MatchesTab';
import { DisciplineTab } from './DisciplineTab';
import { BulletinsTab } from './BulletinsTab';
import { RegulationsTab } from './RegulationsTab';
import { SettingsTab } from './SettingsTab';

type AdminTab =
  | 'overview'
  | 'registrations'
  | 'categories'
  | 'regulations'
  | 'teams'
  | 'matches'
  | 'discipline'
  | 'bulletins'
  | 'settings';

const ADMIN_TABS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Riepilogo', icon: LayoutDashboard },
  { id: 'registrations', label: 'Iscrizioni', icon: ClipboardCheck },
  { id: 'categories', label: 'Categorie & Campi', icon: Layers },
  { id: 'regulations', label: 'Regolamenti', icon: BookOpen },
  { id: 'teams', label: 'Squadre & Gironi', icon: Users },
  { id: 'matches', label: 'Calendario & Gare', icon: CalendarDays },
  { id: 'discipline', label: 'Disciplina', icon: ShieldAlert },
  { id: 'bulletins', label: 'Comunicati', icon: FileText },
  { id: 'settings', label: 'Impostazioni', icon: Settings },
];

export function AdminPage() {
  const { user, isAdmin, loading: authLoading, signIn, signOut, recheckAdmin } = useAuth();
  const {
    categories,
    teams,
    groups,
    groupTeams,
    matches,
    disciplineEvents,
    bulletins,
    categoryMap,
    teamMap,
    groupMap,
    pitchMap,
    refresh,
  } = useTournamentData();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [teamFocusCategoryId, setTeamFocusCategoryId] = useState<string | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [regError, setRegError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3500);
  }, []);

  const loadRegistrations = useCallback(async () => {
    if (!isAdmin) return;
    setRegError(null);
    const { data, error } = await supabase
      .from('registrations')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      setRegError(error.message);
    } else {
      setRegistrations((data ?? []) as Registration[]);
    }
  }, [isAdmin]);

  const refreshAll = useCallback(async () => {
    await Promise.all([refresh(), loadRegistrations()]);
  }, [refresh, loadRegistrations]);

  useEffect(() => {
    if (isAdmin) {
      void loadRegistrations();
      void refresh();
    }
  }, [isAdmin, loadRegistrations, refresh]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    const { error } = await signIn(email.trim(), password);
    if (error) setLoginError(error);
    setLoggingIn(false);
  }

  if (authLoading) return <LoadingState label="Verifica accesso organizzatori..." />;

  // Not signed in
  if (!user) {
    return (
      <div className="mx-auto max-w-md py-6">
        <Reveal className="relative overflow-hidden rounded-2xl border border-petal-300/70 bg-white p-6 shadow-sm sm:p-8">
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch-900 via-pitch-600 to-petal-500"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-14 h-48 w-56 text-pitch-900/5"
          >
            <PitchLines className="h-full w-full" />
          </div>
          <div className="relative">
          <BrandLogo className="h-16 w-auto object-contain" />
          <h1 className="mt-4 font-display text-2xl font-extrabold text-pitch-950">
            Area Organizzatori
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Accedi con il tuo account amministratore per gestire iscrizioni, categorie,
            regolamenti, gironi, risultati, disciplina e comunicati ufficiali.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            {loginError && <ErrorBanner message={loginError} />}

            <div>
              <label htmlFor="admin-email" className="field-label">
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="field-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="admin-pwd" className="field-label">
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-pwd"
                  type={showPwd ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  className="field-input pr-11"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-pressed={showPwd}
                  aria-label={showPwd ? 'Nascondi password' : 'Mostra password'}
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  {showPwd ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-xl bg-pitch-900 px-5 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-pitch-800 disabled:opacity-60 cursor-pointer"
            >
              {loggingIn ? 'Accesso in corso...' : 'Accedi'}
            </button>
          </form>

          <p className="mt-5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 ring-1 ring-slate-200">
            Gli account amministratore vengono creati su Supabase Auth e autorizzati nella tabella{' '}
            <code className="font-mono font-semibold">public.admins</code>.
          </p>
          </div>
        </Reveal>
      </div>
    );
  }

  // Signed in, but NOT in public.admins allowlist
  if (!isAdmin) {
    const sqlSnippet = `insert into public.admins (user_id, email, display_name) values ('${user.id}', '${user.email ?? ''}', 'Organizzatore');`;
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-2xl border border-petal-300 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="font-display text-xl font-extrabold text-slate-900">
            Account non ancora abilitato come amministratore
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Hai effettuato l&apos;accesso come <strong>{user.email}</strong>, ma il tuo utente non è
            ancora inserito nell&apos;elenco <code className="font-mono">public.admins</code>.
          </p>
          <p className="mt-3 text-xs text-slate-600">
            Esegui questa istruzione nel <strong>SQL Editor di Supabase</strong> per abilitarti:
          </p>
          <pre className="mt-2 overflow-x-auto rounded-xl bg-slate-900 p-3 text-xs text-emerald-200">
            {sqlSnippet}
          </pre>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void navigator.clipboard.writeText(sqlSnippet)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-200 cursor-pointer"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              Copia SQL
            </button>
            <button
              type="button"
              onClick={() => void recheckAdmin()}
              className="rounded-xl bg-pitch-900 px-4 py-2 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
            >
              Ricontrolla permessi
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
            >
              Esci
            </button>
          </div>
        </div>
      </div>
    );
  }

  // KPI metrics
  const pendingCount = registrations.filter((r) => r.status === 'pending').length;
  const finishedMatches = matches.filter((m) => m.status === 'finished').length;
  const suspendedCount = computeDisciplineSummaries(disciplineEvents, categories).filter(
    (s) => s.isSuspended,
  ).length;
  const draftBulletins = bulletins.filter((b) => !b.is_published).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Organizzatore: ${user.email}`}
        title="Pannello di gestione torneo"
        description="Tutte le modifiche vengono salvate su Supabase e pubblicate istantaneamente online."
        actions={
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Esci
          </button>
        }
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 rounded-xl bg-pitch-950 px-4 py-3 text-sm font-semibold text-white shadow-xl ring-1 ring-petal-400/50"
        >
          {toast}
        </div>
      )}

      {regError && <ErrorBanner message={`Iscrizioni: ${regError}`} onRetry={() => void loadRegistrations()} />}

      {/* Admin tab navigation */}
      <div
        role="tablist"
        aria-label="Sezioni amministrazione"
        className="tab-scroller border-b border-slate-200"
      >
        {ADMIN_TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => {
              setTeamFocusCategoryId(null);
              setTab(id);
            }}
            className="tab-btn inline-flex items-center gap-1.5"
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
            {id === 'registrations' && pendingCount > 0 && (
              <span className="ml-1 rounded-full bg-petal-500 px-1.5 py-0.5 text-[0.68rem] font-extrabold text-pitch-950">
                {pendingCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: 'Richieste in attesa',
                value: pendingCount,
                sub: `${registrations.length} totali`,
                action: () => setTab('registrations'),
                tone: pendingCount > 0 ? 'border-petal-300 bg-petal-100/60' : 'border-slate-200 bg-white',
              },
              {
                label: 'Squadre confermate',
                value: teams.length,
                sub: `${categories.filter((c) => c.is_active).length} categorie attive`,
                action: () => {
                  setTeamFocusCategoryId(null);
                  setTab('teams');
                },
                tone: 'border-slate-200 bg-white',
              },
              {
                label: 'Gare concluse',
                value: `${finishedMatches}/${matches.length}`,
                sub: 'Risultati e classifiche live',
                action: () => setTab('matches'),
                tone: 'border-slate-200 bg-white',
              },
              {
                label: 'Squalificati attivi',
                value: suspendedCount,
                sub: `${draftBulletins} comunicati in bozza`,
                action: () => setTab('discipline'),
                tone: suspendedCount > 0 ? 'border-rose-200 bg-rose-50/60' : 'border-slate-200 bg-white',
              },
            ].map((card, index) => (
              <Reveal key={card.label} delay={Math.min(index * 60, 240)}>
                <button
                  type="button"
                  onClick={card.action}
                  className={`card-lift group relative h-full w-full overflow-hidden rounded-2xl border p-5 text-left shadow-xs hover:border-pitch-400 cursor-pointer ${card.tone}`}
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch-900 via-pitch-600 to-petal-500 opacity-60 transition-opacity group-hover:opacity-100"
                  />
                  <div className="text-xs font-bold tracking-wide text-slate-600 uppercase">
                    {card.label}
                  </div>
                  <div className="mt-2 font-display text-3xl font-extrabold text-slate-900">
                    {card.value}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">{card.sub}</div>
                </button>
              </Reveal>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Squadre confermate per categoria
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Totale squadre in elenco: <strong>{teams.length}</strong>. I contatori si
                  aggiornano dopo ogni conferma o eliminazione.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTeamFocusCategoryId(null);
                  setTab('teams');
                }}
                className="rounded-xl bg-pitch-50 px-3.5 py-2 text-xs font-bold text-pitch-900 ring-1 ring-pitch-200 hover:bg-pitch-100 cursor-pointer"
              >
                Gestisci squadre
              </button>
            </div>
            {categories.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">Nessuna categoria configurata.</p>
            ) : (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((c) => {
                  const confirmed = teams.filter((t) => t.category_id === c.id).length;
                  const full = confirmed >= c.max_teams;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setTeamFocusCategoryId(c.id);
                        setTab('teams');
                      }}
                      title={`Apri ${c.name} in Gestione squadre`}
                      className="card-lift flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-left hover:border-pitch-400 hover:bg-pitch-50 cursor-pointer"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-slate-900">
                          {c.name}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {c.is_active ? c.format : `${c.format} · inattiva`}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                          full
                            ? 'bg-petal-200 text-pitch-950'
                            : confirmed > 0
                              ? 'bg-pitch-100 text-pitch-900'
                              : 'bg-white text-slate-500 ring-1 ring-slate-200'
                        }`}
                      >
                        {confirmed}/{c.max_teams}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">Azioni rapide</h2>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setTab('registrations')}
                className="rounded-xl bg-pitch-900 px-4 py-2 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
              >
                Gestisci richieste iscrizione
              </button>
              <button
                type="button"
                onClick={() => setTab('matches')}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-200 cursor-pointer"
              >
                Inserisci risultati / genera calendario
              </button>
              <button
                type="button"
                onClick={() => setTab('discipline')}
                className="rounded-xl bg-petal-100 px-4 py-2 text-xs font-bold text-pitch-950 ring-1 ring-petal-300 hover:bg-petal-200 cursor-pointer"
              >
                Registra ammonizione / espulsione
              </button>
              <button
                type="button"
                onClick={() => setTab('bulletins')}
                className="rounded-xl bg-pitch-100 px-4 py-2 text-xs font-bold text-pitch-900 hover:bg-pitch-200 cursor-pointer"
              >
                Pubblica comunicato ufficiale
              </button>
              <button
                type="button"
                onClick={() => setTab('regulations')}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-200 cursor-pointer"
              >
                Gestisci regolamenti per categoria
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                  <Table2 className="h-5 w-5 text-pitch-700" aria-hidden="true" />
                  Esporta dati in CSV / Google Sheets
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Usa <strong>Scarica CSV</strong> per importare il file in Excel o Google Sheets
                  (<em>File → Importa</em>), oppure <strong>Copia per Google Sheets</strong> e
                  incolla direttamente (<kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.7rem]">Ctrl+V</kbd>) in una cella vuota del foglio.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  title: 'Iscrizioni',
                  meta: `${registrations.length} richieste (incl. contatti)`,
                  getData: () => buildRegistrationsExport(registrations, categoryMap),
                },
                {
                  title: 'Squadre & Gironi',
                  meta: `${teams.length} squadre confermate`,
                  getData: () => buildTeamsExport(teams, categoryMap, groups, groupTeams),
                },
                {
                  title: 'Calendario & Risultati',
                  meta: `${matches.length} gare`,
                  getData: () => buildMatchesExport(matches, categoryMap, groupMap, teamMap, pitchMap),
                },
                {
                  title: 'Classifiche',
                  meta: `${groups.length} gironi calcolati`,
                  getData: () =>
                    buildStandingsExport(
                      categories,
                      groups,
                      groupTeams,
                      teams,
                      matches,
                      disciplineEvents,
                    ),
                },
                {
                  title: 'Disciplina',
                  meta: `${disciplineEvents.length} provvedimenti`,
                  getData: () => buildDisciplineExport(disciplineEvents, categoryMap, teamMap),
                },
                {
                  title: 'Comunicati ufficiali',
                  meta: `${bulletins.length} comunicati`,
                  getData: () => buildBulletinsExport(bulletins, categoryMap),
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">{item.title}</div>
                    <div className="text-xs text-slate-500">{item.meta}</div>
                  </div>
                  <ExportButtons compact getData={item.getData} notify={showToast} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'registrations' && (
        <RegistrationsTab
          registrations={registrations}
          onChanged={refreshAll}
          notify={showToast}
        />
      )}
      {tab === 'categories' && <CategoriesPitchesTab onChanged={refreshAll} notify={showToast} />}
      {tab === 'regulations' && <RegulationsTab onChanged={refreshAll} notify={showToast} />}
      {tab === 'teams' && (
        <TeamsGroupsTab
          initialCategoryId={teamFocusCategoryId}
          onChanged={refreshAll}
          notify={showToast}
        />
      )}
      {tab === 'matches' && <MatchesTab onChanged={refreshAll} notify={showToast} />}
      {tab === 'discipline' && <DisciplineTab onChanged={refreshAll} notify={showToast} />}
      {tab === 'bulletins' && <BulletinsTab onChanged={refreshAll} notify={showToast} />}
      {tab === 'settings' && <SettingsTab onChanged={refreshAll} notify={showToast} />}
    </div>
  );
}
