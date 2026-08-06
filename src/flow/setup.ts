import * as Command from '@effect/platform/Command'
import * as Terminal from '@effect/platform/Terminal'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'

import { type Lockfile, managersOf } from '../lockfile'
import { type ConfigFile, configFileFor, type Manager, managers } from '../manager'
import type { Manifest } from '../manifest'
import { listing, note, wrap } from '../report'
import { type Choice, choose, confirm, pick, write } from './ask'

/**
 * Stages one and two: settle which package manager owns the project, and where its settings go.
 *
 * Nothing else can be asked until this is decided, since which rules even exist depends on it.
 */

export interface Setup {
  readonly configFile: Option.Option<string>
  readonly deleteLockfiles: ReadonlyArray<string>
  readonly devEngines: boolean
  readonly manager: Manager
  readonly packageManagerField: boolean
  readonly version: string
}

/**
 * Asks the manager itself what version it is.
 *
 * A manager that is not on PATH cannot answer, which is a fact about the machine rather than a
 * failure of the flow, so it turns into a question instead of an error.
 */
const installedVersion = (manager: Manager) =>
  Command.make(manager, '--version').pipe(
    Command.string,
    Effect.map((output) => Option.some(output.trim())),
    Effect.catchAll(() => Effect.succeed(Option.none<string>()))
  )

const evidenceFor = (manager: Manager, lockfiles: ReadonlyArray<Lockfile>) =>
  lockfiles.filter((lockfile) => lockfile.manager === manager).map(({ file }) => file)

const managerChoices = (lockfiles: ReadonlyArray<Lockfile>): ReadonlyArray<Choice<Manager>> =>
  managers.map((manager) => {
    const evidence = evidenceFor(manager, lockfiles)

    return evidence.length === 0
      ? { title: manager, value: manager }
      : { description: evidence.join(', '), title: manager, value: manager }
  })

export const setup = (options: {
  readonly auto: boolean
  readonly configFiles: ReadonlyArray<ConfigFile>
  readonly lockfiles: ReadonlyArray<Lockfile>
  readonly manifest: Option.Option<Manifest>
  readonly override: Option.Option<Manager>
}) =>
  Effect.gen(function* () {
    const { auto, configFiles, lockfiles, manifest, override } = options
    const terminal = yield* Terminal.Terminal
    const columns = yield* terminal.columns

    /** Explanations exist for the person answering. Under `--yes` there is nobody to explain to. */
    const explain = (text: string) => (auto ? Effect.void : terminal.display(wrap(text, columns)))

    const evidence = managersOf(lockfiles)

    const manager = yield* Option.match(override, {
      onNone: () =>
        evidence.length === 0
          ? choose<Manager>(auto, {
              choices: managerChoices(lockfiles),
              message: 'No lockfile here. Which package manager should own this project?',
              recommended: 'pnpm'
            })
          : evidence.length === 1
            ? confirm(auto, {
                message: `${evidenceFor(evidence[0], lockfiles).join(' and ')} is here. Use ${evidence[0]}?`,
                recommended: true
              }).pipe(
                Effect.flatMap((keep) =>
                  keep
                    ? Effect.succeed(evidence[0])
                    : choose<Manager>(auto, {
                        choices: managerChoices(lockfiles),
                        message: 'Which package manager should own it instead?',
                        recommended: evidence[0]
                      })
                )
              )
            : Effect.gen(function* () {
                yield* explain(
                  `${evidence.length} package managers have left a lockfile here. Only one of them can own the project, and the rest are describing installs nobody is doing.`
                )

                return yield* choose<Manager>(auto, {
                  choices: managerChoices(lockfiles),
                  message: 'Which one owns this project?',
                  recommended: evidence[0]
                })
              }),
      onSome: (chosen) => Effect.succeed(chosen)
    })

    // The yarn column of the rule table was read off the Yarn 1 Classic docs. Berry is a different
    // config system, so a Berry project would be told rules are unsupported that it in fact has.
    if (manager === 'yarn') {
      yield* terminal.display(
        note(
          'The yarn settings ripen knows about are Yarn 1 Classic. Yarn 2 and later use .yarnrc.yml, which has not been recorded, so the rules below will under report what your yarn can do.'
        )
      )
    }

    const foreign = lockfiles.filter((lockfile) => lockfile.manager !== manager)

    const deleteLockfiles =
      foreign.length === 0
        ? []
        : yield* pick(auto, {
            choices: foreign.map((lockfile): Choice<string> => ({
              description: `written by ${lockfile.manager}`,
              selected: true,
              title: lockfile.file,
              value: lockfile.file
            })),
            message: `Delete the lockfiles that do not belong to ${manager}?`
          })

    const installed = yield* installedVersion(manager)

    const version = yield* Option.match(installed, {
      onNone: () =>
        write(auto, {
          message: `${manager} is not on PATH. Which version should be pinned?`,
          recommended: 'latest'
        }),
      onSome: (found) => Effect.succeed(found)
    })

    const pinned = `${manager}@${version}`
    const current = manifest.pipe(Option.flatMap(({ packageManager }) => packageManager))

    const packageManagerField = Option.contains(current, pinned)
      ? false
      : yield* confirm(auto, {
          message: Option.match(current, {
            onNone: () => `Add "packageManager": "${pinned}" to package.json?`,
            onSome: (existing) => `Replace "packageManager": "${existing}" with "${pinned}"?`
          }),
          recommended: true
        })

    yield* explain(
      'Corepack reads the packageManager field to pick a manager. devEngines.packageManager is what makes the installer itself refuse to run when the wrong one is used, which is the half that holds in CI.'
    )

    const devEngines = yield* confirm(auto, {
      message: `Also pin ${manager} in devEngines.packageManager with onFail: error?`,
      recommended: true
    })

    const file = configFileFor(manager)
    const present = configFiles.some((config) => config.manager === manager)
    const strays = configFiles.filter((config) => config.manager !== manager)

    if (strays.length > 0) {
      yield* terminal.display(
        listing(
          'CONFIG FILES FROM OTHER MANAGERS',
          strays.map((config) => `${config.file} (${config.manager})`)
        )
      )
    }

    const configFile = yield* confirm(auto, {
      message: present
        ? `Update ${file} with the settings you pick next?`
        : `Create ${file} to hold the settings you pick next?`,
      recommended: true
    }).pipe(Effect.map((agreed) => (agreed ? Option.some(file) : Option.none<string>())))

    if (Option.isNone(configFile)) {
      yield* terminal.display(
        note(`Fine. The settings will be reported but not written to ${file}.`)
      )
    }

    return { configFile, deleteLockfiles, devEngines, manager, packageManagerField, version }
  })
