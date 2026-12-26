import type {
  Category,
  DisciplineEvent,
  Match,
  PlayerDisciplineSummary,
  StandingRow,
  Team,
} from '../types';

/**
 * Computes standings for a single group using category point rules and
 * deterministic tiebreakers:
 * 1. Points
 * 2. Mini-league among all teams tied on points (points, goal difference, goals scored
 *    in the matches played only between those teams) — avoids cyclic pairwise comparisons
 * 3. Overall goal difference
 * 4. Overall goals scored
 * 5. Fair Play penalty (lower is better: yellow = 1, double_yellow = 2, red = 3)
 * 6. Alphabetical team name
 */
export function computeStandings(
  teams: Team[],
  matches: Match[],
  category: Category,
  disciplineEvents: DisciplineEvent[],
): StandingRow[] {
  const rowsMap = new Map<string, StandingRow>();
  for (const team of teams) {
    rowsMap.set(team.id, {
      team,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
      yellowCards: 0,
      redCards: 0,
      fairPlayPenalty: 0,
    });
  }

  const finishedMatches = matches.filter(
    (m) =>
      m.status === 'finished' &&
      m.home_team_id &&
      m.away_team_id &&
      m.home_score !== null &&
      m.away_score !== null &&
      rowsMap.has(m.home_team_id) &&
      rowsMap.has(m.away_team_id),
  );

  for (const m of finishedMatches) {
    const home = rowsMap.get(m.home_team_id!)!;
    const away = rowsMap.get(m.away_team_id!)!;
    const hs = m.home_score!;
    const as = m.away_score!;

    home.played += 1;
    away.played += 1;
    home.goalsFor += hs;
    home.goalsAgainst += as;
    away.goalsFor += as;
    away.goalsAgainst += hs;

    if (hs > as) {
      home.won += 1;
      away.lost += 1;
      home.points += category.win_points;
      away.points += category.loss_points;
    } else if (hs < as) {
      away.won += 1;
      home.lost += 1;
      away.points += category.win_points;
      home.points += category.loss_points;
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += category.draw_points;
      away.points += category.draw_points;
    }
  }

  // Fair play cards scoped to the group's matches (or team in this category)
  const groupMatchIds = new Set(matches.map((m) => m.id));
  for (const ev of disciplineEvents) {
    const row = rowsMap.get(ev.team_id);
    if (!row) continue;
    if (ev.match_id && groupMatchIds.size > 0 && !groupMatchIds.has(ev.match_id)) {
      continue;
    }
    if (ev.card_type === 'yellow') {
      row.yellowCards += 1;
      row.fairPlayPenalty += 1;
    } else if (ev.card_type === 'double_yellow') {
      row.redCards += 1;
      row.fairPlayPenalty += 2;
    } else if (ev.card_type === 'red') {
      row.redCards += 1;
      row.fairPlayPenalty += 3;
    }
  }

  const rows = Array.from(rowsMap.values());
  for (const r of rows) {
    r.goalDiff = r.goalsFor - r.goalsAgainst;
  }

  // Mini-league stats computed only on matches between the teams tied on points.
  const miniLeague = (tiedIds: string[]) => {
    const ids = new Set(tiedIds);
    const stats = new Map<string, { points: number; goalDiff: number; goalsFor: number }>();
    for (const id of tiedIds) stats.set(id, { points: 0, goalDiff: 0, goalsFor: 0 });

    for (const m of finishedMatches) {
      if (!ids.has(m.home_team_id!) || !ids.has(m.away_team_id!)) continue;
      const hs = m.home_score!;
      const as = m.away_score!;
      const home = stats.get(m.home_team_id!)!;
      const away = stats.get(m.away_team_id!)!;
      home.goalsFor += hs;
      home.goalDiff += hs - as;
      away.goalsFor += as;
      away.goalDiff += as - hs;
      if (hs > as) {
        home.points += category.win_points;
        away.points += category.loss_points;
      } else if (hs < as) {
        away.points += category.win_points;
        home.points += category.loss_points;
      } else {
        home.points += category.draw_points;
        away.points += category.draw_points;
      }
    }
    return stats;
  };

  const compareOverall = (a: StandingRow, b: StandingRow): number => {
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    if (a.fairPlayPenalty !== b.fairPlayPenalty) return a.fairPlayPenalty - b.fairPlayPenalty;
    return a.team.name.localeCompare(b.team.name, 'it');
  };

  rows.sort((a, b) => b.points - a.points);

  const sorted: StandingRow[] = [];
  let start = 0;
  while (start < rows.length) {
    let end = start + 1;
    while (end < rows.length && rows[end].points === rows[start].points) end += 1;
    const group = rows.slice(start, end);
    if (group.length > 1) {
      const mini = miniLeague(group.map((r) => r.team.id));
      group.sort((a, b) => {
        const ma = mini.get(a.team.id)!;
        const mb = mini.get(b.team.id)!;
        if (mb.points !== ma.points) return mb.points - ma.points;
        if (mb.goalDiff !== ma.goalDiff) return mb.goalDiff - ma.goalDiff;
        if (mb.goalsFor !== ma.goalsFor) return mb.goalsFor - ma.goalsFor;
        return compareOverall(a, b);
      });
    }
    sorted.push(...group);
    start = end;
  }

  return sorted;
}

