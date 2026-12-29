import type { Linter } from 'eslint'
import type { BuiltinRules } from './generate'
import { DATA_RULES, groupOf } from './data-rules'
import { FORMATTER_RULES } from './formatter-rules'
import { compareIds } from './generate'
import { LEFT_OUT_PLUGIN_RULES, toPluginRule } from './plugin-rules'
import { RULE_MAP } from './rule-map'

/** ESLint name -> `bun lint` name. */
export type NameMap = Record<string, string>

/** The names one lint command ignores in a disable comment. */
export interface IgnoredNames {
  /** Names of built-in rules. */
  base: NameMap
  /** Names of the rules that only lint-plugins.toml adds. */
  plugins: NameMap
}

/** The ESLint names of rules for data files that have no effect in a disable comment. */
export interface DataNames {
  /** Null for a rule that no comment turns off: the parser or `bun fmt` replaces it, or nothing does. */
  json: Record<string, string | null>
  /** ESLint name -> ID of the ast-grep rule, for an `ast-grep-ignore` comment. */
  yaml: NameMap
}

/** The content of rule-names.json, which the `doctor` command of `@pleaseai/code-style` reads. */
export interface RuleNames {
  /** For JavaScript and TypeScript files. */
  code: IgnoredNames
  /** For Vue, Svelte, and Astro files. */
  components: IgnoredNames
  /** For the files that are not code. */
  data: DataNames
  /** Other names that `bun lint` reads for the built-in rules in the lists -> the name in the lists. */
  aliases: NameMap
}

/** What `@pleaseai/eslint-config` calls plugins, and one rule, that `bun lint` has under another name. */
const RENAMED_PREFIXES = {
  '@next/next/': 'next/',
  '@typescript-eslint/': 'ts/',
  'react/only-export-components': 'react-refresh/only-export-components',
  'vitest/': 'test/',
}

/** Names that earlier versions of eslint-config used, which disable comments may still have. */
const FORMER_NAMES = {
  'test/no-only-tests': 'vitest/no-focused-tests',
}

function toNameMap<T extends string | null>(names: Array<readonly [string, T]>): Record<string, T> {
  return Object.fromEntries([...names].sort(([a], [b]) => compareIds(a, b)))
}

/** `bun lint` reports every `jsonc/*` name in a comment as unknown. */
function dataNames(): DataNames {
  const names = Object.keys(DATA_RULES).filter(name => !name.includes('/vue-custom-block/'))
  return {
    json: toNameMap(names.filter(name => name.startsWith('jsonc/'))
      .map(name => [name, name === 'jsonc/no-dupe-keys' ? 'json/no-duplicate-keys' : null] as const)),
    yaml: toNameMap(names.filter(name => name.startsWith('yaml/') && groupOf(name) === 'check')
      .map(name => [name, name.replace('/', '-')] as const)),
  }
}

function lastPart(id: string): string {
  return id.slice(id.lastIndexOf('/') + 1)
}

/**
 * The rule names of eslint-config that `bun lint` ignores in a disable comment although it runs the rule under another
 * name. A rule that the fast mode leaves to `bun fmt` is not one of them: its comment has nothing left to turn off.
 */
export function ruleNames(configs: Linter.Config[], builtinRules: BuiltinRules): RuleNames {
  const accepted = new Set(builtinRules.rules.flatMap(rule => [rule.id, ...rule.aliases]))
  const renamed = builtinRules.rules.flatMap(({ id }) => Object.entries(RENAMED_PREFIXES)
    .flatMap(([prefix, eslintPrefix]) => id.startsWith(prefix) ? [[`${eslintPrefix}${id.slice(prefix.length)}`, id] as const] : []))
  const base = [...renamed, ...Object.entries(RULE_MAP), ...Object.entries(FORMER_NAMES)]
    .filter(([name, bunId]) => !accepted.has(name) && !Object.hasOwn(FORMATTER_RULES, bunId))

  const taken = new Set([...accepted, ...base.map(([name]) => name)])
  const plugins = [...new Set(configs.flatMap(({ rules }) => Object.keys(rules ?? {})))].flatMap((name) => {
    const bunId = toPluginRule(name)?.bunId
    return bunId === undefined || bunId === name || taken.has(name) || Object.hasOwn(LEFT_OUT_PLUGIN_RULES, name)
      ? []
      : [[name, bunId] as const]
  })

  return {
    code: { base: toNameMap(base), plugins: toNameMap(plugins) },
    components: {
      // The command for these files compares only the last part of the name of a built-in rule.
      base: toNameMap(base.filter(([name, bunId]) => lastPart(name) !== lastPart(bunId))),
      plugins: toNameMap(plugins),
    },
    data: dataNames(),
    aliases: toNameMap(builtinRules.rules
      .filter(({ id }) => base.some(([, bunId]) => bunId === id))
      .flatMap(({ id, aliases }) => aliases.map(alias => [alias, id] as const))),
  }
}

export function generateRuleNames(configs: Linter.Config[], builtinRules: BuiltinRules): string {
  return `${JSON.stringify(ruleNames(configs, builtinRules), null, 2)}\n`
}
