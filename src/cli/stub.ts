import * as Terminal from '@effect/platform/Terminal'
import * as Effect from 'effect/Effect'

interface StubConfig {
  /** What the command will do once it is built, one bullet per step. */
  readonly plan: ReadonlyArray<string>
  /** Option values the parser resolved, echoed back to prove the wiring. */
  readonly settings: ReadonlyArray<readonly [label: string, value: string]>
}

const pad = (settings: StubConfig['settings']) =>
  settings.reduce((max, [label]) => Math.max(max, label.length), 0)

/**
 * Placeholder handler for a command whose behaviour has not been built yet.
 *
 * Echoes the resolved options and the planned behaviour so the command surface can be explored from
 * a terminal. Delete this module once every command has a real handler.
 */
export const stub = (command: string, config: StubConfig) =>
  Effect.gen(function* () {
    const terminal = yield* Terminal.Terminal
    const width = pad(config.settings)

    yield* terminal.display(`\n  ${command} is not implemented yet.\n`)

    yield* terminal.display('\n  RESOLVED\n')
    yield* Effect.forEach(
      config.settings,
      ([label, value]) => terminal.display(`    ${label.padEnd(width)}  ${value}\n`),
      { discard: true }
    )

    yield* terminal.display('\n  PLANNED\n')
    yield* Effect.forEach(config.plan, (step) => terminal.display(`    - ${step}\n`), {
      discard: true
    })

    yield* terminal.display('\n')
  })
