import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  CalendarDays,
  ClipboardPen,
  FileText,
  Home,
  MapPin,
  Menu,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { useTournamentData } from '../context/TournamentDataContext';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';
import { PitchLines } from './PitchLines';
import { formatOrganizerLine } from '../lib/format';

const PUBLIC_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/calendario', label: 'Calendario', icon: CalendarDays },
  { to: '/campi', label: 'Campi', icon: MapPin },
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

  // With HashRouter a plain `href="#main-content"` would navigate to "#/" (Home),
  // so the skip link moves focus programmatically instead.
  const skipToContent = () => {
    const main = document.getElementById('main-content');
    if (!main) return;
    main.focus({ preventScroll: true });
    main.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#f4f7fc]">
      <button
        type="button"
        onClick={skipToContent}
        className="visually-hidden cursor-pointer focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-pitch-900 focus:shadow-lg"
      >
        Vai al contenuto principale
      </button>

      <header className="sticky top-0 z-30 border-b border-petal-400/70 bg-gradient-to-r from-pitch-950 via-pitch-950 to-pitch-900 text-white shadow-md">
        <div className="scroll-progress" aria-hidden="true" />
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5 text-white no-underline transition-transform duration-300 hover:scale-[1.02]"
          >
            <BrandLogo className="h-10 w-auto object-contain drop-shadow-[0_2px_6px_rgba(7,13,62,0.55)] sm:h-11" />
            <div className="leading-tight">
              <div className="font-display text-base font-extrabold tracking-tight sm:text-lg">
                {tournamentName}
              </div>
              <div className="text-[0.72rem] font-semibold text-petal-300">{edition}</div>
            </div>
          </Link>

          <nav aria-label="Navigazione principale" className="hidden items-center gap-1 xl:flex">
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
              title="Aggiorna dati"
              aria-label="Aggiorna dati"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>

            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `hidden items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold tracking-wide uppercase transition sm:inline-flex ${
                  isActive
                    ? 'bg-petal-500 text-pitch-950'
                    : 'bg-white/12 text-petal-200 ring-1 ring-petal-400/50 hover:bg-white/20 hover:text-white'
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20 xl:hidden cursor-pointer"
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
            className="mobile-nav-enter border-t border-white/15 bg-pitch-950/95 px-4 py-3 xl:hidden"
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
                <NavLink to="/admin" className="nav-link w-full py-2.5 text-petal-300">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Area Organizzatori (Admin)
                </NavLink>
              </li>
            </ul>
          </nav>
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-petal-400/70 to-transparent"
        />
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 focus:outline-none sm:px-6 sm:py-8"
      >
        <div key={location.pathname} className="page-enter">
          {children}
        </div>
      </main>

      <footer className="relative mt-12 overflow-hidden border-t border-slate-200 bg-white/85 backdrop-blur-md">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch-900 via-pitch-600 to-petal-500"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -bottom-20 h-52 w-52 text-pitch-900/5"
        >
          <PitchLines className="h-full w-full" />
        </div>
        <div className="relative mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-9 w-auto shrink-0 object-contain sm:h-10" />
            <div>
              <p className="font-display font-bold text-pitch-950">
                {tournamentName} · {edition}
              </p>
              <p className="text-xs text-slate-500">
                {formatOrganizerLine(settings?.organizer, settings?.location)}
                {settings?.contact_email ? ` · ${settings.contact_email}` : ''}
                {settings?.contact_phone ? ` · ${settings.contact_phone}` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            {lastUpdated && (
              <span>
                Aggiornato:{' '}
                {lastUpdated.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            <Link to="/campi" className="font-semibold text-pitch-800 hover:underline">
              Campi e Google Maps
            </Link>
            <Link to="/regolamenti" className="font-semibold text-pitch-800 hover:underline">
              Regolamenti
            </Link>
            <Link to="/admin" className="font-semibold text-pitch-800 hover:underline">
              Accesso Organizzatori
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
