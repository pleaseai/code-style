import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, symlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { describe, expect, test } from 'bun:test'
import { devDependencies as rulesDevDependencies, peerDependencies as rulesPeerDependencies, version as rulesVersion } from '../../ast-grep-config/package.json'
import { devDependencies, peerDependencies } from '../package.json'
import { AST_GREP_SPEC } from '../src/ast-grep-package.js'
import { bin, dir, installPackages, root, run, useFastProject } from './test-utils/fast-project.js'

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

  test.skipIf(process.platform === 'win32')('init of the packed CLI installs the rules package in the range that it depends on', () => {
    const cli = join(REPO, 'packages/cli')
    const packed = join(root, 'package')
    execFileSync(process.execPath, ['pm', 'pack', '--destination', root], { cwd: cli, stdio: 'pipe' })
    execFileSync('tar', ['-xzf', join(root, readdirSync(root).find(name => name.endsWith('.tgz'))!), '-C', root])
    // `dist` in the tarball is from the last build, which can be older than the source.
    execFileSync(process.execPath, ['x', 'tsdown', '--out-dir', join(packed, 'dist')], { cwd: cli, stdio: 'pipe' })
    const { dependencies } = JSON.parse(readFileSync(join(packed, 'package.json'), 'utf-8')) as { dependencies: Record<string, string> }
    for (const name of Object.keys(dependencies)) {
      const link = join(packed, 'node_modules', name)
      mkdirSync(dirname(link), { recursive: true })
      symlinkSync(join(REPO, 'node_modules', name), link)
    }
    const range = dependencies['@pleaseai/ast-grep-config']!
    expect(Bun.semver.satisfies(rulesVersion, range)).toBe(true)

    installPackages()
    execFileSync('node', [join(packed, 'dist/index.mjs'), 'init', '--yes'], { cwd: dir, env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, stdio: 'pipe' })
    const specs = readFileSync(join(root, 'install.txt'), 'utf-8').split(/\s+/).filter(arg => arg.startsWith('@pleaseai/ast-grep-config'))
    expect(specs).toEqual([`@pleaseai/ast-grep-config@${range}`])
  }, 30_000)

  test.each(DOCS)('is in the install commands of %s', (file) => {
    const commands = readFileSync(join(REPO, file), 'utf-8').split(/\r?\n/).filter(line => /(?:add|install) -D .*@ast-grep\/cli/.test(line))
    expect(commands).not.toBeEmpty()
    for (const command of commands) {
      expect(command.trimEnd()).toEndWith(`"@ast-grep/cli@${RANGE}"`)
    }
  })
})
