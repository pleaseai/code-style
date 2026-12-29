import type { NameMap, RuleNames } from '../src/rule-names'
import type { PluginCases } from './plugin-cases/types'
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'bun:test'
import { COMPONENT_LINT_ARGS, COMPONENT_TYPES } from '../src/component-rules'
import { DATA_RULES, groupOf } from '../src/data-rules'
import { generateRuleNames } from '../src/rule-names'
import { loadBuiltinRules, loadEslintConfigs } from '../src/sources'
import { COMPONENT_CASES } from './component-cases'
import { PLUGIN_CASES } from './plugin-cases/index'
import { bunIn, useBunProjects } from './test-utils/bun-project'

const read = (name: string): string => readFileSync(new URL(`../${name}`, import.meta.url), 'utf-8')

const { code, components, data, aliases } = JSON.parse(read('rule-names.json')) as RuleNames

describe('rule-names.json', () => {
  test('is up to date with @pleaseai/eslint-config and builtin-rules.json (run `bun run generate`)', async () => {
    const configs = [...await loadEslintConfigs(), ...await loadEslintConfigs({ components: true })]
    expect(read('rule-names.json')).toBe(generateRuleNames(configs, loadBuiltinRules()))
  }, 30_000)

  test('has the names that Bun does not know, with the names to use', () => {
    expect(code.base).toMatchObject({
      'next/no-img-element': '@next/next/no-img-element',
      'react-refresh/only-export-components': 'react/only-export-components',
      'ts/no-explicit-any': '@typescript-eslint/no-explicit-any',
      'antfu/no-top-level-await': 'n/no-top-level-await',
      'e18e/prefer-object-has-own': 'prefer-object-has-own',
      'style/jsx-curly-brace-presence': 'react/jsx-curly-brace-presence',
      'test/no-focused-tests': 'vitest/no-focused-tests',
      // The name before @antfu/eslint-config 11.
      'test/no-only-tests': 'vitest/no-focused-tests',
      'unused-imports/no-unused-vars': '@typescript-eslint/no-unused-vars',
    })
    expect(code.plugins).toMatchObject({
      'eslint-comments/no-unlimited-disable': '@eslint-community/eslint-comments/no-unlimited-disable',
      'jsdoc/check-types': 'jsdoc-js/check-types',
      'node/prefer-global/process': 'n-js/prefer-global/process',
    })
  })

  test('has the other names that Bun has for the new ones', () => {
    expect(aliases).toMatchObject({ 'typescript/no-explicit-any': '@typescript-eslint/no-explicit-any', 'node/no-top-level-await': 'n/no-top-level-await' })
  })

  test('has every ESLint rule for JSON files, and the checked ones for YAML files', () => {
    const { json, yaml } = data
    expect(Object.keys(json)).toEqual(Object.keys(DATA_RULES).filter(name => /^jsonc\/(?!vue-custom-block)/.test(name)).sort())
    expect(Object.entries(json).filter(([, name]) => name !== null)).toEqual([['jsonc/no-dupe-keys', 'json/no-duplicate-keys']])
    expect(yaml).toEqual({ 'yaml/no-empty-key': 'yaml-no-empty-key', 'yaml/no-empty-sequence-entry': 'yaml-no-empty-sequence-entry' })
    expect(Object.keys(yaml).map(groupOf)).toEqual(['check', 'check'])
  })

  test('leaves out names that Bun knows, and rules that Bun lacks or the mode leaves to the formatter', () => {
    const names = [code, components].flatMap(({ base, plugins }) => [...Object.keys(base), ...Object.keys(plugins)])
    for (const name of ['node/no-path-concat', 'node/process-exit-as-throw', 'regexp/strict', 'quality/no-array-delete', 'style/jsx-indent-props', 'style/semi']) {
      expect(names).not.toContain(name)
    }
  })
})

/** Settings that turn on only the rules in `rules`, with the plugins of lint-plugins.toml when `plugins` is set. */
function settings(rules: Iterable<string>, plugins: boolean): string {
  const list = plugins ? /^plugins = .*$/m.exec(read('lint-plugins.toml'))![0] : ''
  return `[lint]\n${list}\n\n[lint.rules]\n${Array.from(new Set(rules), id => `"${id}" = "error"`).join('\n')}\n`
}

