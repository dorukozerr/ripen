import * as Command from '@effect/cli/Command'
import * as Options from '@effect/cli/Options'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'

import { minAge, packageManager } from './options'
import { ripen } from './root'
import { stub } from './stub'

const preset = Options.choice('preset', ['strict', 'balanced', 'minimal']).pipe(
  Options.withPseudoName('name'),
  Options.withDescription(
    'Apply a named set of security rules and skip the prompts entirely. strict is for projects that can absorb the friction, balanced is the recommended starting point, minimal only sets a release age. Omit the flag to be walked through each rule.'
  ),
  Options.optional
)

const skipConfigFile = Options.boolean('no-config-file').pipe(
  Options.withDescription(
    'Write the packageManager field only, leaving the package manager configuration file alone. Use it when the configuration file is managed somewhere else.'
  )
)

export const init = Command.make(
  'init',
  { minAge, packageManager, preset, skipConfigFile },
  (config) =>
    Effect.gen(function* () {
      const global = yield* ripen

      yield* stub('ripen init', {
        plan: [
          'Write or correct the packageManager field, pinning the detected manager to an exact version',
          'Walk the security rules one at a time, explaining what each one protects against',
          'Write the accepted rules to the package manager own config file, pnpm-workspace.yaml, .npmrc, .yarnrc.yml, or bunfig.toml',
          'Report which lockfiles to delete when more than one manager has left one behind'
        ],
        settings: [
          ['cwd', global.cwd],
          ['dry-run', String(global.dryRun)],
          ['yes', String(global.yes)],
          ['preset', Option.getOrElse(config.preset, () => '(interactive)')],
          ['pm', Option.getOrElse(config.packageManager, () => '(detect)')],
          ['min-age', Option.getOrElse(config.minAge, () => '(ask)')],
          ['no-config-file', String(config.skipConfigFile)]
        ]
      })
    })
).pipe(Command.withDescription('Configure the package manager for supply chain safety'))
