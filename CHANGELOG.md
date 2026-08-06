# @ripe-cli/ripen

## 0.0.2

### Patch Changes

- README.md update

## 0.0.1

### Patch Changes

- The CLI stops being a scaffold. `ripen check` reports on a real project, and running `ripen` with
  no subcommand walks every configuration decision from end to end. Nothing is written to disk yet:
  the flow gathers answers and reads them back.

  - **Guided flow** — `ripen` with no subcommand now walks six stages: inspect the project, settle
    which package manager owns it, agree where settings go, answer the security rules, sweep
    advisories, and read every decision back. Prompts come from `@effect/cli/Prompt`.
  - **Rule catalogue** (`src/rules.ts`) — ten security rules in one declarative table. Each carries
    the wording, an explanation of what it protects against, and a per-manager cell saying which file
    and key it lives in. Nothing outside this table names a setting, so teaching ripen about another
    manager is a data edit.
    - Cells are `Recorded`, `'unsupported'`, or `'unknown'`. The third state matters: an unfilled cell
      reports as _not recorded yet_ rather than as a manager limitation, so a gap in the table never
      reads as a gap in the manager.
    - pnpm and npm columns are complete. yarn describes **Yarn 1 Classic**; picking yarn prints a
      caveat, because Yarn 2+ uses a different config system entirely. bun is unrecorded.
  - **Project inspection** (`src/overview.ts`) — reads `package.json`, every lockfile, and every
    manager config file present, then renders one report shared by `ripen check` and the flow.
    - `src/manifest.ts` decodes `package.json` through `effect/Schema` at the boundary. A missing file
      is `Option.none`; malformed JSON is a typed `ManifestInvalid` carrying a formatted reason.
    - `src/lockfile.ts` recognises `bun.lock`, `bun.lockb`, `npm-shrinkwrap.json`,
      `package-lock.json`, `pnpm-lock.yaml`, and `yarn.lock`.
    - `src/manager.ts` maps each manager to its config file and detects `.yarnrc.yml` alongside, since
      finding one is the clearest sign the Classic settings do not apply.
  - **Build script discovery** (`src/build-scripts.ts`) — walks `node_modules` for packages defining
    `preinstall`, `install`, or `postinstall`, so "block build scripts" becomes a list you can answer
    instead of an abstract question. Covers pnpm's virtual store, where transitive packages live and
    where install scripts overwhelmingly are.
  - **Advisory sweep** (`src/audit.ts`) — runs `<pm> audit --json` and normalises the result to a
    common `Advisory`. Advisories with a patched version become a pre-selected override list. npm and
    pnpm output shapes are handled; yarn and bun raise a typed `AuditUnsupported` the flow reports and
    carries on from.
  - **Non-interactive answers** (`src/flow/ask.ts`) — every question carries a recommendation, which
    `--yes` and `--json` take without asking. Running outside a terminal without `--yes` now fails
    immediately naming the flag instead of hanging.
  - **Typed error rendering** (`src/cli/errors.ts`) — commands print their own failures. Cancelling
    with Ctrl-C reports _"Cancelled. Nothing was written."_ and exits 0.
  - `--pm` is now a global option on the root command, available to every path.
  - `--preset` on `ripen apply`, defaulting to `balanced`.
  - `packageManager` and `devEngines.packageManager` in `package.json`, pinning pnpm 11.20.0.

  - **Command surface reduced from four subcommands to two plus the default flow.** `ripen` asks,
    `ripen check` tells, `ripen apply` does it without asking. Stage selection stays flags on the
    flow rather than becoming subcommands: no stage is usable before the manager is decided, so
    promoting them would duplicate the detection preamble in each.
  - `ripen check` does something. It reports the manager, lockfiles, config files, the declared
    `packageManager` and `devEngines`, and both dependency blocks.
  - The advisory sweep now runs **after** an install step rather than before it. Audit reads what is
    actually resolved, and the rules just chosen change what resolves, so auditing first would
    describe the tree being left behind.
  - The dependency rollback is **reported, not asked**. Offering to roll versions back before anything
    has been measured against the threshold was offering to fix an unestablished problem.
  - `--pm` moved off `detect` and `init`; `--preset` moved off `init` onto `apply`.
  - yarn's config file is `.yarnrc`, matching the Classic docs the rule table was read from. It was
    `.yarnrc.yml`, which belongs to Yarn 2+.
  - `verifyDepsBeforeRun` offers its documented values — `install`, `warn`, `error`, `prompt`,
    `false` — rather than an invented three-way toggle.
  - Help examples rewritten to describe what the commands now do.

  - `ripen detect`. Detection is the flow's first stage and the report's first section; as a separate
    command it reported the same facts as `check`.
  - `ripen init`. Configuring without prompting is what `apply` is for.

  - Typed failures exited silently. `src/bin.ts` runs with `disableErrorReporting`, which stops
    `@effect/cli` printing validation errors twice but also suppressed everything else. Commands now
    render their own errors on the way out.
  - Scanning `node_modules/.pnpm` crashed with `ENOTDIR` on entries that are files rather than package
    directories.
  - A failed advisory sweep reported _"No advisories reported"_, which read as all clear on a check
    that never ran.

  Deliberately out of scope for this pass, and reported as such at runtime rather than silently
  skipped:

  - Nothing is written. Config files, the `packageManager` field, `devEngines`, and the manager's own
    settings file are all summarised and left alone.
  - The release-age sweep does not run. Looking up when each installed version was published, and
    resolving back to the newest version that clears the threshold, is unimplemented.
  - The install between the rules and the audit is recorded as intent, not run.
  - Rule table cells still unrecorded: every bun rule; yarn's `resolutions`; npm's `overrides`; pnpm's
    frozen-lockfile setting.
  - yarn and bun advisory output formats are unread, so the sweep skips them.
