#!/usr/bin/env node

import * as CliConfig from '@effect/cli/CliConfig'
import * as NodeContext from '@effect/platform-node/NodeContext'
import * as NodeRuntime from '@effect/platform-node/NodeRuntime'
import * as Effect from 'effect/Effect'

import { compactConsole } from './cli/console'
import { run } from './index'

run(process.argv).pipe(
  Effect.provide(compactConsole),
  Effect.provide(CliConfig.layer({ showBuiltIns: false })),
  Effect.provide(NodeContext.layer),
  NodeRuntime.runMain({ disableErrorReporting: true })
)
