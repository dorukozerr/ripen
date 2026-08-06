import type { Manager } from './manager'

/**
 * The security rules the guided flow offers, and where each one lives for each package manager.
 *
 * This table is the single place that knows what a manager can and cannot do. The flow reads it to
 * decide which questions to ask; nothing else hard codes a setting name. Adding a rule, or teaching
 * an existing rule about another manager, is a data edit here.
 */

/** A rule the manager supports, and the file and key it is written to. */
export interface Recorded {
  readonly file: string
  readonly key: string
  /** Free text shown alongside the rule when it needs a caveat. */
  readonly note?: string
  /** The unit the file wants, for rules whose value is a duration. */
  readonly unit?: 'days' | 'minutes' | 'seconds'
}

/**
 * `unknown` is not the same as `unsupported`: it means nobody has recorded what this manager does
 * with the rule yet. The flow skips both, but only reports the second as a real limitation, so an
 * unfilled cell never masquerades as a manager that cannot do the thing.
 */
export type Support = Recorded | 'unknown' | 'unsupported'

export type RuleId =
  | 'build-scripts'
  | 'frozen-lockfile'
  | 'minimum-release-age'
  | 'overrides'
  | 'registry'
  | 'resolution-mode'
  | 'strict-dep-builds'
  | 'trust-policy'
  | 'trust-policy-window'
  | 'verify-deps-before-run'

export interface Rule {
  readonly id: RuleId
  readonly support: { readonly [M in Manager]: Support }
  readonly title: string
  /** What the rule protects against. Printed above the question so the answer is informed. */
  readonly why: string
}

/**
 * Where each setting lives, per manager.
 *
 * Pnpm cells come from pnpm.io/settings, npm cells from docs.npmjs.com/cli/v12/using-npm/config.
 * Nothing here is inferred: a manager with no confirmed entry stays `unknown` so the flow says the
 * cell is unfilled rather than claiming the manager cannot do it.
 *
 * Pnpm keeps settings in `pnpm-workspace.yaml`; `.npmrc` is auth and registry only from pnpm 11.
 * npm keeps everything in `.npmrc`, which is ini formatted and read project, then user, then
 * global.
 *
 * The yarn column describes **Yarn 1 Classic**, from classic.yarnpkg.com. Classic is frozen and its
 * config surface is small enough to call absent what is not documented. Yarn 2 and later are a
 * different system entirely, `.yarnrc.yml`, and nothing here applies to them: a Berry project will
 * be told these settings are unsupported when several of them in fact exist under other names.
 * `src/flow/setup.ts` says so out loud when yarn is picked.
 *
 * Bun has no column yet because no bun documentation has been read.
 */
const workspace = 'pnpm-workspace.yaml'
const npmrc = '.npmrc'
const yarnrc = '.yarnrc'

/** Bun, whose documentation has not been read yet. */
const unread = { bun: 'unknown' } as const

