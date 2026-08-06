import * as Prompt from '@effect/cli/Prompt'
import type { QuitException } from '@effect/platform/Terminal'
import * as Data from 'effect/Data'
import * as Effect from 'effect/Effect'

/**
 * Every question the flow asks carries the answer ripen would recommend.
 *
 * When `auto` is set, by `--yes` or `--json`, that recommendation is taken without asking. Nothing
 * else in the flow has to know whether it is talking to a person, and `--yes` keeps the promise its
 * description makes.
 */

/** There is nobody to answer, and no instruction to answer automatically. */
export class NotInteractive extends Data.TaggedError('NotInteractive')<{}> {}

export interface Choice<A> {
  readonly description?: string
  readonly selected?: boolean
  readonly title: string
  readonly value: A
}

/** Fails before the first question rather than hanging on a terminal that will never answer. */
export const requireAnswers = (auto: boolean) =>
  auto || process.stdin.isTTY === true ? Effect.void : Effect.fail(new NotInteractive())

export const confirm = (
  auto: boolean,
  options: { readonly message: string; readonly recommended: boolean }
) =>
  auto
    ? Effect.succeed(options.recommended)
    : Prompt.run(Prompt.confirm({ initial: options.recommended, message: options.message }))

export const choose = <A>(
  auto: boolean,
  options: {
    readonly choices: ReadonlyArray<Choice<A>>
    readonly message: string
    readonly recommended: A
  }
): Effect.Effect<A, QuitException, Prompt.Prompt.Environment> =>
  auto
    ? Effect.succeed(options.recommended)
    : Prompt.run(Prompt.select({ choices: options.choices, message: options.message }))

/** Multi select. The recommendation is whichever choices arrive already `selected`. */
export const pick = <A>(
  auto: boolean,
  options: { readonly choices: ReadonlyArray<Choice<A>>; readonly message: string }
): Effect.Effect<ReadonlyArray<A>, QuitException, Prompt.Prompt.Environment> =>
  auto
    ? Effect.succeed(
        options.choices.filter(({ selected }) => selected === true).map(({ value }) => value)
      )
    : Prompt.run(Prompt.multiSelect({ choices: options.choices, message: options.message }))

export const write = (
  auto: boolean,
  options: {
    readonly message: string
    readonly recommended: string
    readonly validate?: (value: string) => Effect.Effect<string, string>
  }
) =>
  auto
    ? Effect.succeed(options.recommended)
    : Prompt.run(
        Prompt.text({
          default: options.recommended,
          message: options.message,
          validate: options.validate
        })
      )
