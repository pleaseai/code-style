import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { mock } from 'bun:test'
import { pluginQuality } from '../../../eslint-config/src/quality'

// Prints the cases of the upstream ESLint tests as JSON, by rule. Run it in its
// own process: `mock.module` is process-wide and would also replace the
// RuleTester of the eslint-config tests.
const UPSTREAM = fileURLToPath(new URL('../../../eslint-config/test/quality/', import.meta.url))

type Case = string | { code: string }

const cases: Record<string, string[]> = {}
void mock.module(join(UPSTREAM, 'rule-tester.ts'), () => ({
  RuleTester: class {
    run(name: string, _rule: unknown, { valid, invalid }: { valid: Case[], invalid: Case[] }) {
      cases[name.replace('anti-slop/', '')] = [...valid, ...invalid].map(c => typeof c === 'string' ? c : c.code)
    }
  },
  rule: (name: string) => pluginQuality.rules?.[name],
}))
async function main(): Promise<void> {
  for (const file of new Bun.Glob('*.test.ts').scanSync(join(UPSTREAM, 'upstream'))) {
    await import(join(UPSTREAM, 'upstream', file))
  }
  process.stdout.write(JSON.stringify(cases))
}

void main()
