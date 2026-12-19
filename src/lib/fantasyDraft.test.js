import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUSES, DEFAULT_GAMES_PER_TEAM, snakeTeam, nominatedGames, draftGame, normalizeDraftRounds, sortDraftGames, restoreDraftState, houseScores, nextSlot, removePick } from './fantasyDraft.js';

test('Games per team decrement from 10 to 9 without a nomination-based cap', () => {
  assert.equal(normalizeDraftRounds(10 - 1), 9);
  assert.equal(normalizeDraftRounds(100), 100);
  assert.equal(normalizeDraftRounds(0), 1);
});

test('Game sorting is descending, places missing values last and preserves the input', () => {
  const games = [{ id: 1, name: 'A', weight: 2, rating: 9, year: 2020 }, { id: 2, name: 'B', bgg_weight: 4, rating: 7, year: 2024 }, { id: 3, name: 'C' }];
  assert.deepEqual(sortDraftGames(games).map(g => g.id), [2, 1, 3]);
  assert.deepEqual(sortDraftGames(games, 'rating').map(g => g.id), [1, 2, 3]);
  assert.deepEqual(sortDraftGames(games, 'year').map(g => g.id), [2, 1, 3]);
  assert.deepEqual(games.map(g => g.id), [1, 2, 3]);
});

test('Browser snapshot restores teams, rounds and snake picks, and rejects corrupt progress', () => {
  const state = { teams: HOUSES.map((name, house) => ({ id: house, name, house })), rounds: 10, started: true, picks: [{ id: 1, team: 0 }], search: 'Catan', category: 'all', sort: 'weight' };
  assert.deepEqual(restoreDraftState(JSON.stringify(state)), state);
  assert.equal(restoreDraftState('broken JSON'), null);
  assert.equal(restoreDraftState(JSON.stringify({ ...state, picks: [{ id: 1, team: 9 }] })), null);
  assert.equal(restoreDraftState(null), null);
});

test('Draft defaults to ten games per team and stops at that limit', () => {
  assert.equal(DEFAULT_GAMES_PER_TEAM, 10);
  const games = Array.from({ length: 41 }, (_, i) => ({ id: i + 1 }));
  let picks = [];
  for (const game of games) picks = draftGame(picks, games, game.id, 4, DEFAULT_GAMES_PER_TEAM);
  assert.equal(picks.length, 40);
  for (let team = 0; team < 4; team++) assert.equal(picks.filter(p => p.team === team).length, 10);
});

test('Four initial teams use the Harry Potter houses', () => {
  assert.deepEqual(HOUSES, ['Gryffindor', 'Slytherin', 'Ravenclaw', 'Hufflepuff']);
});
test('Snake reverses every round and gives the end team consecutive picks', () => {
  assert.deepEqual(Array.from({ length: 12 }, (_, i) => snakeTeam(i, 4)), [0, 1, 2, 3, 3, 2, 1, 0, 0, 1, 2, 3]);
});
test('Only unique Eurovision nominations can be drafted, once per game', () => {
  const games = nominatedGames([{ boardgame_id: 1 }, { boardgame_id: 1 }, { boardgame_id: 2 }]);
  assert.deepEqual(games.map(g => g.id), [1, 2]);
  const picks = draftGame([], games, 1, 2, 1);
  assert.deepEqual(picks, [{ id: 1, team: 0 }]);
  assert.equal(draftGame(picks, games, 1, 2, 1), picks);
  assert.equal(draftGame(picks, games, 99, 2, 1), picks);
  const complete = draftGame(picks, games, 2, 2, 1);
  assert.equal(draftGame(complete, games, 1, 2, 1), complete);
});
test('house score sums the votes of drafted games across categories', () => {
  const teams = [{ id: 0, name: 'G', house: 0 }, { id: 1, name: 'S', house: 1 }];
  const picks = [{ id: 1, team: 0 }, { id: 2, team: 1 }, { id: 3, team: 1 }, { id: 4, team: 0 }];
  const results = { partyGame: [{ boardgame_id: 1, votes: 12 }], midWeight: [{ boardgame_id: 2, votes: 8 }], heavyWeight: [{ boardgame_id: 3, votes: 10 }, { boardgame_id: 4, votes: 5 }] };
  assert.deepEqual(houseScores(teams, picks, results).map(t => t.score), [17, 18]);
  assert.deepEqual(houseScores(teams, picks, {}).map(t => t.score), [0, 0]);
});

const rmGames = [1, 2, 3, 4, 5].map(id => ({ id, name: `G${id}` }));
test('Results show only the four original teams even when eight teams are saved', () => {
  const teams = Array.from({ length: 8 }, (_, id) => ({ id, name: id < 4 ? HOUSES[id] : `Team ${id + 1}`, house: id % 4 }));
  const picks = teams.map((_, team) => ({ id: team + 1, team }));
  const results = { partyGame: picks.map(p => ({ boardgame_id: p.id, votes: (p.team + 1) * 12 })) };
  const scores = houseScores(teams, picks, results);
  assert.deepEqual(scores.map(t => t.name), HOUSES);
  assert.deepEqual(scores.map(t => t.score), [12, 24, 36, 48]);
  assert.equal(teams.length, 8);
  assert.equal(picks.length, 8);
});
test('A team whose pick is removed picks again before the draft moves on', () => {
  let picks = [];
  for (const id of [1, 2, 3]) picks = draftGame(picks, rmGames, id, 2, 2);
  picks = removePick(picks, 1);
  assert.equal(nextSlot(picks, 2, 2), 0);
  picks = draftGame(picks, rmGames, 4, 2, 2);
  assert.equal(picks.find(p => p.id === 4).team, 0);
  assert.equal(nextSlot(picks, 2, 2), 3);
});
test('A saved draft with a removed pick in the middle still restores', () => {
  const state = { teams: [{ id: 1, name: 'A', house: 0 }, { id: 2, name: 'B', house: 1 }], rounds: 2, started: true, picks: [{ id: 2, team: 1 }, { id: 3, team: 1 }] };
  assert.notEqual(restoreDraftState(JSON.stringify(state)), null);
});
