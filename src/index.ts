import * as Command from '@effect/cli/Command'
import * as HelpDoc from '@effect/cli/HelpDoc'
import * as Span from '@effect/cli/HelpDoc/Span'

import { version } from '../package.json' with { type: 'json' }
import { apply } from './cli/apply'
import { check } from './cli/check'
import { ripen } from './cli/root'

const command = ripen.pipe(Command.withSubcommands([check, apply]))

export const run = Command.run(command, {
  executable: 'ripen',
  footer: HelpDoc.blocks([
    HelpDoc.h1('EXAMPLES'),
    // Indented so the compacting console keeps them together as one block.
    HelpDoc.p('  $ ripen                        walk the project through every decision'),
    HelpDoc.p('  $ ripen --yes                  take the recommended answer to every question'),
    HelpDoc.p('  $ ripen check                  report the manager, its settings, and the risks'),
    HelpDoc.p('  $ ripen check --min-age 7d     gate CI on dependencies younger than a week'),
    HelpDoc.p('  $ ripen apply --preset strict  apply the recommended settings without prompting'),
    HelpDoc.p('  $ ripen apply --dry-run        preview every write')
  ]),
  name: 'ripen',
  summary: Span.text('dependencies and package manager configuration'),
  version
})
