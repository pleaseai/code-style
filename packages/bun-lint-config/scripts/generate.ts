/** Regenerates lint.toml and lint-fmt.toml from @pleaseai/eslint-config and builtin-rules.json (`bun run generate`). */
import { writeFileSync } from 'node:fs'
import { withoutFormatterRules } from '../src/formatter-rules'
import { FMT_HEADER, generateLintToml } from '../src/generate'
import { loadBuiltinRules, loadEslintConfigs } from '../src/sources'

const configs = await loadEslintConfigs()
const builtinRules = loadBuiltinRules()

writeFileSync(new URL('../lint.toml', import.meta.url), generateLintToml(configs, builtinRules))
writeFileSync(new URL('../lint-fmt.toml', import.meta.url), generateLintToml(configs, withoutFormatterRules(builtinRules), undefined, FMT_HEADER))