/** Code that breaks a rule, by the ESLint name of the rule, for the names that have such code. */
const CASES = new Map<string, string>(Object.entries({ ...code.base, ...code.plugins }).flatMap(([name, bunName]) => {
  const builtinCases: NameMap = COMPONENT_CASES
  const pluginCases: PluginCases = PLUGIN_CASES
  const source = name === 'test/no-only-tests'
    ? 'import { test } from \'vitest\'\n\ntest.only(\'adds\', () => {})\n'
    : builtinCases[bunName] ?? pluginCases[name]?.find(item => typeof item === 'string')
  return source === undefined ? [] : [[name, `${source.trimEnd()}\n`]]
}))

// `bun lint` is new in Bun 1.5.0, the version mise.toml pins.
describe.skipIf(!Bun.semver.satisfies(Bun.version, '>=1.5.0'))('with the Bun that runs the tests', () => {
  const createProject = useBunProjects()

  test.each([['ts', 'without', false], ['ts', 'with', true], ['js', 'without', false], ['js', 'with', true]] as const)('in .%s files, bun lint ignores each old name and reads each new one, %s the plugins', (extension, _, plugins) => {
    const names: NameMap = { ...code.base, ...plugins && code.plugins }
    const otherNames = Object.keys(aliases).filter(name => Object.values(names).includes(aliases[name]!))
    const comments = [...Object.keys(names), ...Object.values(names), ...otherNames].map(name => `// eslint-disable-line ${name}\n`)
    const dir = createProject({ 'bunfig.toml': settings(Object.values(names), plugins), [`a.${extension}`]: `export const a = 1\n${comments.join('')}` })
    // It reports a comment that turns nothing off only when it knows the name.
    const { output } = bunIn(dir, 'lint', '--all')
    const known = new Set(Array.from(output.matchAll(/no problems were reported from '([^']+)'/g), match => match[1]!))
    expect([...known].sort()).toEqual([...new Set([...Object.values(names), ...otherNames])].sort())
  })

  // The command for these files does not say which names it knows, so each comment is above code that breaks the rule.
  test('in component files, bun lint ignores exactly the listed names', () => {
    const names: NameMap = { ...code.base, ...code.plugins }
    const wrap = (type: string, body: string): string => `<script${type === 'astro' ? '' : ' lang="ts"'}>\n${body}</script>\n`
    const files = COMPONENT_TYPES.flatMap(type => Array.from(CASES, ([name, body]): [string, string][] => [
      [`${type}/${name}/none.${type}`, wrap(type, body)],
      [`${type}/${name}/old.${type}`, wrap(type, `/* eslint-disable ${name} */\n${body}`)],
      [`${type}/${name}/new.${type}`, wrap(type, `/* eslint-disable ${names[name]} */\n${body}`)],
    ]).flat())
    const dir = createProject({ ...Object.fromEntries(files), 'bunfig.toml': settings(Array.from(CASES.keys(), name => names[name]!), true) })
    // The fast mode does not run the `vitest/*` rules in these files; here they show whether a name works.
    const { stdout } = bunIn(dir, 'lint', '--no-script', ...COMPONENT_LINT_ARGS, '--vitest-plugin', '--format=json', ...COMPONENT_TYPES)
    const { diagnostics } = JSON.parse(stdout) as { diagnostics: { filename: string, code?: string }[] }
    // The code of a problem has the name of the rule without its prefix, as in `typescript(no-namespace)`.
    const reported = new Set(diagnostics.map(({ filename, code: id }) => `${filename.replaceAll('\\', '/')} ${/\((.+)\)$/.exec(id ?? '')?.[1]}`))

    const listed: NameMap = { ...components.base, ...components.plugins }
    const checked = new Set<string>()
    for (const type of COMPONENT_TYPES) {
      for (const name of CASES.keys()) {
        const isReported = (file: string): boolean => reported.has(`${type}/${name}/${file}.${type} ${names[name]!.replace(/^(?:@[^/]+\/)?[^/]+\/(?=.)/, '')}`)
        if (isReported('none')) {
          checked.add(name)
          expect({ type, name, old: isReported('old'), new: isReported('new') }).toEqual({ type, name, old: Object.hasOwn(listed, name), new: false })
        }
      }
    }
    expect(checked.size).toBeGreaterThan(50)
    // These two report nothing in a component file. `node/no-deprecated-api` shows that the names of their plugin are ignored.
    expect(Object.keys(listed).filter(name => !checked.has(name))).toEqual(['node/prefer-global/buffer', 'node/prefer-global/process'])
  }, 30_000)
})
