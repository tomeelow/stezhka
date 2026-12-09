/**
 * Fetches the end-to-end tests' recordings, pinned by URL and SHA-256 like the models, and
 * writes them as WAV for Chromium's fake microphone. Real recordings stay out of git.
 *
 * Usage: pnpm fetch-fixtures (after `pnpm exec playwright install chromium`)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodeWav } from '../src/listen/wav.ts';
import { decodeAudio } from './lib/decode.ts';
import { download, ROOT } from './lib/download.ts';
import { UPSTREAM } from './lib/upstream.ts';

const FIXTURES = join(ROOT, '.cache', 'fixtures');
const RATE = 48000; // what a phone's microphone delivers; Listen resamples it to 32 kHz

const song = await download(UPSTREAM.greatTitSong, FIXTURES);
const [audio] = await decodeAudio([song], RATE);
if (!audio) throw new Error('Nothing decoded');
mkdirSync(FIXTURES, { recursive: true });
writeFileSync(join(FIXTURES, 'great-tit-song.wav'), Buffer.from(encodeWav(audio, RATE)));
console.log(`great-tit-song.wav: ${(audio.length / RATE).toFixed(1)} s`);
