# AGENTS.md

Guidance for AI agents working in this repository.

## What this is

`ripen` is a CLI that detects a project's package manager, walks the user through
configuration decisions, and rolls dependencies back to the newest version old
enough to satisfy a configured minimum release age. See `README.md` for the full
rationale.

Status: early WIP. `src/index.ts` is still a scaffold — a `hello` command with no
behaviour. Nothing described in the README's "Planned" section exists yet.

Reach for these instead of the usual suspects:

| Need                        | Use                                              | Not                       |
| --------------------------- | ------------------------------------------------ | ------------------------- |
| CLI commands, flags, args   | `@effect/cli` — `Command`, `Options`, `Args`     | commander, yargs          |
| Interactive prompts         | `@effect/cli/Prompt`                             | inquirer, prompts         |
| Filesystem, paths           | `@effect/platform` — `FileSystem`, `Path`        | node:fs, fs-extra         |
| Spawning processes          | `@effect/platform/Command`                       | execa, node:child_process |
| HTTP (registry metadata)    | `@effect/platform/HttpClient`                    | axios, ofetch, fetch      |
| Parsing / validating JSON   | `effect/Schema`                                  | zod, valibot, ajv         |
| Terminal colours and layout | `@effect/printer-ansi`                           | chalk, picocolors         |
| Dates, durations, age math  | `effect/DateTime`, `effect/Duration`             | date-fns, dayjs, ms       |
| Collections and utilities   | `effect/Array`, `effect/Record`, `effect/Option` | lodash, ramda             |
| Errors                      | `Data.TaggedError`                               | `throw new Error`         |
| Dependency injection        | `Effect.Service`, `Layer`, `Context`             | manual singletons         |
| Env / configuration         | `effect/Config`                                  | dotenv                    |
| Retries, timeouts, backoff  | `effect/Schedule`, `Effect.timeout`              | p-retry                   |
| Concurrency                 | `Effect.forEach` with `{ concurrency }`, `Fiber` | p-limit, Promise.all      |
| Logging                     | `effect/Logger`, `Effect.log*`                   | console.log, pino         |

Platform-specific layers come from `@effect/platform-node` and are provided once
in `src/bin.ts` via `NodeContext.layer`. Application code depends on the abstract
service (`FileSystem`, `Path`, `HttpClient`), never on `platform-node` directly.

## Effect conventions

- **Namespace imports from deep paths.** `import * as Effect from 'effect/Effect'`,
  not `import { Effect } from 'effect'`. The `@effect/language-service` plugin is
  configured with `namespaceImportPackages: ["effect", "@effect/*"]` and will
  auto-import in this style. Keep it consistent.
- **Errors live in the error channel.** Define them with `Data.TaggedError` and
  let them accumulate in `E`. Never `throw`; never swallow an error into a
  `null`/`undefined` return.
- **No `Effect.runPromise` / `runSync` outside `src/bin.ts`.** Everything else
  returns an `Effect`. `src/bin.ts` is the single execution boundary.
- **No `Effect.die` or `Effect.orDie` for expected failures.** A missing
  lockfile, an unreachable registry, and a malformed `package.json` are all
  ordinary typed failures the user should see a good message for.
- **Services via `Effect.Service`.** Define the interface and its default layer
  together; compose with `Layer`. Don't hand-roll `Context.Tag` unless there's a
  reason.
- **Decode at the boundary.** Anything read from disk, the network, or a
  subprocess goes through `effect/Schema` before the rest of the code touches it.
  Downstream code should work with parsed types, not `unknown`.
- Generators (`Effect.gen`) for sequential logic; `.pipe()` for transformation
  chains. Either is fine — pick whichever reads better and don't mix them
  gratuitously inside one function.

## Code style

Enforced by `oxlint.config.ts` and `oxfmt.config.ts` — run the scripts rather
than reasoning about the rules, but the ones that bite most:

- No default exports (`*.config.ts` files are exempt — tooling requires them).
- Object keys sorted alphabetically (`sort-keys`).
- No semicolons, single quotes, no trailing commas, imports sorted.
- `verbatimModuleSyntax` is on — use `import type` for type-only imports.
- `strict` and `noUnusedLocals` are on. No `any`, no `as` assertions to escape a
  type error; fix the type.

## Commands

pnpm is mandatory — `devEngines.packageManager` pins pnpm 11.20.0, and npm will
refuse to run.

```
pnpm build         # tsdown -> dist/
pnpm dev           # tsdown --watch
pnpm fmt           # oxfmt (writes)
pnpm fmt:check     # oxfmt --check
pnpm lint          # oxlint --fix
pnpm lint:check    # oxlint
pnpm type-check    # tsc --noEmit
pnpm pre-commit    # fmt + lint + type-check
```

Run `pnpm pre-commit` before considering a change done. Type errors from the
Effect language service plugin are not suppressed in `tsc`'s exit code
(`ignoreEffectErrorsInTscExitCode: false`) — they must be fixed, not ignored.

## Packaging notes

- Effect packages sit in `devDependencies`, not `dependencies`. This is
  deliberate: tsdown bundles non-`dependencies` into `dist/`, so the published
  package ships zero runtime deps. A new `@effect/*` package goes in
  `devDependencies` too.
- `inlinedDependencies` in `package.json` is **generated by tsdown** on build as
  a record of what got bundled. Don't hand-edit it.
- `files` is `["dist"]` and `bin.ripen` points at `dist/bin.mjs`. The `bin` name
  stays `ripen` regardless of what the package ends up being called on npm.
- Version bumps and changelogs go through Changesets (`.changeset/`). Don't edit
  `version` in `package.json` directly.

## Scope discipline

This is a WIP scaffold, which makes it easy to over-build. Implement what's
asked. Don't scaffold the other README bullet points, invent config formats, or
add abstraction layers for features that don't exist yet.
