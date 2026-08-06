import * as Command from '@effect/cli/Command'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'

import { packageManager } from './options'
import { ripen } from './root'
import { stub } from './stub'

export const detect = Command.make('detect', { packageManager }, (config) =>
  Effect.gen(function* () {
    const global = yield* ripen

    yield* stub('ripen detect', {
      plan: [
        'Identify the package manager from lockfiles, the packageManager field, and devEngines.packageManager',
        'Report every lockfile present and flag the project when more than one manager has left one behind',
        'Report which package manager configuration files exist and where they live',
        'Report the security settings currently in effect, including the minimum release age'
      ],
      settings: [
        ['cwd', global.cwd],
        ['json', String(global.json)],
        ['pm', Option.getOrElse(config.packageManager, () => '(detect)')]
      ]
    })
  })
).pipe(Command.withDescription('Report the package manager in use and its current settings'))
