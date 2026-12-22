// ESLint for the TypeScript (and checkJs .mjs) code the tsconfig covers.
// Type-aware: the rules read the types from tsconfig.json through the project service,
// so a floating promise, an unsafe `any` or an unbound method is found as it is in tsc terms.
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  // Build output, vendored tarballs, public assets, art sources and research pages are not code to lint.
  globalIgnores(['dist', 'out', 'coverage', 'release', 'desktop/dist', '.vercel', 'public', 'vendor', 'art', 'docs']),

  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,

  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },

  // The app runs in the browser, everything else (server, api, lib, service, scripts, tests, configs) in node.
  { files: ['src/**/*.{ts,tsx}'], languageOptions: { globals: globals.browser } },
  {
    files: ['*.{ts,mjs}', 'api/**', 'lib/**', 'service/**', 'scripts/**', 'test/**'],
    languageOptions: { globals: globals.node },
  },

  // Test fakes stand in for functions that return a promise: `async () => value` is the plain way to write one (and a
  // fake that throws then rejects, as the real one does), so an async fake without an await is not a finding there.
  { files: ['test/**'], rules: { '@typescript-eslint/require-await': 'off' } },

  // pwa-kit documents passing its stores' functions straight on (`useSyncExternalStore(updates.subscribe, updates.ready)`,
  // in its typings), but it declares them with method syntax, which unbound-method reads as a method that needs its `this`.
  { files: ['src/components/Nav.tsx', 'src/components/StatusLines.tsx'], rules: { '@typescript-eslint/unbound-method': 'off' } },

  // The plain .mjs code (the sync service, the scripts) reads JSON and fetch answers with no types, so each such value is
  // `any`: the no-unsafe-* rules find them all. They stay visible as warnings, to be cleared as that code gets JSDoc types.
  {
    files: ['**/*.mjs'],
    rules: {
      '@typescript-eslint/no-unsafe-argument': 'warn',
      '@typescript-eslint/no-unsafe-assignment': 'warn',
      '@typescript-eslint/no-unsafe-call': 'warn',
      '@typescript-eslint/no-unsafe-member-access': 'warn',
      '@typescript-eslint/no-unsafe-return': 'warn',
    },
  },

  // A leading underscore marks a parameter or variable that is kept on purpose (a callback signature, say).
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
    },
  },
]);