/**
 * Aggregates discipline events by player/team/category to highlight
 * active suspensions and players one yellow card away from suspension (diffidati).
 */
export function computeDisciplineSummaries(
  events: DisciplineEvent[],
  categories: Category[],
): PlayerDisciplineSummary[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const map = new Map<string, PlayerDisciplineSummary>();

  for (const ev of events) {
    const normalizedName = ev.player_name.trim().toLowerCase();
    const key = `${ev.category_id}::${ev.team_id}::${normalizedName}`;
    let entry = map.get(key);
    if (!entry) {
      entry = {
        key,
        categoryId: ev.category_id,
        teamId: ev.team_id,
        playerName: ev.player_name.trim(),
        shirtNumber: ev.shirt_number,
        roleType: ev.role_type,
        yellows: 0,
        doubleYellows: 0,
        reds: 0,
        warnings: 0,
        totalSuspension: 0,
        servedSuspension: 0,
        remainingSuspension: 0,
        isSuspended: false,
        isDiffidato: false,
      };
      map.set(key, entry);
    }
    if (entry.shirtNumber === null && ev.shirt_number !== null) {
      entry.shirtNumber = ev.shirt_number;
    }
    if (ev.card_type === 'yellow') entry.yellows += 1;
    else if (ev.card_type === 'double_yellow') entry.doubleYellows += 1;
    else if (ev.card_type === 'red') entry.reds += 1;
    else entry.warnings += 1;

    entry.totalSuspension += ev.suspension_matches;
    entry.servedSuspension += ev.suspension_served;
  }

  // Automatic bans triggered by accumulated yellow cards. Normally the admin form stores the
  // ban directly on the threshold-crossing yellow event (suspension_matches >= 1); this fallback
  // also covers imported/legacy events where that field was left at 0, avoiding double counting.
  const recordedYellowBans = new Map<string, number>();
  for (const ev of events) {
    if (ev.card_type !== 'yellow' || ev.suspension_matches <= 0) continue;
    const normalizedName = ev.player_name.trim().toLowerCase();
    const key = `${ev.category_id}::${ev.team_id}::${normalizedName}`;
    recordedYellowBans.set(key, (recordedYellowBans.get(key) ?? 0) + ev.suspension_matches);
  }

  const summaries = Array.from(map.values());
  for (const s of summaries) {
    const cat = catMap.get(s.categoryId);
    const rawThreshold = cat?.yellow_cards_suspension ?? 2;
    // A threshold of 0 (or invalid) disables automatic yellow-card bans.
    const threshold =
      Number.isFinite(rawThreshold) && rawThreshold > 0 ? Math.floor(rawThreshold) : 0;

    if (threshold > 0) {
      const bansFromYellows = Math.floor(s.yellows / threshold);
      const alreadyRecorded = recordedYellowBans.get(s.key) ?? 0;
      s.totalSuspension += Math.max(0, bansFromYellows - alreadyRecorded);
    }

    s.remainingSuspension = Math.max(0, s.totalSuspension - s.servedSuspension);
    s.isSuspended = s.remainingSuspension > 0;
    // With a threshold of 1 every booking triggers a suspension, so there is no "diffida" state.
    s.isDiffidato =
      !s.isSuspended &&
      threshold > 1 &&
      s.yellows > 0 &&
      s.yellows % threshold === threshold - 1;
  }

  summaries.sort((a, b) => {
    if (a.isSuspended !== b.isSuspended) return a.isSuspended ? -1 : 1;
    if (a.isDiffidato !== b.isDiffidato) return a.isDiffidato ? -1 : 1;
    if (b.reds !== a.reds) return b.reds - a.reds;
    if (b.yellows !== a.yellows) return b.yellows - a.yellows;
    return a.playerName.localeCompare(b.playerName, 'it');
  });

  return summaries;
}

/**
 * Generates a single round-robin schedule (circle method / Berger tables)
 * for the given team IDs. Returns matches grouped by roundNumber (1..N-1).
 */
