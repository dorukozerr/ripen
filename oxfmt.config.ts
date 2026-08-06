import { defineConfig } from 'oxfmt'

export default defineConfig({
  ignorePatterns: ['dist'],
  jsdoc: true,
  semi: false,
  singleQuote: true,
  sortImports: true,
  sortPackageJson: true,
  trailingComma: 'none'
})
