import type { Linter } from 'eslint'
import type { BuiltinRules, PluginSpec } from './generate'

/**
 * The ESLint plugins lint-plugins.toml loads. `eslintPrefix` is what
 * eslint-config calls a plugin, `prefix` what `bun lint` calls it: the name the
 * plugin gives itself, or the name in `spec`. A disable comment also needs the
 * `prefix`: `bun lint` ignores one that names the rule as ESLint does.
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
  'antfu/import-dedupe': 'the built-in no-redeclare reports the same',
  'sonarjs/no-identical-conditions': 'the built-in no-dupe-else-if and no-duplicate-case report the same',
  'sonarjs/no-dead-store': 'the built-in no-useless-assignment, which gets its severity, and @typescript-eslint/no-unused-vars report the same variables',
  'node/process-exit-as-throw': 'reports nothing itself: it changes the code paths of other rules inside ESLint, and cannot with ESLint 10',
  'perfectionist/sort-imports': 'contradicts bun fmt, which sorts imports',
  'perfectionist/sort-named-imports': 'contradicts bun fmt, which sorts a renamed import by its original name',
  'antfu/consistent-list-newline': 'contradicts bun fmt, which breaks lists by line width',
  'antfu/consistent-chaining': 'contradicts bun fmt, which breaks call chains by line width',
} satisfies Record<string, string>

/**
 * Left-out rules that a built-in rule replaces: lint-plugins.toml gives that
 * rule the severity the ESLint config gives the plugin rule, on the same files.
 * Without it, the built-in rule only has its default severity.
 */
export const REPLACED_PLUGIN_RULES = {
  'sonarjs/no-dead-store': 'no-useless-assignment',
} satisfies Partial<Record<keyof typeof LEFT_OUT_PLUGIN_RULES, string>>

/**
 * Rules in lint-plugins.toml that `bun lint` and ESLint treat differently on
 * some code, with the difference. test/plugin-cases/ has the code.
 */
export const KNOWN_PLUGIN_DIFFERENCES = {
  'command/command': 'in a TypeScript file, bun lint does not run a command above the first statement when more statements follow, because its syntax tree starts at the first token and not at the start of the file',
} satisfies Record<string, string>

/**
 * Rules in lint-plugins.toml that report some of the problems a built-in rule
 * reports, with what only the plugin rule does.
 */
export const PARTLY_DUPLICATE_PLUGIN_RULES = {
  'e18e/prefer-includes': { builtin: 'unicorn/prefer-includes', adds: 'the bitwise `~` forms' },
  'node/no-deprecated-api': { builtin: 'unicorn/no-new-buffer', adds: 'every other deprecated API' },
  'regexp/no-misleading-unicode-character': { builtin: 'no-misleading-character-class', adds: 'quantifiers after such a character, and a fix' },
  'regexp/no-useless-escape': { builtin: 'no-useless-escape', adds: 'patterns in RegExp calls' },
  'regexp/strict': { builtin: 'no-useless-escape', adds: 'unescaped brackets and incomplete escapes' },
  'sonarjs/no-identical-expressions': { builtin: 'no-self-compare', adds: 'operators other than comparisons' },
  'sonarjs/no-redundant-jump': { builtin: 'no-useless-return', adds: '`continue`' },
  'unused-imports/no-unused-imports': { builtin: '@typescript-eslint/no-unused-vars', adds: 'declaration files, and a fix that removes the import' },
} satisfies Record<string, { builtin: string, adds: string }>

export function isOn(entry: Linter.RuleEntry | undefined): boolean {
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

  const replacements = new Map(Object.entries(REPLACED_PLUGIN_RULES))
  const toBunRules = (rules: Partial<Linter.RulesRecord>): Linter.RulesRecord => Object.fromEntries(Object.entries(rules).flatMap(([id, entry]) => {
    const renamed = [bunIds.get(id) ?? id, entry!] as const
    const replacement = Object.hasOwn(leftOut, id) ? replacements.get(id) : undefined
    return replacement === undefined ? [renamed] : [renamed, [replacement, Array.isArray(entry) ? entry[0] : entry!] as const]
  }))

  return {
    configs: configs.map(item => item.rules === undefined ? item : { ...item, rules: toBunRules(item.rules) }),
    builtinRules: { ...builtinRules, rules: [...builtinRules.rules, ...Array.from(bunIds.values(), id => ({ id, aliases: [], on_by_default: false }))] },
    plugins: PLUGINS.flatMap(plugin => used.has(plugin) ? [plugin.spec ?? plugin.package] : []),
  }
}
