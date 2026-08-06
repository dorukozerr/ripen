import * as Command from '@effect/cli/Command'
import * as Path from '@effect/platform/Path'
import * as Terminal from '@effect/platform/Terminal'
import * as Array from 'effect/Array'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as Record from 'effect/Record'

import { findLockfiles } from '../lockfile'
import { type EngineSpec, readManifest } from '../manifest'
import { exclude, minAge, prodOnly } from './options'
import { ripen } from './root'

type Row = readonly [label: string, value: string]

const rows = (entries: ReadonlyArray<Row>) => {
  const width = entries.reduce((max, [label]) => Math.max(max, label.length), 0)

  return entries.map(([label, value]) => `    ${label.padEnd(width)}  ${value}\n`).join('')
}

const section = (title: string, entries: ReadonlyArray<Row>) => `\n  ${title}\n${rows(entries)}`

const engine = ({ name, onFail, version }: EngineSpec) =>
  `${version === undefined ? name : `${name}@${version}`}${
    onFail === undefined ? '' : ` (onFail: ${onFail})`
  }`

const engines = (spec: EngineSpec | ReadonlyArray<EngineSpec>) =>
  Array.ensure(spec).map(engine).join(', ')

/** A dependency block: the entries when the field is there, and how the section is labelled. */
const dependencies = (title: string, block: Option.Option<{ readonly [name: string]: string }>) =>
  Option.match(block, {
    onNone: () => section(`${title} (field absent)`, []),
    onSome: (versions) => {
      const entries = Record.toEntries(versions)

      return entries.length === 0
        ? section(`${title} (empty)`, [])
        : section(`${title} (${entries.length})`, entries)
    }
  })

export const check = Command.make('check', { exclude, minAge, prodOnly }, () =>
  Effect.gen(function* () {
    const global = yield* ripen
    const path = yield* Path.Path
    const terminal = yield* Terminal.Terminal

    const cwd = path.resolve(global.cwd)
    const manifest = yield* readManifest(cwd)
    const lockfiles = yield* findLockfiles(cwd)

    const project = section('PROJECT', [
      ['cwd', cwd],
      ['package.json', Option.isSome(manifest) ? 'found' : 'not found'],
      ['node', process.version]
    ])

    const lock = section('LOCKFILES', [
      ...(lockfiles.length === 0
        ? [['lockfile', '(none)'] as Row]
        : lockfiles.map(({ file, packageManager }): Row => [file, packageManager])),
      ['multiple', lockfiles.length > 1 ? `yes, ${lockfiles.length} present` : 'no']
    ])

    const configuration = section(
      'PACKAGE MANAGER',
      Option.match(manifest, {
        onNone: (): ReadonlyArray<Row> => [['configuration', '(no package.json to read)']],
        onSome: (pkg): ReadonlyArray<Row> => [
          ['packageManager', Option.getOrElse(pkg.packageManager, () => '(absent)')],
          [
            'devEngines.packageManager',
            pkg.devEngines.pipe(
              Option.flatMap((block) => block.packageManager),
              Option.map(engines),
              Option.getOrElse(() => '(absent)')
            )
          ]
        ]
      })
    )

    const blocks = Option.match(manifest, {
      onNone: () => '',
      onSome: (pkg) =>
        dependencies('DEPENDENCIES', pkg.dependencies) +
        dependencies('DEV DEPENDENCIES', pkg.devDependencies)
    })

    yield* terminal.display(`${project}${lock}${configuration}${blocks}\n`)
  })
).pipe(Command.withDescription('Audit dependencies against the minimum release age'))
