import type { Linter } from 'eslint'
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { ESLint } from 'eslint'
import { FORMATTER_RULES, withoutFormatterRules } from '../src/formatter-rules'
import { generateLintToml, PLUGINS_HEADER } from '../src/generate'
import { LEFT_OUT_PLUGIN_RULES, PLUGIN_PEERS, PLUGINS, withPluginRules } from '../src/plugin-rules'
import { RULE_MAP } from '../src/rule-map'
import { CODE_PATHS, loadBuiltinRules, loadEslintConfigs } from '../src/sources'

const read = (name: string): string => readFileSync(new URL(`../${name}`, import.meta.url), 'utf-8')

interface Manifest {
  version: string
  dependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
  pluginPackages?: Record<string, string>
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<string, { optional?: boolean }>
}

interface Installed {
  path: string
  manifest: Manifest
}

interface LintToml {
  lint: { rules: Linter.RulesRecord, overrides: { rules: Linter.RulesRecord }[] }
}

let configs: Linter.Config[]
beforeAll(async () => {
  configs = await loadEslintConfigs()
})

function generate(leftOut?: Record<string, string>): string {
  const input = withPluginRules(configs, withoutFormatterRules(loadBuiltinRules()), RULE_MAP, leftOut)
  return generateLintToml(input.configs, input.builtinRules, undefined, PLUGINS_HEADER, input.plugins)
}

/** The rules the ESLint config turns on for a JS or TS file. */
async function eslintRules(): Promise<string[]> {
  const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: configs })
  const on = new Set<string>()
  for (const path of CODE_PATHS) {
    const config = await eslint.calculateConfigForFile(path) as Linter.Config
    for (const [id, entry] of Object.entries(config.rules ?? {})) {
      const severity = Array.isArray(entry) ? entry[0] : entry
      if (severity !== 'off' && severity !== 0) {
        on.add(id)
      }
    }
  }
  return [...on]
}

/** The ESLint rules that are neither in the settings nor left out with a reason. Layout rules are `bun fmt`'s. */
function unaccounted(rules: string[], toml: string, leftOut: Record<string, string>): string[] {
  const { lint } = Bun.TOML.parse(toml) as LintToml
  const written = new Set([lint.rules, ...lint.overrides.map(override => override.rules)].flatMap(table => Object.keys(table)))
  const ruleMap: Partial<Record<string, string>> = RULE_MAP
  const bunId = (id: string) => {
    const plugin = PLUGINS.find(({ eslintPrefix }) => id.startsWith(`${eslintPrefix}/`))
    return plugin === undefined ? id : `${plugin.prefix}${id.slice(id.indexOf('/'))}`
  }
  return rules.filter(id => !id.startsWith('style/')
    && !Object.hasOwn(leftOut, id)
    && !Object.hasOwn(FORMATTER_RULES, ruleMap[id] ?? id)
    // Bun runs a core rule and its @typescript-eslint version as one rule.
    && ![id, ruleMap[id] ?? id, bunId(id), `@typescript-eslint/${id}`].some(name => written.has(name)))
}

