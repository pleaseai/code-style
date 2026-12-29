import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { describe, expect, test } from 'bun:test'
import { devDependencies as rulesDevDependencies, peerDependencies as rulesPeerDependencies } from '../../ast-grep-config/package.json'
import { devDependencies, peerDependencies } from '../package.json'
import { AST_GREP_SPEC } from '../src/ast-grep-package.js'
import { installPackages, root, run, useFastProject } from './test-utils/fast-project.js'

const REPO = join(import.meta.dir, '../../..')
const RANGE = peerDependencies['@ast-grep/cli']
const DOCS = [
  'README.md',
  'README.ko.md',
  'packages/cli/README.md',
  'packages/cli/README.ko.md',
  'packages/ast-grep-config/README.md',
  'packages/ast-grep-config/README.ko.md',
  'apps/docs/src/content/docs/en/ast-grep-config.mdx',
  'apps/docs/src/content/docs/ko/ast-grep-config.mdx',
  'apps/docs/src/content/docs/en/cli.mdx',
  'apps/docs/src/content/docs/ko/cli.mdx',
]

useFastProject()

describe('the supported @ast-grep/cli range', () => {
  // The `pnpm` stub is a shell script.
  test.skipIf(process.platform === 'win32')('init installs it', () => {
    installPackages()
    expect(run(['init', '--yes']).status).toBe(0)
    const specs = readFileSync(join(root, 'install.txt'), 'utf-8').split(/\s+/).filter(arg => arg.startsWith('@ast-grep/cli'))
    expect(specs).toEqual([`@ast-grep/cli@${RANGE}`])
    expect(AST_GREP_SPEC).toBe(specs[0]!)
  })

  test('is the range of the rules package, and has the version that the tests use', () => {
    expect(rulesPeerDependencies['@ast-grep/cli']).toBe(RANGE)
    for (const version of [devDependencies['@ast-grep/cli'], rulesDevDependencies['@ast-grep/cli']]) {
      expect(Bun.semver.satisfies(version, RANGE)).toBe(true)
    }
  })

  test.each(DOCS)('is in the install commands of %s', (file) => {
    const commands = readFileSync(join(REPO, file), 'utf-8').split(/\r?\n/).filter(line => /(?:add|install) -D .*@ast-grep\/cli/.test(line))
    expect(commands).not.toBeEmpty()
    for (const command of commands) {
      expect(command.trimEnd()).toEndWith(`"@ast-grep/cli@${RANGE}"`)
    }
  })
})