export const rules: { readonly [I in RuleId]: Rule } = {
  'build-scripts': {
    id: 'build-scripts',
    support: {
      ...unread,
      yarn: {
        file: yarnrc,
        key: 'ignore-scripts',
        note: 'all or nothing, Classic has no per package allowlist'
      },
      npm: { file: npmrc, key: 'allow-scripts', note: 'a comma separated list of package names' },
      pnpm: { file: workspace, key: 'allowBuilds', note: 'a map of package matcher to boolean' }
    },
    title: 'Dependency build scripts',
    why: 'A build script runs arbitrary code on your machine the moment a package is installed, before you have looked at any of it. It is the shortest path from a compromised publish to code execution, so the default should be that nothing runs and you name the exceptions.'
  },
  'frozen-lockfile': {
    id: 'frozen-lockfile',
    support: {
      ...unread,
      npm: 'unknown',
      pnpm: 'unknown',
      yarn: {
        file: yarnrc,
        key: '--install.frozen-lockfile',
        note: 'a CLI argument, which .yarnrc accepts'
      }
    },
    title: 'Frozen lockfile outside development',
    why: 'If CI is allowed to resolve fresh versions, a compromised range pulls a new version into your build without anyone approving it. Refusing to modify the lockfile means what you reviewed is what ships.'
  },
  'minimum-release-age': {
    id: 'minimum-release-age',
    support: {
      ...unread,
      yarn: 'unsupported',
      npm: { file: npmrc, key: 'min-release-age', unit: 'days' },
      pnpm: {
        file: workspace,
        key: 'minimumReleaseAge',
        note: 'already 1440 by default from pnpm 11',
        unit: 'minutes'
      }
    },
    title: 'Minimum release age',
    why: 'Most malicious publishes are spotted and pulled within hours. Waiting before you adopt a new version removes almost all of that exposure and costs you nothing but freshness you did not need.'
  },
  overrides: {
    id: 'overrides',
    support: {
      ...unread,
      npm: 'unknown',
      pnpm: { file: workspace, key: 'overrides' },
      // Classic uses `resolutions` in package.json, but that is not on either page that was read.
      yarn: 'unknown'
    },
    title: 'Advisory overrides',
    why: 'When a transitive dependency is stuck on a vulnerable version, an override forces the patched one without waiting for every package in the chain to catch up.'
  },
  registry: {
    id: 'registry',
    support: {
      ...unread,
      yarn: { file: yarnrc, key: 'registry' },
      npm: { file: npmrc, key: 'registry' },
      pnpm: {
        file: workspace,
        key: 'registries',
        note: 'a map of scope to URL, where the default key sets the main registry'
      }
    },
    title: 'Registry pinning',
    why: 'Naming one registry and refusing anything resolved elsewhere is the direct defence against dependency confusion, where an internal package name is claimed on the public registry and quietly wins.'
  },
  'resolution-mode': {
    id: 'resolution-mode',
    support: {
      ...unread,
      yarn: 'unsupported',
      npm: 'unknown',
      pnpm: {
        file: workspace,
        key: 'resolutionMode',
        note: 'highest, time-based, or lowest-direct; defaults to highest'
      }
    },
    title: 'Time based resolution',
    why: 'Resolving to the oldest version that satisfies each range, rather than the newest, keeps you off releases you have no reason to be on yet. It pairs naturally with a minimum release age.'
  },
  'strict-dep-builds': {
    id: 'strict-dep-builds',
    support: {
      ...unread,
      yarn: 'unsupported',
      npm: { file: npmrc, key: 'strict-allow-scripts', note: 'defaults to false' },
      pnpm: { file: workspace, key: 'strictDepBuilds', note: 'already true by default in pnpm 11' }
    },
    title: 'Fail on unreviewed build scripts',
    why: 'Without this the install skips an unlisted build script with a warning, and warnings scroll past. Failing instead means a new package that wants to run code cannot slip in unnoticed.'
  },
  'trust-policy': {
    id: 'trust-policy',
    support: {
      ...unread,
      yarn: 'unsupported',
      npm: 'unknown',
      pnpm: { file: workspace, key: 'trustPolicy', note: 'no-downgrade or off; defaults to off' }
    },
    title: 'Publish trust regression',
    why: 'A package that was published by a trusted publisher, then by provenance only, then by neither, is describing a maintainer who lost control of their account. Refusing the downgrade catches a stolen token before the payload matters.'
  },
  'trust-policy-window': {
    id: 'trust-policy-window',
    support: {
      ...unread,
      yarn: 'unsupported',
      npm: 'unknown',
      pnpm: { file: workspace, key: 'trustPolicyIgnoreAfter', unit: 'minutes' }
    },
    title: 'Trust regression window',
    why: 'Packages published before provenance existed have no evidence to regress from, so enforcing the policy against them trips constantly. Limiting it to recent publishes keeps the signal.'
  },
  'verify-deps-before-run': {
    id: 'verify-deps-before-run',
    support: {
      ...unread,
      yarn: 'unsupported',
      npm: 'unknown',
      pnpm: {
        file: workspace,
        key: 'verifyDepsBeforeRun',
        note: 'install, warn, error, prompt, or false; defaults to install'
      }
    },
    title: 'Verify dependencies before running scripts',
    why: 'A node_modules that has drifted from the lockfile is running code nobody agreed to. Checking before every script turns a silent mismatch into a stop.'
  }
}

export const supportFor = (id: RuleId, manager: Manager) => rules[id].support[manager]

/** Whether the flow can ask about this rule at all for the chosen manager. */
export const isRecorded = (support: Support): support is Recorded => typeof support !== 'string'
