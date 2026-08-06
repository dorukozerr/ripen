import * as Command from '@effect/cli/Command'
import * as Options from '@effect/cli/Options'
import * as Path from '@effect/platform/Path'
import * as Effect from 'effect/Effect'

import { run } from '../flow/run'
import { rendered } from './errors'
import { packageManager } from './options'

const cwd = Options.directory('cwd', { exists: 'yes' }).pipe(
  Options.withPseudoName('path'),
  Options.withDescription(
    'Directory holding the project to work on. Defaults to the current working directory.'
  ),
  Options.withDefault('.')
)

const dryRun = Options.boolean('dry-run').pipe(
  Options.withDescription(
    'Report every change that would be made and write nothing to disk. Safe to run anywhere.'
  )
)

const json = Options.boolean('json').pipe(
  Options.withDescription(
    'Emit machine readable JSON instead of formatted output. Implies --yes, because prompts cannot be answered in this mode.'
  )
)

const yes = Options.boolean('yes', { aliases: ['y'] }).pipe(
  Options.withDescription(
    'Accept the recommended answer to every prompt instead of asking. Required when running outside an interactive terminal.'
  )
)

/**
 * The root command. Its options are global: `withSubcommands` provides the parsed value to every
 * subcommand, so a handler reads them with `const { cwd } = yield* ripen`.
 *
 * Running `ripen` with no subcommand runs the guided flow, which is the only path that asks
 * questions. `check` reports, `apply` writes what the flow would have written.
 */
export const ripen = Command.make('ripen', { cwd, dryRun, json, packageManager, yes }, (config) =>
  Effect.gen(function* () {
    const path = yield* Path.Path

    yield* rendered(
      run({
        auto: config.yes || config.json,
        cwd: path.resolve(config.cwd),
        override: config.packageManager
      })
    )
  })
).pipe(
  Command.withDescription(
    'Configure a project package manager for supply chain safety, then hold its dependencies back to versions that have been public long enough to be trusted.\n\nRun with no subcommand to be walked through every decision.'
  )
)
