import type { Linter } from 'eslint'
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { generateStrictToml } from '../src/generate'
import { loadBuiltinRules, loadEslintConfigs } from '../src/sources'

const read = (name: string): string => readFileSync(new URL(`../${name}`, import.meta.url), 'utf-8')

let configs: Linter.Config[]
beforeAll(async () => {
  configs = await loadEslintConfigs({ strict: true })
})

describe('strict.toml', () => {
  test('is up to date (run `bun run generate`)', () => {
    expect(read('strict.toml')).toBe(generateStrictToml(configs, loadBuiltinRules()))
  })

  test('holds only one override, with the five rules of the `strict` option', () => {
    const { lint } = Bun.TOML.parse(read('strict.toml')) as { lint: { overrides: { rules: Linter.RulesRecord }[] } }
    expect(Object.keys(lint)).toEqual(['overrides'])
    expect(lint.overrides.map(override => override.rules)).toEqual([{
      '@typescript-eslint/no-confusing-non-null-assertion': 'error',
      'eqeqeq': ['error', 'always'],
      'import/no-self-import': 'error',
      'no-promise-executor-return': 'error',
      'unicorn/prefer-set-has': 'error',
    }])
  })

  test('throws on a strict rule without a built-in version, and without the strict config', () => {
    const builtin = loadBuiltinRules()
    const without = { ...builtin, rules: builtin.rules.filter(rule => rule.id !== 'unicorn/prefer-set-has') }
    expect(() => generateStrictToml(configs, without)).toThrow('unicorn/prefer-set-has')
    expect(() => generateStrictToml([], builtin)).toThrow('pleaseai/strict/rules')
  })
})

// `bun fmt` and `bun lint` are new in Bun 1.5.0, the version mise.toml pins.
describe.skipIf(!Bun.semver.satisfies(Bun.version, '>=1.5.0'))('with the Bun that runs the tests', () => {
  const dirs: string[] = []

  afterEach(() => {
    dirs.splice(0).forEach(dir => rmSync(dir, { recursive: true, force: true }))
  })

  test.each(['lint-fmt.toml', 'lint-plugins.toml'])('wins over %s, and bun fmt accepts the result', (settings) => {
    const dir = mkdtempSync(join(tmpdir(), 'bun-lint-config-'))
    dirs.push(dir)
    // Plugins resolve from the directory of bunfig.toml upward.
    symlinkSync(fileURLToPath(new URL('../../../node_modules', import.meta.url)), join(dir, 'node_modules'))
    writeFileSync(join(dir, 'a.ts'), 'export const isUnset = (value: unknown) => value == null\n')
    const bun = (...args: string[]) => {
      const { exitCode, stdout, stderr } = Bun.spawnSync([process.execPath, ...args], { cwd: dir, env: { ...process.env, NO_COLOR: '1' } })
      return { exitCode, output: `${stdout}${stderr}` }
    }

    // The CLI formats the block it writes; the settings files are not formatted.
    writeFileSync(join(dir, 'bunfig.toml'), `${read('fmt.toml')}\n${read(settings)}`)
    expect(bun('fmt', '--no-script', 'bunfig.toml').exitCode).toBe(0)
    const before = bun('lint', 'a.ts')
    expect(before.exitCode, before.output).toBe(0)

    writeFileSync(join(dir, 'bunfig.toml'), `${readFileSync(join(dir, 'bunfig.toml'), 'utf-8')}\n${read('strict.toml')}`)
    const check = bun('fmt', '--no-script', '--check', 'bunfig.toml')
    expect(check.exitCode, check.output).toBe(0)
    const after = bun('lint', 'a.ts')
    expect(after.exitCode, after.output).toBe(1)
    expect(after.output).toContain('eqeqeq')
  })
})
