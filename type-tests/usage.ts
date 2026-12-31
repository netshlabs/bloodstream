import { BloodStream } from '@netshlabs/bloodstream';

const encode = new TextEncoder();
const search = new BloodStream(encode.encode('\r\n'));
const offsets: number[] = search.push(encode.encode('abc\r\n'));
const offset: number = offsets[0];
const reset: void = search.reset();

// @ts-expect-error Strings must be encoded to bytes.
new BloodStream('abc');
// @ts-expect-error Plain number arrays are not byte arrays.
search.push([97, 98, 99]);
// @ts-expect-error Other typed arrays are not accepted.
search.push(new Uint16Array(2));
// @ts-expect-error reset does not accept a replacement needle.
search.reset(new Uint8Array(1));
