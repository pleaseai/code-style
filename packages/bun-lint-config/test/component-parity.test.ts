import type { Linter } from 'eslint'
import type { ComponentDifferences, ComponentType } from '../src/component-rules'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { COMPONENT_LINT_ARGS, COMPONENT_TYPES, KNOWN_COMPONENT_DIFFERENCES, UNREPORTED_COMPONENT_RULES } from '../src/component-rules'
import { isOn, toPluginRule } from '../src/plugin-rules'
import { RULE_MAP } from '../src/rule-map'
import { loadBuiltinRules } from '../src/sources'
import { COMPONENT_CASES, RULES_WITHOUT_COMPONENT_CASE, SVELTE_TWO_SCRIPT_CASES, TWO_SCRIPT_CASES, UNPARSED_COMPONENT_CASES } from './component-cases'
import { EXPECTED_DIFFERENCES } from './component-differences'
import { DIFFERENT_CASES, PLUGIN_CASES } from './plugin-cases/index'
import { bunIn, useBunProjects } from './test-utils/bun-project'

// Runs `bun lint` as the fast mode does for component scripts and ESLint on the
// same code. The output has Oxlint's format, whose messages and columns differ
// from those of ESLint, so the comparison is by rule and line.

const settings = readFileSync(new URL('../lint-plugins.toml', import.meta.url), 'utf-8')
const { lint: tables } = Bun.TOML.parse(settings) as { lint: { rules: Linter.RulesRecord, overrides: { files: string[], rules: Linter.RulesRecord }[] } }

const { rules: builtinRules } = loadBuiltinRules()
const builtinIds = new Map(builtinRules.flatMap(({ id, aliases }) => [id, ...aliases].map(name => [name, id] as const)))
const ruleMap: Partial<Record<string, string>> = RULE_MAP

/** Bun runs a core rule and its `@typescript-eslint` version as one rule in a component script. */
function paired(id: string): string {
  return builtinIds.has(`@typescript-eslint/${id}`) ? `@typescript-eslint/${id}` : id
}

/** The `bun lint` id of an ESLint rule. */
function toBunId(id: string): string {
  const native = builtinIds.get(ruleMap[id] ?? id)
  return native === undefined ? toPluginRule(id)?.bunId ?? id : paired(native)
}

const CODE_PREFIXES = new Map([['eslint', ''], ['typescript', '@typescript-eslint/'], ['node', 'n/']])

/** The rule id of a code in the output, such as `typescript(no-namespace)`. */
function codeToBunId(code: string): string {
  const [, plugin = '', name = ''] = /^([^(]+)\(([^)]+)\)$/.exec(code) ?? []
  return paired(`${CODE_PREFIXES.get(plugin) ?? `${plugin}/`}${name}`)
}

/** The rules the settings turn on for a component type. */
function rulesOn(type: ComponentType): string[] {
  const own = tables.overrides.find(({ files }) => files.includes(`**/*.${type}`))!
  const written: Linter.RulesRecord = { ...tables.rules, ...own.rules }
  return Object.keys(written)
    .filter(id => isOn(written[id]) && !(paired(id) !== id && Object.hasOwn(written, paired(id))))
    .map(paired)
}

const WRAPPERS: Record<ComponentType, (code: string, lang: 'js' | 'ts') => string> = {
  vue: (code, lang) => `<script${lang === 'ts' ? ' setup lang="ts"' : ''}>\n${code}</script>\n\n<template>\n  <p />\n</template>\n`,
  svelte: (code, lang) => `<script${lang === 'ts' ? ' lang="ts"' : ''}>\n${code}</script>\n\n<p>a</p>\n`,
  astro: code => `---\n${code}---\n\n<p>a</p>\n`,
}

/** The cases by name: those of the built-in rules, and the cases of the plugin rules that are plain JS or TS. */
const CASES = new Map<string, string>([
  ...Object.entries(COMPONENT_CASES),
  ...Object.entries({ ...PLUGIN_CASES, ...DIFFERENT_CASES }).flatMap(([id, cases]) => cases.flatMap((item, i): [string, string][] => {
    const [name, code] = typeof item === 'string' ? ['case.ts', item] : item
    return /^case\.[jt]s$/.test(name) ? [[`${toBunId(id)}/${i}`, code.endsWith('\n') ? code : `${code}\n`]] : []
  })),
])

