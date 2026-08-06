import { defineConfig } from 'oxlint'

export default defineConfig({
  categories: { correctness: 'error', perf: 'error' },
  ignorePatterns: ['dist'],
  options: { typeAware: true, typeCheck: true },
  overrides: [
    {
      // Tooling requires a default export from its config entrypoints.
      files: ['*.config.ts'],
      rules: { 'import/no-default-export': 'off' }
    }
  ],
  plugins: ['typescript', 'import', 'oxc', 'jsdoc', 'vitest', 'promise', 'node', 'unicorn'],
  rules: {
    'arrow-body-style': 'error',
    'func-style': ['error', 'expression'],
    'import/no-default-export': 'error',
    'no-duplicate-imports': 'error',
    'sort-keys': 'error'
  },
  settings: {
    vitest: { typecheck: true }
  }
})
