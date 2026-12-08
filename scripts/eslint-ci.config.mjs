import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
const manifest = JSON.parse(readFileSync(resolve('package.json'), 'utf8'));

const config = [
  {
    ignores: [
      '**/node_modules/**', '.next/**', 'out/**', 'build/**', 'dist/**',
      'coverage/**', 'playwright-report/**', 'test-results/**',
      'src/generated/**', 'next-env.d.ts',
    ],
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  { settings: { react: { version: manifest.dependencies.react } } },
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    rules: { '@typescript-eslint/no-unused-vars': 'error' },
  },
];

export default config;
