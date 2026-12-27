/** Regenerates lint.toml, lint-fmt.toml, and lint-plugins.toml from @pleaseai/eslint-config and builtin-rules.json (`bun run generate`). */
import { writeFileSync } from 'node:fs'
import { withoutFormatterRules } from '../src/formatter-rules'
import { FMT_HEADER, generateLintToml, PLUGINS_HEADER } from '../src/generate'
import { withPluginRules } from '../src/plugin-rules'
import { RULE_MAP } from '../src/rule-map'
import { loadBuiltinRules, loadEslintConfigs } from '../src/sources'

const configs = await loadEslintConfigs()
const builtinRules = loadBuiltinRules()

// Generate all before writing any, so an error does not leave one of them stale.
const lint = generateLintToml(configs, builtinRules)
const lintFmt = generateLintToml(configs, withoutFormatterRules(builtinRules), undefined, FMT_HEADER)
const withPlugins = withPluginRules(configs, withoutFormatterRules(builtinRules), RULE_MAP)
const lintPlugins = generateLintToml(withPlugins.configs, withPlugins.builtinRules, undefined, PLUGINS_HEADER, withPlugins.plugins)

writeFileSync(new URL('../lint.toml', import.meta.url), lint)
writeFileSync(new URL('../lint-fmt.toml', import.meta.url), lintFmt)
writeFileSync(new URL('../lint-plugins.toml', import.meta.url), lintPlugins)
