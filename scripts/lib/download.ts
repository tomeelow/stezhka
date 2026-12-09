import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export interface Upstream {
  url: string;
  name: string;
  sha256: string;
}

export const sha256 = (data: Uint8Array): string => createHash('sha256').update(data).digest('hex');

/** Fetches a pinned file once into `cacheDir`; a SHA-256 mismatch is an error. */
export async function download(file: Upstream, cacheDir: string): Promise<Buffer> {
  const cached = join(cacheDir, file.name);
  if (existsSync(cached)) {
    const data = readFileSync(cached);
    if (sha256(data) === file.sha256) return data;
  }
  console.log(`Downloading ${file.name}`);
  const response = await fetch(file.url);
  if (!response.ok) throw new Error(`${file.name}: HTTP ${String(response.status)}`);
  const data = Buffer.from(await response.arrayBuffer());
  const actual = sha256(data);
  if (actual !== file.sha256) {
    throw new Error(`${file.name}: SHA-256 mismatch (got ${actual}, expected ${file.sha256})`);
  }
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(cached, data);
  return data;
}
