import * as FileSystem from '@effect/platform/FileSystem'
import * as Path from '@effect/platform/Path'
import * as Array from 'effect/Array'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as Schema from 'effect/Schema'

/**
 * Finds the installed packages that want to run code at install time.
 *
 * This is what turns "block build scripts" from an abstract question into a list the user can
 * actually answer, so it reads the tree that is on disk rather than anything declared.
 */

export interface BuildScript {
  /** Which of the install lifecycle hooks the package defines. */
  readonly hooks: ReadonlyArray<string>
  readonly name: string
}

/** The hooks a package manager runs on install, in the order it runs them. */
const lifecycle = ['preinstall', 'install', 'postinstall']

const Scripts = Schema.Struct({
  scripts: Schema.optionalWith(Schema.Record({ key: Schema.String, value: Schema.String }), {
    as: 'Option'
  })
})

const decode = Schema.decodeUnknown(Schema.parseJson(Scripts))

/**
 * Whether a path is a directory that can be listed.
 *
 * `.pnpm` holds files as well as package directories, and joining `node_modules` onto a file gives
 * a path that `exists` cannot answer for: it fails with ENOTDIR rather than saying no. Asking the
 * question this way makes "there is nothing walkable here" an answer instead of a failure.
 */
const walkable = (candidate: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem

    return yield* fs.stat(candidate).pipe(
      Effect.map((info) => info.type === 'Directory'),
      Effect.catchAll(() => Effect.succeed(false))
    )
  })

/**
 * The `node_modules` directories worth walking.
 *
 * Pnpm only links direct dependencies into the top level, so scanning that alone would miss every
 * transitive package, which is where install scripts overwhelmingly live. Its virtual store holds
 * the rest.
 */
const roots = (dir: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path
    const top = path.join(dir, 'node_modules')

    if (!(yield* fs.exists(top))) {
      return Option.none<ReadonlyArray<string>>()
    }

    const store = path.join(top, '.pnpm')

    if (!(yield* fs.exists(store))) {
      return Option.some<ReadonlyArray<string>>([top])
    }

    const entries = yield* fs.readDirectory(store)
    const nested = yield* Effect.forEach(
      entries.map((entry) => path.join(store, entry, 'node_modules')),
      (candidate) =>
        walkable(candidate).pipe(
          Effect.map((present) => (present ? Option.some(candidate) : Option.none<string>()))
        ),
      { concurrency: 16 }
    )

    return Option.some<ReadonlyArray<string>>([top, ...Array.getSomes(nested)])
  })

/** Package directory names inside one `node_modules`, with scoped packages flattened to `a/b`. */
const packagesIn = (root: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path
    const entries = (yield* fs.readDirectory(root)).filter((entry) => !entry.startsWith('.'))

    const expanded = yield* Effect.forEach(
      entries,
      (entry) =>
        entry.startsWith('@')
          ? fs
              .readDirectory(path.join(root, entry))
              .pipe(Effect.map((scoped) => scoped.map((name) => `${entry}/${name}`)))
          : Effect.succeed([entry]),
      { concurrency: 16 }
    )

    return expanded.flat()
  })

const inspect = (root: string, name: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path
    const file = path.join(root, name, 'package.json')

    // `node_modules` holds plenty that is not a package: `.bin`, stale directories, broken links.
    // Nothing there is an error, it just is not a package, so it contributes nothing.
    if (!(yield* fs.exists(file))) {
      return Option.none<BuildScript>()
    }

    const manifest = yield* decode(yield* fs.readFileString(file))

    return manifest.scripts.pipe(
      Option.map((scripts) => lifecycle.filter((hook) => hook in scripts)),
      Option.filter((hooks) => hooks.length > 0),
      Option.map((hooks): BuildScript => ({ hooks, name }))
    )
  })

/**
 * Every installed package with an install time script, deduplicated by name.
 *
 * `Option.none` means there is no `node_modules` to look at, which is a different answer from
 * finding nothing in one: the caller should say to install first rather than report all clear.
 */
export const findBuildScripts = (dir: string) =>
  Effect.gen(function* () {
    const found = yield* roots(dir)

    if (Option.isNone(found)) {
      return Option.none<ReadonlyArray<BuildScript>>()
    }

    const perRoot = yield* Effect.forEach(
      found.value,
      (root) =>
        packagesIn(root).pipe(
          Effect.flatMap((names) =>
            Effect.forEach(names, (name) => inspect(root, name), { concurrency: 16 })
          )
        ),
      { concurrency: 4 }
    )

    const byName = new Map(
      Array.getSomes(perRoot.flat()).map((script) => [script.name, script] as const)
    )

    return Option.some<ReadonlyArray<BuildScript>>(
      [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
    )
  })
