import type {
  Bulletin,
  Category,
  DisciplineEvent,
  Group,
  GroupTeam,
  Match,
  Pitch,
  Registration,
  Team,
} from '../types';
import {
  BULLETIN_TYPE_META,
  CARD_META,
  formatDate,
  formatDateTime,
  MATCH_STATUS_META,
  PAYMENT_STATUS_META,
  REGISTRATION_STATUS_META,
  ROLE_TYPE_LABELS,
} from './format';
import { getRegistrationCategoryNames } from './registrations';
import { computeStandings } from './tournament';

type CellValue = string | number | boolean | null | undefined;

export interface ExportTableData {
  filename: string;
  headers: string[];
  rows: CellValue[][];
}

/** Escape a single cell according to RFC 4180 CSV rules (also guards against spreadsheet formula injection). */
function escapeCsvCell(value: CellValue): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Mitigate formula injection when opened in Excel/Google Sheets.
  // Numbers (e.g. negative goal difference "-3") must stay numeric, so only text is prefixed.
  if (typeof value !== 'number' && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Escape a single cell for direct tab-separated paste into Google Sheets. */
function escapeTsvCell(value: CellValue): string {
  if (value === null || value === undefined) return '';
  let str = String(value).replace(/\t/g, ' ').replace(/\r?\n/g, ' | ');
  if (typeof value !== 'number' && /^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return str;
}

export function downloadCsv({ filename, headers, rows }: ExportTableData): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  // UTF-8 BOM ensures Excel and Google Sheets preserve Italian accents automatically
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function copyForGoogleSheets({ headers, rows }: ExportTableData): Promise<void> {
  const lines = [
    headers.map(escapeTsvCell).join('\t'),
    ...rows.map((r) => r.map(escapeTsvCell).join('\t')),
  ];
  await navigator.clipboard.writeText(lines.join('\n'));
}

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export function buildRegistrationsExport(
  registrations: Registration[],
  categoryMap: Map<string, Category>,
): ExportTableData {
  return {
    filename: `torneo-infiorata-iscrizioni-${todayStamp()}.csv`,
    headers: [
      'Codice pratica',
      'Stato',
      'Pagamento',
      'Categorie',
      'Società',
      'Città',
      'Colori sociali',
      'N° atleti',
      'Referente',
      'Email',
      'Telefono',
      'Note società',
      'Note interne',
      'Data richiesta',
    ],
    rows: registrations.map((r) => [
      r.reference_code,
      REGISTRATION_STATUS_META[r.status].label,
      PAYMENT_STATUS_META[r.payment_status].label,
      getRegistrationCategoryNames(r, categoryMap).join(', '),
      r.club_name,
      r.city,
      r.colors ?? '',
      r.players_count ?? '',
      r.contact_name,
      r.contact_email,
      r.contact_phone,
      r.notes ?? '',
      r.admin_notes ?? '',
      formatDate(r.created_at),
    ]),
  };
}

export function buildTeamsExport(
  teams: Team[],
  categoryMap: Map<string, Category>,
  groups: Group[],
  groupTeams: GroupTeam[],
): ExportTableData {
  const groupNameById = new Map(groups.map((g) => [g.id, g.name]));
  const groupByTeamId = new Map<string, string>();
  for (const gt of groupTeams) {
    const gName = groupNameById.get(gt.group_id);
    if (gName) groupByTeamId.set(gt.team_id, gName);
  }
  return {
    filename: `torneo-infiorata-squadre-${todayStamp()}.csv`,
    headers: ['Categoria', 'Girone', 'Squadra', 'Società', 'Città', 'Colori', 'Allenatore'],
    rows: teams.map((t) => [
      categoryMap.get(t.category_id)?.name ?? '',
      groupByTeamId.get(t.id) ?? 'Non assegnata',
      t.name,
      t.club_name,
      t.city ?? '',
      t.colors ?? '',
      t.coach_name ?? '',
    ]),
  };
}

export function buildMatchesExport(
  matches: Match[],
  categoryMap: Map<string, Category>,
  groupMap: Map<string, Group>,
  teamMap: Map<string, Team>,
  pitchMap: Map<string, Pitch>,
): ExportTableData {
  return {
    filename: `torneo-infiorata-calendario-${todayStamp()}.csv`,
    headers: [
      'Categoria',
      'Girone / Fase',
      'Turno',
      'Data e ora',
      'Campo',
      'Squadra Casa',
      'Squadra Ospite',
      'Gol Casa',
      'Gol Ospite',
      'Rigori Casa',
      'Rigori Ospite',
      'Stato',
      'Arbitro',
      'Note',
    ],
    rows: matches.map((m) => [
      categoryMap.get(m.category_id)?.name ?? '',
      m.group_id ? groupMap.get(m.group_id)?.name ?? '' : 'Fase Finale',
      m.round_name,
      formatDateTime(m.kickoff_at),
      m.pitch_id ? pitchMap.get(m.pitch_id)?.name ?? '' : '',
      (m.home_team_id ? teamMap.get(m.home_team_id)?.name : m.home_label) ?? 'TBD',
      (m.away_team_id ? teamMap.get(m.away_team_id)?.name : m.away_label) ?? 'TBD',
      m.home_score ?? '',
      m.away_score ?? '',
      m.home_penalties ?? '',
      m.away_penalties ?? '',
      MATCH_STATUS_META[m.status].label,
      m.referee_name ?? '',
      m.notes ?? '',
    ]),
  };
}

export function buildStandingsExport(
  categories: Category[],
  groups: Group[],
  groupTeams: GroupTeam[],
  teams: Team[],
  matches: Match[],
  disciplineEvents: DisciplineEvent[],
): ExportTableData {
  const rows: CellValue[][] = [];
  for (const cat of categories) {
    const catGroups = groups.filter((g) => g.category_id === cat.id);
    for (const grp of catGroups) {
      const assignedIds = new Set(
        groupTeams.filter((gt) => gt.group_id === grp.id).map((gt) => gt.team_id),
      );
      const grpTeams = teams.filter((t) => assignedIds.has(t.id));
      const grpMatches = matches.filter((m) => m.group_id === grp.id);
      const standings = computeStandings(
        grpTeams,
        grpMatches,
        cat,
        disciplineEvents.filter((e) => e.published),
      );
      standings.forEach((r, idx) => {
        rows.push([
          cat.name,
          grp.name,
          idx + 1,
          r.team.name,
          r.points,
          r.played,
          r.won,
          r.drawn,
          r.lost,
          r.goalsFor,
          r.goalsAgainst,
          r.goalDiff,
          r.fairPlayPenalty,
          r.yellowCards,
          r.redCards,
        ]);
      });
    }
  }

  return {
    filename: `torneo-infiorata-classifiche-${todayStamp()}.csv`,
    headers: [
      'Categoria',
      'Girone',
      'Posizione',
      'Squadra',
      'Pti',
      'G',
      'V',
      'N',
      'P',
      'GF',
      'GS',
      'DR',
      'Penalità Fair Play',
      'Gialli',
      'Rossi',
    ],
    rows,
  };
}

export function buildDisciplineExport(
  events: DisciplineEvent[],
  categoryMap: Map<string, Category>,
  teamMap: Map<string, Team>,
): ExportTableData {
  return {
    filename: `torneo-infiorata-disciplina-${todayStamp()}.csv`,
    headers: [
      'Data',
      'Categoria',
      'Squadra',
      'Atleta / Tecnico',
      'Maglia',
      'Ruolo',
      'Provvedimento',
      'Minuto',
      'Motivazione',
      'Giornate squalifica',
      'Giornate scontate',
      'Visibilità',
    ],
    rows: events.map((ev) => [
      formatDate(ev.event_date),
      categoryMap.get(ev.category_id)?.name ?? '',
      teamMap.get(ev.team_id)?.name ?? '',
      ev.player_name,
      ev.shirt_number ?? '',
      ROLE_TYPE_LABELS[ev.role_type],
      CARD_META[ev.card_type].label,
      ev.minute ?? '',
      ev.reason ?? '',
      ev.suspension_matches,
      ev.suspension_served,
      ev.published ? 'Pubblicato' : 'Bozza',
    ]),
  };
}

export function buildBulletinsExport(
  bulletins: Bulletin[],
  categoryMap: Map<string, Category>,
): ExportTableData {
  return {
    filename: `torneo-infiorata-comunicati-${todayStamp()}.csv`,
    headers: [
      'Numero',
      'Tipologia',
      'Categoria',
      'Titolo',
      'Stato',
      'In evidenza',
      'Data pubblicazione',
      'Testo',
    ],
    rows: bulletins.map((b) => [
      b.number,
      BULLETIN_TYPE_META[b.bulletin_type].label,
      b.category_id ? categoryMap.get(b.category_id)?.name ?? '' : 'Generale',
      b.title,
      b.is_published ? 'Pubblicato' : 'Bozza',
      b.is_pinned ? 'Sì' : 'No',
      formatDate(b.published_at ?? b.created_at),
      b.body,
    ]),
  };
}
