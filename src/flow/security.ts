import * as Terminal from '@effect/platform/Terminal'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'

import { type Advisory, audit } from '../audit'
import type { BuildScript } from '../build-scripts'
import type { Manager } from '../manager'
import { listing, note, type Row, section, wrap } from '../report'
import { isRecorded, type RuleId, rules, supportFor } from '../rules'
import { type Choice, choose, confirm, pick, write } from './ask'
import type { Override, RuleAnswer, Skipped } from './summary'

/**
 * Stages three through five: the security rules, the advisory sweep, and the rollback intent.
 *
 * Which questions get asked is decided entirely by the support matrix in `src/rules.ts`. A rule the
 * chosen manager has no recorded home for is not asked and not silently dropped either: it is
 * reported at the end, so an unfilled cell in the table never reads as a manager limitation.
 */

const durations: ReadonlyArray<Choice<number>> = [
  { description: 'recommended', title: '7 days', value: 10080 },
  { title: '3 days', value: 4320 },
  { title: '14 days', value: 20160 },
  { title: '30 days', value: 43200 },
  { description: 'enter your own', title: 'Custom', value: -1 },
  { description: 'take whatever was published a minute ago', title: 'Off', value: 0 }
]

const written = /^(\d+)([dhm])$/

const toMinutes = (value: string) => {
  const match = written.exec(value.trim())

  if (match === null) {
    return Option.none<number>()
  }

  const amount = Number(match[1])

  return Option.some(match[2] === 'd' ? amount * 1440 : match[2] === 'h' ? amount * 60 : amount)
}

const describeMinutes = (minutes: number) =>
  minutes === 0
    ? 'off'
    : minutes % 1440 === 0
      ? `${minutes} minutes (${minutes / 1440} days)`
      : minutes % 60 === 0
        ? `${minutes} minutes (${minutes / 60} hours)`
        : `${minutes} minutes`

const severities = ['critical', 'high', 'moderate', 'low', 'info']

const bySeverity = (a: Advisory, b: Advisory) =>
  severities.indexOf(a.severity) - severities.indexOf(b.severity)

export interface Security {
  readonly allowedBuilds: ReadonlyArray<string>
  readonly install: boolean
  readonly overrides: ReadonlyArray<Override>
  readonly rollback: Option.Option<string>
  readonly rules: ReadonlyArray<RuleAnswer>
  readonly skipped: ReadonlyArray<Skipped>
}

