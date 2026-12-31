import assert from 'node:assert/strict';
import test from 'node:test';
import { BloodStream } from '@netshlabs/bloodstream';

function expected(data, needle) {
  const starts = [];
  let pos = 0;
  while ((pos = data.indexOf(needle, pos)) !== -1) {
    starts.push(pos);
    pos += needle.length;
  }
  return starts;
}

test('reports byte starts on the push that completes each match', () => {
  const search = new BloodStream(Uint8Array.of(0, 255, 0));
  assert.deepEqual(search.push(Uint8Array.of(42, 0)), []);
  assert.deepEqual(search.push(Buffer.from([255])), []);
  assert.deepEqual(search.push(new Uint8Array()), []);
  assert.deepEqual(search.push(Buffer.from([0, 0, 255, 0, 255, 0])), [1, 4]);
});

test('all two-way splits give the same non-overlapping offsets', () => {
  for (const [text, pattern] of [
    ['aaaaaaa', 'aaa'], ['xxabababacabababaca', 'ababaca'],
    ['x', 'longer'], ['💧ü💧ü💧', 'ü💧'], ['abcabcab', 'abc'],
  ]) {
    const data = Buffer.from(text);
    const needle = Buffer.from(pattern);
    const starts = expected(data, needle);
    const search = new BloodStream(needle);
    for (let i = 0; i <= data.length; i++) {
      search.reset();
      assert.deepEqual(search.push(data.subarray(0, i)), starts.filter(p => p + needle.length <= i));
      assert.deepEqual(search.push(data.subarray(i)), starts.filter(p => p + needle.length > i));
    }
  }
});

test('instances are independent and never depend on caller buffers after a push', () => {
  const needle = Buffer.from('abc');
  const first = new BloodStream(needle);
  const second = new BloodStream(needle);
  needle.fill(0);
  const input = Buffer.from('!ab');
  assert.deepEqual(first.push(input), []);
  input.fill(0);
  assert.deepEqual(second.push(Buffer.from('abcab')), [0]);
  second.reset();
  assert.deepEqual(second.push(Buffer.from('cabc')), [1]);
  assert.deepEqual(first.push(Buffer.from('c')), [1]);
});

test('finds candidates at every alignment and carries a final unpaired byte', () => {
  const search = new BloodStream(Buffer.from('ab'));
  for (let i = 0; i < 32; i++) {
    search.reset();
    const input = Buffer.from('a'.repeat(i) + 'ab' + 'a'.repeat(33 - i));
    assert.deepEqual(search.push(input), [i]);
    assert.deepEqual(search.push(Buffer.from('b')), [input.length - 1]);
  }
});

test('handles full output buffers and matches across internal blocks', () => {
  const block = 65536;
  for (const n of [1, 2, 3, 31, block + 17]) {
    const needle = Buffer.alloc(n, 255);
    const data = Buffer.alloc(2 * block + 41, 255);
    const search = new BloodStream(needle);
    assert.deepEqual(search.push(data.subarray(0, n - 1)), []);
    assert.deepEqual(search.push(data.subarray(n - 1)), expected(data, needle));
  }
});

test('matches Buffer.indexOf on seeded binary data and arbitrary partitions', () => {
  let seed = 0xb100d;
  function random(limit) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) % limit;
  }
  for (let run = 0; run < 400; run++) {
    const alphabet = [2, 4, 256][run % 3];
    const data = Buffer.alloc(1 + random(4096));
    for (let i = 0; i < data.length; i++) data[i] = random(alphabet);
    const start = random(data.length);
    const needle = data.subarray(start, start + 1 + random(80));
    const search = new BloodStream(needle);
    const actual = [];
    for (let i = 0; i < data.length;) {
      const end = i + 1 + random(256);
      actual.push(...search.push(data.subarray(i, end)));
      i = end;
    }
    assert.deepEqual(actual, expected(data, needle), `trial ${run}`);
  }
});

test('rejects empty needles and non-byte inputs without changing state', () => {
  assert.throws(() => new BloodStream(new Uint8Array()), RangeError);
  for (const invalid of ['abc', null, [1, 2], new Uint16Array(3)]) {
    assert.throws(() => new BloodStream(invalid), TypeError);
    const search = new BloodStream(Buffer.from('abc'));
    search.push(Buffer.from('ab'));
    assert.throws(() => search.push(invalid), TypeError);
    assert.deepEqual(search.push(Buffer.from('c')), [0]);
  }
});
