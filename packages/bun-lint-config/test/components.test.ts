import type { Linter } from 'eslint'
import type { ComponentType } from '../src/component-rules'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, test } from 'bun:test'
import { ESLint } from 'eslint'
import { ASTRO_CLIENT_SCRIPT_DIFFERENCES, COMPONENT_TYPES, LEFT_OUT_COMPONENT_RULES } from '../src/component-rules'
import { FORMATTER_RULES } from '../src/formatter-rules'
import { generateLintToml } from '../src/generate'
import { isOn, LEFT_OUT_PLUGIN_RULES, toPluginRule } from '../src/plugin-rules'
import { RULE_MAP } from '../src/rule-map'
import { loadBuiltinRules, loadEslintConfigs } from '../src/sources'
import { bunIn, useBunProjects } from './test-utils/bun-project'

const SETTINGS = ['lint-fmt.toml', 'lint-plugins.toml'] as const
const EACH_TYPE = SETTINGS.flatMap(name => COMPONENT_TYPES.map(type => [name, type] as const))

const read = (name: string): string => readFileSync(new URL(`../${name}`, import.meta.url), 'utf-8')

interface LintToml {
  lint: { rules: Linter.RulesRecord, overrides: { files: string[], rules: Linter.RulesRecord }[] }
}

const { rules: builtinRules } = loadBuiltinRules()
const builtinIds = new Map(builtinRules.flatMap(({ id, aliases }) => [id, ...aliases].map(name => [name, id] as const)))

/** Bun runs a core rule and its `@typescript-eslint` version as one rule in a component script. */
function paired(id: string): string {
  return builtinIds.has(`@typescript-eslint/${id}`) ? `@typescript-eslint/${id}` : id
}

/** The rules that `name` turns on for a component type. The lint command turns the default rules of `bun lint` off. */
function settingsRules(name: string, type: ComponentType): string[] {
  const { lint } = Bun.TOML.parse(read(name)) as LintToml
  const own = lint.overrides.filter(({ files }) => files.includes(`**/*.${type}`))
  expect(own).toHaveLength(1)
  const written: Linter.RulesRecord = { ...lint.rules, ...own[0]!.rules }
  const on = new Map<string, boolean>()
  for (const [id, entry] of Object.entries(written)) {
    // The `@typescript-eslint` entry of a pair counts, whatever the core rule has.
    if (paired(id) === id || !Object.hasOwn(written, paired(id))) {
      on.set(paired(id), isOn(entry))
    }
  }
  return [...on].flatMap(([id, value]) => value && paired(id) === id ? [id] : []).sort()
}