function isJs(code: string): boolean {
  try {
    new Bun.Transpiler({ loader: 'js' }).scan(code)
    return true
  }
  catch {
    return false
  }
}

const TWO_SCRIPT_WRAPPERS = {
  vue: (first: string, second: string) => `<script lang="ts">\n${first}</script>\n\n<script setup lang="ts">\n${second}</script>\n\n<template>\n  <p />\n</template>\n`,
  svelte: (first: string, second: string) => `<script module lang="ts">\n${first}</script>\n\n<script lang="ts">\n${second}</script>\n\n<p>a</p>\n`,
}

/** The cases in both scripts of a file. An Astro frontmatter and its scripts are separate modules for both linters. */
function twoScriptFiles(type: ComponentType): [file: string, code: string][] {
  if (type === 'astro') {
    return []
  }
  const cases = Object.entries(TWO_SCRIPT_CASES)
  if (type === 'svelte') {
    cases.push(...Object.entries(SVELTE_TWO_SCRIPT_CASES))
  }
  return cases.map(([name, [first, second]]) => [`${type}/two-scripts/${name}/ts.${type}`, TWO_SCRIPT_WRAPPERS[type](first, second)])
}

function caseFiles(type: ComponentType): [file: string, code: string][] {
  const vueOnly: [file: string, code: string][] = type === 'vue'
    ? [
        ['vue/react/jsx-curly-brace-presence/tsx.vue', '<script lang="tsx">\nexport const card = <Card title={\'x\'} />\n</script>\n'],
        ['vue/import/first/two-scripts.vue', '<script lang="ts">\nexport const size = 1\n</script>\n\n<script setup lang="ts">\nimport { small } from \'./size\'\n\nconsole.warn(small)\n</script>\n'],
      ]
    : []
  return [...vueOnly, ...twoScriptFiles(type), ...[...CASES].flatMap(([name, source]) => {
    // A byte order mark is at the start of the file.
    const bom = source.startsWith('\uFEFF') ? '\uFEFF' : ''
    const code = source.slice(bom.length)
    // Astro has no language attribute for its frontmatter. The plugin rules run on the same syntax tree in both languages.
    const langs = type !== 'astro' && Object.hasOwn(COMPONENT_CASES, name) && isJs(code) ? ['js', 'ts'] as const : ['ts'] as const
    return langs.map((lang): [string, string] => [`${type}/${name}/${lang}.${type}`, `${bom}${WRAPPERS[type](code, lang)}`])
  })]
}

/** A problem by its file and the lines it can be at. */
interface Problem {
  file: string
  lines: number[]
}

interface Results {
  problems: Map<string, Problem[]>
  /** The files that could not be parsed. */
  unparsed: string[]
}

function collect(entries: { file: string, rule: string | undefined, lines: number[] }[]): Results {
  const results: Results = { problems: new Map(), unparsed: [] }
  for (const { file, rule, lines } of entries) {
    if (rule === undefined) {
      results.unparsed.push(file)
    }
    else {
      results.problems.set(rule, [...results.problems.get(rule) ?? [], { file, lines }])
    }
  }
  return results
}

/** The problems in the `--format=json` output of `bun lint`, whose default format depends on the environment. */
function parseBunLint(stdout: string): { file: string, rule: string | undefined, lines: number[] }[] {
  const { diagnostics } = JSON.parse(stdout) as { diagnostics: { filename: string, code?: string, labels: { span: { line: number } }[] }[] }
  return diagnostics.map(({ filename, code, labels }) => (
    { file: filename.replaceAll(sep, '/'), rule: code === undefined || code === '' ? undefined : codeToBunId(code), lines: labels.map(({ span }) => span.line) }
  ))
}

/**
 * A largest one-to-one matching of problems in the same file that share a line, as the index in `actual` by the index in
 * `expected`. So a second report of one problem, or a missing one, stays without a counterpart.
 */
function pairUp(expected: Problem[], actual: Problem[]): Map<number, number> {
  const pairs = new Map<number, number>()
  const assign = (from: number, seen: Set<number>): boolean => expected.some(({ file, lines }, to) => {
    const { file: otherFile, lines: otherLines } = actual[from]!
    if (seen.has(to) || file !== otherFile || !otherLines.some(line => lines.includes(line))) {
      return false
    }
    seen.add(to)
    const taken = pairs.get(to)
    const isFree = taken === undefined || assign(taken, seen)
    if (isFree) {
      pairs.set(to, from)
    }
    return isFree
  })
  actual.forEach((_, from) => assign(from, new Set()))
  return pairs
}

