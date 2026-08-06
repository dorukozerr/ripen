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

## License

MIT © Doruk Özer
