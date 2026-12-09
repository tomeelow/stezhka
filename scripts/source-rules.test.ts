/** Rules about src/ that no linter checks. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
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

describe('code that scripts run in Node', () => {
  const ROOT = join(import.meta.dirname, '..');
  const VALUE_IMPORT = /^(?:import|export)\s+(?!type\b)[^;]*?from\s+'(\.[^']+)'/gm;

  /** Every source file reachable from scripts/ through value imports (type imports are erased) */
  function reachable(): Map<string, string[]> {
    const seen = new Map<string, string[]>();
    const visit = (file: string) => {
      if (seen.has(file) || !/\.tsx?$/.test(file)) return;
      const specifiers = [...readFileSync(file, 'utf8').matchAll(VALUE_IMPORT)].map(
        (m) => m[1] ?? '',
      );
      seen.set(file, specifiers);
      for (const specifier of specifiers) {
        const target = resolve(dirname(file), specifier);
        // Follow a missing extension too, so the files behind it are checked as well
        visit(
          ['', '.ts', '.tsx'].map((ext) => target + ext).find((path) => existsSync(path)) ?? target,
        );
      }
    };
    for (const entry of readdirSync(join(ROOT, 'scripts'), { recursive: true, encoding: 'utf8' })) {
      if (entry.endsWith('.ts') && !entry.endsWith('.test.ts')) visit(join(ROOT, 'scripts', entry));
    }
    return seen;
  }

  // Node runs TypeScript without resolving extensions, so `./calibrate` fails where `./calibrate.ts` works
  it('names the file it imports, extension included', () => {
    const missing = [...reachable()].flatMap(([file, specifiers]) =>
      specifiers
        .filter((s) => !/\.(ts|tsx|json)$/.test(s))
        .map((s) => `${relative(ROOT, file)}: ${s}`),
    );
    expect(missing).toEqual([]);
  });
});
