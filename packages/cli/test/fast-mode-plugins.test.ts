import type { PackageJson } from '../src/fs-utils.js'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import * as prompts from '@clack/prompts'
import { beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { runInit } from '../src/commands.js'
import { FAST_MODE_TOOLS } from '../src/fast-mode.js'
import { satisfiesCaret } from '../src/fast-plugins.js'
import { bin, bun, declarePackages, dir, hasBunFmt, installPackages, installPluginPackages, PLUGIN_PACKAGES, problems, read, recordDependencies, root, run, snapshot, useFastProject, write } from './test-utils/fast-project.js'

const PLUGIN_COMMENT = '# Plugin rules: on'
const ALL_SPECS = PLUGIN_PACKAGES.filter(([name]) => name !== 'typescript').map(([name, range]) => `${name}@${range}`)

useFastProject()

function installs(): string {
  const log = join(root, 'install.txt')
  return existsSync(log) ? readFileSync(log, 'utf-8') : ''
}

function init(...args: string[]): void {
  const res = run(['init', ...args])
  expect(res.stderr).toBe('')
  expect(res.status).toBe(0)
}

function devDependencies(): Record<string, string> {
  return (JSON.parse(read('package.json')) as PackageJson).devDependencies ?? {}
}

/**
 * Runs `init` without `--yes`, answering the setup question with the fast mode, the plugin question with `plugins`,
 * and every other one with yes. Returns the initial value of each plugin question, and how often the setup was asked.
 */
async function interactive(plugins: boolean, flags: { fast?: boolean, plugins?: boolean } = {}): Promise<{ asked: unknown[], setups: number }> {
  const asked: unknown[] = []
  const select = spyOn(prompts, 'select').mockResolvedValue(true)
  const confirm = spyOn(prompts, 'confirm').mockImplementation(async (options) => {
    if (!options.message.includes('plugin rules')) {
      return true
    }
    asked.push(options.initialValue)
    return plugins
  })
  const path = process.env.PATH
  process.env.PATH = `${bin}:${path}`
  try {
    await runInit({ cwd: dir, autoAccept: false, languages: ['typescript'], ...flags })
    return { asked, setups: select.mock.calls.length }
  }
  finally {
    process.env.PATH = path
    select.mockRestore()
    confirm.mockRestore()
  }
}

beforeEach(() => {
  installPackages()
  installPluginPackages()
  recordDependencies()
})

test('compares versions with caret ranges as npm does', () => {
  expect(satisfiesCaret('10.12.0', '^10.12.0')).toBe(true)
  expect(satisfiesCaret('10.13.0', '^10.12.4')).toBe(true)
  expect(satisfiesCaret('10.11.9', '^10.12.0')).toBe(false)
  expect(satisfiesCaret('11.0.0', '^10.12.0')).toBe(false)
  expect(satisfiesCaret('0.8.3', '^0.8.1')).toBe(true)
  expect(satisfiesCaret('0.9.0', '^0.8.1')).toBe(false)
  expect(satisfiesCaret('0.0.4', '^0.0.3')).toBe(false)
  expect(satisfiesCaret('10.13.0-beta.1', '^10.12.0')).toBe(false)
  expect(satisfiesCaret('10.13.0+build.1', '^10.12.0')).toBe(true)
  // Every range that is compared has the one form that is understood.
  for (const [name, range] of PLUGIN_PACKAGES.filter(([name]) => name !== 'typescript')) {
    expect([name, satisfiesCaret(range.slice(1), range)]).toEqual([name, true])
  }
})

describe.skipIf(!hasBunFmt)('init --fast --plugins', () => {
  test('sets up plugin rules that lint and the format check pass with, without an ESLint config', () => {
    rmSync(join(dir, 'node_modules/typescript'))
    init('--fast', '--plugins', '--yes')

    for (const [name, range] of PLUGIN_PACKAGES) {
      expect(installs()).toContain(`${name}@${range}`)
    }
    expect(read('bunfig.toml')).toContain(PLUGIN_COMMENT)
    expect(readdirSync(dir).filter(file => file.includes('eslint'))).toEqual([])
    expect(bun('run', 'lint').status).toBe(0)
    expect(bun('run', 'format:check').status).toBe(0)

    write('digit.ts', 'export const digit = /[0-9]/\n')
    expect(bun('run', 'lint').stdout).toContain('prefer-d')
  }, 60_000)

  test('installs and changes nothing on a second run, and a later run keeps the rules', () => {
    init('--fast', '--plugins', '--yes')
    expect(installs()).toContain(ALL_SPECS[0]!)
    expect(installs()).not.toContain('typescript@')
    // The stub lists only packages given with a range, so the tools of the mode are added here.
    const pkg = JSON.parse(read('package.json')) as PackageJson
    const tools = Object.fromEntries(FAST_MODE_TOOLS.flatMap(tool => tool.packages).map(name => [name, '*']))
    write('package.json', `${JSON.stringify({ ...pkg, devDependencies: { ...pkg.devDependencies, ...tools } }, null, 2)}\n`)
    const first = snapshot()

    for (const args of [['--fast', '--plugins', '--yes'], ['--yes'], ['--fast', '--yes'], ['--plugins', '--yes']]) {
      rmSync(join(root, 'install.txt'))
      init(...args)
      expect(installs()).not.toContain('eslint')
      expect(snapshot()).toEqual(first)
    }

    const update = run(['update'])
    expect(update.status).toBe(0)
    expect(run(['doctor']).stdout).not.toContain('@pleaseai/eslint-config')
    expect(snapshot()).toEqual(first)
  })

  test('installs a package that is outdated or only a dependency of a dependency', () => {
    const [antfu, range] = PLUGIN_PACKAGES.find(([name]) => name === 'eslint-plugin-antfu')!
    write('package.json', JSON.stringify({ name: 'app', devDependencies: { eslint: '^9.0.0', [antfu]: range } }))
    rmSync(join(dir, 'node_modules/eslint'))
    mkdirSync(join(dir, 'node_modules/eslint'))
    write('node_modules/eslint/package.json', '{ "version": "9.39.0" }')
    init('--fast', '--plugins', '--yes')
    // Direct and new enough stays; a copy that the project does not list is added.
    expect(installs()).not.toContain(`${antfu}@`)
    expect(installs()).toContain('eslint-plugin-regexp@')
    expect(installs()).toContain('eslint@^')
  })

  test('counts a dependency of the workspace root', () => {
    write('package.json', JSON.stringify({ name: 'root', workspaces: ['packages/*'], devDependencies: Object.fromEntries(PLUGIN_PACKAGES) }))
    const pkg = join(dir, 'packages/lib')
    mkdirSync(pkg, { recursive: true })
    writeFileSync(join(pkg, 'package.json'), '{}')
    writeFileSync(join(pkg, 'pnpm-lock.yaml'), '')

    const res = run(['init', '--fast', '--plugins', '--yes'], { cwd: pkg })
    expect(res.stderr).toBe('')
    expect(installs()).not.toContain('eslint-plugin-regexp@')
  })

  test('keeps the rules with the project\'s own [fmt] table, CRLF, and after `bun fmt`', () => {
    write('bunfig.toml', '[fmt]\r\nprintWidth = 100\r\nsemi = true\r\n')
    write('index.ts', 'export const answer = 42;\n')
    init('--fast', '--plugins', '--yes')
    expect(bun('fmt', '--no-script').status).toBe(0)
    const formatted = snapshot()
    init('--yes')
    expect(snapshot()).toEqual(formatted)
    expect(read('bunfig.toml')).toContain(PLUGIN_COMMENT)
  })

  test('turns the rules on with --plugins alone in a project of the fast mode, without the setup question', async () => {
    init('--fast', '--yes')
    expect(read('bunfig.toml')).not.toContain(PLUGIN_COMMENT)
    expect(installs()).not.toContain('eslint')

    expect(await interactive(false, { plugins: true })).toEqual({ asked: [], setups: 0 })
    expect(read('bunfig.toml')).toContain(PLUGIN_COMMENT)
    expect(installs()).toContain('eslint-plugin-regexp@')
  })

  test('does not ask about the rules with --fast', async () => {
    expect(await interactive(true, { fast: true })).toEqual({ asked: [], setups: 0 })
    expect(read('bunfig.toml')).not.toContain(PLUGIN_COMMENT)
  })

  test('asks in an interactive init, and declining restores the default settings and names the leftovers', async () => {
    init('--fast', '--yes')
    const plain = read('bunfig.toml')

    expect((await interactive(true)).asked).toEqual([false])
    expect(read('bunfig.toml')).toContain(PLUGIN_COMMENT)

    const info = spyOn(prompts.log, 'info')
    try {
      expect((await interactive(false)).asked).toEqual([true])
      const message = info.mock.calls.map(([text]) => text).find(text => text.startsWith('The plugin rules are off'))
      expect(message).toContain('eslint-plugin-regexp')
      expect(message).not.toMatch(/ typescript(?:,|$)/)
    }
    finally {
      info.mockRestore()
    }
    expect(read('bunfig.toml')).toBe(plain)
    expect(Object.keys(devDependencies())).toContain('eslint-plugin-regexp')
  })

  test('warns about the project\'s own entries for plugin rules when turning them off, not for native ones', async () => {
    init('--fast', '--plugins', '--yes')
    write('bunfig.toml', `${read('bunfig.toml')}
[[lint.overrides]]
files = ["**/*.ts"]

[lint.overrides.rules]
"regexp/prefer-d" = "off"
"@eslint-community/eslint-comments/no-unused-enable" = "off"
"import/no-self-import" = "off"
"@typescript-eslint/no-confusing-non-null-assertion" = "off"
eqeqeq = "off"
`)

    const warn = spyOn(prompts.log, 'warn')
    try {
      await interactive(false)
      const message = warn.mock.calls.map(([text]) => text).find(text => text.includes('outside the managed block'))
      expect(message).toContain(': regexp/prefer-d, @eslint-community/eslint-comments/no-unused-enable. Remove')
    }
    finally {
      warn.mockRestore()
    }
    expect(read('bunfig.toml')).toContain('"regexp/prefer-d" = "off"')
  })
})

describe.skipIf(!hasBunFmt)('update and doctor with the plugin rules', () => {
  const PLUGIN_NOTE = 'also runs rules of ESLint plugins'

  test('AGENTS.md names the rules only while they are on, also after update', async () => {
    init('--fast', '--yes')
    expect(read('AGENTS.md')).not.toContain(PLUGIN_NOTE)

    init('--plugins', '--yes')
    declarePackages()
    const block = read('AGENTS.md')
    expect(block).toContain(PLUGIN_NOTE)
    expect(run(['update']).status).toBe(0)
    expect(read('AGENTS.md')).toBe(block)

    await interactive(false)
    expect(read('AGENTS.md')).not.toContain(PLUGIN_NOTE)
  })

  test('doctor says whether the rules are on and names each missing package', () => {
    init('--fast', '--yes')
    declarePackages()
    expect(run(['doctor']).stdout).toContain('Plugin rules: off')

    init('--plugins', '--yes')
    declarePackages()
    expect(run(['doctor']).stdout).toContain('Plugin rules: on')
    expect(problems()).toEqual([])

    rmSync(join(dir, 'node_modules/eslint-plugin-command'))
    rmSync(join(dir, 'node_modules/@e18e/eslint-plugin'))
    expect(problems().join('\n')).toMatch(/@e18e\/eslint-plugin: missing\n.*eslint-plugin-command: missing/)
    expect(problems()).toHaveLength(2)

    write('node_modules/@pleaseai/bun-lint-config/package.json', '{}')
    expect(run(['doctor']).stdout).toContain('does not list the packages of the plugin rules')
  })

  test('doctor counts a package installed in the workspace root', () => {
    init('--fast', '--plugins', '--yes')
    const pkg = join(dir, 'packages/lib')
    mkdirSync(pkg, { recursive: true })
    writeFileSync(join(pkg, 'package.json'), '{}')
    writeFileSync(join(pkg, 'bunfig.toml'), read('bunfig.toml'))
    const { stdout } = run(['doctor'], { cwd: pkg })
    expect(stdout).toContain('Plugin rules: on')
    expect(stdout).not.toContain('eslint-plugin')
  })
})

describe.skipIf(!hasBunFmt)('init --plugins stops', () => {
  function expectStop(message: string, args = ['--fast', '--plugins', '--yes']): void {
    const before = snapshot()
    const res = run(['init', ...args])
    expect(res.stderr).toContain(message)
    expect(res.status).toBe(1)
    expect(snapshot()).toEqual(before)
  }

  test('outside the fast mode, before any install, also without a package.json', () => {
    expectStop('--plugins needs the fast lint mode', ['--plugins', '--yes'])
    expectStop('--plugins needs the fast lint mode', ['--plugins'])
    rmSync(join(dir, 'package.json'))
    expectStop('--plugins needs the fast lint mode', ['--plugins', '--yes'])
    expect(installs()).toBe('')
  })

  test('on a @pleaseai/bun-lint-config without the plugin settings, which a run without them accepts', () => {
    rmSync(join(dir, 'node_modules/@pleaseai/bun-lint-config/lint-plugins.toml'))
    expectStop('Upgrade it to the latest version')
    write('package.json', '{\n  "name": "app"\n}\n')
    rmSync(join(dir, 'node_modules/@pleaseai/bun-lint-config/package.json'))
    init('--fast', '--yes')
    expectStop('Upgrade it to the latest version')
  })

  test('when the install of the plugin packages fails', () => {
    writeFileSync(join(bin, 'pnpm'), '#!/bin/sh\ncase "$*" in *eslint-plugin-*) exit 1;; esac\n', { mode: 0o755 })
    const before = snapshot()
    expect(run(['init', '--fast', '--plugins', '--yes']).status).toBe(1)
    expect(snapshot()).toEqual(before)
  })

  function useNpm(): void {
    rmSync(join(dir, 'pnpm-lock.yaml'))
    write('package-lock.json', '{}')
    writeFileSync(join(bin, 'npm'), `#!/bin/sh\necho "$@" >> "${join(root, 'install.txt')}"\n`, { mode: 0o755 })
  }

  function installTypeScript(version: string): void {
    rmSync(join(dir, 'node_modules/typescript'), { recursive: true })
    mkdirSync(join(dir, 'node_modules/typescript'))
    write('node_modules/typescript/package.json', `{ "version": "${version}" }`)
  }

  /** Installs a TypeScript that the project lists itself. */
  function useTypeScript(version: string, field = 'devDependencies'): void {
    installTypeScript(version)
    const pkg = JSON.parse(read('package.json')) as Record<string, Record<string, string>>
    write('package.json', JSON.stringify({ ...pkg, [field]: { ...pkg[field], typescript: version } }))
  }

  test('with npm and a TypeScript outside the range, before installing the plugin packages', () => {
    useNpm()
    useTypeScript('7.1.2')

    const res = run(['init', '--fast', '--plugins', '--yes'])
    expect(res.stderr).toContain('need TypeScript >=5.0.0 <6.1.0, but this project has 7.1.2')
    expect(res.status).toBe(1)
    expect(installs()).not.toContain('eslint-plugin-')
    expect(existsSync(join(dir, 'bunfig.toml'))).toBe(false)

    // Below the range, too: eslint-plugin-n has the optional peer `typescript >=5.0.0`.
    useTypeScript('4.9.5')
    expect(run(['init', '--fast', '--plugins', '--yes']).stderr).toContain('but this project has 4.9.5')
    expect(installs()).not.toContain('eslint-plugin-')

    useTypeScript('6.0.3')
    init('--fast', '--plugins', '--yes')
    expect(installs()).toContain('eslint-plugin-regexp@')
  })

  test('not with another package manager, which gets a warning about such a TypeScript', () => {
    useTypeScript('7.1.2')

    const res = run(['init', '--fast', '--plugins', '--yes'])
    expect(res.status).toBe(0)
    expect(res.stdout).toContain('7.1.2')
    expect(installs()).toContain('eslint-plugin-regexp@')
    expect(installs()).not.toContain('typescript@')
  })

  test.each(['peerDependencies', 'optionalDependencies'])('or warns, also about a TypeScript in %s', (field) => {
    useTypeScript('7.1.2', field)
    expect(run(['init', '--fast', '--plugins', '--yes']).stdout).toContain('but this project has 7.1.2')
    expect(installs()).not.toContain('typescript@')

    rmSync(join(root, 'install.txt'))
    useNpm()
    rmSync(join(dir, 'node_modules/eslint-plugin-regexp'))
    expect(run(['init', '--fast', '--plugins', '--yes']).stderr).toContain('but this project has 7.1.2')
    expect(installs()).not.toContain('typescript@')
  })

  test.each(['npm', 'pnpm'])('not with %s and such a TypeScript that only another package brings, which gets its own', (pm) => {
    if (pm === 'npm') {
      useNpm()
    }
    installTypeScript('7.1.2')

    const res = run(['init', '--fast', '--plugins', '--yes'])
    expect(res.stderr).toBe('')
    expect(res.status).toBe(0)
    expect(res.stdout).not.toContain('7.1.2')
    expect(installs()).toContain('typescript@>=5.0.0 <6.1.0')
  })

  test('not on a rerun with no plugin package to install, which gets the warning, also with npm', () => {
    init('--fast', '--plugins', '--yes')
    useNpm()
    useTypeScript('7.1.2')
    rmSync(join(root, 'install.txt'))

    const res = run(['init', '--fast', '--plugins', '--yes'])
    expect(res.status).toBe(0)
    expect(res.stdout).toContain('but this project has 7.1.2')
    expect(installs()).not.toContain('eslint')
  })

  test('when a package cannot be resolved after the install, and names it', () => {
    rmSync(join(dir, 'node_modules/eslint-plugin-command'))
    const res = run(['init', '--fast', '--plugins', '--yes'])
    expect(res.stderr).toContain('cannot be resolved from this directory: eslint-plugin-command.')
    expect(res.status).toBe(1)
    expect(existsSync(join(dir, 'bunfig.toml'))).toBe(false)
    expect(read('package.json')).not.toContain('"scripts"')
  })
})
