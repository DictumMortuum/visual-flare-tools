import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUSES, snakeTeam, nominatedGames, draftGame } from './fantasyDraft.js';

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