/**
 * The service worker's runtime cache for ONNX Runtime's WebAssembly. Listen also fills it
 * itself (src/listen/bird-model.ts), so both must use this one name.
 */
export const RUNTIME_CACHE = 'stezhka-wasm';

/**
 * Every open-source licence the app ships under, written by the build (scripts/lib/licences.ts)
 * beside index.html, precached, and linked from the Credits page.
 */
export const LICENCES_FILE = 'licences.txt';
