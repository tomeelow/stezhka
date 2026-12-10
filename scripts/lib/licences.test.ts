import { describe, expect, it } from 'vitest';
import { packageDir } from './licences';

describe('packageDir', () => {
  const pnpm = '/repo/node_modules/.pnpm/react-dom@19.3.1/node_modules';

  it('finds the package a bundled module comes from, through pnpm’s nesting', () => {
    expect(packageDir(`${pnpm}/react-dom/cjs/react-dom.production.js`)).toBe(`${pnpm}/react-dom`);
    expect(packageDir(`\0${pnpm}/scheduler/index.js?commonjs-exports`)).toBe(`${pnpm}/scheduler`);
  });

  it('keeps a scoped package’s scope', () => {
    expect(packageDir('/repo/node_modules/@fontsource-variable/inter/files/a.woff2')).toBe(
      '/repo/node_modules/@fontsource-variable/inter',
    );
  });

  it('leaves the app’s own code out', () => {
    expect(packageDir('/repo/src/app/Credits.tsx')).toBeNull();
  });
});
