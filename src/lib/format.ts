import type { BulletinType, CardType, MatchStatus, PaymentStatus, RegistrationStatus } from '../types';

export const DEFAULT_ORGANIZER = 'Academy Cynthia Genzano - Genzano di Roma (RM)';
export const DEFAULT_LOCATION = 'Genzano di Roma (RM)';
export const REGISTRATION_FEE_PER_PLAYER = 20;
export const REGISTRATION_FEE_NOTICE =
  'La quota di iscrizione per contributo spese e rinfresco il giorno della presentazione è di 20 € a partecipante per ogni squadra.';

/** Normalizes free-text form values to uppercase across the whole app. */
export function toUpper(value: string): string {
  return value.toUpperCase();
}

/**
 * Formats "Organizer - Location" without repeating the location when the organizer name
 * already includes it (e.g. "Academy Cynthia Genzano - Genzano di Roma (RM)").
 */
export function formatOrganizerLine(
  organizer?: string | null,
  location?: string | null,
): string {
  const org = organizer?.trim() || DEFAULT_ORGANIZER;
  const loc = location?.trim() || DEFAULT_LOCATION;
  return loc && !org.toLowerCase().includes(loc.toLowerCase()) ? `${org} - ${loc}` : org;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return 'Da definire';
  const date = new Date(iso);
  return new Intl.DateTimeFormat('it-IT', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function toLocalDatetimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatEuro(amount: number): string {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
  }).format(amount);
}

export const MATCH_STATUS_META: Record<MatchStatus, { label: string; className: string }> = {
  scheduled: { label: 'Programmata', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  live: { label: 'IN CORSO', className: 'bg-red-100 text-red-700 border-red-200 animate-pulse' },
  finished: { label: 'Finale', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  postponed: { label: 'Rinviata', className: 'bg-petal-100 text-pitch-900 border-petal-300' },
  cancelled: { label: 'Annullata', className: 'bg-zinc-200 text-zinc-700 border-zinc-300' },
};

export const REGISTRATION_STATUS_META: Record<RegistrationStatus, { label: string; className: string }> = {
  pending: { label: 'In attesa', className: 'bg-petal-100 text-pitch-900 border-petal-300' },
  confirmed: { label: 'Confermata', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  waitlist: { label: 'Lista d’attesa', className: 'bg-pitch-100 text-pitch-900 border-pitch-200' },
  rejected: { label: 'Rifiutata', className: 'bg-rose-100 text-rose-800 border-rose-200' },
};

export const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; className: string }> = {
  unpaid: { label: 'Da saldare', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  partial: { label: 'Acconto', className: 'bg-petal-100 text-pitch-900 border-petal-300' },
  paid: { label: 'Pagata', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
};

export const CARD_META: Record<CardType, { label: string; short: string; className: string; swatch: string }> = {
  yellow: {
    label: 'Ammonizione',
    short: 'Giallo',
    className: 'bg-amber-100 text-amber-900 border-amber-300',
    swatch: 'bg-amber-400 border-amber-600',
  },
  double_yellow: {
    label: 'Doppia ammonizione',
    short: '2° Giallo',
    className: 'bg-orange-100 text-orange-900 border-orange-300',
    swatch: 'bg-gradient-to-br from-amber-400 via-amber-400 to-red-600 border-red-700',
  },
  red: {
    label: 'Espulsione diretta',
    short: 'Rosso',
    className: 'bg-rose-100 text-rose-900 border-rose-300',
    swatch: 'bg-red-600 border-red-800',
  },
  warning: {
    label: 'Richiamo / Diffida',
    short: 'Richiamo',
    className: 'bg-pitch-100 text-pitch-900 border-pitch-200',
    swatch: 'bg-pitch-600 border-pitch-900',
  },
};

export const BULLETIN_TYPE_META: Record<BulletinType, { label: string; className: string }> = {
  official: { label: 'Ufficiale', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  disciplinary: { label: 'Disciplinare', className: 'bg-rose-100 text-rose-800 border-rose-200' },
  schedule: { label: 'Calendario', className: 'bg-pitch-100 text-pitch-900 border-pitch-200' },
  notice: { label: 'Avviso', className: 'bg-petal-100 text-pitch-900 border-petal-300' },
  results: { label: 'Risultati', className: 'bg-pitch-50 text-pitch-900 border-pitch-200' },
};

export const ROLE_TYPE_LABELS = {
  player: 'Calciatore',
  coach: 'Allenatore',
  staff: 'Dirigente / Staff',
} as const;
