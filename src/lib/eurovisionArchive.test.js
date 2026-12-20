import test from 'node:test';
import assert from 'node:assert/strict';
import { createResultsSnapshot, isResultsSnapshot } from './eurovisionArchive.js';

const results = () => ({ partyGame: [{ boardgame_id: 1, name: 'A', votes: 12, email: ['private@example.com'] }, { boardgame_id: 2, name: 'B', votes: 24 }], midWeight: [{ boardgame_id: 1, name: 'A', votes: 10 }], heavyWeight: [] });
test('Frozen results remain unchanged when live results and draft change', () => {
  const live = results();
  const state = { teams: Array.from({ length: 8 }, (_, house) => ({ id: house, house: house % 4, name: `House ${house}` })), picks: [{ id: 1, team: 0 }, { id: 2, team: 1 }] };
  const snapshot = createResultsSnapshot(2026, live, state);
  live.partyGame[0].votes = 100;
  state.teams[0].name = 'Changed';
  state.picks.length = 0;
  assert.equal(snapshot.scores.partyGame.find(g => g.boardgame_id === 1).votes, 12);
  assert.equal(snapshot.houses.find(h => h.id === 0).name, 'House 0');
  assert.equal(snapshot.houses.find(h => h.id === 0).score, 22);
  assert.equal(snapshot.houses.length, 4);
  assert.equal(JSON.stringify(snapshot).includes('private@example.com'), false);
});
test('Every future year has its own snapshot, with scores sorted descending', () => {
  for (const year of [2026, 2027, 2030]) {
    const snapshot = createResultsSnapshot(year, results(), null);
    assert.equal(snapshot.year, year);
    assert.equal(isResultsSnapshot(snapshot), true);
    assert.deepEqual(snapshot.scores.partyGame.map(g => g.boardgame_id), [2, 1]);
  }
});
test('Missing categories, empty results and invalid years cannot be frozen', () => {
  assert.throws(() => createResultsSnapshot(2025, results(), null));
  assert.throws(() => createResultsSnapshot(2026, { partyGame: [] }, null));
  assert.throws(() => createResultsSnapshot(2026, { partyGame: [], midWeight: [], heavyWeight: [] }, null));
  assert.equal(isResultsSnapshot({ year: 2026 }), false);
});
