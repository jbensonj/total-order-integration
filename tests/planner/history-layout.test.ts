import assert from 'node:assert/strict';
import test from 'node:test';
import { readSchedule } from '../../src/planner/model/schedule.ts';
import { groupHistory } from '../../src/planner/ui/history-layout.ts';

const rows = readSchedule(undefined, new Date('2027-01-14T12:00:00Z')).entries;
const alice = rows.find(entry => entry.patch === '3.4' && entry.characterName === 'Alice Thymefield')!;
const kafka = rows.find(entry => entry.patch === '3.4' && entry.characterName === 'Kafka')!;

test('concurrent 3.4 offers share one phase marker while retaining their own dates, status and banner IDs', () => {
  const [{phases}] = groupHistory([kafka, alice]);
  assert.equal(phases.length, 1);
  assert.equal(phases[0].start, '2027-01-01');
  assert.equal(phases[0].end, null);
  assert.deepEqual(phases[0].entries.map(entry => [entry.id, entry.engineAppearanceId, entry.endDate, entry.status]), [
    [alice.id, alice.engineAppearanceId, '2027-01-12', 'past'],
    [kafka.id, kafka.engineAppearanceId, '2027-01-21', 'current'],
  ]);
});

test('a marker with one end date keeps its shared range; other channels, starts and unknown phases stay distinct', () => {
  const sameEnd = {...kafka, endDate:alice.endDate};
  const channels = groupHistory([alice, sameEnd, {...sameEnd, channel:'rescreening'},
    {...alice, startDate:'2027-01-02'}, {...alice, phase:null}, {...kafka, phase:null}])[0].phases;
  assert.equal(channels.length, 5);
  assert.equal(channels[0].end, alice.endDate);
  assert.equal(channels.find(phase => phase.number === 2 && phase.channel === 'limited')?.entries.length, 2);
  assert.equal(channels.filter(phase => phase.number === null).length, 2);
});
