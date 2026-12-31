const MiB = 1024 * 1024;

function binary(size) {
  const data = Buffer.alloc(size);
  let seed = 0xb100d;
  for (let i = 0; i < size; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    data[i] = seed;
  }
  return data;
}

export function* fixtures() {
  const data = binary(4 * MiB);
  const boundary = Buffer.from('\r\n--bloodstream-boundary');
  yield ['absent', data, boundary, 65536];

  // Half the delimiters cross a chunk boundary at every tested size.
  for (let i = 65536; i < data.length; i += 65536) {
    boundary.copy(data, i + (i % 131072 ? -3 : 17));
  }
  for (const size of [64, 1024, 16384, 65536]) {
    yield ['multipart', data, boundary, size];
  }

  yield ['records', Buffer.alloc(4 * MiB, 'x'.repeat(79) + '\n'), Buffer.from('\n'), 16384];
  const logs = Buffer.alloc(4 * MiB, '{"id":42,"event":"read","ok":true}\n');
  yield ['common first byte', logs, Buffer.from('"transaction_id":'), 16384];
  yield ['dense', Buffer.alloc(MiB, 'abcd'), Buffer.from('ab'), 16384];
  yield ['near misses', Buffer.alloc(MiB, 'a'), Buffer.from('aaaaaaab'), 16384];
}
