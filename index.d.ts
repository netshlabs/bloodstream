/** Search for a nonempty byte sequence across arbitrary stream chunks. */
export class BloodStream {
  /** Copies the needle. Throws RangeError if it is empty. Node.js Buffer is supported. */
  constructor(needle: Uint8Array);

  /**
   * Returns zero-based absolute byte offsets of non-overlapping matches completed
   * by this chunk, including matches started in an earlier chunk.
   * Empty chunks preserve partial matches. Throws RangeError if the stream exceeds
   * Number.MAX_SAFE_INTEGER bytes.
   */
  push(chunk: Uint8Array): number[];

  /** Discards partial matches and resets the byte offset, keeping the same needle. */
  reset(): void;
}
