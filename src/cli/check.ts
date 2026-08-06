import * as Command from '@effect/cli/Command'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'

import { exclude, minAge, prodOnly } from './options'
import { ripen } from './root'
import { stub } from './stub'

export const check = Command.make('check', { exclude, minAge, prodOnly }, (config) =>
  Effect.gen(function* () {
    const global = yield* ripen

    yield* stub('ripen check', {
      plan: [
        'Read the configured minimum release age, unless --min-age overrides it',
        'Look up the publish time of every version the lockfile resolved to',
        'Report each dependency that is younger than the threshold, and how much younger',
        'Exit non zero when at least one dependency violates the threshold, so CI can gate on it'
      ],
      settings: [
        ['cwd', global.cwd],
        ['json', String(global.json)],
        ['min-age', Option.getOrElse(config.minAge, () => '(from config)')],
        ['prod-only', String(config.prodOnly)],
        ['exclude', config.exclude.length === 0 ? '(none)' : config.exclude.join(', ')]
      ]
    })
  })
).pipe(Command.withDescription('Audit dependencies against the minimum release age'))
