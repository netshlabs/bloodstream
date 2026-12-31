# BloodStream

BloodStream finds a byte sequence across arbitrary chunks. The Blood kernel compiles to WebAssembly with SIMD. The JavaScript API accepts `Uint8Array` and Node.js `Buffer` values.

## Build from source

The tested toolchain uses Blood 0.0.28, LLVM's `wasm-ld` 23.1.8, Node.js 22.9.0, and npm 10.8.3. The npm scripts use a POSIX shell. Put `wasm-ld` on your `PATH`. The scripts look for `blood` on your `PATH` and in `~/.blood/bin`.

```sh
npm ci
npm run build
```

The build writes `dist/bloodstream.wasm`. Run `npm pack` to bundle the compiled module with the JavaScript files. The package includes TypeScript declarations and has no runtime dependencies. Installing the packed module does not require Blood or LLVM; it already contains the compiled Wasm binary.

## Search a stream

Run this example as an ES module in the repository after building.

```js
import { BloodStream } from 'bloodstream';

const text = new TextEncoder();
const search = new BloodStream(text.encode('\r\n'));

console.log(search.push(text.encode('abc\r')));     // []
console.log(search.push(text.encode('\nx\r\n')));   // [3, 6]
search.reset();
console.log(search.push(text.encode('\r\n')));      // [0]
```

For direct browser use, serve the package over HTTP and import `./index.js`. Keep `wasm.js` and `dist/bloodstream.wasm` at their original relative paths. The runtime needs WebAssembly SIMD and top-level `await`.

- `new BloodStream(needle)` copies a nonempty byte sequence. Encode strings before passing them in.
- `push(chunk)` returns an array of zero-based start offsets for matches completed by that chunk. Offsets count bytes since construction or the last reset. Matches consume the full needle, so searching for `aa` in `aaa` returns `[0]`.
- Empty chunks preserve partial matches. The last push reports every complete match. No flush is needed.
- `reset()` discards the partial match and resets the byte offset. It keeps the needle.

An empty needle throws `RangeError`. Invalid byte inputs throw `TypeError`. A push that would exceed `Number.MAX_SAFE_INTEGER` total bytes throws `RangeError`.

## TypeScript

Type declarations are bundled with the package. No separate `@types` package is required. The JavaScript API is unchanged:

```ts
import { BloodStream } from 'bloodstream';

const encoder = new TextEncoder();
const search = new BloodStream(encoder.encode('\r\n'));
const offsets: number[] = search.push(encoder.encode('hello\r\n'));
console.log(offsets); // [5]
search.reset();
```

| API | Type signature |
| --- | --- |
| Constructor | `new BloodStream(needle: Uint8Array)` |
| Push | `push(chunk: Uint8Array): number[]` |
| Reset | `reset(): void` |

Node.js `Buffer` also works because it extends `Uint8Array`. The declarations do not depend on Node.js types, so they work in browser projects too. Use a module resolution mode that supports ESM package exports, such as `NodeNext` or `Bundler`.

## How search works

Each searcher owns its Wasm memory. JavaScript copies input into a reusable 64 KiB block and converts block-relative match ends to absolute start offsets. A match can start in a previous block.

The kernel checks 16 candidate starts at once using the first two needle bytes. A single-byte search handles short tails and one-byte needles. Knuth-Morris-Pratt failure links preserve partial matches across blocks without retaining earlier chunks. Search takes linear time. Scratch space depends on the needle length and block size. The returned array grows with the number of matches in the push.

## Verify

```sh
npm test
npm run test:types
npm run blood -- lint
npm run bench
```

The tests exercise the native kernel and the compiled Wasm API. They compare split and seeded binary inputs with non-overlapping `Buffer.indexOf` results. The TypeScript tests check the exported declarations in strict mode, including valid byte input and return types as well as rejected invalid arguments. `npm run test:types` can be run independently without compiling Wasm.

The benchmark in `bench/compare.js` compares steady-state search with `streamsearch` 1.1.0 on identical, pre-split buffers. Each sample includes reset and all pushes. BloodStream creates offset arrays. The baseline uses an empty callback and its built-in match count. Both counts must agree with `Buffer.indexOf`. Timing excludes setup, compilation, input generation, and I/O.

After warmup, the benchmark alternates execution order and reports median throughput and range over seven samples per implementation. Each sample lasts at least 25 ms. The fixtures in `bench/fixtures.js` cover absent and frequent matches, multipart boundaries, records, common prefixes, and repeated near misses.
