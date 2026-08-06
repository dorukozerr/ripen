import * as Options from '@effect/cli/Options'

import { managers } from '../manager'

/**
 * Options shared by more than one command. Options used by a single command are declared next to
 * that command instead.
 */

export const minAge = Options.text('min-age').pipe(
  Options.withPseudoName('duration'),
  Options.withDescription(
    'How long a version must have been published before it counts as safe, written as a duration such as 7d, 36h, or 1440m. Overrides whatever the package manager configuration says.'
  ),
  Options.optional
)

export const exclude = Options.text('exclude').pipe(
  Options.withPseudoName('package'),
  Options.withDescription(
    'Dependency to exempt from the minimum release age, for the cases where a fresh release has to be adopted immediately. Repeat the flag to exempt more than one.'
  ),
  Options.repeated
)

export const packageManager = Options.choice('pm', managers).pipe(
  Options.withPseudoName('manager'),
  Options.withDescription(
    'Treat the project as using this package manager instead of the one detection reports. Use it when detection is wrong or ambiguous.'
  ),
  Options.optional
)

export const prodOnly = Options.boolean('prod-only').pipe(
  Options.withDescription(
    'Restrict the command to dependencies, ignoring devDependencies. Development dependencies run on developer machines and in CI, so they are covered by default.'
  )
)