describe('the component overrides', () => {
  let configs: Linter.Config[]
  const eslintRules = new Map<ComponentType | 'astro client script', Partial<Linter.RulesRecord>>()

  beforeAll(async () => {
    configs = await loadEslintConfigs({ components: true })
    const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: configs })
    // eslint-plugin-astro gives ESLint each client script as a TypeScript file under the path of the component.
    const files = [...COMPONENT_TYPES.map(type => [type, `src/Component.${type}`] as const), ['astro client script', 'src/Component.astro/0.ts'] as const]
    for (const [type, file] of files) {
      const { rules = {} } = await eslint.calculateConfigForFile(file) as Linter.Config
      eslintRules.set(type, rules)
    }
  })

  /** The rules ESLint sets for a component type, by their `bun lint` ids, without those `name` cannot have. */
  function eslintSets(name: string, type: ComponentType | 'astro client script'): Map<string, boolean> {
    const ruleMap: Partial<Record<string, string>> = RULE_MAP
    const sets = new Map<string, boolean>()
    for (const [id, entry] of Object.entries(eslintRules.get(type)!)) {
      const native = builtinIds.get(ruleMap[id] ?? id)
      const plugin = name === 'lint-plugins.toml' && !Object.hasOwn(LEFT_OUT_PLUGIN_RULES, id) ? toPluginRule(id)?.bunId : undefined
      const bunId = native === undefined ? plugin : paired(native)
      if (bunId !== undefined && !Object.hasOwn(FORMATTER_RULES, native ?? '')) {
        // One of several ESLint rules that run as this one is enough.
        sets.set(bunId, sets.get(bunId) === true || isOn(entry))
      }
    }
    return sets
  }

  test.each(EACH_TYPE)('%s turns on the rules of ESLint for %s, except the left-out ones', (name, type) => {
    const sets = eslintSets(name, type)
    const wanted = [...sets].flatMap(([id, on]) => on && !Object.hasOwn(LEFT_OUT_COMPONENT_RULES[type], id) ? [id] : [])
    expect(wanted.length).toBeGreaterThan(90)
    expect(settingsRules(name, type)).toEqual(wanted.sort())
  })

  test.each([...COMPONENT_TYPES])('every rule left out for %s is on in ESLint', (type) => {
    const sets = eslintSets('lint-plugins.toml', type)
    expect(Object.keys(LEFT_OUT_COMPONENT_RULES[type]).filter(id => sets.get(id) !== true)).toEqual([])
  })

  test('the differences for the client scripts of Astro are the listed ones', () => {
    const sets = eslintSets('lint-plugins.toml', 'astro client script')
    const on = settingsRules('lint-plugins.toml', 'astro')
    const unchecked = [...sets].flatMap(([id, isOnInEslint]) => isOnInEslint && !on.includes(id) ? [id] : [])
    expect({ unchecked: unchecked.sort(), extra: on.filter(id => sets.get(id) !== true) }).toEqual(ASTRO_CLIENT_SCRIPT_DIFFERENCES)
  })

  test('throws when an override for JS and TS files also matches a component', () => {
    const item: Linter.Config = { files: ['src/**/*'], rules: { eqeqeq: 'error' } }
    expect(() => generateLintToml([item], loadBuiltinRules(), undefined, undefined, undefined, [item])).toThrow('src/Component.vue')
  })

  test('throws when a rule without options would keep those of the base', () => {
    const base: Linter.Config = { rules: { eqeqeq: ['error', 'smart'] } }
    expect(() => generateLintToml([base], loadBuiltinRules(), undefined, undefined, undefined, [{ rules: { eqeqeq: 'error' } }])).toThrow('"eqeqeq" has no options')
  })
})

// `bun lint` is new in Bun 1.5.0, the version mise.toml pins.
describe.skipIf(!Bun.semver.satisfies(Bun.version, '>=1.5.0'))('with the Bun that runs the tests', () => {
  const createProject = useBunProjects()

  const COMPONENTS = {
    'Macros.vue': '<script setup lang="ts">\nconst props = defineProps<{ size: number }>()\nconst double = computed(() => props.size * 2)\nconst open = ref(false)\n</script>\n\n<template>\n  <p v-if="open">{{ double }}</p>\n</template>\n',
    'Runes.svelte': '<script lang="ts">\nlet { size }: { size: number } = $props()\nlet count = $state(0)\nconst double = $derived(count * size)\n</script>\n\n<button onclick={() => count++}>{double}</button>\n',
    'Reactive.svelte': '<script>\nexport let size\nlet double = 0\n$: double = size * 2\n</script>\n\n<p>{double}</p>\n',
    'Page.astro': '---\nconst { title } = Astro.props\n---\n\n<h1>{title}</h1>\n',
  }

  test.each([...SETTINGS])('%s reports no macro, rune, auto-imported name, or reactive statement', (name) => {
    const dir = createProject()
    writeFileSync(join(dir, 'bunfig.toml'), read(name))
    for (const [file, code] of Object.entries(COMPONENTS)) {
      writeFileSync(join(dir, file), code)
    }
    const { exitCode, output } = bunIn(dir, 'lint', '--flavor=oxlint', '--allow=correctness', '--import-plugin', '--node-plugin', '**/*.{vue,svelte,astro}')
    expect(output).not.toMatch(/no-undef|no-labels|no-unused-labels/)
    expect(exitCode, output).toBe(0)
  })
})
