import test from 'node:test';
import assert from 'node:assert/strict';
import { isParticipationOpen } from './eurovisionConfig.js';

test('Nominations lock when EUROVISION_PARTICIPATION_OPEN is off', () => {
  assert.equal(isParticipationOpen([{ config: 'EUROVISION_PARTICIPATION_OPEN', value: false }]), false);
});

test('Nominations stay open when the setting is on or missing', () => {
  assert.equal(isParticipationOpen([{ config: 'EUROVISION_PARTICIPATION_OPEN', value: true }]), true);
  assert.equal(isParticipationOpen([{ config: 'EUROVISION_SHOW_VOTES_LIST', value: false }]), true);
});
