import { FlatCompat } from '@eslint/eslintrc';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const baseDirectory = dirname(fileURLToPath(import.meta.url));
const compat = new FlatCompat({ baseDirectory });

export default [
  {
    ignores: [
      '**/node_modules/**',
      '.next/**',
      'out/**',
      'build/**',
      'coverage/**',
      'src/generated/prisma/**',
      'next-env.d.ts',
      'playwright-report/**',
      'test-results/**',
      '.npm-cache/**',
    ],
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
];
