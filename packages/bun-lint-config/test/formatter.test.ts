import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { afterEach, describe, expect, test } from 'bun:test'
import { COMPONENT_TYPES } from '../src/component-rules'
import { FORMATTER_RULES, withoutFormatterRules } from '../src/formatter-rules'
import { FMT_HEADER, generateLintToml } from '../src/generate'
import { loadBuiltinRules, loadEslintConfigs } from '../src/sources'

const read = (name: string): string => readFileSync(new URL(`../${name}`, import.meta.url), 'utf-8')

describe('lint-fmt.toml', () => {
  test('is up to date (run `bun run generate`)', async () => {
    expect(read('lint-fmt.toml')).toBe(generateLintToml(await loadEslintConfigs(), withoutFormatterRules(loadBuiltinRules()), undefined, FMT_HEADER, undefined, await loadEslintConfigs({ components: true })))
  })

  test('is lint.toml without the rules in FORMATTER_RULES, followed by the component overrides', () => {
    const tables = (toml: string): string[] => toml.slice(toml.indexOf('\n[lint]')).split('\n')
    const lines = tables(read('lint.toml'))
    const leftOut = Object.keys(FORMATTER_RULES).flatMap(id => lines.filter(line => line.startsWith(`"${id}" = `)))
    expect(leftOut).toHaveLength(Object.keys(FORMATTER_RULES).length)
    const expected = lines.filter(line => !leftOut.includes(line))
    const actual = tables(read('lint-fmt.toml'))
    expect(actual.slice(0, expected.length)).toEqual(expected)
    expect(actual.slice(expected.length).filter(line => line.startsWith('files = '))).toEqual(COMPONENT_TYPES.map(type => `files = [ "**/*.${type}" ]`))
  })

  test('has the ignorePatterns that fmt.toml copies', () => {
    const ignored = (name: string, table: 'fmt' | 'lint') => (Bun.TOML.parse(read(name)) as Record<string, { ignorePatterns?: string[] }>)[table]?.ignorePatterns
    expect(ignored('lint-fmt.toml', 'lint')).toContain('**/CHANGELOG*.md')
    expect(ignored('fmt.toml', 'fmt')).toEqual(ignored('lint-fmt.toml', 'lint'))
  })

  test('throws when a left-out rule is unknown or on by default', () => {
    const builtin = loadBuiltinRules()
    const [id] = Object.keys(FORMATTER_RULES)
    expect(() => withoutFormatterRules({ ...builtin, rules: builtin.rules.filter(rule => rule.id !== id) })).toThrow('does not run it natively')
    expect(() => withoutFormatterRules({ ...builtin, rules: builtin.rules.map(rule => ({ ...rule, on_by_default: true })) })).toThrow('on by default')
  })
})

