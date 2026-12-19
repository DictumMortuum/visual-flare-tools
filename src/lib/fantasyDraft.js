export const HOUSES = ['Gryffindor', 'Slytherin', 'Ravenclaw', 'Hufflepuff'];
export const DEFAULT_GAMES_PER_TEAM = 10;

export function normalizeDraftRounds(value) {
  const rounds = Number(value);
  return Number.isFinite(rounds) ? Math.max(1, Math.floor(rounds)) : DEFAULT_GAMES_PER_TEAM;
}

export function sortDraftGames(games, field = 'weight') {
  const fields = {
    weight: ['bgg_weight', 'avg_weight', 'bgg_complexity', 'weight'],
    rating: ['bgg_rating', 'bgg_average_rating', 'rating'],
    year: ['year'],
  };
  const value = game => {
    for (const key of fields[field] || fields.weight) {
      const number = Number(game[key]);
      if (Number.isFinite(number) && number > 0) return number;
    }
    return 0;
  };
  return [...games].sort((a, b) => value(b) - value(a) || a.name.localeCompare(b.name));
}

export function restoreDraftState(raw) {
  try {
    const state = JSON.parse(raw);
    if (!state || !Array.isArray(state.teams) || state.teams.length < 2 ||
      state.teams.some(t => !t || !['string', 'number'].includes(typeof t.id) || typeof t.name !== 'string' || !Number.isInteger(t.house) || t.house < 0 || t.house > 3) ||
      new Set(state.teams.map(t => t.id)).size !== state.teams.length ||
      !Number.isInteger(state.rounds) || state.rounds < 1 || typeof state.started !== 'boolean' ||
      !Array.isArray(state.picks) || state.picks.length > state.teams.length * state.rounds ||
      state.picks.some(p => !p || !Number.isInteger(p.id) || p.id <= 0 || !Number.isInteger(p.team) || p.team < 0 || p.team >= state.teams.length) ||
      state.teams.some((_, team) => state.picks.filter(p => p.team === team).length > state.rounds) ||
      new Set(state.picks.map(p => p.id)).size !== state.picks.length || (!state.started && state.picks.length)) return null;
    return state;
  } catch {
    return null;
  }
}

export function snakeTeam(pick, teamCount) {
  if (teamCount < 1) return null;
  const round = Math.floor(pick / teamCount);
  const position = pick % teamCount;
  return round % 2 === 0 ? position : teamCount - 1 - position;
}

export function nominatedGames(nominations) {
  const games = new Map();
  for (const nomination of Array.isArray(nominations) ? nominations : []) {
    const id = Number(nomination.boardgame_id);
    if (!Number.isInteger(id) || id <= 0 || games.has(id)) continue;
    const game = nomination.boardgame || {};
    games.set(id, { ...game, id, name: game.name || nomination.name || `BGG #${id}`, category: nomination.category });
  }
  return [...games.values()];
}

// Earliest snake slot whose team is still owed a pick, so a removed pick is refilled by the same team first.
export function nextSlot(picks, teamCount, rounds) {
  const counts = new Array(teamCount).fill(0);
  for (const p of picks) counts[p.team] = (counts[p.team] || 0) + 1;
  const seen = new Array(teamCount).fill(0);
  for (let slot = 0; slot < teamCount * rounds; slot++) {
    const team = snakeTeam(slot, teamCount);
    seen[team]++;
    if (counts[team] < seen[team]) return slot;
  }
  return null;
}

export function draftGame(picks, games, id, teamCount, rounds) {
  const slot = nextSlot(picks, teamCount, rounds);
  if (slot === null || picks.some(p => p.id === id) || !games.some(g => g.id === id)) return picks;
  return [...picks, { id, team: snakeTeam(slot, teamCount) }];
}

export const removePick = (picks, id) => picks.filter(p => p.id !== id);
// Results show only the four original teams, without changing the saved draft.
// Total votes per team: sum of the votes of every game the team drafted, across all categories.
export function houseScores(teams, picks, results) {
  const votes = new Map();
  for (const list of Object.values(results || {})) {
    for (const game of Array.isArray(list) ? list : []) { const id = Number(game.boardgame_id); votes.set(id, (votes.get(id) || 0) + (Number(game.votes) || 0)); }
  }
  return teams.slice(0, HOUSES.length).map((team, index) => ({
    ...team,
    score: picks.filter(p => p.team === index).reduce((sum, p) => sum + (votes.get(p.id) || 0), 0),
  }));
}
