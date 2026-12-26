/** Regenerates lint.toml and lint-fmt.toml from @pleaseai/eslint-config and builtin-rules.json (`bun run generate`). */
import { writeFileSync } from 'node:fs'
import { withoutFormatterRules } from '../src/formatter-rules'
import { FMT_HEADER, generateLintToml } from '../src/generate'
import { loadBuiltinRules, loadEslintConfigs } from '../src/sources'

const configs = await loadEslintConfigs()
const builtinRules = loadBuiltinRules()

// Generate both before writing either, so an error does not leave one of them stale.
const lint = generateLintToml(configs, builtinRules)
const lintFmt = generateLintToml(configs, withoutFormatterRules(builtinRules), undefined, FMT_HEADER)

writeFileSync(new URL('../lint.toml', import.meta.url), lint)
writeFileSync(new URL('../lint-fmt.toml', import.meta.url), lintFmt)
