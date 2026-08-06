# ripen

Run this in a any node project to preview the application, there is no write operation implemented yet, its only offline readonly.

```
pnpm dlx @ripe-cli/ripen
```

1. it will explore the project in the cwd
2. detect package manager or managers based on `package.json` fields or lock files.
3. it will sugest some rules based on the active package manager
4. based on the previous selections program will do a deps audit and if needed suggests deps downgrade strategy,
   - if min duration date is added to configuration and the deps in lock file are in the time range restricted by min release duration app will detect the most recent valid version to downgrade
5. final sumamry/selections of the flow, no write operations currently only detection and multi select flow

Section of `ripen --help` output for reference

```
EXAMPLES
  $ ripen                        walk the project through every decision
  $ ripen --yes                  take the recommended answer to every question
  $ ripen check                  report the manager, its settings, and the risks
  $ ripen check --min-age 7d     gate CI on dependencies younger than a week
  $ ripen apply --preset strict  apply the recommended settings without prompting
  $ ripen apply --dry-run        preview every write
```

\_typedef's can be generated for sh, bash, zsh, fish with following command

```
ripen --completions <shell>
```

## License

MIT