describe('lint-plugins.toml', () => {
  test('is up to date (run `bun run generate`)', () => {
    expect(read('lint-plugins.toml')).toBe(generate())
  })

  test('has every JS and TS rule of the ESLint config that is not left out', async () => {
    const rules = await eslintRules()
    expect(unaccounted(rules, read('lint-plugins.toml'), LEFT_OUT_PLUGIN_RULES)).toEqual([])
    const { 'sonarjs/no-commented-code': _, ...others } = LEFT_OUT_PLUGIN_RULES
    expect(unaccounted(rules, read('lint-plugins.toml'), others)).toEqual(['sonarjs/no-commented-code'])
  })

  test.each(['regexp/no-such-rule', 'e18e/prefer-date-now', 'eqeqeq'])('throws on the stale left-out entry %s', (id) => {
    expect(() => generate({ ...LEFT_OUT_PLUGIN_RULES, [id]: 'stale' })).toThrow(id)
  })

  const manifest = JSON.parse(read('package.json')) as Manifest
  const pluginPackages = Object.entries(manifest.pluginPackages ?? {})

  /** The manifest of the package `name` as a file in `from` resolves it. */
  function installed(name: string, from: string): Installed {
    const path = createRequire(from).resolve.paths(name)!.map(dir => join(dir, name, 'package.json')).find(existsSync)!
    return { path, manifest: JSON.parse(readFileSync(path, 'utf-8')) as Manifest }
  }

  test('lists every plugin it loads and their required peers in pluginPackages', () => {
    const required = new Set<string>()
    const add = (name: string, from: string): void => {
      if (required.has(name)) {
        return
      }
      required.add(name)
      const { path, manifest: { peerDependencies = {}, peerDependenciesMeta = {} } } = installed(name, from)
      Object.keys(peerDependencies)
        .filter(peer => !peerDependenciesMeta[peer]?.optional)
        .forEach(peer => add(peer, path))
    }
    const { lint } = Bun.TOML.parse(read('lint-plugins.toml')) as { lint: { plugins: Array<string | { specifier: string }> } }
    const plugins = lint.plugins.map(plugin => typeof plugin === 'string' ? plugin : plugin.specifier)
    plugins.forEach(plugin => add(plugin, fileURLToPath(import.meta.url)))
    // eslint-plugin-jsdoc and eslint-plugin-unused-imports import `eslint`.
    required.add('eslint')

    const listed = pluginPackages.map(([name]) => name)
    expect(listed.sort()).toEqual([...required].sort())
    expect(listed.sort()).toEqual([...PLUGINS.map(plugin => plugin.package), ...PLUGIN_PEERS].sort())
  })

  test('has ranges that hold the versions the rules are tested with', () => {
    const outside = pluginPackages.filter(([name, range]) => !Bun.semver.satisfies(installed(name, fileURLToPath(import.meta.url)).manifest.version, range))
    expect(outside).toEqual([])
  })

  test('keeps pluginPackages out of the fields a package manager resolves', () => {
    // npm checks even optional peers against the versions a project has.
    const resolved = { ...manifest.dependencies, ...manifest.optionalDependencies, ...manifest.peerDependencies }
    expect(pluginPackages.filter(([name]) => Object.hasOwn(resolved, name))).toEqual([])
  })
})

describe.skipIf(!Bun.semver.satisfies(Bun.version, '>=1.5.0'))('with the Bun that runs the tests', () => {
  const dirs: string[] = []

  afterEach(() => {
    dirs.splice(0).forEach(dir => rmSync(dir, { recursive: true, force: true }))
  })

  test('bun lint runs the plugin rules next to the built-in ones', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bun-lint-config-'))
    dirs.push(dir)
    // Plugins resolve from the directory of bunfig.toml upward.
    symlinkSync(fileURLToPath(new URL('../../../node_modules', import.meta.url)), join(dir, 'node_modules'))
    writeFileSync(join(dir, 'bunfig.toml'), read('lint-plugins.toml'))
    writeFileSync(join(dir, 'a.ts'), 'export let digit = /[0-9]/\n')
    const { exitCode, stdout, stderr } = Bun.spawnSync([process.execPath, 'lint', 'a.ts'], { cwd: dir, env: { ...process.env, NO_COLOR: '1' } })
    const output = `${stdout}${stderr}`
    expect(exitCode, output).toBe(1)
    expect(output).toContain('regexp/prefer-d')
    expect(output).toContain('no-mutable-exports')
  })

  test('bun lint fails on a dead store, as ESLint does with sonarjs/no-dead-store', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bun-lint-config-'))
    dirs.push(dir)
    symlinkSync(fileURLToPath(new URL('../../../node_modules', import.meta.url)), join(dir, 'node_modules'))
    writeFileSync(join(dir, 'bunfig.toml'), read('lint-plugins.toml'))
    writeFileSync(join(dir, 'a.ts'), [
      'export function clean(input: string): string {',
      '  let value = input',
      '  value = input.trim()',
      '  return value',
      '}',
      '',
    ].join('\n'))
    const { exitCode, stdout, stderr } = Bun.spawnSync([process.execPath, 'lint', 'a.ts'], { cwd: dir, env: { ...process.env, NO_COLOR: '1' } })
    const output = `${stdout}${stderr}`
    expect(exitCode, output).toBe(1)
    expect(output).toContain('no-useless-assignment')
  })
})
