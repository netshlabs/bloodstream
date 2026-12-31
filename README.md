# BloodStream

Find a byte sequence in a stream, even when a match spans chunks. Each call to `push()` returns the byte offsets where matches started. You can locate multipart boundaries, line endings, or binary markers without joining chunks or keeping the whole stream in memory.

BloodStream uses a [Blood](https://blood-lang.org/) search kernel compiled to WebAssembly SIMD. The npm package includes the compiled module and TypeScript declarations and has no runtime dependencies.

## Requirements

- Node.js or a browser with ES modules, top-level `await`, and WebAssembly SIMD.
- For direct browser use, serve the package over HTTP and import `./index.js`. Keep `wasm.js` and `dist/bloodstream.wasm` at their original relative paths.

## Installation

```sh
npm install @netshlabs/bloodstream
```

## Example

Search for CRLF line endings in a Node.js stream. The first line ending is split across two chunks.

```js
import { BloodStream } from '@netshlabs/bloodstream';

const search = new BloodStream(Buffer.from('\r\n'));

console.log(search.push(Buffer.from('one\r')));        // []
console.log(search.push(Buffer.from('\ntwo\r\n')));   // [3, 8]
console.log(search.push(Buffer.from('three\r\n')));   // [15]

search.reset();
console.log(search.push(Buffer.from('\r\n')));         // [0]
```

The first match starts at byte 3 in the first chunk. The second call returns that offset because it supplies the missing `\n`.

### TypeScript and browsers

Use `TextEncoder` to turn text into UTF-8 bytes. The `é` in `café` takes two bytes, so the newline starts at byte 5.

```ts
import { BloodStream } from '@netshlabs/bloodstream';

const encoder = new TextEncoder();
const lines = new BloodStream(encoder.encode('\n'));
const offsets: number[] = lines.push(encoder.encode('café\n'));
console.log(offsets); // [5]
```

The bundled types work with `NodeNext` or `Bundler` module resolution and need no Node.js type definitions.

## API

### `new BloodStream(needle: Uint8Array)`

Creates a searcher and copies the nonempty byte sequence to look for. Both the needle and input chunks can be Node.js `Buffer` values or other `Uint8Array` instances. An empty needle throws `RangeError`. Passing a string or another unsupported input throws `TypeError`.

### `search.push(chunk: Uint8Array): number[]`

Returns zero-based byte offsets from the start of the stream for all matches completed by this chunk. Matches consume the full needle, so searching for `aa` in `aaa` returns `[0]`.

Empty chunks return `[]` and preserve partial matches. No final flush is needed. If the total byte count would exceed `Number.MAX_SAFE_INTEGER`, `push()` throws `RangeError`.

### `search.reset(): void`

Discards any partial match and resets the byte count to zero. Use the same searcher for a new stream with the same needle.

## BloodStream vs. streamsearch

Choose BloodStream when you need match positions. [streamsearch](https://www.npmjs.com/package/streamsearch) can also deliver the data between matches through a callback, which is useful when splitting a stream into parts. Switching libraries requires changing how you consume results.

| Feature | BloodStream 0.1.0 | streamsearch 1.1.0 |
| --- | --- | --- |
| Module | ES module | CommonJS |
| Needle | `Uint8Array` or `Buffer` | `Buffer` or string |
| Match reporting | Array of absolute byte offsets | Callback and `matches` counter |
| `push()` return value | Start offsets of completed matches | Number of bytes processed from the chunk |
| Unmatched data | Caller retains any bytes it needs | Callback receives unmatched spans |
| Match limit | Caller decides when to stop pushing | Built-in `maxMatches` |
| Search algorithm | SIMD filter with Knuth–Morris–Pratt fallback | Boyer–Moore–Horspool |

### Benchmarks

For the same multipart payload, BloodStream processed **2.64×** as many bytes per second with 64-byte chunks and **5.25×** with 64 KiB chunks. The smallest difference was on dense matches, where BloodStream returned 262,144 offsets per MiB.

Median throughput in **MiB/s** on an Apple M1 Max, macOS arm64, Node.js 24.15.0. Higher is better. The ratio divides BloodStream throughput by streamsearch throughput before rounding.

| Workload | Chunk | BloodStream | streamsearch | Ratio |
| --- | ---: | ---: | ---: | ---: |
| Absent boundary | 64 KiB | 8,586 | 1,656 | 5.19× |
| Multipart boundary | 64 B | 1,172 | 444 | 2.64× |
| Multipart boundary | 1 KiB | 6,328 | 1,390 | 4.55× |
| Multipart boundary | 16 KiB | 8,701 | 1,654 | 5.26× |
| Multipart boundary | 64 KiB | 8,771 | 1,670 | 5.25× |
| Newline every 80 bytes | 16 KiB | 4,394 | 71 | 61.87× |
| Common first byte in JSON logs | 16 KiB | 8,887 | 847 | 10.49× |
| Dense matches, `ab` in repeated `abcd` | 16 KiB | 277 | 220 | 1.26× |
| Near misses, `aaaaaaab` in repeated `a` | 16 KiB | 327 | 81 | 4.02× |

The [benchmark](https://github.com/netshlabs/bloodstream/blob/main/bench/compare.js) feeds both libraries identical [pre-split buffers](https://github.com/netshlabs/bloodstream/blob/main/bench/fixtures.js) and checks match counts against `Buffer.indexOf`. After warmup it alternates the order of the two libraries over seven samples per workload, each lasting at least 25 ms.

Timing includes resets and all pushes. BloodStream builds offset arrays. streamsearch runs an empty callback and tracks its match count. These results measure steady-state scanning on one machine. They exclude compilation, construction, input preparation, I/O, and application code that handles matches.

## How it works

Each searcher reuses a 64 KiB input block. For multi-byte needles, the kernel checks the first two bytes at 16 candidate positions at once. Knuth–Morris–Pratt failure links preserve partial matches across blocks. Search time is linear and scratch space depends on the needle and block size. The output array grows with the number of matches in each push.

## Building and benchmarking

To reproduce the benchmarks, clone the [repository](https://github.com/netshlabs/bloodstream) and run these commands from its root. The measured build used Blood 0.0.28, LLVM `wasm-ld` 23.1.8, Node.js 24.15.0, and npm 11.12.1. Use a POSIX shell with `wasm-ld` on your `PATH` and `blood` on your `PATH` or in `~/.blood/bin`.

```sh
npm ci
npm run bench
```

Run `npm run build` to compile just the Wasm module, `npm test` for native, JavaScript and TypeScript checks, or `npm run test:package` to install and test the tarball in a temporary project.

## License

[MIT](https://github.com/netshlabs/bloodstream/blob/main/LICENSE)
