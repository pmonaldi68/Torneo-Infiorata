import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  CalendarDays,
  ClipboardPen,
  FileText,
  Home,
  Menu,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { useTournamentData } from '../context/TournamentDataContext';
import { useAuth } from '../context/AuthContext';

const PUBLIC_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/calendario', label: 'Calendario', icon: CalendarDays },
  { to: '/classifiche', label: 'Classifiche', icon: Trophy },
  { to: '/disciplina', label: 'Disciplina', icon: ShieldAlert },
  { to: '/comunicati', label: 'Comunicati', icon: FileText },
  { to: '/iscrizione', label: 'Iscrizioni', icon: ClipboardPen },
];

export function Layout({ children }: { children: ReactNode }) {
  const { settings, refresh, loading, lastUpdated } = useTournamentData();
  const { isAdmin } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const tournamentName = settings?.name ?? "Torneo dell'Infiorata";
  const edition = settings?.edition ?? 'Edizione 2026';

  return (
    <div className="flex min-h-dvh flex-col bg-[#f6f8f5]">
      <a
        href="#main-content"
        className="visually-hidden focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-pitch-900 focus:shadow-lg"
      >
        Vai al contenuto principale
      </a>

      <header className="sticky top-0 z-30 border-b border-pitch-800/40 bg-gradient-to-r from-pitch-950 via-pitch-900 to-pitch-800 text-white shadow-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex shrink-0 items-center gap-3 text-white no-underline">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-amber-400/50">
              <svg viewBox="0 0 64 64" className="h-7 w-7" aria-hidden="true">
                <circle cx="32" cy="32" r="22" fill="#f8faf7" />
                <polygon points="32,17 43,25 39,38 25,38 21,25" fill="#14532d" />
                <path
                  d="M32 10v7M43 25l9-3M39 38l5 8M25 38l-5 8M21 25l-9-3"
                  stroke="#f59e0b"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <div className="leading-tight">
              <div className="font-display text-base font-extrabold tracking-tight sm:text-lg">
                {tournamentName}
              </div>
              <div className="text-[0.72rem] font-medium text-amber-300">{edition}</div>
            </div>
          </Link>

          <nav aria-label="Navigazione principale" className="hidden items-center gap-1 lg:flex">
            {PUBLIC_NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className="nav-link"
              >
                <Icon className="h-4 w-4 opacity-90" aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void refresh()}
              title="Aggiorna dati live"
              aria-label="Aggiorna dati live"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>

            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `hidden items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold tracking-wide uppercase transition sm:inline-flex ${
                  isActive
                    ? 'bg-amber-400 text-pitch-950'
                    : 'bg-white/12 text-amber-200 ring-1 ring-amber-300/35 hover:bg-white/20 hover:text-white'
                }`
              }
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {isAdmin ? 'Admin' : 'Area Admin'}
            </NavLink>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? 'Chiudi menu' : 'Apri menu'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20 lg:hidden cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Menu mobile"
            className="border-t border-white/15 bg-pitch-950/95 px-4 py-3 lg:hidden"
          >
            <ul className="grid gap-1">
              {PUBLIC_NAV.map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink to={to} end={end} className="nav-link w-full py-2.5">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
              <li className="mt-1 border-t border-white/15 pt-2">
                <NavLink to="/admin" className="nav-link w-full py-2.5 text-amber-300">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Area Organizzatori (Admin)
                </NavLink>
              </li>
            </ul>
          </nav>
        )}
      </header>

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <p className="font-display font-bold text-slate-900">
              {tournamentName} · {edition}
            </p>
            <p className="text-xs text-slate-500">
              {settings?.organizer ?? 'Comitato Organizzatore'} — {settings?.location ?? 'Spello (PG)'}
              {settings?.contact_email ? ` · ${settings.contact_email}` : ''}
              {settings?.contact_phone ? ` · ${settings.contact_phone}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            {lastUpdated && (
              <span>
                Aggiornato:{' '}
                {lastUpdated.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            <Link to="/admin" className="font-semibold text-pitch-800 hover:underline">
              Accesso Organizzatori
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
