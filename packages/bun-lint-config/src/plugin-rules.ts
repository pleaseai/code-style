import type { Linter } from 'eslint'
import type { BuiltinRules, PluginSpec } from './generate'

/**
 * The ESLint plugins lint-plugins.toml loads. `eslintPrefix` is what
 * eslint-config calls a plugin, `prefix` what `bun lint` calls it: the name the
 * plugin gives itself, or the name in `spec`.
 */
export const PLUGINS = [
  { package: 'eslint-plugin-regexp', eslintPrefix: 'regexp', prefix: 'regexp' },
  // `jsdoc` is taken by a plugin built into `bun lint`.
  { package: 'eslint-plugin-jsdoc', eslintPrefix: 'jsdoc', prefix: 'jsdoc-js', spec: { name: 'jsdoc-js', specifier: 'eslint-plugin-jsdoc' } },
  { package: 'eslint-plugin-slop', eslintPrefix: 'slop', prefix: 'slop' },
  { package: 'eslint-plugin-sonarjs', eslintPrefix: 'sonarjs', prefix: 'sonarjs' },
  { package: 'eslint-plugin-antfu', eslintPrefix: 'antfu', prefix: 'antfu' },
  { package: 'eslint-plugin-perfectionist', eslintPrefix: 'perfectionist', prefix: 'perfectionist' },
  { package: 'eslint-plugin-unused-imports', eslintPrefix: 'unused-imports', prefix: 'unused-imports' },
  { package: 'eslint-plugin-command', eslintPrefix: 'command', prefix: 'command' },
  { package: '@e18e/eslint-plugin', eslintPrefix: 'e18e', prefix: 'e18e' },
  { package: '@eslint-community/eslint-plugin-eslint-comments', eslintPrefix: 'eslint-comments', prefix: '@eslint-community/eslint-comments' },
  // So is `n`.
  { package: 'eslint-plugin-n', eslintPrefix: 'node', prefix: 'n-js', spec: { name: 'n-js', specifier: 'eslint-plugin-n' } },
]

/**
 * What the plugins need installed next to them: their own required peers. These
 * and `PLUGINS` are the packages of `pluginPackages` in package.json, with the
 * ranges the CLI installs. They are not `peerDependencies`: npm also checks
 * optional peers against the versions a project already has.
 */
export const PLUGIN_PEERS = ['eslint', 'typescript', '@typescript-eslint/typescript-estree', '@typescript-eslint/utils']

/**
 * Rules of `PLUGINS` that eslint-config turns on and lint-plugins.toml leaves
 * out, with the reason. Layout rules in `FORMATTER_RULES` stay out as well.
 */
export const LEFT_OUT_PLUGIN_RULES = {
  'sonarjs/no-commented-code': 'reports nothing under bun lint',
  'e18e/prefer-includes': 'the built-in unicorn/prefer-includes reports the same',
  'perfectionist/sort-imports': 'contradicts bun fmt, which sorts imports',
  'antfu/consistent-list-newline': 'contradicts bun fmt, which breaks lists by line width',
  'antfu/consistent-chaining': 'contradicts bun fmt, which breaks call chains by line width',
} satisfies Record<string, string>

function isOn(entry: Linter.RuleEntry | undefined): boolean {
  const severity = Array.isArray(entry) ? entry[0] : entry
  return severity !== undefined && severity !== 'off' && severity !== 0
}

export interface PluginInput {
  configs: Linter.Config[]
  builtinRules: BuiltinRules
  plugins: PluginSpec[]
}

/**
 * What the generator needs to also write the plugin rules: the configs with
 * those rules under their `bun lint` names, the rules added to the ones
 * `bun lint` can run, and the plugins to load. A rule that `bun lint` runs
 * itself, under its own name or through `ruleMap`, stays native.
 */
export function withPluginRules(configs: Linter.Config[], builtinRules: BuiltinRules, ruleMap: Record<string, string>, leftOut: Record<string, string> = LEFT_OUT_PLUGIN_RULES): PluginInput {
  const native = new Set(builtinRules.rules.flatMap(rule => [rule.id, ...rule.aliases]))
  const bunIds = new Map<string, string>()
  const used = new Set<(typeof PLUGINS)[number]>()
  const unused = new Set(Object.keys(leftOut))

  for (const [id, entry] of configs.flatMap(item => Object.entries(item.rules ?? {}))) {
    const slash = id.indexOf('/')
    const plugin = PLUGINS.find(({ eslintPrefix }) => eslintPrefix === id.slice(0, slash))
    if (plugin === undefined || !isOn(entry) || native.has(id) || native.has(ruleMap[id] ?? '')) {
      continue
    }
    if (Object.hasOwn(leftOut, id)) {
      unused.delete(id)
      continue
    }
    bunIds.set(id, `${plugin.prefix}${id.slice(slash)}`)
    used.add(plugin)
  }
  if (unused.size > 0) {
    throw new Error(`Left out of the plugin rules, but not a plugin rule that eslint-config turns on and Bun lacks: ${[...unused].join(', ')}`)
  }

  return {
    configs: configs.map(item => item.rules === undefined
      ? item
      : { ...item, rules: Object.fromEntries(Object.entries(item.rules).map(([id, entry]) => [bunIds.get(id) ?? id, entry])) }),
    builtinRules: { ...builtinRules, rules: [...builtinRules.rules, ...Array.from(bunIds.values(), id => ({ id, aliases: [], on_by_default: false }))] },
    plugins: PLUGINS.flatMap(plugin => used.has(plugin) ? [plugin.spec ?? plugin.package] : []),
  }
}
