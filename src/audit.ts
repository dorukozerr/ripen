import * as Command from '@effect/platform/Command'
import type { PlatformError } from '@effect/platform/Error'
import * as Data from 'effect/Data'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as ParseResult from 'effect/ParseResult'
import * as Record from 'effect/Record'
import * as Schema from 'effect/Schema'

import type { Manager } from './manager'

/**
 * Runs the package manager's own audit and normalises what comes back.
 *
 * Every manager reports advisories in its own shape, so each gets its own schema and the rest of
 * ripen only ever sees {@link Advisory}.
 */

export interface Advisory {
  readonly name: string
  /** The version range that fixes it, when there is one. */
  readonly patchedIn: Option.Option<string>
  /** The range that is vulnerable. */
  readonly range: string
  readonly severity: string
}

/** Ripen does not know how to read this manager's audit output yet. */
export class AuditUnsupported extends Data.TaggedError('AuditUnsupported')<{
  readonly manager: Manager
}> {}

/** The audit command could not be run at all. */
export class AuditFailed extends Data.TaggedError('AuditFailed')<{
  readonly cause: PlatformError
  readonly manager: Manager
}> {}

/** The audit ran, but its output was not the shape ripen expects. */
export class AuditUnreadable extends Data.TaggedError('AuditUnreadable')<{
  readonly manager: Manager
  readonly output: string
  readonly reason: string
}> {}

/** Npm 7 and later. `fixAvailable` is `false`, `true`, or the release that fixes it. */
const NpmReport = Schema.Struct({
  vulnerabilities: Schema.Record({
    key: Schema.String,
    value: Schema.Struct({
      fixAvailable: Schema.Union(
        Schema.Boolean,
        Schema.Struct({ name: Schema.String, version: Schema.String })
      ),
      name: Schema.String,
      range: Schema.String,
      severity: Schema.String
    })
  })
})

/** Pnpm reports in the older advisory format, keyed by advisory id. */
const PnpmReport = Schema.Struct({
  advisories: Schema.Record({
    key: Schema.String,
    value: Schema.Struct({
      module_name: Schema.String,
      patched_versions: Schema.String,
      severity: Schema.String,
      vulnerable_versions: Schema.String
    })
  })
})

const fromNpm = (report: typeof NpmReport.Type): ReadonlyArray<Advisory> =>
  Record.values(report.vulnerabilities).map((entry) => ({
    name: entry.name,
    patchedIn:
      entry.fixAvailable === false
        ? Option.none()
        : entry.fixAvailable === true
          ? Option.some('a version inside the current range')
          : Option.some(entry.fixAvailable.version),
    range: entry.range,
    severity: entry.severity
  }))

const fromPnpm = (report: typeof PnpmReport.Type): ReadonlyArray<Advisory> =>
  Record.values(report.advisories).map((entry) => ({
    name: entry.module_name,
    // The format says "nothing patches this" by giving a range nothing can satisfy.
    patchedIn:
      entry.patched_versions === '<0.0.0' ? Option.none() : Option.some(entry.patched_versions),
    range: entry.vulnerable_versions,
    severity: entry.severity
  }))

const readNpm = Schema.decodeUnknown(Schema.parseJson(NpmReport))
const readPnpm = Schema.decodeUnknown(Schema.parseJson(PnpmReport))

const unreadable = (manager: Manager, output: string) => (cause: ParseResult.ParseError) =>
  new AuditUnreadable({
    manager,
    output: output.slice(0, 400),
    reason: ParseResult.TreeFormatter.formatErrorSync(cause)
  })

/**
 * A non-zero exit is the normal outcome when advisories exist, so the exit code is deliberately not
 * checked: only failing to spawn the command, or failing to read what it printed, is a failure.
 */
export const audit = (manager: Manager, dir: string) =>
  Effect.gen(function* () {
    if (manager === 'bun' || manager === 'yarn') {
      return yield* new AuditUnsupported({ manager })
    }

    const output = yield* Command.make(manager, 'audit', '--json').pipe(
      Command.workingDirectory(dir),
      Command.string,
      Effect.mapError((cause) => new AuditFailed({ cause, manager }))
    )

    const fail = unreadable(manager, output)

    return manager === 'npm'
      ? fromNpm(yield* readNpm(output).pipe(Effect.mapError(fail)))
      : fromPnpm(yield* readPnpm(output).pipe(Effect.mapError(fail)))
  })