const caseOf = (file: string): string => dirname(file).slice(file.indexOf('/') + 1)

describe('the known differences', () => {
  test('are about rules that are on for their types', () => {
    const wrong = [...Object.entries(UNREPORTED_COMPONENT_RULES), ...Object.entries(KNOWN_COMPONENT_DIFFERENCES)]
      .flatMap(([id, { types }]) => types.filter(type => !rulesOn(type).includes(id)).map(type => `${id} ${type}`))
    expect(wrong).toEqual([])
  })
})

// `bun lint` is new in Bun 1.5.0, the version mise.toml pins.
describe.skipIf(!Bun.semver.satisfies(Bun.version, '>=1.5.0'))('with the Bun that runs the tests', () => {
  let root = ''
  const eslint = new Map<ComponentType, Results>()
  const bunLint = new Map<ComponentType, Results>()

  async function run(args: string[]): Promise<string> {
    const child = Bun.spawn([process.execPath, ...args], { cwd: root, env: { ...process.env, NO_COLOR: '1' }, stdout: 'pipe', stderr: 'pipe' })
    const [stdout, stderr] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
    expect(stdout, stderr).toMatch(/^\s*[[{]/)
    return stdout
  }

  beforeAll(async () => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'bun-lint-config-')))
    symlinkSync(fileURLToPath(new URL('../../../node_modules', import.meta.url)), join(root, 'node_modules'))
    writeFileSync(join(root, 'bunfig.toml'), settings)
    for (const [file, code] of COMPONENT_TYPES.flatMap(caseFiles)) {
      mkdirSync(dirname(join(root, file)), { recursive: true })
      writeFileSync(join(root, file), code)
    }
    const script = fileURLToPath(new URL('test-utils/eslint-results.ts', import.meta.url))
    await Promise.all(COMPONENT_TYPES.map(async (type) => {
      const [expected, actual] = await Promise.all([
        run([script, root, `${type}/**/*.${type}`]),
        run(['lint', ...COMPONENT_LINT_ARGS, '--format=json', `${type}/**/*.${type}`]),
      ])
      const files = JSON.parse(expected) as { filePath: string, messages: Linter.LintMessage[] }[]
      eslint.set(type, collect(files.flatMap(({ filePath, messages }) => messages.flatMap(({ ruleId, line, fatal }) => {
        // Unused disable comments have no rule.
        return ruleId === null && !fatal ? [] : [{ file: relative(root, filePath).replaceAll(sep, '/'), rule: ruleId === null ? undefined : toBunId(ruleId), lines: [line] }]
      }))))
      bunLint.set(type, collect(parseBunLint(actual)))
    }))
  }, 90_000)

  afterAll(() => {
    rmSync(root, { recursive: true, force: true })
  })

  /** The problems of `rule` that only one of the two reports, as `-` (only ESLint) and `+` (only `bun lint`). */
  function differences(rule: string, type: ComponentType): string[] {
    const skipped = new Set([eslint, bunLint].flatMap(results => results.get(type)!.unparsed))
    const [expected, actual] = [eslint, bunLint].map(results => (results.get(type)!.problems.get(rule) ?? []).filter(({ file }) => !skipped.has(file)))
    const pairs = pairUp(expected!, actual!)
    const matched = new Set(pairs.values())
    const only = (list: Problem[], isMatched: (index: number) => boolean, sign: string): string[] => list
      .flatMap(({ file, lines }, index) => isMatched(index) ? [] : [`${sign}${file}:${lines.join()}`])
    return [...only(expected!, index => pairs.has(index), '-'), ...only(actual!, index => matched.has(index), '+')]
  }

  const reported = (results: Map<ComponentType, Results>, rule: string, type: ComponentType): string[] =>
    (results.get(type)!.problems.get(rule) ?? []).map(({ file }) => caseOf(file))

  const isListed = (list: Partial<ComponentDifferences>, rule: string, type: ComponentType): boolean => list[rule]?.types.includes(type) === true

  test.each([...COMPONENT_TYPES])('every rule that is on for %s has a case that ESLint reports', (type) => {
    const without = rulesOn(type).filter(id => !reported(eslint, id, type).length)
    expect(without.sort()).toEqual(Object.entries(RULES_WITHOUT_COMPONENT_CASE).flatMap(([id, { types }]) => types.includes(type) ? [id] : []).sort())
  })

  test.each([...COMPONENT_TYPES])('every rule reports the same as under ESLint for %s, except the known differences', (type) => {
    const different = rulesOn(type).flatMap(id => isListed(UNREPORTED_COMPONENT_RULES, id, type) || isListed(KNOWN_COMPONENT_DIFFERENCES, id, type) ? [] : differences(id, type).map(at => `${id} ${at}`))
    expect(different).toEqual([])
  })

  test.each([...COMPONENT_TYPES])('no rule reports in %s that is not on', (type) => {
    const on = new Set(rulesOn(type))
    expect([...bunLint.get(type)!.problems.keys()].filter(id => !on.has(id))).toEqual([])
  })

  test.each([...COMPONENT_TYPES])('the known differences for %s are still there', (type) => {
    const stale = [
      ...Object.keys(UNREPORTED_COMPONENT_RULES).filter(id => isListed(UNREPORTED_COMPONENT_RULES, id, type) && reported(bunLint, id, type).length > 0),
      ...Object.keys(KNOWN_COMPONENT_DIFFERENCES).filter(id => isListed(KNOWN_COMPONENT_DIFFERENCES, id, type) && (differences(id, type).length === 0 || reported(bunLint, id, type).length === 0)),
    ]
    expect(stale).toEqual([])
  })

  // A listed rule is left out of the comparison above, so a new difference in one of its other cases shows here.
  test.each([...COMPONENT_TYPES])('the known differences for %s are only the pinned ones', (type) => {
    const actual = Object.fromEntries(Object.keys(KNOWN_COMPONENT_DIFFERENCES)
      .filter(id => isListed(KNOWN_COMPONENT_DIFFERENCES, id, type))
      .map(id => [id, differences(id, type).sort()]))
    expect(actual).toEqual(EXPECTED_DIFFERENCES[type])
  })

  test.each([...COMPONENT_TYPES])('only the listed cases for %s cannot be parsed', (type) => {
    const unparsed = (results: Map<ComponentType, Results>): string[] => [...new Set(results.get(type)!.unparsed.map(caseOf))].sort()
    expect({ eslint: unparsed(eslint), bun: unparsed(bunLint) }).toEqual(UNPARSED_COMPONENT_CASES)
  })
})

