import type { PluginCases } from './plugin-cases/types'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { ESLint } from 'eslint'
import { KNOWN_PLUGIN_DIFFERENCES, PARTLY_DUPLICATE_PLUGIN_RULES, PLUGINS } from '../src/plugin-rules'
import { loadEslintConfigs } from '../src/sources'
import { DIFFERENT_CASES, DISABLE_COMMENT_CASES, PLUGIN_CASES } from './plugin-cases/index'

// Runs `bun lint` with lint-plugins.toml and ESLint with the config it is
// generated from on the same code. ESLint decides the expected result: `bun
// lint` may differ only on the cases of KNOWN_PLUGIN_DIFFERENCES.

const read = (name: string): string => readFileSync(new URL(`../${name}`, import.meta.url), 'utf-8')
const settings = read('lint-plugins.toml')

/** The rule ids of the settings that belong to a plugin, and the one ESLint uses for each. */
const eslintIds = new Map([...new Set(Array.from(settings.matchAll(/^"([^"]+)" = /gm), match => match[1]!))].flatMap((id) => {
  const plugin = PLUGINS.find(({ prefix }) => id.startsWith(`${prefix}/`))
  return plugin === undefined ? [] : [[id, `${plugin.eslintPrefix}${id.slice(plugin.prefix.length)}`] as const]
}))
const bunIds = new Map(Array.from(eslintIds, ([bunId, id]) => [id, bunId]))
const ruleIds = [...bunIds.keys()].sort()

function caseFiles(directory: string, cases: PluginCases): [file: string, code: string][] {
  return Object.entries(cases).flatMap(([id, list]) => list.map((item, i): [string, string] => {
    const [name, code] = typeof item === 'string' ? ['case.ts', item] : item
    return [`${directory}/${id}/${i}/${name}`, code]
  }))
}

const FILES = Object.fromEntries([
  ...caseFiles('same', PLUGIN_CASES),
  ...caseFiles('different', DIFFERENT_CASES),
  ...Object.entries(DISABLE_COMMENT_CASES).flatMap(([id, code]): [file: string, code: string][] => [
    [`disabled/eslint/${id}.ts`, code.replace('NAME', id)],
    [`disabled/bun/${id}.ts`, code.replace('NAME', bunIds.get(id) ?? id)],
  ]),
])

interface FileResult {
  filePath: string
  messages: { ruleId: string | null, line: number, column: number, message: string, fatal?: boolean, fix?: { range: [start: number, end: number], text: string } }[]
}

interface Finding {
  file: string
  /** The rule's ESLint id. */
  rule: string
  line: number
  /** Where the problem starts, the message, and the range and text of the fix. */
  problem: string
}

function toFindings(root: string, results: FileResult[]): Finding[] {
  return results.flatMap(({ filePath, messages }) => messages.flatMap(({ ruleId, line, column, message, fatal, fix }) => {
    const file = relative(root, filePath).replaceAll(sep, '/')
    if (fatal) {
      throw new Error(`${file}:${line} is not valid code: ${message}`)
    }
    // ESLint applies a fix that starts before the file, which `command/command` reports, from the start of the file. `bun
    // lint` reports that start.
    const range = fix?.range.map(offset => Math.max(0, offset))
    // Unused disable comments have no rule.
    return ruleId === null ? [] : [{ file, rule: eslintIds.get(ruleId) ?? ruleId, line, problem: JSON.stringify([line, column, message, range, fix?.text]) }]
  }))
}

const dirs: string[] = []
afterAll(() => {
  dirs.forEach(dir => rmSync(dir, { recursive: true, force: true }))
})

function project(bunfig: string): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'bun-lint-config-')))
  dirs.push(root)
  symlinkSync(fileURLToPath(new URL('../../../node_modules', import.meta.url)), join(root, 'node_modules'))
  for (const [file, code] of Object.entries({ ...FILES, 'bunfig.toml': bunfig })) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), code)
  }
  return root
}

async function bun(cwd: string, ...args: string[]): Promise<{ exitCode: number, stdout: string, stderr: string }> {
  const child = Bun.spawn([process.execPath, ...args], { cwd, env: { ...process.env, NO_COLOR: '1' }, stdout: 'pipe', stderr: 'pipe' })
  const [stdout, stderr, exitCode] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
  return { exitCode, stdout, stderr }
}

test('every plugin rule in the settings has a case', () => {
  expect(Object.keys(PLUGIN_CASES).sort()).toEqual(ruleIds)
})

