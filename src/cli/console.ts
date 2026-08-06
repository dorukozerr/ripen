import * as Console from 'effect/Console'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'

/**
 * `@effect/cli` renders help with a blank line between every element: each header and paragraph
 * already ends in a hard line, and `Sequence` then joins them with `Doc.vsep`, which adds a second
 * one. That is structural, so the only place left to fix the spacing is the text on its way to the
 * console.
 *
 * Blank lines are dropped inside a block and directly under a section heading, and kept between
 * blocks, which is what separates the groups from each other.
 */

// A colour code is ESC (character 27) then `[`, some digits, and `m`. Matching
// a control character is the entire point here, so the rule does not apply.
// oxlint-disable-next-line no-control-regex
const ansi = /\u001b\[[0-9;]*m/g

const strip = (line: string) => line.replace(ansi, '')

const isBlank = (line: string) => strip(line).trim().length === 0

/** Continuation of the block above it, such as an option's own help text. */
const isIndented = (line: string) => /^\s/.test(strip(line))

/** A section heading, rendered by `HelpDoc.h1` in upper case. */
const isHeading = (line: string) => /^[A-Z][A-Z\d ]*$/.test(strip(line).trim())

const compact = (text: string) => {
  const lines: Array<string> = []
  let gap = false

  for (const line of text.split('\n')) {
    if (isBlank(line)) {
      // Leading blank lines have nothing to separate, so they are dropped.
      gap = lines.length > 0
      continue
    }

    const under = lines.length > 0 && isHeading(lines[lines.length - 1])

    if (gap && !isIndented(line) && !under) {
      lines.push('')
    }

    lines.push(line)
    gap = false
  }

  return lines.join('\n')
}

const compactArg = (arg: unknown) => (typeof arg === 'string' ? compact(arg) : arg)

/**
 * Replaces the default console with one that compacts anything printed through it. Only
 * `@effect/cli` writes here; command output goes through `Terminal`.
 */
export const compactConsole = Layer.unwrapEffect(
  Console.consoleWith((base) =>
    Effect.succeed(
      Console.setConsole({
        ...base,
        error: (...args: ReadonlyArray<unknown>) => base.error(...args.map(compactArg)),
        log: (...args: ReadonlyArray<unknown>) => base.log(...args.map(compactArg))
      })
    )
  )
)
