import * as Command from '@effect/cli/Command'
import * as Options from '@effect/cli/Options'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'

import { exclude, minAge, prodOnly } from './options'
import { ripen } from './root'
import { stub } from './stub'

const preset = Options.choice('preset', ['strict', 'balanced', 'minimal']).pipe(
  Options.withPseudoName('name'),
  Options.withDescription(
    'Apply a named set of security rules instead of the ones the guided flow would ask about. strict is for projects that can absorb the friction, balanced is the recommended starting point, minimal only sets a release age.'
  ),
  Options.withDefault('balanced')
)

const skipLockfile = Options.boolean('no-lockfile').pipe(
  Options.withDescription(
    'Rewrite the ranges in package.json but leave the lockfile untouched, so the install can be run separately. The lockfile is refreshed through the detected package manager by default.'
  )
)

export const apply = Command.make(
  'apply',
  { exclude, minAge, preset, prodOnly, skipLockfile },
  (config) =>
    Effect.gen(function* () {
      const global = yield* ripen

      yield* stub('ripen apply', {
        plan: [
          'Take the answers the guided flow would have asked for, from --preset and the flags',
          'Write the packageManager field, devEngines, and the manager own configuration file',
          'Resolve every violating dependency to the newest version published outside the age window',
          'Refresh the lockfile through the detected package manager, unless --no-lockfile is given'
        ],
        settings: [
          ['cwd', global.cwd],
          ['dry-run', String(global.dryRun)],
          ['pm', Option.getOrElse(global.packageManager, () => '(detect)')],
          ['preset', config.preset],
          ['min-age', Option.getOrElse(config.minAge, () => '(from config)')],
          ['prod-only', String(config.prodOnly)],
          ['exclude', config.exclude.length === 0 ? '(none)' : config.exclude.join(', ')],
          ['no-lockfile', String(config.skipLockfile)]
        ]
      })
    })
).pipe(
  Command.withDescription('Apply the guided flow decisions without prompting, for CI and scripts')
)
