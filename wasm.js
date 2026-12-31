const url = new URL('./dist/bloodstream.wasm', import.meta.url);
const kernel = await WebAssembly.compile(
  url.protocol === 'file:'
    ? await (await import('node:fs/promises')).readFile(url)
    : await (await fetch(url)).arrayBuffer()
);

const BLOCK_SIZE = 64 * 1024;

// Each stream owns one fixed allocation. Put all u32 fields first for alignment.
// At most one match can end on the first byte, then one per needle length.
export function createWorkspace(needle) {
  const length = needle.length;
  const capacity = Math.ceil(BLOCK_SIZE / length);
  const size = 4 * (1 + length + capacity) + length + BLOCK_SIZE;
  if (size > 0xffffffff) throw new RangeError('Needle exceeds Wasm memory');

  const wasm = new WebAssembly.Instance(kernel).exports;
  wasm.__wasm_call_ctors?.();
  const base = wasm.blood_alloc(size, 16) >>> 0;
  if (!base) throw new RangeError('Could not allocate search memory');

  const memory = wasm.memory.buffer;
  const state = new Uint32Array(memory, base, 1);
  const links = base + 4;
  const ends = new Uint32Array(memory, links + 4 * length, capacity);
  const pattern = ends.byteOffset + ends.byteLength;
  const block = new Uint8Array(memory, pattern + length, BLOCK_SIZE);
  new Uint8Array(memory, pattern, length).set(needle);
  state[0] = 0;
  wasm.prepare(pattern, length, links, length);

  return {
    state, ends, block, length,
    scan(bytes) {
      return wasm.scan(
        pattern, length, links, length, block.byteOffset, bytes,
        base, ends.byteOffset, capacity
      );
    },
  };
}
