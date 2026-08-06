import * as Array from 'effect/Array'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'

import { findLockfiles, type Lockfile } from './lockfile'
import { type ConfigFile, findConfigFiles } from './manager'
import { type Manifest, readManifest } from './manifest'
import { type Row, section } from './report'

/**
 * What ripen can learn about a project without asking anyone anything.
 *
 * Both `ripen check` and the guided flow open with this, and both render it through {@link render},
 * so the report and the flow cannot drift into describing the same project differently.
 */

export interface Overview {
  readonly configFiles: ReadonlyArray<ConfigFile>
  readonly lockfiles: ReadonlyArray<Lockfile>
  readonly manifest: Option.Option<Manifest>
}

export const inspect = (cwd: string) =>
  Effect.gen(function* () {
    const manifest = yield* readManifest(cwd)
    const lockfiles = yield* findLockfiles(cwd)
    const configFiles = yield* findConfigFiles(cwd)

    return { configFiles, lockfiles, manifest }
  })

const engine = (spec: {
  readonly name: string
  readonly onFail?: string
  readonly version?: string
}) =>
  `${spec.version === undefined ? spec.name : `${spec.name}@${spec.version}`}${
    spec.onFail === undefined ? '' : ` (onFail: ${spec.onFail})`
  }`

export const render = (cwd: string, overview: Overview) => {
  const { configFiles, lockfiles, manifest } = overview

  const project = section('PROJECT', [
    ['cwd', cwd],
    ['package.json', Option.isSome(manifest) ? 'found' : 'not found'],
    ['node', process.version]
  ])

  const locks = section('LOCKFILES', [
    ...(lockfiles.length === 0
      ? [['lockfile', '(none)'] as Row]
      : lockfiles.map(({ file, manager }): Row => [file, manager])),
    ['multiple', lockfiles.length > 1 ? `yes, ${lockfiles.length} present` : 'no']
  ])

  const configs = section(
    'CONFIG FILES',
    configFiles.length === 0
      ? [['config file', '(none)']]
      : configFiles.map(({ file, manager }): Row => [file, manager])
  )

  const declared = section(
    'PACKAGE MANAGER',
    Option.match(manifest, {
      onNone: (): ReadonlyArray<Row> => [['configuration', '(no package.json to read)']],
      onSome: (pkg): ReadonlyArray<Row> => [
        ['packageManager', Option.getOrElse(pkg.packageManager, () => '(absent)')],
        [
          'devEngines.packageManager',
          pkg.devEngines.pipe(
            Option.flatMap((block) => block.packageManager),
            Option.map((spec) => Array.ensure(spec).map(engine).join(', ')),
            Option.getOrElse(() => '(absent)')
          )
        ]
      ]
    })
  )

  return `${project}${locks}${configs}${declared}`
}
