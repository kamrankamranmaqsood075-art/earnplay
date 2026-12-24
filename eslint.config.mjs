import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    ignores: ['.next/**', '.open-next/**', 'node_modules/**', 'out/**', 'coverage/**']
  },
  {
    rules: {
      // Existing handlers use D1's dynamic row results. Keep these visible as
      // warnings while strict TypeScript checking remains a required CI gate.
      '@typescript-eslint/no-explicit-any': 'warn'
    }
  }
];

export default config;
