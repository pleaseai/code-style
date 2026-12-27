import type { Linter } from 'eslint'
import { readdirSync, readFileSync } from 'node:fs'
import process from 'node:process'
import { ESLint } from 'eslint'
import { parse } from 'smol-toml'
import { pleaseai } from '../../eslint-config/src/index'
import builtin from '../builtin-rules.json'
import { compareIds } from '../src/generate'
import { PLUGINS } from '../src/plugin-rules'
import { RULE_MAP } from '../src/rule-map'
import { CODE_PATHS } from '../src/sources'

/**
 * Counts which rules of `@pleaseai/eslint-config` still have no replacement in
 * `bun lint`, ast-grep, or `bun fmt`, for docs/research/eslint-replacement.md.
 * A rule counts when it is on for at least one of the sample paths below; the
 * paths do not have to exist. Pass `--list` to print the rule names.
 */
const DATA_PATHS = ['package.json', 'tsconfig.json', 'a.json', 'a.jsonc', 'a.json5', '.vscode/settings.json', 'a.yml', '.github/workflows/ci.yml', 'pnpm-workspace.yaml', 'a.toml', 'README.md']

interface LintToml {
  lint: { rules?: Linter.RulesRecord, overrides: { rules: Linter.RulesRecord }[] }
}

function isOn(entry: Linter.RuleEntry | undefined): boolean {
  const severity = Array.isArray(entry) ? entry[0] : entry
  return severity !== undefined && severity !== 'off' && severity !== 0
}

const nativeIds = new Set(builtin.rules.flatMap(rule => [rule.id, ...rule.aliases]))
const ruleMap: Partial<Record<string, string>> = RULE_MAP

function rulesIn(file: string): Set<string> {
  const toml: object = parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'))
  const { lint } = toml as LintToml
  return new Set([lint.rules ?? {}, ...lint.overrides.map(override => override.rules)]
    .flatMap(rules => Object.entries(rules))
    .flatMap(([id, entry]) => isOn(entry) ? [id] : []))
}

const configured = rulesIn('lint.toml')
const strict = rulesIn('strict.toml')
const withPlugins = rulesIn('lint-plugins.toml')
const astGrep = new Set(
  readdirSync(new URL('../../ast-grep-config/quality/typescript', import.meta.url))
    .flatMap(name => name.startsWith('ts-quality-') && name.endsWith('.yml') ? [`quality/${name.slice('ts-quality-'.length, -'.yml'.length)}`] : []),
)

function classify(id: string): string {
  if (configured.has(id)) {
    return 'bun lint, same rule'
  }
  // Bun runs a core rule and its @typescript-eslint version as one rule.
  if (configured.has(ruleMap[id] ?? '') || configured.has(`@typescript-eslint/${id}`)) {
    return 'bun lint, mapped rule'
  }
  if (astGrep.has(id)) {
    return 'ast-grep quality/'
  }
  if (id.startsWith('style/')) {
    return 'layout (bun fmt)'
  }
  if (strict.has(id)) {
    return 'bun lint, opt-in strict.toml'
  }
  if (nativeIds.has(id)) {
    return 'native in Bun, not in any settings file'
  }
  const slash = id.indexOf('/')
  const plugin = PLUGINS.find(({ eslintPrefix }) => eslintPrefix === id.slice(0, slash))
  return plugin !== undefined && withPlugins.has(`${plugin.prefix}${id.slice(slash)}`)
    ? 'bun lint, opt-in plugin rule'
    : 'no replacement'
}

function groupBy(ids: Iterable<string>, keyOf: (id: string) => string): Map<string, string[]> {
  const groups = new Map<string, string[]>()
  for (const id of ids) {
    const key = keyOf(id)
    groups.set(key, [...groups.get(key) ?? [], id])
  }
  return groups
}

async function rulesFor(eslint: ESLint, paths: string[]): Promise<Set<string>> {
  const on = new Set<string>()
  for (const path of paths) {
    const config = await eslint.calculateConfigForFile(path) as Linter.Config | undefined
    for (const [id, entry] of Object.entries(config?.rules ?? {})) {
      if (isOn(entry)) {
        on.add(id)
      }
    }
  }
  return on
}

function print(title: string, ids: string[]): void {
  console.log(`${String(ids.length).padStart(4)}  ${title}`)
  const byPlugin = groupBy(ids, id => id.includes('/') ? id.slice(0, id.indexOf('/')) : 'core')
  const counts = Array.from(byPlugin, ([plugin, rules]) => `${plugin} ${rules.length}`)
  console.log(`      ${counts.join(', ')}`)
  if (process.argv.includes('--list')) {
    console.log(`      ${[...ids].sort(compareIds).join(' ')}`)
  }
}

for (const [name, options] of Object.entries({ 'default': {}, 'quality + strict': { quality: true, strict: true } })) {
  const configs = await pleaseai({ canonicalPluginNames: true, typescript: true, vue: false, gitignore: false, isInEditor: false, ...options })
  const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: configs })
  const code = await rulesFor(eslint, CODE_PATHS)
  const data = [...await rulesFor(eslint, DATA_PATHS)].filter(id => !code.has(id))
  console.log(`\n${name}: ${code.size} rules on JS/TS files, ${data.length} more on data files`)
  for (const [title, ids] of groupBy(code, classify)) {
    print(title, ids)
  }
  print('data files, no replacement', data)
}
