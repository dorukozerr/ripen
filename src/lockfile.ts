import * as FileSystem from '@effect/platform/FileSystem'
import * as Effect from 'effect/Effect'

import type { Manager } from './manager'

export interface Lockfile {
  readonly file: string
  readonly manager: Manager
}

/** Every lockfile name ripen recognises, and the manager that writes it. */
const known: ReadonlyArray<Lockfile> = [
  { file: 'bun.lock', manager: 'bun' },
  { file: 'bun.lockb', manager: 'bun' },
  { file: 'npm-shrinkwrap.json', manager: 'npm' },
  { file: 'package-lock.json', manager: 'npm' },
  { file: 'pnpm-lock.yaml', manager: 'pnpm' },
  { file: 'yarn.lock', manager: 'yarn' }
]

/**
 * Lists the lockfiles sitting directly in `dir`, in the order of {@link known}.
 *
 * More than one manager represented means more than one package manager has been run here, which is
 * the conflict the guided flow has to resolve before it can configure anything.
 */
export const findLockfiles = (dir: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const entries = new Set(yield* fs.readDirectory(dir))

    return known.filter(({ file }) => entries.has(file))
  })

/** The distinct managers that have left a lockfile behind. */
export const managersOf = (lockfiles: ReadonlyArray<Lockfile>): ReadonlyArray<Manager> => [
  ...new Set(lockfiles.map(({ manager }) => manager))
]
