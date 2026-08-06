import type { PlatformError } from '@effect/platform/Error'
import * as FileSystem from '@effect/platform/FileSystem'
import * as Path from '@effect/platform/Path'
import * as Data from 'effect/Data'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as ParseResult from 'effect/ParseResult'
import * as Schema from 'effect/Schema'

/** `package.json` could not be reached, even though it is there. */
export class ManifestUnreadable extends Data.TaggedError('ManifestUnreadable')<{
  readonly cause: PlatformError
  readonly path: string
}> {}

/** `package.json` is there but is not JSON, or does not hold the shape ripen expects. */
export class ManifestInvalid extends Data.TaggedError('ManifestInvalid')<{
  readonly cause: ParseResult.ParseError
  readonly path: string
  readonly reason: string
}> {}

/** A dependency block: package name to the range the manifest asks for. */
const Versions = Schema.Record({ key: Schema.String, value: Schema.String })

/** One entry of `devEngines.packageManager`. */
const EngineSpec = Schema.Struct({
  name: Schema.String,
  onFail: Schema.optional(Schema.String),
  version: Schema.optional(Schema.String)
})

export type EngineSpec = typeof EngineSpec.Type

const DevEngines = Schema.Struct({
  packageManager: Schema.optionalWith(Schema.Union(EngineSpec, Schema.Array(EngineSpec)), {
    as: 'Option'
  })
})

/**
 * `package.json`, narrowed to the fields ripen reads. Every field is optional because every one of
 * them is optional in practice, and the whole point of `check` is to report which are missing.
 * Unknown fields are ignored rather than rejected.
 */
export const Manifest = Schema.Struct({
  dependencies: Schema.optionalWith(Versions, { as: 'Option' }),
  devDependencies: Schema.optionalWith(Versions, { as: 'Option' }),
  devEngines: Schema.optionalWith(DevEngines, { as: 'Option' }),
  packageManager: Schema.optionalWith(Schema.String, { as: 'Option' })
})

export type Manifest = typeof Manifest.Type

const decode = Schema.decodeUnknown(Schema.parseJson(Manifest))

/**
 * Reads `package.json` out of `dir`.
 *
 * A missing file comes back as `Option.none` rather than a failure: whether the manifest is there
 * at all is part of what the caller is asking about. Everything else is a typed failure.
 */
export const readManifest = (dir: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path
    const file = path.join(dir, 'package.json')

    const unreadable = (cause: PlatformError) => new ManifestUnreadable({ cause, path: file })

    const exists = yield* fs.exists(file).pipe(Effect.mapError(unreadable))

    if (!exists) {
      return Option.none<Manifest>()
    }

    const text = yield* fs.readFileString(file).pipe(Effect.mapError(unreadable))

    const manifest = yield* decode(text).pipe(
      Effect.mapError(
        (cause) =>
          new ManifestInvalid({
            cause,
            path: file,
            reason: ParseResult.TreeFormatter.formatErrorSync(cause)
          })
      )
    )

    return Option.some(manifest)
  })
