import { createWorkspace } from './wasm.js';

function checkBytes(value) {
  if (!(value instanceof Uint8Array)) {
    throw new TypeError('Expected a Uint8Array or Buffer');
  }
}

export class BloodStream {
  #workspace;
  #offset = 0;

  constructor(needle) {
    checkBytes(needle);
    if (!needle.length) throw new RangeError('Needle must not be empty');
    this.#workspace = createWorkspace(needle);
  }

  /** Return absolute byte offsets for non-overlapping matches completed here. */
  push(chunk) {
    checkBytes(chunk);
    if (!Number.isSafeInteger(this.#offset + chunk.length)) {
      throw new RangeError('Stream exceeds safe integer offsets');
    }
    const { block, length, scan, ends } = this.#workspace;
    const matches = [];
    for (let start = 0; start < chunk.length; start += block.length) {
      const size = Math.min(block.length, chunk.length - start);
      block.set(size === chunk.length ? chunk : chunk.subarray(start, start + size));
      const count = scan(size);
      for (let i = 0; i < count; i++) {
        matches.push(this.#offset + ends[i] - length);
      }
      this.#offset += size;
    }
    return matches;
  }

  /** Start a new stream with the same needle. */
  reset() {
    this.#workspace.state[0] = 0;
    this.#offset = 0;
  }
}
