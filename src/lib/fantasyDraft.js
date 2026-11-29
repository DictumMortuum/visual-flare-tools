export const HOUSES = ['Gryffindor', 'Slytherin', 'Ravenclaw', 'Hufflepuff'];
export const DEFAULT_GAMES_PER_TEAM = 10;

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

export function draftGame(picks, games, id, teamCount, rounds) {
  if (picks.length >= teamCount * rounds || picks.some(p => p.id === id) || !games.some(g => g.id === id)) return picks;
  return [...picks, { id, team: snakeTeam(picks.length, teamCount) }];
}