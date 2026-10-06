import { plugin as shadcn } from '@shadcn/lint';
import tsParser from '@typescript-eslint/parser';
import { defineConfig } from 'eslint/config';

export default defineConfig([
  { ignores: ['dist/**', 'node_modules/**', '.omx/**'] },
  {
    files: ['src/**/*.{js,jsx,mjs,ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { shadcn },
    settings: {
      shadcn: {
        componentImports: ['^(?:\\.\\.?/)+(?:components/)?ui(?:/|$)', '^@/components/ui(?:/|$)'],
        note: 'See docs/shadcn-lint.md. Use component variants for appearance.',
      },
    },
    rules: {
      'shadcn/no-raw-colors': 'error',
      'shadcn/no-arbitrary-values': 'error',
      'shadcn/no-restyle': ['error', { allow: ['layout'] }],
      'shadcn/no-inline-styles': 'error',
      'shadcn/require-static-classes': 'error',
    },
  },
  {
    files: ['src/components/ui/**/*.{ts,tsx}'],
    rules: {
      // Primitives own their appearance and forward the caller's className.
      'shadcn/no-restyle': 'off',
      'shadcn/require-static-classes': 'off',
    },
  },
  {
    files: ['src/components/MossbellFarmGame.tsx'],
    rules: {
      // DOM world fallback: tile positions, camera transforms, depth and size.
      // Colors, padding, typography and unreadable style objects still fail.
      'shadcn/no-inline-styles': ['error', {
        allow: ['left', 'top', 'width', 'height', 'transform', 'zIndex', 'gridColumn', 'gridRow'],
      }],
    },
  },
]);
