/**
 * Writes a backup file with one test find (a Great Tit) to .cache/test-notebook.json, for
 * restoring on a phone through the Backup page. Part of `pnpm phone`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixtureBackupJson } from '../src/notebook/fixtures.ts';
import { ROOT } from './lib/download.ts';

const out = join(ROOT, '.cache', 'test-notebook.json');
mkdirSync(join(ROOT, '.cache'), { recursive: true });
writeFileSync(out, await fixtureBackupJson());
console.log(`Test backup: ${out}`);
