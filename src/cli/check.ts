import * as Command from '@effect/cli/Command'
import * as Path from '@effect/platform/Path'
import * as Terminal from '@effect/platform/Terminal'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as Record from 'effect/Record'

import { inspect, render } from '../overview'
import { section } from '../report'
import { rendered } from './errors'
import { exclude, minAge, prodOnly } from './options'
import { ripen } from './root'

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
  rendered(
    Effect.gen(function* () {
      const global = yield* ripen
      const path = yield* Path.Path
      const terminal = yield* Terminal.Terminal

      const cwd = path.resolve(global.cwd)
      const overview = yield* inspect(cwd)

      const blocks = Option.match(overview.manifest, {
        onNone: () => '',
        onSome: (pkg) =>
          dependencies('DEPENDENCIES', pkg.dependencies) +
          dependencies('DEV DEPENDENCIES', pkg.devDependencies)
      })

      yield* terminal.display(`${render(cwd, overview)}${blocks}\n`)
    })
  )
).pipe(
  Command.withDescription(
    'Report the package manager in use, the settings in effect, and what is at risk'
  )
)
