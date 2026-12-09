/** Rules about src/ that no linter checks. */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('colours live in tokens', () => {
  const SRC = join(import.meta.dirname, '..', 'src');
  const ALLOWED = new Set(['ui/tokens.ts', 'ui/tokens.test.ts']);

  function sources(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === 'spikes' ? [] : sources(path);
      return /\.(tsx?|css)$/.test(entry.name) ? [path] : [];
    });
  }

  it.each(sources(SRC).map((path) => relative(SRC, path)))('%s has no raw hex colours', (file) => {
    if (ALLOWED.has(file)) return;
    const content = readFileSync(join(SRC, file), 'utf8');
    expect(content.match(/#[0-9a-f]{3,8}\b/gi) ?? []).toEqual([]);
  });
});
