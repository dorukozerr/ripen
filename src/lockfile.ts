import * as FileSystem from '@effect/platform/FileSystem'
import * as Effect from 'effect/Effect'

export interface Lockfile {
  readonly file: string
  readonly packageManager: string
}

/** Every lockfile name ripen recognises, and the manager that writes it. */
const known: ReadonlyArray<Lockfile> = [
  { file: 'bun.lock', packageManager: 'bun' },
  { file: 'bun.lockb', packageManager: 'bun' },
  { file: 'npm-shrinkwrap.json', packageManager: 'npm' },
  { file: 'package-lock.json', packageManager: 'npm' },
  { file: 'pnpm-lock.yaml', packageManager: 'pnpm' },
  { file: 'yarn.lock', packageManager: 'yarn' }
]

/**
 * Lists the lockfiles sitting directly in `dir`, in the order of {@link known}.
 *
 * More than one means more than one package manager has been run here, which is the conflict `ripen
 * detect` will eventually have to resolve.
 */
export const findLockfiles = (dir: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const entries = new Set(yield* fs.readDirectory(dir))

    return known.filter(({ file }) => entries.has(file))
  })
