import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {community, coverageAt, coverageSeries} from '../web/coverage-model.mjs';
import {probeFeet} from '../web/model.mjs';

const records = JSON.parse(readFileSync(new URL('../web/data/logs.json', import.meta.url)));
test('exact Langley place excludes Township Of Langley and namesakes', () => {
  const sample = records.filter(log => community(log) === 'Langley');
  assert.equal(sample.length, 17);
  assert.equal(community({province:'ON', place:'Langley'}), 'ON-Langley');
  for (const [m, described, uncertain, ended] of [[20, 13, 1, 3], [40, 10, 0, 7], [60, 5, 0, 12]]) {
    const feet = probeFeet(String(m), 'm');
    assert.deepEqual(coverageAt(sample, feet), {described, uncertain, missing:0, ended});
    const series = coverageSeries(sample);
    assert.equal(series.filter(row => row.feet <= feet).at(-1).described, described);
  }
});

test('gaps can resume, overlapping or unknown material is uncertain and bottoms end coverage', () => {
  const logs = [
    {layers:[[0,2,'sand'], [2.01,4,'clay']]},
    {layers:[[1,3,'rock / unknown'],[2,4,'gravel']]},
    {layers:[]}
  ];
  const series = coverageSeries(logs);
  assert.deepEqual(series.map(row => row.feet), [0,1,2,2.01,3,4]);
  assert.deepEqual(series[2], {feet:2, described:0, missing:2, uncertain:1, ended:0});
  assert.equal(series[3].described, 1);
  assert.equal(series[4].described, 2);
  assert.deepEqual(series[5], {feet:4, described:0, missing:1, uncertain:0, ended:2});
  assert.equal(coverageAt(logs, 4.001).ended, 2);
});
