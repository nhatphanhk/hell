import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'artifacts', 'test-results', 'playwright-report', 'node_modules'] },
  ...tseslint.configs.recommended,
  { rules: { 'no-console': ['error', { allow: ['error'] }] } },
  { files: ['scripts/**', '**/*.config.*'], rules: { 'no-console': 'off' } },
);
