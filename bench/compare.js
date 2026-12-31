import assert from 'node:assert/strict';
import { cpus } from 'node:os';
import StreamSearch from 'streamsearch';
import { BloodStream } from '@netshlabs/bloodstream';
import { fixtures } from './fixtures.js';

function countMatches(data, needle) {
  let count = 0;
  let pos = 0;
  while ((pos = data.indexOf(needle, pos)) !== -1) {
    count++;
    pos += needle.length;
  }
  return count;
}

function runners(needle, chunks) {
  const blood = new BloodStream(needle);
  const baseline = new StreamSearch(needle, () => {});
  return [
    () => {
      blood.reset();
      let count = 0;
      for (const chunk of chunks) count += blood.push(chunk).length;
      return count;
    },
    () => {
      baseline.reset();
      for (const chunk of chunks) baseline.push(chunk);
      return baseline.matches;
    },
  ];
}

function sample(run, expected, bytes) {
  let iterations = 0;
  let total = 0;
  const start = performance.now();
  let elapsed;
  do {
    total += run();
    iterations++;
    elapsed = performance.now() - start;
  } while (elapsed < 25);
  assert.equal(total, expected * iterations);
  return (bytes * iterations / (1024 * 1024)) / (elapsed / 1000);
}

function summarize(values) {
  values.sort((a, b) => a - b);
  const median = values[Math.floor(values.length / 2)];
  const range = [values[0], values.at(-1)].map(Math.round).join('..');
  return { median, range };
}

function compare(name, data, needle, size) {
  const chunks = [];
  for (let i = 0; i < data.length; i += size) chunks.push(data.subarray(i, i + size));
  const expected = countMatches(data, needle);
  const run = runners(needle, chunks);
  for (const fn of run) {
    assert.equal(fn(), expected, name);
    sample(fn, expected, data.length);
  }
  const samples = [[], []];
  for (let round = 0; round < 7; round++) {
    for (const i of round % 2 ? [1, 0] : [0, 1]) {
      samples[i].push(sample(run[i], expected, data.length));
    }
  }
  const [blood, baseline] = samples.map(summarize);
  return {
    workload: name, chunk: size, matches: expected,
    BloodStream: Math.round(blood.median), bloodRange: blood.range,
    streamsearch: Math.round(baseline.median), baselineRange: baseline.range,
    ratio: (blood.median / baseline.median).toFixed(2) + 'x',
  };
}

console.log(process.version, process.platform, process.arch, cpus()[0].model);
console.log('Median MiB/s over 7 samples. Chunk sizes in bytes.');
console.table(Array.from(fixtures(), args => compare(...args)));
