import type { PlatformError } from '@effect/platform/Error'
import * as Terminal from '@effect/platform/Terminal'
import type { QuitException } from '@effect/platform/Terminal'
import * as Effect from 'effect/Effect'
import * as ParseResult from 'effect/ParseResult'

import type { NotInteractive } from '../flow/ask'
import type { ManifestInvalid, ManifestUnreadable } from '../manifest'
import { note } from '../report'

/**
 * `src/bin.ts` runs with `disableErrorReporting`, which is what stops `@effect/cli` printing its
 * validation errors twice. The cost is that any other typed failure would exit silently, so every
 * command renders its own on the way out.
 */

export type RipenError =
  | ManifestInvalid
  | ManifestUnreadable
  | NotInteractive
  | ParseResult.ParseError
  | PlatformError
  | QuitException

const describe = (error: RipenError) => {
  switch (error._tag) {
    case 'BadArgument':
    case 'SystemError': {
      return error.message
    }
    case 'ManifestInvalid': {
      return `${error.path} is not the shape ripen expects.\n${error.reason}`
    }
    case 'ManifestUnreadable': {
      return `${error.path} could not be read. ${error.cause.message}`
    }
    case 'NotInteractive': {
      return 'This is not an interactive terminal, so there is nobody to answer. Pass --yes to take the recommended answer to every question.'
    }
    case 'ParseError': {
      return `Something read off disk was not the shape ripen expects.\n${ParseResult.TreeFormatter.formatErrorSync(error)}`
    }
    case 'QuitException': {
      return 'Cancelled. Nothing was written.'
    }
  }
}

/**
 * Prints the failure, then re-fails so the exit code still says something went wrong. Cancelling is
 * the exception: the user asked to stop, which is not an error.
 */
export const rendered = <A, E extends RipenError, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.catchAll(effect, (error) =>
    Effect.gen(function* () {
      const terminal = yield* Terminal.Terminal

      yield* terminal.display(note(describe(error)))

      return yield* error._tag === 'QuitException' ? Effect.void : Effect.fail(error)
    })
  )