export const security = (options: {
  readonly auto: boolean
  readonly buildScripts: Option.Option<ReadonlyArray<BuildScript>>
  readonly cwd: string
  readonly manager: Manager
}) =>
  Effect.gen(function* () {
    const { auto, buildScripts, cwd, manager } = options
    const terminal = yield* Terminal.Terminal
    const columns = yield* terminal.columns

    const answers: Array<RuleAnswer> = []
    const skipped: Array<Skipped> = []

    /** Explanations exist for the person answering. Under `--yes` there is nobody to explain to. */
    const explain = (text: string) => (auto ? Effect.void : terminal.display(wrap(text, columns)))

    /**
     * Runs a rule's question, but only when the chosen manager has a recorded home for it. The
     * rule's `why` is printed first so the answer is an informed one rather than a reflex.
     */
    const attempt = <A, E, R>(id: RuleId, question: Effect.Effect<A, E, R>) =>
      Effect.gen(function* () {
        const support = supportFor(id, manager)

        if (!isRecorded(support)) {
          skipped.push({
            reason:
              support === 'unsupported'
                ? `${manager} has no equivalent`
                : `not recorded for ${manager} yet`,
            title: rules[id].title
          })

          return Option.none<A>()
        }

        yield* explain(rules[id].why)

        return Option.some(yield* question)
      })

    const record = (id: RuleId, value: string) => {
      answers.push({ id, value })
    }

    // ---- minimum release age -------------------------------------------------------------------

    const chosenAge = yield* attempt(
      'minimum-release-age',
      choose(auto, {
        choices: durations,
        message: 'How long should a version have been public before you install it?',
        recommended: 10080
      })
    )

    const minutes = yield* Option.match(chosenAge, {
      onNone: () => Effect.succeed(0),
      onSome: (value) =>
        value === -1
          ? write(auto, {
              message: 'How long, written as 7d, 36h, or 1440m?',
              recommended: '7d',
              validate: (input) =>
                Option.match(toMinutes(input), {
                  onNone: () =>
                    Effect.fail('Write a number followed by d, h, or m. For example 7d.'),
                  onSome: () => Effect.succeed(input)
                })
            }).pipe(Effect.map((input) => Option.getOrElse(toMinutes(input), () => 10080)))
          : Effect.succeed(value)
    })

    if (Option.isSome(chosenAge)) {
      record('minimum-release-age', describeMinutes(minutes))
    }

    // ---- build scripts -------------------------------------------------------------------------

    const blockBuilds = yield* attempt(
      'build-scripts',
      confirm(auto, {
        message: 'Block dependency build scripts unless you name them?',
        recommended: true
      })
    )

    const allowedBuilds: Array<string> = []

    if (Option.getOrElse(blockBuilds, () => false)) {
      if (Option.isNone(buildScripts)) {
        yield* terminal.display(
          note('No node_modules here, so there is nothing to enumerate. Install first to review.')
        )
      } else if (buildScripts.value.length === 0) {
        yield* terminal.display(note('Nothing installed here wants to run an install script.'))
      } else {
        yield* explain(
          `${buildScripts.value.length} installed packages want to run code at install time. Allow the ones you have a reason to trust; everything else stays blocked.`
        )

        const allowed = yield* pick(auto, {
          choices: buildScripts.value.map((script): Choice<string> => ({
            description: script.hooks.join(', '),
            title: script.name,
            value: script.name
          })),
          message: 'Which of these may run their build scripts?'
        })

        allowedBuilds.push(...allowed)
      }

      record(
        'build-scripts',
        allowedBuilds.length === 0
          ? 'blocked, nothing allowed'
          : `blocked, ${allowedBuilds.length} allowed`
      )
    } else if (Option.isSome(blockBuilds)) {
      record('build-scripts', 'left alone')
    }

    // ---- the remaining toggles -----------------------------------------------------------------

    const strict = yield* attempt(
      'strict-dep-builds',
      confirm(auto, {
        message: 'Fail the install when an unlisted package wants to run a build script?',
        recommended: true
      })
    )

    if (Option.isSome(strict)) {
      record('strict-dep-builds', strict.value ? 'fail the install' : 'warn only')
    }

    const verify = yield* attempt(
      'verify-deps-before-run',
      choose(auto, {
        // The documented values for pnpm's verifyDepsBeforeRun, which is the only manager with a
        // recorded home for this rule. Generalising the value set belongs with the writer.
        choices: [
          { description: 'recommended, refuse to run', title: 'error', value: 'error' },
          { description: 'reinstall first, the pnpm default', title: 'install', value: 'install' },
          { description: 'ask each time', title: 'prompt', value: 'prompt' },
          { description: 'run anyway, but say so', title: 'warn', value: 'warn' },
          { description: 'do not check', title: 'false', value: 'false' }
        ],
        message: 'What should happen when node_modules has drifted from the lockfile?',
        recommended: 'error'
      })
    )

    if (Option.isSome(verify)) {
      record('verify-deps-before-run', verify.value)
    }

    const trust = yield* attempt(
      'trust-policy',
      confirm(auto, {
        message: 'Refuse a package whose publish trust has regressed?',
        recommended: true
      })
    )

    if (Option.isSome(trust)) {
      record('trust-policy', trust.value ? 'no-downgrade' : 'off')
    }

    if (Option.getOrElse(trust, () => false)) {
      const window = yield* attempt(
        'trust-policy-window',
        choose(auto, {
          choices: [
            { description: 'recommended', title: '90 days', value: 129600 },
            { title: '180 days', value: 259200 },
            { description: 'every package, however old', title: 'No limit', value: 0 }
          ],
          message: 'How far back should the trust policy apply?',
          recommended: 129600
        })
      )

      if (Option.isSome(window)) {
        record('trust-policy-window', describeMinutes(window.value))
      }
    }

    const registry = yield* attempt(
      'registry',
      confirm(auto, { message: 'Pin the project to one registry?', recommended: true })
    )

    if (Option.getOrElse(registry, () => false)) {
      const url = yield* write(auto, {
        message: 'Which registry?',
        recommended: 'https://registry.npmjs.org/'
      })

      record('registry', url)
    } else if (Option.isSome(registry)) {
      record('registry', 'left alone')
    }

    const resolution = yield* attempt(
      'resolution-mode',
      confirm(auto, {
        message: 'Resolve to the oldest version that satisfies each range?',
        recommended: true
      })
    )

    if (Option.isSome(resolution)) {
      record('resolution-mode', resolution.value ? 'time based' : 'highest')
    }

    const frozen = yield* attempt(
      'frozen-lockfile',
      confirm(auto, {
        message: 'Refuse to modify the lockfile outside development?',
        recommended: true
      })
    )

    if (Option.isSome(frozen)) {
      record('frozen-lockfile', frozen.value ? 'frozen' : 'left alone')
    }

    // ---- install -------------------------------------------------------------------------------

    yield* explain(
      `Audit reads what is actually resolved, and the rules you just picked change what resolves. Auditing first would describe the tree you are leaving rather than the one you are moving to, so the install has to happen in between.`
    )

    const install = yield* confirm(auto, {
      message: `Apply the rules and refresh the lockfile with ${manager} install before auditing?`,
      recommended: true
    })

    if (install) {
      yield* terminal.display(
        note(
          `Writing the rules is not implemented yet, so ${manager} install was not run. Anything below describes the tree as it stands.`
        )
      )
    }

    // ---- advisories ----------------------------------------------------------------------------

    const overrides: Array<Override> = []

    const wanted = yield* confirm(auto, {
      message: `Run ${manager} audit and look at what it reports?`,
      recommended: true
    })

    if (wanted) {
      // `Option.none` is "the audit did not answer", which is not the same as "it answered, and
      // there is nothing wrong". Reporting all clear on a sweep that never ran would be a lie.
      const unanswered = Option.none<ReadonlyArray<Advisory>>()

      const reported = yield* audit(manager, cwd).pipe(
        Effect.map(Option.some),
        Effect.catchTags({
          AuditFailed: (error) =>
            terminal
              .display(note(`Could not run ${manager} audit: ${error.cause.message}`))
              .pipe(Effect.as(unanswered)),
          AuditUnreadable: (error) =>
            terminal
              .display(note(`ripen could not read what ${manager} audit printed: ${error.reason}`))
              .pipe(Effect.as(unanswered)),
          AuditUnsupported: () =>
            terminal
              .display(note(`ripen cannot read ${manager} audit output yet, so this is skipped.`))
              .pipe(Effect.as(unanswered))
        })
      )

      const advisories = Option.getOrElse(reported, (): ReadonlyArray<Advisory> => [])

      if (Option.isNone(reported)) {
        skipped.push({ reason: 'the audit did not answer', title: rules.overrides.title })
      } else if (advisories.length === 0) {
        yield* terminal.display(note('No advisories reported.'))
      } else {
        const sorted = [...advisories].sort(bySeverity)

        yield* terminal.display(
          section(
            'ADVISORIES',
            sorted.map((advisory): Row => [
              advisory.name,
              `${advisory.severity}, vulnerable ${advisory.range}`
            ])
          )
        )

        const fixable = sorted.filter((advisory) => Option.isSome(advisory.patchedIn))
        const stuck = sorted.filter((advisory) => Option.isNone(advisory.patchedIn))

        if (stuck.length > 0) {
          yield* terminal.display(
            listing(
              'NO PATCHED VERSION, NOTHING TO OVERRIDE',
              stuck.map((advisory) => advisory.name)
            )
          )
        }

        const target = supportFor('overrides', manager)

        if (fixable.length === 0) {
          yield* terminal.display(note('Nothing here has a patched version to pin to.'))
        } else if (!isRecorded(target)) {
          skipped.push({
            reason: `not recorded for ${manager} yet`,
            title: rules.overrides.title
          })
        } else {
          yield* explain(rules.overrides.why)

          const chosen = yield* pick(auto, {
            choices: fixable.map((advisory): Choice<string> => ({
              description: `${advisory.severity}, currently ${advisory.range}`,
              selected: true,
              title: `${advisory.name} -> ${Option.getOrElse(advisory.patchedIn, () => '')}`,
              value: advisory.name
            })),
            message: 'Pin these to their patched versions?'
          })

          for (const advisory of fixable) {
            if (chosen.includes(advisory.name)) {
              overrides.push({
                name: advisory.name,
                range: Option.getOrElse(advisory.patchedIn, () => '')
              })
            }
          }

          record('overrides', `${overrides.length} pinned`)
        }
      }
    }

    // ---- release age sweep ---------------------------------------------------------------------

    /**
     * Whether anything installed is too young is a question with an answer, and nobody has asked it
     * yet. Offering to roll dependencies back before that is offering to fix a problem that has not
     * been shown to exist, so this reports the state instead of prompting.
     */
    const rollback = minutes === 0 ? Option.none<string>() : Option.some(describeMinutes(minutes))

    if (Option.isSome(rollback)) {
      yield* terminal.display(
        note(
          `Nothing has been measured against ${rollback.value} yet. Looking up when each installed version was published is not implemented, so there is nothing to offer rolling back.`
        )
      )
    }

    return { allowedBuilds, install, overrides, rollback, rules: answers, skipped }
  })
