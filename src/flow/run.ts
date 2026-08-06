import * as Terminal from '@effect/platform/Terminal'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'

import { findBuildScripts } from '../build-scripts'
import type { Manager } from '../manager'
import { inspect, render } from '../overview'
import { note } from '../report'
import { confirm, requireAnswers } from './ask'
import { security } from './security'
import { setup } from './setup'
import { summary } from './summary'

/**
 * The guided flow: inspect, settle the package manager, walk the security rules, sweep advisories,
 * then read the whole thing back.
 *
 * Nothing is written. The last step renders every decision and says so.
 */
export const run = (options: {
  readonly auto: boolean
  readonly cwd: string
  readonly override: Option.Option<Manager>
}) =>
  Effect.gen(function* () {
    const { auto, cwd, override } = options
    const terminal = yield* Terminal.Terminal

    yield* requireAnswers(auto)

    const overview = yield* inspect(cwd)

    yield* terminal.display(render(cwd, overview))

    if (Option.isNone(overview.manifest)) {
      const carryOn = yield* confirm(auto, {
        message: 'There is no package.json here. Carry on anyway?',
        recommended: false
      })

      if (!carryOn) {
        yield* terminal.display(note('Nothing to configure then.\n'))

        return
      }
    }

    const chosen = yield* setup({
      auto,
      configFiles: overview.configFiles,
      lockfiles: overview.lockfiles,
      manifest: overview.manifest,
      override
    })

    const buildScripts = yield* findBuildScripts(cwd)

    const decided = yield* security({ auto, buildScripts, cwd, manager: chosen.manager })

    yield* terminal.display(summary({ ...chosen, ...decided }))

    const apply = yield* confirm(auto, {
      message: 'Apply all of this?',
      recommended: true
    })

    yield* terminal.display(
      note(
        apply
          ? 'Writing is not implemented yet, so nothing on disk changed.'
          : 'Nothing was written.'
      )
    )
  })
