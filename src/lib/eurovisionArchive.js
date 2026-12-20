import { houseScores } from './fantasyDraft.js';

export const RESULT_CATEGORIES = [['partyGame', 'Party'], ['midWeight', 'Μεσαία'], ['heavyWeight', 'Βαριά']];

// Copy only public display fields: no voter emails, personal votes or mutable draft state.
export function createResultsSnapshot(year, results, state, frozenAt = new Date().toISOString()) {
  if (!Number.isInteger(year) || year < 2026) throw new Error('Μη έγκυρο έτος.');
  if (!results || RESULT_CATEGORIES.some(([key]) => !Array.isArray(results[key]))) throw new Error('Δεν φορτώθηκαν όλες οι κατηγορίες αποτελεσμάτων.');
  const scores = Object.fromEntries(RESULT_CATEGORIES.map(([key]) => [key, results[key].map(g => ({
    boardgame_id: Number(g.boardgame_id), name: g.name || `BGG #${g.boardgame_id}`, flag: g.flag || '', votes: Number(g.votes) || 0,
  })).sort((a, b) => b.votes - a.votes || b.boardgame_id - a.boardgame_id)]));
  if (!Object.values(scores).some(list => list.length)) throw new Error('Δεν υπάρχουν αποτελέσματα για οριστικοποίηση.');
  const houses = state ? houseScores(state.teams, state.picks, scores).map(h => ({ id: h.id, name: h.name, house: h.house, score: h.score })).sort((a, b) => b.score - a.score) : [];
  return { version: 1, year, frozen_at: frozenAt, scores, houses };
}

export function isResultsSnapshot(data) {
  return data?.version === 1 && Number.isInteger(data.year) && data.year >= 2026 &&
    typeof data.frozen_at === 'string' && RESULT_CATEGORIES.every(([key]) => Array.isArray(data.scores?.[key])) && Array.isArray(data.houses);
}
