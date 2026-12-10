import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const PURE_MESSAGE =
  'src/identify/ and src/tracks/ are pure TypeScript: no React, DOM or network (the photo board lives in src/app/).';
const NETWORK_MESSAGE = 'Network calls live in src/clients/.';

export default tseslint.config(
  {
    ignores: [
      'dist',
      'dist-e2e',
      'dev-dist',
      'public/models',
      '.cache',
      'playwright-report',
      'test-results',
      'node_modules',
    ],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  { files: ['**/*.js'], extends: [tseslint.configs.disableTypeChecked] },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [jsxA11y.flatConfigs.recommended],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { globals: globals.browser },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    files: ['scripts/**', 'data/**', 'e2e/**', '*.config.{ts,js}'],
    languageOptions: { globals: globals.node },
  },
  // Module boundaries: network calls only in src/clients/, and src/identify/ stays pure.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/clients/**', 'src/**/*.test.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: NETWORK_MESSAGE },
        { name: 'XMLHttpRequest', message: NETWORK_MESSAGE },
        { name: 'WebSocket', message: NETWORK_MESSAGE },
      ],
    },
  },
  {
    files: ['src/identify/**/*.ts', 'src/tracks/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-dom', 'react/*', 'react-dom/*'], message: PURE_MESSAGE },
            { group: ['**/clients/**', '**/ui/**', '**/listen/**'], message: PURE_MESSAGE },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        ...['fetch', 'window', 'document', 'navigator', 'localStorage', 'indexedDB', 'caches'].map(
          (name) => ({ name, message: PURE_MESSAGE }),
        ),
      ],
    },
  },
);