describe.skipIf(!Bun.semver.satisfies(Bun.version, '>=1.5.0'))('with the Bun that runs the tests', () => {
  let eslint: Finding[]
  let bunLint: Finding[]
  let formatted: string
  let firstRound: Promise<void>

  /** `bun fmt`, `bun lint --fix`, and the `bun fmt` of the second round, which lays out the code the fixes wrote. */
  async function formatAndFix(root: string): Promise<void> {
    for (const [args, expected] of [[['fmt', '.'], 0], [['lint', '--fix', '.'], 1], [['fmt', '.'], 0]] as const) {
      const { exitCode, stderr } = await bun(root, ...args)
      expect(exitCode, stderr).toBe(expected)
    }
  }

  beforeAll(async () => {
    formatted = project(`${read('fmt.toml')}\n${settings}`)
    firstRound = formatAndFix(formatted)
    const root = project(settings)
    const running = bun(root, 'lint', '--format=json', '.')
    const linter = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: await loadEslintConfigs() })
    eslint = toFindings(root, await linter.lintFiles(Object.keys(FILES)))
    const { stdout, stderr } = await running
    expect(stdout, stderr).toStartWith('[')
    bunLint = toFindings(root, JSON.parse(stdout) as FileResult[])
  }, 60_000)

  const problems = (findings: Finding[], rule: string, directory: string): string[] => findings
    .flatMap(({ file, rule: id, problem }) => id === rule && file.startsWith(`${directory}/`) ? [`${file} ${problem}`] : [])
    .sort()

  test.each(ruleIds)('%s reports the same as under ESLint', (id) => {
    expect(problems(eslint, id, `same/${id}`)).not.toEqual([])
    // Also on the cases of the other rules.
    expect(problems(bunLint, id, 'same')).toEqual(problems(eslint, id, 'same'))
  })

  test('the known differences are still there', () => {
    expect(Object.keys(DIFFERENT_CASES)).toEqual(Object.keys(KNOWN_PLUGIN_DIFFERENCES))
    const same = Object.entries(DIFFERENT_CASES).flatMap(([id, cases]) => cases.flatMap((_, i) => {
      const directory = `different/${id}/${i}`
      expect(problems(eslint, id, directory)).not.toEqual([])
      return Bun.deepEquals(problems(bunLint, id, directory), problems(eslint, id, directory)) ? [directory] : []
    }))
    expect(same).toEqual([])
  })

  test('a disable comment needs the name `bun lint` gives the plugin', () => {
    const renamed = PLUGINS.filter(({ eslintPrefix, prefix }) => prefix !== eslintPrefix).map(plugin => plugin.eslintPrefix)
    expect(Object.keys(DISABLE_COMMENT_CASES).map(id => id.slice(0, id.indexOf('/'))).sort()).toEqual(renamed.sort())
    for (const id of Object.keys(DISABLE_COMMENT_CASES)) {
      expect(problems(eslint, id, 'disabled/eslint')).toEqual([])
      expect(problems(bunLint, id, 'disabled/eslint')).toHaveLength(1)
      expect(problems(bunLint, id, 'disabled/bun')).toEqual([])
    }
  })

  test('every plugin rule reports a line that no built-in rule reports', () => {
    const at = ({ file, line }: Finding): string => `${file}:${line}`
    const builtin = new Set(bunLint.filter(({ rule }) => !bunIds.has(rule)).map(at))
    const alone = new Set(bunLint.filter(finding => bunIds.has(finding.rule) && !builtin.has(at(finding))).map(({ rule }) => rule))
    expect(ruleIds.filter(id => !alone.has(id))).toEqual([])

    for (const [id, { builtin: other }] of Object.entries(PARTLY_DUPLICATE_PLUGIN_RULES)) {
      const lines = new Set(bunLint.filter(({ rule }) => rule === other).map(at))
      expect(bunLint.filter(finding => finding.rule === id && lines.has(at(finding))), id).not.toEqual([])
    }
  })

  test('after formatting and fixing, a second round fixes nothing more', async () => {
    const contents = (): Record<string, string> => Object.fromEntries(Object.keys(FILES).map(file => [file, readFileSync(join(formatted, file), 'utf-8')]))
    await firstRound
    const fixed = contents()
    expect(fixed).not.toEqual(FILES)
    expect((await bun(formatted, 'lint', '--fix', '.')).exitCode).toBe(1)
    expect(contents()).toEqual(fixed)
    expect((await bun(formatted, 'fmt', '--check', '.')).exitCode).toBe(0)
  }, 60_000)
})