describe.skipIf(!Bun.semver.satisfies(Bun.version, '>=1.5.0'))('the lint command for component scripts', () => {
  const createProject = useBunProjects()

  function lint(files: Record<string, string>, ...args: string[]) {
    const dir = createProject()
    for (const [file, code] of Object.entries({ 'bunfig.toml': settings, ...files })) {
      writeFileSync(join(dir, file), code)
    }
    return { dir, ...bunIn(dir, 'lint', ...COMPONENT_LINT_ARGS, ...args, '**/*.{vue,svelte,astro}') }
  }

  // Fails when a Bun version no longer checks one of the types, or no longer takes one of the options.
  test.each([...COMPONENT_TYPES])('checks %s files with the built-in, import, and plugin rules, and no others', (type) => {
    const code = 'import { small } from \'./size\'\nexport const digit = /[0-9]/.test(small)\nexport const never = small > 5 && small < 3\ndebugger\n'
    const { exitCode, stdout, output } = lint({ [`a.${type}`]: WRAPPERS[type](code, 'ts') }, '--format=json')
    expect(exitCode, output).toBe(1)
    expect(parseBunLint(stdout).map(({ rule }) => rule).sort()).toEqual(['import/newline-after-import', 'no-debugger', 'regexp/prefer-d'])
  })

  test('takes a file without a script', () => {
    const { exitCode, output } = lint({ 'a.vue': '<template>\n  <p />\n</template>\n', 'a.svelte': '<p>a</p>\n', 'a.astro': '<p>a</p>\n' })
    expect(exitCode, output).toBe(0)
  })

  test('checks both scripts of a file', () => {
    const { stdout } = lint({
      'a.vue': '<script>\ndebugger\n</script>\n\n<script setup>\ndebugger\n</script>\n',
      'a.svelte': '<script module>\ndebugger\n</script>\n\n<script>\ndebugger\n</script>\n',
      'a.astro': '---\ndebugger\n---\n\n<script>\ndebugger\n</script>\n',
    }, '--format=json')
    expect(parseBunLint(stdout).filter(({ rule }) => rule === 'no-debugger').map(({ file, lines }) => `${file}:${lines.join()}`).sort()).toEqual(['a.astro:2', 'a.astro:6', 'a.svelte:2', 'a.svelte:6', 'a.vue:2', 'a.vue:6'])
  })

  test('its fix keeps a variable that only the template assigns, and an optional prop of Svelte 4', () => {
    const files = {
      'a.astro': '---\nlet index = 0\nvar count = 0\nconst items = [1, 2]\n---\n\n{items.map(() => <p>{++index} {++count}</p>)}\n',
      'a.svelte': '<script>\n  export let size = undefined\n</script>\n\n<p>{size}</p>\n',
      'b.svelte': '<script>\n  export var size = 1\n  var open = false\n</script>\n\n<button on:click={() => (open = !open)}>{size}</button>\n',
      'a.vue': '<script setup>\nvar open = false\n</script>\n\n<template>\n  <button @click="open = !open">{{ open }}</button>\n</template>\n',
    }
    const { dir, exitCode, output } = lint(files, '--fix')
    expect(exitCode, output).toBe(0)
    expect(Object.fromEntries(Object.keys(files).map(file => [file, readFileSync(join(dir, file), 'utf-8')]))).toEqual(files)
  })

  test('its fix keeps the use of a global name that the other script imports', () => {
    const imports = 'import { Array, Boolean, Math, Number } from \'./globals\'\n'
    const code = 'console.warn(new Array(1, 2), Math.pow(2, 3), new Number(1), Boolean(1) ? 1 : 2)\n'
    const files = {
      'a.vue': TWO_SCRIPT_WRAPPERS.vue(imports, `const size: Number = 1\n\nconsole.warn(size)\n${code}`),
      'a.svelte': TWO_SCRIPT_WRAPPERS.svelte(imports, code),
    }
    const { dir, exitCode, output } = lint(files, '--fix')
    expect(exitCode, output).toBe(0)
    expect(Object.fromEntries(Object.keys(files).map(file => [file, readFileSync(join(dir, file), 'utf-8')]))).toEqual(files)
  })

  // Fails when a Bun version no longer parses these scripts as code: then remove the limit from the docs.
  test('parses a JSON-LD script in <svelte:head> or in a custom block of a Vue file as code, unlike one in {@html}', () => {
    const json = '<script type="application/ld+json">{"@context": "x"}</script>'
    for (const [file, code] of [['a.svelte', `<svelte:head>\n  ${json}\n</svelte:head>\n`], ['a.vue', `<docs>\n  ${json}\n</docs>\n`]] as const) {
      const failed = lint({ [file]: code }, '--format=json')
      expect(failed.exitCode, failed.output).toBe(1)
      expect(parseBunLint(failed.stdout)).toEqual([{ file, rule: undefined, lines: [2] }])
    }

    const workaround = '<svelte:head>\n  {@html `<script type="application/ld+json">{"@context": "x"}<\\/script>`}\n</svelte:head>\n'
    const { exitCode, output } = lint({ 'a.svelte': workaround })
    expect(exitCode, output).toBe(0)
  })

  test('its fix changes the script only and keeps an import that only the template uses', () => {
    const script = 'import Card from \'./Card\'\n\nexport function run(on) {\n  if (on) run()\n}\n'
    const fixed = script.replace('if (on) run()', 'if (on) {run()}')
    const page = (type: ComponentType, code: string): string => `${WRAPPERS[type](code, 'js')}<Card   title='a'></Card>\n`
    const files = (code: string): Record<string, string> => Object.fromEntries(COMPONENT_TYPES.map(type => [`a.${type}`, page(type, code)]))
    const { dir, exitCode, output } = lint(files(script), '--fix')
    expect(exitCode, output).toBe(0)
    expect(Object.fromEntries(COMPONENT_TYPES.map(type => [`a.${type}`, readFileSync(join(dir, `a.${type}`), 'utf-8')]))).toEqual(files(fixed))
  })
})