export function generateRoundRobin(
  teamIds: string[],
): Array<{ roundNumber: number; homeTeamId: string; awayTeamId: string }> {
  if (teamIds.length < 2) return [];
  const teamCount = teamIds.length;
  const indexById = new Map(teamIds.map((id, idx) => [id, idx]));

  const list: Array<string | null> = [...teamIds];
  if (list.length % 2 === 1) list.push(null); // bye
  const n = list.length;
  const rounds = n - 1;
  const half = n / 2;

  /**
   * Balanced home/away orientation of the complete graph:
   * - odd team count: regular tournament (every team gets exactly (m-1)/2 home games)
   * - even team count: regular tournament among the first m-1 teams, then the last team
   *   alternates home/away against them (every team differs by at most 1 home/away).
   */
  const orient = (a: string, b: string): { homeTeamId: string; awayTeamId: string } => {
    const ia = indexById.get(a)!;
    const ib = indexById.get(b)!;

    let aHome: boolean;
    if (teamCount % 2 === 1) {
      const diff = (ib - ia + teamCount) % teamCount;
      aHome = diff >= 1 && diff <= (teamCount - 1) / 2;
    } else {
      const extraIdx = teamCount - 1;
      if (ia === extraIdx || ib === extraIdx) {
        const otherIdx = ia === extraIdx ? ib : ia;
        // extra team hosts even-indexed opponents (exactly teamCount/2 home games)
        const extraHome = otherIdx % 2 === 0;
        const aIsExtra = ia === extraIdx;
        aHome = extraHome === aIsExtra;
      } else {
        const mod = teamCount - 1;
        const diff = (ib - ia + mod) % mod;
        aHome = diff >= 1 && diff <= (mod - 1) / 2;
      }
    }

    return aHome ? { homeTeamId: a, awayTeamId: b } : { homeTeamId: b, awayTeamId: a };
  };

  const result: Array<{ roundNumber: number; homeTeamId: string; awayTeamId: string }> = [];

  for (let round = 0; round < rounds; round++) {
    for (let i = 0; i < half; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (!a || !b) continue;
      result.push({ roundNumber: round + 1, ...orient(a, b) });
    }
    // Rotate all except index 0
    const fixed = list[0];
    const rest = list.slice(1);
    const last = rest.pop()!;
    rest.unshift(last);
    list.splice(0, list.length, fixed, ...rest);
  }

  return result;
}

/**
 * Generates a readable registration receipt code like INF-2026-4829-7F3K.
 * The 4-digit suffix keeps codes short, the random base36 block makes collisions negligible
 * (a unique-violation retry is still handled by the registration form).
 */
export function generateReferenceCode(year = new Date().getFullYear()): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  // 3 random base36 chars (~46k combinations), avoiding ambiguous characters.
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 3; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `INF-${year}-${num}-${suffix}`;
}

/** Builds a draft official disciplinary bulletin from active DB records */
export function buildDisciplinaryDraftText(params: {
  categoryName: string | null;
  summaries: PlayerDisciplineSummary[];
  events: DisciplineEvent[];
  teamMap: Map<string, Team>;
}): { title: string; body: string } {
  const { categoryName, summaries, events, teamMap } = params;
  const todayStr = new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const suspended = summaries.filter((s) => s.isSuspended);
  const diffidati = summaries.filter((s) => s.isDiffidato);
  const warningsOnly = events.filter((e) => e.card_type === 'warning').slice(0, 10);

  const lines: string[] = [
    `Visti i referti arbitrali pervenuti alla Direzione del Torneo in data ${todayStr}${categoryName ? ` (Categoria: ${categoryName})` : ''}, si adottano i seguenti provvedimenti disciplinari:`,
    '',
  ];

  lines.push('SQUALIFICHE IN CORSO:');
  if (suspended.length === 0) {
    lines.push('- Nessuna squalifica attiva.');
  } else {
    for (const s of suspended) {
      const teamName = teamMap.get(s.teamId)?.name ?? 'Squadra';
      const shirt = s.shirtNumber !== null ? `, #${s.shirtNumber}` : '';
      lines.push(
        `- ${s.playerName} (${teamName}${shirt}) — ${s.remainingSuspension} giorn. residua/e da scontare`,
      );
    }
  }

  lines.push('');
  lines.push('DIFFIDATI (alla prossima ammonizione scatterà la squalifica):');
  if (diffidati.length === 0) {
    lines.push('- Nessun atleta/tecnico in diffida.');
  } else {
    for (const d of diffidati) {
      const teamName = teamMap.get(d.teamId)?.name ?? 'Squadra';
      const shirt = d.shirtNumber !== null ? `, #${d.shirtNumber}` : '';
      lines.push(`- ${d.playerName} (${teamName}${shirt}) — ${d.yellows} ammonizione/i`);
    }
  }

  if (warningsOnly.length > 0) {
    lines.push('');
    lines.push('RICHIAMI E AMMONIZIONI CON DIFFIDA:');
    for (const w of warningsOnly) {
      const teamName = teamMap.get(w.team_id)?.name ?? 'Squadra';
      lines.push(
        `- ${w.player_name} (${teamName})${w.reason ? `: ${w.reason}` : ''}`,
      );
    }
  }

  lines.push('');
  lines.push('I provvedimenti hanno effetto immediato dalla gara successiva alla pubblicazione.');

  return {
    title: categoryName
      ? `Provvedimenti disciplinari — ${categoryName}`
      : 'Provvedimenti disciplinari ufficiali',
    body: lines.join('\n'),
  };
}
