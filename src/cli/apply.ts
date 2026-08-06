import * as Command from '@effect/cli/Command'
import * as Options from '@effect/cli/Options'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'

import { exclude, minAge, prodOnly } from './options'
import { ripen } from './root'
import { stub } from './stub'

const skipLockfile = Options.boolean('no-lockfile').pipe(
  Options.withDescription(
    'Rewrite the ranges in package.json but leave the lockfile untouched, so the install can be run separately. The lockfile is refreshed through the detected package manager by default.'
  )
)

export const apply = Command.make('apply', { exclude, minAge, prodOnly, skipLockfile }, (config) =>
  Effect.gen(function* () {
    const global = yield* ripen

    yield* stub('ripen apply', {
      plan: [
        'Resolve every violating dependency to the newest version published outside the age window',
        'Rewrite the affected ranges in package.json to match',
        'Refresh the lockfile through the detected package manager, unless --no-lockfile is given',
        'Report every dependency with no version old enough to satisfy the threshold'
      ],
      settings: [
        ['cwd', global.cwd],
        ['dry-run', String(global.dryRun)],
        ['min-age', Option.getOrElse(config.minAge, () => '(from config)')],
        ['prod-only', String(config.prodOnly)],
        ['exclude', config.exclude.length === 0 ? '(none)' : config.exclude.join(', ')],
        ['no-lockfile', String(config.skipLockfile)]
      ]
    })
  })
).pipe(Command.withDescription('Roll dependencies back to versions old enough to trust'))
