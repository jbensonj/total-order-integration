import assert from 'node:assert/strict';
import test from 'node:test';
import { readSchedule } from '../../src/planner/model/schedule.ts';
import { dateLabel, groupHistory, rangeLabels } from '../../src/planner/ui/history-layout.ts';

const rows = readSchedule(undefined, new Date('2027-01-14T12:00:00Z')).entries;
const alice = rows.find(entry => entry.patch === '3.4' && entry.characterName === 'Alice Thymefield')!;
const kafka = rows.find(entry => entry.patch === '3.4' && entry.characterName === 'Kafka')!;

test('concurrent 3.4 offers share one phase marker while retaining their own dates, status and banner IDs', () => {
  const phases = groupHistory(rows).find(patch => patch.name === '3.4')!.phases;
  assert.deepEqual(phases.map(phase => phase.number), [1, 2]);
  const second = phases[1];
  assert.equal(second.start, '2027-01-01');
  assert.equal(second.end, '2027-01-12');
  assert.deepEqual(second.entries.map(entry => [entry.id, entry.engineAppearanceId, entry.endDate, entry.status]), [
    [kafka.id, kafka.engineAppearanceId, '2027-01-21', 'current'],
    [alice.id, alice.engineAppearanceId, '2027-01-12', 'past'],
  ]);
});

test('debut order is local to each phase and preserves the engine attached to each agent', () => {
  const archive = groupHistory([...rows].reverse());
  const phases = archive.find(patch => patch.name === '3.3')!.phases;
  assert.deepEqual(phases.map(phase => [phase.number, phase.start]), [[1,'2026-10-21'], [2,'2026-11-11']]);
  assert.deepEqual(phases.map(phase => phase.entries.map(entry => [entry.characterName, entry.engineName])), [
    [['Phoenix','Plume of Rebirth'],['Velina Airgid','Joyau Dore']],
    [['Severian','Incarcerating Grip'],['Norma Hollowell','Chief Sidekick']],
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

test('year labels follow the planner clock and stay unambiguous across New Year', () => {
  assert.deepEqual(rangeLabels('2026-07-03','2026-07-20',2026), { first:'Jul 3', last:'20' });
  assert.deepEqual(rangeLabels('2025-07-03','2025-07-20',2026), { first:'Jul 3', last:'20, 2025' });
  assert.deepEqual(rangeLabels('2027-01-01','2027-01-12',2026), { first:'Jan 1', last:'12, 2027' });
  assert.deepEqual(rangeLabels('2026-12-02','2027-01-12',2026), { first:'Dec 2', last:'Jan 12, 2027' });
  assert.deepEqual(rangeLabels('2026-12-02','2027-01-12',2027), { first:'Dec 2, 2026', last:'Jan 12' });
  assert.deepEqual(rangeLabels('2024-12-02','2025-01-12',2026), { first:'Dec 2, 2024', last:'Jan 12, 2025' });
  assert.equal(dateLabel('2027-01-21',2026,'2027-01-12'), 'Jan 21');
  assert.equal(dateLabel('2027-01-21',2026,'2026-12-31'), 'Jan 21, 2027');
});
