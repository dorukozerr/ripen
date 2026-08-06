import * as Command from '@effect/cli/Command'
import * as HelpDoc from '@effect/cli/HelpDoc'
import * as Span from '@effect/cli/HelpDoc/Span'

import { version } from '../package.json' with { type: 'json' }
import { apply } from './cli/apply'
import { check } from './cli/check'
import { detect } from './cli/detect'
import { init } from './cli/init'
import { ripen } from './cli/root'

const command = ripen.pipe(Command.withSubcommands([detect, init, check, apply]))

export const run = Command.run(command, {
  executable: 'ripen',
  footer: HelpDoc.blocks([
    HelpDoc.h1('EXAMPLES'),
    // Indented so the compacting console keeps them together as one block.
    HelpDoc.p('  $ ripen                       walk through the whole thing'),
    HelpDoc.p('  $ ripen detect                report the package manager in use'),
    HelpDoc.p('  $ ripen init --preset strict  apply the strict rules without prompting'),
    HelpDoc.p('  $ ripen check --min-age 7d    gate CI on dependencies younger than a week'),
    HelpDoc.p('  $ ripen apply --dry-run       preview the rollback')
  ]),
  name: 'ripen',
  summary: Span.text('dependencies and package manager configuration'),
  version
})
