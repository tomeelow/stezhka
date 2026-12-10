import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import type { Plugin, Rolldown } from 'vite';
import { LICENCES_FILE } from '../../src/config/offline.ts';

/**
 * The Workbox modules vite-plugin-pwa bundles into the generated service worker, which this
 * build never sees. e2e/credits.spec.ts checks them against what the served worker carries.
 */
const SERVICE_WORKER = [
  'workbox-core',
  'workbox-precaching',
  'workbox-routing',
  'workbox-strategies',
];

/** The package directory a bundled module comes from, or null for the app's own code */
export function packageDir(moduleId: string): string | null {
  const path = resolve(moduleId.replace(/^\0/, '').split('?')[0] ?? '');
  const at = path.lastIndexOf('/node_modules/');
  if (at < 0) return null;
  const parts = path.slice(at + '/node_modules/'.length).split('/');
  const depth = parts[0]?.startsWith('@') ? 2 : 1;
  return path.slice(0, at + '/node_modules/'.length) + parts.slice(0, depth).join('/');
}

/**
 * The package's licence file, or else the licence banner (`/*! … *\/`) opening a file the
 * bundle took from it: onnxruntime-web publishes only that.
 */
function noticeOf(dir: string, files: Set<string>): string {
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
    name: string;
    version: string;
    license?: string;
  };
  const file = readdirSync(dir).find((name) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(name));
  const banner = () =>
    [...files]
      .map((path) => /^\s*\/\*!([\s\S]*?)\*\//.exec(readFileSync(path, 'utf8'))?.[1])
      .find((text) => text && /licen[cs]e/i.test(text))
      ?.replace(/^\s*\* ?/gm, '');
  const text = file ? readFileSync(join(dir, file), 'utf8').trim() : banner()?.trim();
  if (!text) throw new Error(`${manifest.name} ships no licence file or banner`);
  return `${manifest.name} ${manifest.version} (${manifest.license ?? 'see below'})\n\n${text}`;
}

/**
 * Writes the licence of every npm package that ends up in the app, its workers and its
 * service worker into one file. The minified bundle keeps no licence comments, and MIT, BSD
 * and Apache all ask for their notice to travel with the code.
 */
export function licences(): { app: Plugin; worker: Plugin } {
  /** Package directory → the files the bundle took from it */
  const dirs = new Map<string, Set<string>>();
  const take = (dir: string, file: string | null) => {
    const files = dirs.get(dir) ?? new Set<string>();
    if (file && existsSync(file)) files.add(file);
    dirs.set(dir, files);
  };
  const collect = (bundle: Rolldown.OutputBundle) => {
    for (const output of Object.values(bundle)) {
      // Fonts and other files arrive as assets, named after where they came from
      const ids = output.type === 'chunk' ? output.moduleIds : output.originalFileNames;
      for (const id of ids) {
        const dir = packageDir(id);
        if (dir) take(dir, resolve(id.replace(/^\0/, '').split('?')[0] ?? ''));
      }
    }
  };
  return {
    // Workers are bundled first, while the app's own modules are transformed
    worker: {
      name: 'stezhka-licences-worker',
      generateBundle(_, bundle) {
        collect(bundle);
      },
    },
    app: {
      name: 'stezhka-licences',
      generateBundle(_, bundle) {
        collect(bundle);
        const fromPwa = createRequire(
          createRequire(import.meta.url).resolve('vite-plugin-pwa/package.json'),
        );
        const workbox = createRequire(fromPwa.resolve('workbox-build/package.json'));
        for (const name of SERVICE_WORKER) {
          take(dirname(workbox.resolve(`${name}/package.json`)), null);
        }
        const notices = [...dirs]
          .filter(([dir]) => existsSync(join(dir, 'package.json')))
          .map(([dir, files]) => noticeOf(dir, files))
          .sort((a, b) => a.localeCompare(b));
        this.emitFile({
          type: 'asset',
          fileName: LICENCES_FILE,
          source: `Stezhka is built on this open-source code.\n\n${notices.join('\n\n---\n\n')}\n`,
        });
      },
    },
  };
}
