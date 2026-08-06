import * as Option from 'effect/Option'

import type { Manager } from '../manager'
import { listing, type Row, section } from '../report'
import { isRecorded, type RuleId, rules, supportFor } from '../rules'

/**
 * Everything the flow decided, and how it reads back to the user.
 *
 * The flow writes nothing yet, so this record is the whole output: it has to be complete enough
 * that someone can see exactly what would change before anything does.
 */

export interface RuleAnswer {
  readonly id: RuleId
  /** The answer, already rendered for display. */
  readonly value: string
}

export interface Skipped {
  readonly reason: string
  readonly title: string
}

export interface Override {
  readonly name: string
  readonly range: string
}

export interface Decisions {
  readonly allowedBuilds: ReadonlyArray<string>
  /** The manager config file the settings would go in, when the user agreed to one. */
  readonly configFile: Option.Option<string>
  readonly deleteLockfiles: ReadonlyArray<string>
  readonly devEngines: boolean
  /** Whether the lockfile would be refreshed once the rules are written. */
  readonly install: boolean
  readonly manager: Manager
  readonly overrides: ReadonlyArray<Override>
  readonly packageManagerField: boolean
  /** The threshold the installed versions would be swept against, when one was set. */
  readonly rollback: Option.Option<string>
  readonly rules: ReadonlyArray<RuleAnswer>
  readonly skipped: ReadonlyArray<Skipped>
  readonly version: string
}

const yesNo = (value: boolean) => (value ? 'yes' : 'no')

const where = (id: RuleId, manager: Manager) => {
  const support = supportFor(id, manager)

  if (!isRecorded(support)) {
    return '(nowhere recorded)'
  }

  return support.unit === undefined
    ? `${support.file}: ${support.key}`
    : `${support.file}: ${support.key}, in ${support.unit}`
}

export const summary = (decisions: Decisions) => {
  const manager = section('PACKAGE MANAGER', [
    ['manager', decisions.manager],
    ['version', decisions.version],
    ['packageManager field', yesNo(decisions.packageManagerField)],
    ['devEngines', yesNo(decisions.devEngines)],
    ['config file', Option.getOrElse(decisions.configFile, () => '(not writing one)')],
    [
      'delete lockfiles',
      decisions.deleteLockfiles.length === 0 ? '(none)' : decisions.deleteLockfiles.join(', ')
    ],
    ['refresh lockfile', yesNo(decisions.install)]
  ])

  const answers =
    decisions.rules.length === 0
      ? section('RULES', [['(none)', 'nothing was available to set']])
      : section(
          'RULES',
          decisions.rules.map(({ id, value }): Row => [rules[id].title, value])
        )

  const targets = section(
    'WOULD BE WRITTEN TO',
    decisions.rules.map(({ id }): Row => [rules[id].title, where(id, decisions.manager)])
  )

  const builds =
    decisions.allowedBuilds.length === 0
      ? ''
      : listing('BUILD SCRIPTS ALLOWED', decisions.allowedBuilds)

  const overrides =
    decisions.overrides.length === 0
      ? ''
      : section(
          'OVERRIDES',
          decisions.overrides.map(({ name, range }): Row => [name, range])
        )

  const skipped =
    decisions.skipped.length === 0
      ? ''
      : section(
          'NOT ASKED',
          decisions.skipped.map(({ reason, title }): Row => [title, reason])
        )

  const rollback = section(
    'RELEASE AGE',
    Option.match(decisions.rollback, {
      onNone: (): ReadonlyArray<Row> => [['sweep', 'no threshold set, nothing to measure against']],
      onSome: (threshold): ReadonlyArray<Row> => [
        ['threshold', threshold],
        ['installed versions checked', 'not implemented yet']
      ]
    })
  )

  return `${manager}${answers}${builds}${overrides}${targets}${skipped}${rollback}`
}
