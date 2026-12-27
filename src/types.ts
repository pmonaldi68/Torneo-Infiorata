export interface TournamentSettings {
  id: number;
  name: string;
  edition: string;
  location: string;
  dates_label: string;
  organizer: string;
  contact_email: string;
  contact_phone: string | null;
  registrations_open: boolean;
  hero_note: string | null;
  rules_summary: string | null;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  short_code: string;
  birth_years: string | null;
  format: string;
  match_duration_min: number;
  win_points: number;
  draw_points: number;
  loss_points: number;
  yellow_cards_suspension: number;
  max_teams: number;
  sort_order: number;
  is_active: boolean;
  regulation_url: string | null;
  created_at: string;
}

export type RegistrationStatus = 'pending' | 'confirmed' | 'waitlist' | 'rejected';
export type PaymentStatus = 'unpaid' | 'partial' | 'paid';

export interface Registration {
  id: string;
  reference_code: string;
  category_id: string;
  category_ids: string[] | null;
  club_name: string;
  /** @deprecated Non più richiesto dal modulo; mantenuto per compatibilità con i dati esistenti. */
  team_name: string | null;
  city: string;
  colors: string | null;
  logo_url: string | null;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  players_count: number | null;
  notes: string | null;
  status: RegistrationStatus;
  payment_status: PaymentStatus;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Team {
  id: string;
  category_id: string;
  registration_id: string | null;
  name: string;
  club_name: string;
  city: string | null;
  colors: string | null;
  logo_url: string | null;
  coach_name: string | null;
  created_at: string;
}

export interface Group {
  id: string;
  category_id: string;
  name: string;
  sort_order: number;
  created_at: string;
}

export interface GroupTeam {
  group_id: string;
  team_id: string;
  seed_order: number;
}

export interface Pitch {
  id: string;
  name: string;
  surface: string | null;
  location: string | null;
  maps_url: string | null;
  notes: string | null;
}

export type MatchStatus = 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';

export interface Match {
  id: string;
  category_id: string;
  group_id: string | null;
  round_name: string;
  round_number: number;
  home_team_id: string | null;
  away_team_id: string | null;
  home_label: string | null;
  away_label: string | null;
  pitch_id: string | null;
  kickoff_at: string | null;
  home_score: number | null;
  away_score: number | null;
  home_penalties: number | null;
  away_penalties: number | null;
  status: MatchStatus;
  referee_name: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type CardType = 'yellow' | 'double_yellow' | 'red' | 'warning';
export type DisciplineRole = 'player' | 'coach' | 'staff';

export interface DisciplineEvent {
  id: string;
  category_id: string;
  match_id: string | null;
  team_id: string;
  player_name: string;
  shirt_number: number | null;
  role_type: DisciplineRole;
  card_type: CardType;
  minute: number | null;
  reason: string | null;
  suspension_matches: number;
  suspension_served: number;
  published: boolean;
  event_date: string;
  created_at: string;
}

export type BulletinType = 'official' | 'disciplinary' | 'schedule' | 'notice' | 'results';

export interface Bulletin {
  id: string;
  number: string;
  title: string;
  category_id: string | null;
  bulletin_type: BulletinType;
  body: string;
  is_published: boolean;
  is_pinned: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface StandingRow {
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  yellowCards: number;
  redCards: number;
  fairPlayPenalty: number;
}

export interface PlayerDisciplineSummary {
  key: string;
  categoryId: string;
  teamId: string;
  playerName: string;
  shirtNumber: number | null;
  roleType: DisciplineRole;
  yellows: number;
  doubleYellows: number;
  reds: number;
  warnings: number;
  totalSuspension: number;
  servedSuspension: number;
  remainingSuspension: number;
  isSuspended: boolean;
  isDiffidato: boolean;
}
