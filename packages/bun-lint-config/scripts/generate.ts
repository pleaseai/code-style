/** Regenerates lint.toml, lint-fmt.toml, lint-plugins.toml, strict.toml, and rule-names.json from @pleaseai/eslint-config and builtin-rules.json (`bun run generate`). */
import { writeFileSync } from 'node:fs'
import { withoutFormatterRules } from '../src/formatter-rules'
import { FMT_HEADER, generateLintToml, generateStrictToml, PLUGINS_HEADER } from '../src/generate'
import { withPluginRules } from '../src/plugin-rules'
import { RULE_MAP } from '../src/rule-map'
import { generateRuleNames } from '../src/rule-names'
import { loadBuiltinRules, loadEslintConfigs } from '../src/sources'

const configs = await loadEslintConfigs()
const componentConfigs = await loadEslintConfigs({ components: true })
const builtinRules = loadBuiltinRules()

// Generate all before writing any, so an error does not leave one of them stale.
const lint = generateLintToml(configs, builtinRules)
const lintFmt = generateLintToml(configs, withoutFormatterRules(builtinRules), undefined, FMT_HEADER, undefined, componentConfigs)
const withPlugins = withPluginRules(configs, withoutFormatterRules(builtinRules), RULE_MAP)
const lintPlugins = generateLintToml(withPlugins.configs, withPlugins.builtinRules, undefined, PLUGINS_HEADER, withPlugins.plugins, withPluginRules(componentConfigs, withoutFormatterRules(builtinRules), RULE_MAP).configs)
const strict = generateStrictToml(await loadEslintConfigs({ strict: true }), builtinRules)
const names = generateRuleNames([...configs, ...componentConfigs], builtinRules)

writeFileSync(new URL('../lint.toml', import.meta.url), lint)
writeFileSync(new URL('../lint-fmt.toml', import.meta.url), lintFmt)
writeFileSync(new URL('../lint-plugins.toml', import.meta.url), lintPlugins)
writeFileSync(new URL('../strict.toml', import.meta.url), strict)
writeFileSync(new URL('../rule-names.json', import.meta.url), names)
