import { spawnSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import * as prompts from '@clack/prompts'
import { describe, expect, spyOn, test } from 'bun:test'
import { FAST_MODE_TOOLS } from '../src/fast-mode.js'
import { readScripts } from '../src/fast-scripts.js'
import { readPackageJson } from '../src/fs-utils.js'
import { bin, bun, declarePackages, dir, hasBunFmt, installPackages, problems, read, run, setUp, snapshot, useFastProject, write } from './test-utils/fast-project.js'

const DATA_LINT = 'bun -c=node_modules/@pleaseai/bun-lint-config/data.toml lint --no-script --flavor eslint --config node_modules/@pleaseai/bun-lint-config/data.config.mjs --no-error-on-unmatched-pattern "**/*.{json,jsonc,json5,md}"'
const YAML_LINT = 'ast-grep scan -c node_modules/@pleaseai/ast-grep-config/yaml.sgconfig.yml --no-ignore hidden'
const OLD_LINT = 'bun lint --no-script && ast-grep scan'

/** A file of each kind with one problem, and the rule that reports it. */
const BROKEN = [
  { file: 'data.json', text: '{ "a": 1, "a": 2 }\n', rule: 'no-duplicate-keys' },
  { file: 'guide.md', text: '# Guide\n\n[Setup](#setup)\n', rule: 'no-missing-link-fragments' },
  { file: '.github/workflows/ci.yml', text: 'on: push\non: pull_request\n', rule: 'yaml-no-duplicate-key' },
]

useFastProject()

function setLint(lint: string): void {
  const pkg = readPackageJson(dir)
  write('package.json', JSON.stringify({ ...pkg, scripts: { ...readScripts(dir), lint } }))
}

/** Checks that the `lint` script of the project in `path` reports each broken file, and passes without them. */
function expectDataChecks(path = '.'): void {
  const lint = () => bun(`--cwd=${join(dir, path)}`, 'run', 'lint')
  const passing = lint()
  expect(passing.status, passing.stdout + passing.stderr).toBe(0)
  for (const { file, text, rule } of BROKEN) {
    const name = join(path, file)
    mkdirSync(dirname(join(dir, name)), { recursive: true })
    write(name, text)
    const res = lint()
    expect(res.stdout + res.stderr).toContain(rule)
    expect(res.status).not.toBe(0)
    rmSync(join(dir, name))
  }
}

describe.skipIf(!hasBunFmt)('the lint script of init --fast', () => {
  test('reports problems in JSON, Markdown, and YAML files', () => {
    setUp()
    expect(readScripts(dir).lint).toBe(`bun lint --no-script --no-error-on-unmatched-pattern && ${DATA_LINT} && ast-grep scan && ${YAML_LINT}`)
    expect(readScripts(dir)['lint:fix']).toBe('bun lint --no-script --fix --no-error-on-unmatched-pattern')
    expectDataChecks()
  })

  test('reports them in a project without code files', () => {
    rmSync(join(dir, 'index.ts'))
    write('README.md', '# App\n')
    setUp()
    const passing = bun('run', 'lint')
    expect(passing.status, passing.stdout + passing.stderr).toBe(0)
    const fixing = bun('run', 'lint:fix')
    expect(fixing.status, fixing.stdout + fixing.stderr).toBe(0)
    write('README.md', '# App\n\n[Setup](#setup)\n')
    const res = bun('run', 'lint')
    expect(res.stdout + res.stderr).toContain('no-missing-link-fragments')
    expect(res.status).not.toBe(0)
  })

  test('reports them next to component files', () => {
    write('App.vue', '<template>\n  <p>Hi</p>\n</template>\n')
    setUp()
    expect(readScripts(dir).lint).toEndWith(` "**/*.{vue,svelte,astro}" && ${DATA_LINT} && ast-grep scan && ${YAML_LINT}`)
    expectDataChecks()
  })

  test('reports them in a workspace package with hoisted packages', () => {
    installPackages()
    mkdirSync(join(dir, 'packages/lib'), { recursive: true })
    write('packages/lib/package.json', '{}\n')
    write('packages/lib/pnpm-lock.yaml', '')
    write('packages/lib/index.ts', 'export const answer = 42\n')
    expect(run(['init', '--fast', '--yes'], { cwd: join(dir, 'packages/lib') }).status).toBe(0)
    expect(readScripts(join(dir, 'packages/lib')).lint).toContain(' -c=../../node_modules/@pleaseai/bun-lint-config/data.toml ')
    expectDataChecks('packages/lib')
  })

  test('leaves an own sgconfig.yml as it is and passes with only ignored files', () => {
    const own = 'ruleDirs:\n  - node_modules/@pleaseai/ast-grep-config/rules\n# own\n'
    write('sgconfig.yml', own)
    write('.gitignore', 'node_modules\nignored\n')
    spawnSync('git', ['init', '-q'], { cwd: dir })
    for (const { file, text } of BROKEN) {
      for (const parent of ['ignored', 'dist']) {
        mkdirSync(dirname(join(dir, parent, file)), { recursive: true })
        write(join(parent, file), text)
      }
    }
    setUp()
    expect(read('sgconfig.yml')).toBe(own)
    const res = bun('run', 'lint')
    expect(res.status, res.stdout + res.stderr).toBe(0)
  })

  test('replaces the earlier script only after a confirmation', async () => {
    setUp()
    setLint(OLD_LINT)
    const confirm = spyOn(prompts, 'confirm').mockResolvedValue(false)
    const apply = async () => FAST_MODE_TOOLS.find(({ id }) => id === 'bun-lint-config')?.apply({ cwd: dir, autoAccept: false, fast: true })
    try {
      expect((await apply())?.skipped).toEqual(['package.json#scripts.lint'])
      expect(readScripts(dir).lint).toBe(OLD_LINT)
      confirm.mockResolvedValue(true)
      expect((await apply())?.updated).toEqual(['package.json#scripts.lint'])
      expect(readScripts(dir).lint).toContain(DATA_LINT)
    }
    finally {
      confirm.mockRestore()
    }
  })

  test('doctor names the checks that the script lacks, with their commands', () => {
    setUp()
    declarePackages()
    expect(problems()).toEqual([])

    const missing = (): string[] => problems().filter(line => line.includes('does not check these files'))
    const json = expect.stringContaining(`does not check these files: JSON, Markdown. Add \`${DATA_LINT}\` to it`) as string
    const yaml = expect.stringContaining(`does not check these files: YAML. Add \`${YAML_LINT}\` to it`) as string
    setLint(OLD_LINT)
    expect(missing()).toEqual([json, yaml])
    setLint(`${OLD_LINT} && ${DATA_LINT}`)
    expect(missing()).toEqual([yaml])
    setLint(`${OLD_LINT} && ${YAML_LINT}`)
    expect(missing()).toEqual([json])

    // Both checks run, each with a rule turned off.
    setLint(`${OLD_LINT} && ${DATA_LINT.replace(' "**', ' --rule "markdown/no-multiple-h1: off" "**')} && ${YAML_LINT} --off=yaml-no-empty-key`)
    expect(missing()).toEqual([])
    write('two.md', '# A\n\n# B\n')
    const res = bun('run', 'lint')
    expect(res.status, res.stdout + res.stderr).toBe(0)
  })
})

describe.skipIf(!hasBunFmt)('an installed package from before the data file checks', () => {
  for (const { name, file } of [
    { name: '@pleaseai/bun-lint-config', file: 'data.config.mjs' },
    { name: '@pleaseai/ast-grep-config', file: 'yaml.sgconfig.yml' },
  ]) {
    const message = `The installed ${name} is missing ${file}. Upgrade it`

    test(`stops init before any change (${name})`, () => {
      installPackages()
      rmSync(join(dir, 'node_modules', name, file))
      const before = snapshot()
      const res = run(['init', '--fast', '--yes'])
      expect(res.stderr).toContain(message)
      expect(res.status).toBe(1)
      expect(snapshot()).toEqual(before)
    })

    test(`stops init before it writes when the install brings one (${name})`, () => {
      installPackages()
      writeFileSync(join(bin, 'pnpm'), `#!/bin/sh\nrm "node_modules/${name}/${file}"\n`, { mode: 0o755 })
      const before = snapshot(dir)
      const res = run(['init', '--fast', '--yes'])
      expect(res.stderr).toContain(`no settings were written. ${message}`)
      expect(res.status).toBe(1)
      expect(snapshot(dir)).toEqual(before)
    })
  }

  test('stops init for an outdated copy in a workspace package below a complete one', () => {
    installPackages()
    const lib = join(dir, 'packages/lib')
    const installed = 'node_modules/@pleaseai/bun-lint-config'
    mkdirSync(join(lib, installed), { recursive: true })
    write('packages/lib/package.json', '{}\n')
    write('packages/lib/pnpm-lock.yaml', '')
    write(join('packages/lib', installed, 'lint.toml'), read(join(installed, 'lint.toml')))
    const before = snapshot()
    const res = run(['init', '--fast', '--yes'], { cwd: lib })
    expect(res.stderr).toContain('The installed @pleaseai/bun-lint-config is missing ')
    expect(res.status).toBe(1)
    expect(snapshot()).toEqual(before)
  })
})

test('init without the fast mode writes no data file check', () => {
  installPackages()
  expect(run(['init', '--yes']).status).toBe(0)
  expect(read('sgconfig.yml')).not.toContain('yaml')
  expect(readPackageJson(dir).scripts).toBeUndefined()
})
