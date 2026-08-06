import { defineConfig } from 'oxlint'

export default defineConfig({
  categories: { correctness: 'error', perf: 'error' },
  ignorePatterns: ['dist'],
  options: { typeAware: true, typeCheck: true },
  plugins: ['typescript', 'oxc', 'jsdoc', 'node', 'unicorn'],
  rules: { 'no-duplicate-imports': 'error' }
})
