/**
 * The service worker's runtime cache for ONNX Runtime's WebAssembly. Listen also fills it
 * itself (src/listen/bird-model.ts), so both must use this one name.
 */
export const RUNTIME_CACHE = 'stezhka-wasm';
