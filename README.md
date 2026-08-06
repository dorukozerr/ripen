# ripen

Let your dependencies ripen before you install them.

A CLI that detects the package manager a project actually uses, walks you
through a few configuration decisions, and — when a minimum release age is
configured — rolls dependencies back to the newest version that is old enough
to satisfy it.

> **Status: early work in progress.** The name is reserved and the CLI scaffold
> is published, but the commands below are not implemented yet. It's WIP.

## Why

Freshly published versions are where supply-chain attacks live; most malicious
releases are caught and pulled within days. Waiting a while before adopting a
new version removes most of that exposure, and pnpm, npm, yarn exposes this
directly as `minimumReleaseAge` or relevant config option.

Setting the option protects _future_ installs. It does nothing about the
versions already pinned in your lockfile. `ripen` closes that gap: it reads
your configured age threshold and downgrades each dependency to the most recent
version published outside the window.

## Planned

- **Detect** — determine the project's package manager from lockfiles,
  `packageManager`, and workspace layout rather than guessing.
- **Decide** — surface configuration gaps and let you accept, skip, or adjust
  each change interactively instead of rewriting your config unprompted.
- **Ripen** — resolve every dependency to the newest version that clears the
  minimum release age, and update the manifest and lockfile to match.

> Current --help output

```
personal/ripen % ./dist/bin.mjs --help
ripen

ripen 0.0.1-development -- dependencies and package manager configuration

USAGE
$ ripen [--cwd path] [--dry-run] [--json] [--pm bun | npm | pnpm | yarn] [(-y, --yes)]

DESCRIPTION
Configure a project package manager for supply chain safety, then hold its dependencies back to versions that have been public long enough to be trusted.

Run with no subcommand to be walked through every decision.

OPTIONS
--cwd path
  An existing directory.
  Directory holding the project to work on. Defaults to the current working directory.
  This setting is optional.

--dry-run
  A true or false value.
  Report every change that would be made and write nothing to disk. Safe to run anywhere.
  This setting is optional.

--json
  A true or false value.
  Emit machine readable JSON instead of formatted output. Implies --yes, because prompts cannot be answered in this mode.
  This setting is optional.

--pm bun | npm | pnpm | yarn
  One of the following: bun, npm, pnpm, yarn
  Treat the project as using this package manager instead of the one detection reports. Use it when detection is wrong or ambiguous.
  This setting is optional.

(-y, --yes)
  A true or false value.
  Accept the recommended answer to every prompt instead of asking. Required when running outside an interactive terminal.
  This setting is optional.

COMMANDS
  - check --exclude package... [--min-age duration] [--prod-only]                                                         Report the package manager in use, the settings in effect, and what is at risk
  - apply --exclude package... [--min-age duration] [--preset strict | balanced | minimal] [--prod-only] [--no-lockfile]  Apply the guided flow decisions without prompting, for CI and scripts

EXAMPLES
  $ ripen                        walk the project through every decision
  $ ripen --yes                  take the recommended answer to every question
  $ ripen check                  report the manager, its settings, and the risks
  $ ripen check --min-age 7d     gate CI on dependencies younger than a week
  $ ripen apply --preset strict  apply the recommended settings without prompting
  $ ripen apply --dry-run        preview every write
```

## License

MIT © Doruk Özer
