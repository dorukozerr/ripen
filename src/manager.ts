import * as FileSystem from '@effect/platform/FileSystem'
import * as Effect from 'effect/Effect'

export const managers = ['bun', 'npm', 'pnpm', 'yarn'] as const

export type Manager = (typeof managers)[number]

/**
 * The file each manager's settings would be written to.
 *
 * Yarn is `.yarnrc` because the rule table in `src/rules.ts` describes Yarn 1 Classic. Berry's
 * `.yarnrc.yml` is still detected below, since finding one is the clearest sign that the recorded
 * settings do not apply to the project in front of you.
 */
const configFiles: { readonly [M in Manager]: string } = {
  bun: 'bunfig.toml',
  npm: '.npmrc',
  pnpm: 'pnpm-workspace.yaml',
  yarn: '.yarnrc'
}

export const configFileFor = (manager: Manager) => configFiles[manager]

export interface ConfigFile {
  readonly file: string
  readonly manager: Manager
}

/** Every manager config file ripen recognises, and the manager it belongs to. */
const known: ReadonlyArray<ConfigFile> = [
  ...managers.map((manager): ConfigFile => ({ file: configFiles[manager], manager })),
  { file: '.yarnrc.yml', manager: 'yarn' }
]

/** Every manager config file sitting directly in `dir`, whichever manager owns the project. */
export const findConfigFiles = (dir: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const entries = new Set(yield* fs.readDirectory(dir))

    return known.filter(({ file }) => entries.has(file))
  })
