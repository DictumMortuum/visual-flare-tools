import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUSES, DEFAULT_GAMES_PER_TEAM, snakeTeam, nominatedGames, draftGame } from './fantasyDraft.js';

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