// `bun fmt` and `bun lint` are new in Bun 1.5.0, the version mise.toml pins.
describe.skipIf(!Bun.semver.satisfies(Bun.version, '>=1.5.0'))('with the Bun that runs the tests', () => {
  const dirs: string[] = []

  afterEach(() => {
    dirs.splice(0).forEach(dir => rmSync(dir, { recursive: true, force: true }))
  })

  function project(files: Record<string, string>, lintToml = 'lint-fmt.toml'): string {
    const dir = mkdtempSync(join(tmpdir(), 'bun-lint-config-'))
    dirs.push(dir)
    for (const [name, content] of Object.entries({ 'bunfig.toml': `${read('fmt.toml')}\n${read(lintToml)}`, ...files })) {
      writeFileSync(join(dir, name), content)
    }
    return dir
  }

  function bun(dir: string, ...args: string[]) {
    const { exitCode, stdout, stderr } = Bun.spawnSync([process.execPath, ...args], { cwd: dir, env: { ...process.env, NO_COLOR: '1' } })
    return { exitCode, output: `${stdout}${stderr}` }
  }

  function format(name: string, content: string): string {
    const dir = project({ [name]: content })
    const { exitCode, output } = bun(dir, 'fmt', name)
    expect(exitCode, output).toBe(0)
    return readFileSync(join(dir, name), 'utf-8')
  }

  test('fmt.toml sets the shared style', () => {
    expect(format('a.ts', 'const f = (x) => ({a: x});\n')).toBe('const f = x => ({ a: x })\n')
    expect(format('a.ts', 'function f() {\n\treturn "a";\n}\n')).toBe('function f() {\n  return \'a\'\n}\n')
    const line = `const value = [${Array.from({ length: 10 }).fill('\'abcdef\'').join(', ')}]\n`
    expect(line.length).toBeGreaterThan(100)
    expect(format('a.ts', line)).toBe(line)
    expect(format('a.ts', 'const o = { \'a-b\': 1, c: 2 }\n')).toBe('const o = { \'a-b\': 1, c: 2 }\n')
    const names = ['first', 'second', 'third', 'fourth'].map(name => `${name}ConditionWithAVeryLongName`)
    const condition = `const all = ${names.join(' && ')} || fallback\n`
    expect(condition.length).toBeGreaterThan(120)
    expect(format('a.ts', condition)).toMatch(/\n\s+(?:&&|\|\|) /)
  })

  test('fmt.toml sorts imports and keeps a side-effect import in place', () => {
    expect(format('a.ts', 'import { b } from \'./b\'\nimport fs from \'node:fs\'\n')).toMatch(/^import fs from 'node:fs'\n+import \{ b \} from '\.\/b'\n$/)
    const sideEffect = 'import { b } from \'./b\'\nimport \'./setup\'\nimport fs from \'node:fs\'\n'
    expect(format('a.ts', sideEffect).match(/'[^']+'/g)).toEqual(['\'./b\'', '\'./setup\'', '\'node:fs\''])
  })

  test('formats TOML files without a Prettier config', () => {
    expect(format('a.toml', 'a   =   1\n')).toBe('a = 1\n')
  })

  test('fmt.toml leaves generated files unchanged', () => {
    const list = '* item\n'
    const dir = project({ 'CHANGELOG.md': list, 'README.md': list })
    const { exitCode, output } = bun(dir, 'fmt')
    expect(exitCode, output).toBe(0)
    expect(readFileSync(join(dir, 'README.md'), 'utf-8')).toBe('- item\n')
    expect(readFileSync(join(dir, 'CHANGELOG.md'), 'utf-8')).toBe(list)
  })

  const samples = {
    'layout.tsx': 'export function Layout({ name }: { name: string }) {\n  return <p className="a very long class name" title="another long value" id="layout" data-kind="sample">Hello, <b>{name}</b>! This text is long enough to wrap onto another line.</p>\n}\n',
    'short.tsx': 'export const short = <p>Hello, <b>you</b></p>\n',
    'number.ts': 'export const mask = 0xABCDEF\n',
    'branch.ts': 'export function run(go: () => void, on: boolean) {\n  if (on) go()\n}\n',
    'method.ts': 'export const handlers = {\n  \'user-created\': 1,\n  async load() {\n    return super.toString()\n  },\n}\n',
  }

  test('lint-fmt.toml reports no layout and no number case in formatted files', () => {
    const { 'branch.ts': _, ...files } = samples
    const dir = project(files)
    expect(bun(dir, 'fmt').exitCode).toBe(0)
    expect(readFileSync(join(dir, 'number.ts'), 'utf-8')).toContain('0xabcdef')
    const { exitCode, output } = bun(dir, 'lint')
    expect(exitCode, output).toBe(0)
    expect(output).not.toMatch(/react\/jsx-|number-literal-case/)
  })

  test('lint-fmt.toml still reports unneeded JSX braces', () => {
    const dir = project({ 'a.tsx': 'export const card = <Card title={\'x\'} />\n' })
    expect(bun(dir, 'lint').output).toContain('react/jsx-curly-brace-presence')
  })

  /** The files that `bun lint --fix` changes again after it and `bun fmt` have run. */
  function changedAgain(lintToml: string): string[] {
    const dir = project(samples, lintToml)
    const contents = () => Object.keys(samples).map(name => readFileSync(join(dir, name), 'utf-8'))
    const run = (...args: string[]) => {
      const { exitCode, output } = bun(dir, ...args)
      expect(exitCode, output).toBe(0)
    }
    run('lint', '--fix')
    expect(readFileSync(join(dir, 'branch.ts'), 'utf-8')).toContain('{go()}')
    run('fmt')
    const before = contents()
    run('lint', '--fix')
    const after = contents()
    return Object.keys(samples).filter((_, i) => before[i] !== after[i])
  }

  test('bun fmt and the lint fix keep a method next to a quoted key', () => {
    const source = samples['method.ts']
    const dir = project({ 'method.ts': source })
    for (const args of [['fmt', 'method.ts'], ['lint', '--fix', 'method.ts']]) {
      const { exitCode, output } = bun(dir, ...args)
      expect(exitCode, output).toBe(0)
      expect(readFileSync(join(dir, 'method.ts'), 'utf-8')).toBe(source)
    }
  })

  test('fmt.toml keeps a method name unquoted next to a Prettier config', () => {
    const source = samples['method.ts']
    const dir = project({ 'method.ts': source, '.prettierrc': '{ "quoteProps": "consistent" }\n' })
    const { exitCode, output } = bun(dir, 'fmt', 'method.ts')
    expect(exitCode, output).toBe(0)
    expect(readFileSync(join(dir, 'method.ts'), 'utf-8')).toBe(source)
  })

  test('the README commands keep a quoted method that uses super', () => {
    const quoted = samples['method.ts'].replace('async load()', 'async \'load\'()')
    expect(quoted).not.toBe(samples['method.ts'])
    const dir = project({ 'method.ts': quoted })
    const commands = [...read('README.md').matchAll(/^bun ((?:fmt|lint) --no-script.*)$/gm)].map(([, args]) => args!.split(' '))
    expect(commands.length).toBeGreaterThan(1)
    for (const args of commands) {
      const { exitCode, output } = bun(dir, ...args)
      expect(exitCode, output).toBe(0)
    }
    expect(readFileSync(join(dir, 'method.ts'), 'utf-8')).toBe(samples['method.ts'])
  })

  test('bun lint reports a method whose name needs quotes, and the lint fix keeps the README form', () => {
    const quoted = 'export const handlers = {\n  \'user-created\'() {\n    return super.toString()\n  },\n}\n'
    const constant = `const userCreated = 'user-created'\n\n${quoted.replace('\'user-created\'', '[userCreated]')}`
    const dir = project({ 'quoted.ts': quoted, 'constant.ts': constant })
    expect(bun(dir, 'fmt').exitCode).toBe(0)
    const lint = bun(dir, 'lint', 'quoted.ts')
    expect(lint.exitCode).toBe(1)
    expect(lint.output).toContain('object-shorthand')
    const { exitCode, output } = bun(dir, 'lint', '--fix', 'constant.ts')
    expect(exitCode, output).toBe(0)
    expect(readFileSync(join(dir, 'constant.ts'), 'utf-8')).toBe(constant)
  })

  test('the lint fix does not undo the formatter with lint-fmt.toml, but does with lint.toml', () => {
    expect(changedAgain('lint-fmt.toml')).toEqual([])
    expect(changedAgain('lint.toml')).toContain('number.ts')
  })

  test('the lint fix keeps a `void` function call after the imports as bun fmt wrote it', () => {
    const source = 'import { run } from \'./run\'\n\nvoid (async () => {\n  await run()\n})()\n'
    const dir = project({ 'a.ts': source, 'run.ts': 'export async function run() {}\n' })
    expect(bun(dir, 'fmt', 'a.ts').exitCode).toBe(0)
    const formatted = readFileSync(join(dir, 'a.ts'), 'utf-8')
    expect(formatted).toBe(source)
    const lint = bun(dir, 'lint', 'a.ts')
    expect(lint.exitCode, lint.output).toBe(0)
    const fix = bun(dir, 'lint', '--fix', 'a.ts')
    expect(fix.exitCode, fix.output).toBe(0)
    expect(readFileSync(join(dir, 'a.ts'), 'utf-8')).toBe(formatted)
  })
})
