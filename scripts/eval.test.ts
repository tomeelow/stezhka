import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..');
const run = (...args: string[]) =>
  spawnSync('node', ['scripts/eval.ts', 'data/eval/listen-fixture.json', ...args], {
    cwd: ROOT,
    encoding: 'utf8',
  });

describe('pnpm eval', () => {
  it('prints the honesty table for the fixture set', () => {
    const { status, stdout } = run();
    expect(status).toBe(0);
    expect(stdout).toContain('| Identifier | Evaluation set | Top-1 | Top-3 | Calibration error |');
    expect(stdout).toMatch(/\| listen raw \| listen-fixture \(\d+\) \|/);
    expect(stdout).toMatch(/\| Stezhka listen, fitted \(T=[\d.]+\) \|/);
  });

  it('refuses to fit calibration on a synthetic set', () => {
    const { status, stderr } = run('--write');
    expect(status).toBe(1);
    expect(stderr).toContain('never fitted on a synthetic set');
  });
});
