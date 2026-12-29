import type { Linter } from 'eslint'
import type { ComponentType } from './component-rules'
import { stringify } from 'smol-toml'
import { COMPONENT_TYPES, LEFT_OUT_COMPONENT_RULES } from './component-rules'
import { PLUGIN_PEERS, PLUGINS } from './plugin-rules'
import { OPTION_VALUE_MAP, RULE_MAP } from './rule-map'

export interface BuiltinRule {
  id: string
  aliases: string[]
  on_by_default: boolean
}

export interface BuiltinRules {
  revision: string
  rules: BuiltinRule[]
}

type Severity = 'off' | 'warn' | 'error'
type TomlValue = string | number | boolean | TomlValue[] | { [key: string]: TomlValue }
type RuleEntry = Severity | [Severity, ...TomlValue[]]

interface Override {
  files: string[]
  excludeFiles?: string[]
  rules: Map<string, RuleEntry>
}

const HEADER = `# Generated from @pleaseai/eslint-config by \`bun run generate\` in
# packages/bun-lint-config. Do not edit it by hand.
#
# These are the [lint] tables of a project's bunfig.toml: \`please-style init\`
# writes them there, or copy them in yourself.
`

export const FMT_HEADER = `# Generated from @pleaseai/eslint-config by \`bun run generate\` in
# packages/bun-lint-config. Do not edit it by hand.
#
# These are the [lint] tables of a project's bunfig.toml for projects that
# format with \`bun fmt\` and fmt.toml: lint.toml without the rules that
# contradict the formatter or only check its layout. Copy them in yourself.
`

export const PLUGINS_HEADER = `# Generated from @pleaseai/eslint-config by \`bun run generate\` in
# packages/bun-lint-config. Do not edit it by hand.
#
# These are the [lint] tables of a project's bunfig.toml for projects that
# format with \`bun fmt\` and fmt.toml and also run ESLint plugins:
# lint-fmt.toml with the plugins and their rules. Copy them in yourself in place
# of lint-fmt.toml, and install these packages:
${[...PLUGINS.map(plugin => plugin.package), ...PLUGIN_PEERS].map(name => `#   ${name}`).join('\n')}
`

export const STRICT_HEADER = `# Generated from @pleaseai/eslint-config by \`bun run generate\` in
# packages/bun-lint-config. Do not edit it by hand.
#
# These are the rules of the \`strict\` option. Copy them into a project's
# bunfig.toml after the managed block of \`please-style init\`, or after the
# [lint] tables, with or without the plugin rules.
`

/** The config of @pleaseai/eslint-config that holds the rules of its \`strict\` option. */
const STRICT_CONFIG = 'pleaseai/strict/rules'

const SEVERITIES: Severity[] = ['off', 'warn', 'error']

const LINTED_EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mts', '.cts']

export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/**
 * Converts an ESLint (minimatch) glob to Bun.Glob syntax. Bun.Glob has no
 * extglobs: `?(a|b)` becomes `{,a,b}`, and any other extglob throws so a
 * change upstream is noticed instead of silently matching nothing.
 */
export function toBunGlob(glob: string): string {
  let out = ''
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i]!
    if (char === '\\') {
      out += glob.slice(i, i + 2)
      i++
      continue
    }
    if ('?*+@!'.includes(char) && glob[i + 1] === '(') {
      const close = glob.indexOf(')', i + 2)
      const body = close === -1 ? '' : glob.slice(i + 2, close)
      if (char !== '?' || close === -1 || body.includes('(')) {
        throw new Error(`Cannot convert the glob "${glob}" to Bun.Glob: only ?(…) extglobs without nesting are supported`)
      }
      out += `{,${body.split('|').join(',')}}`
      i = close
      continue
    }
    out += char
  }
  return out
}

function classEnd(glob: string, start: number): number {
  return glob.indexOf(']', start + 2)
}

export function expandBraces(glob: string): string[] {
  let depth = 0
  let open = -1
  const commas: number[] = []
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i]
    if (char === '\\') {
      i++
    }
    else if (char === '[') {
      i = Math.max(i, classEnd(glob, i))
    }
    else if (char === '{') {
      if (depth++ === 0) {
        open = i
      }
    }
    else if (char === ',' && depth === 1) {
      commas.push(i)
    }
    else if (char === '}' && depth > 0 && --depth === 0) {
      const bounds = [open, ...commas, i]
      const before = glob.slice(0, open)
      const after = glob.slice(i + 1)
      return bounds.slice(1).flatMap((end, n) => expandBraces(`${before}${glob.slice(bounds[n]! + 1, end)}${after}`))
    }
  }
  return [glob]
}

function expandClasses(glob: string): string[] {
  const match = /\[([^\]!^\\-]+)\]/.exec(glob)
  if (match === null) {
    return [glob]
  }
  const before = glob.slice(0, match.index)
  const after = glob.slice(match.index + match[0].length)
  return [...match[1]!].flatMap(char => expandClasses(`${before}${char}${after}`))
}

/** A path inside a file, such as `foo.md/0.js`: a virtual file that one of ESLint's processors makes of a code block or script. */
const VIRTUAL_FILE = /\.(?:astro|mdx?|svelte|vue)\//

/**
 * Whether a (converted) glob can match a file `bun lint` reads: some
 * alternative outside a virtual file (`foo.md/…`) whose last segment ends in a
 * linted extension or in `*`.
 */
export function isLintedGlob(glob: string): boolean {
  return expandBraces(glob).flatMap(expandClasses).some((alternative) => {
    if (VIRTUAL_FILE.test(alternative)) {
      return false
    }
    const last = alternative.slice(alternative.lastIndexOf('/') + 1)
    return last.endsWith('*') || LINTED_EXTENSIONS.some(ext => last.endsWith(ext))
  })
}

function toGlobs(patterns: unknown[]): string[] {
  return patterns.map((pattern) => {
    if (typeof pattern !== 'string') {
      throw new TypeError(`Cannot convert the files pattern ${JSON.stringify(pattern)}: only string globs are supported`)
    }
    return toBunGlob(pattern)
  })
}

/** The Bun.Glob patterns of a `files` value, in which a nested list matches the files that all of its globs match. */
function fileGlobs(files: NonNullable<Linter.Config['files']>): string[] {
  return files.flatMap(entry => Array.isArray(entry) ? intersectGlobs(entry) : toGlobs([entry]))
}

function toToml(value: unknown, rule: string): TomlValue {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value
  }
  if (Array.isArray(value)) {
    return value.map(item => toToml(item, rule))
  }
  if (typeof value === 'object' && value !== null) {
    const proto = Object.getPrototypeOf(value)
    if (proto === Object.prototype || proto === null) {
      return Object.fromEntries(Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .map(([key, item]) => [key, toToml(item, rule)]))
    }
  }
  throw new TypeError(`The options of "${rule}" cannot be written as TOML: ${String(value)}`)
}

function toSeverity(severity: unknown, rule: string): Severity {
  if (typeof severity === 'number' && SEVERITIES[severity] !== undefined) {
    return SEVERITIES[severity]
  }
  if (SEVERITIES.includes(severity as Severity)) {
    return severity as Severity
  }
  throw new TypeError(`"${rule}" has an invalid severity: ${String(severity)}`)
}

function toEntry(entry: unknown, rule: string): RuleEntry {
  if (!Array.isArray(entry)) {
    return toSeverity(entry, rule)
  }
  const [severity, ...options] = entry
  return options.length === 0
    ? toSeverity(severity, rule)
    : [toSeverity(severity, rule), ...options.map(option => toToml(option, rule))]
}

/** Rewrites the string options that the native rule spells differently (`OPTION_VALUE_MAP`). */
function toNativeOptions(entry: RuleEntry, rule: string): RuleEntry {
  const values = OPTION_VALUE_MAP.get(rule)
  if (values === undefined || typeof entry === 'string') {
    return entry
  }
  const [severity, ...options] = entry
  return [severity, ...options.map(option => typeof option === 'string' ? values.get(option) ?? option : option)]
}

const severityOf = (entry: RuleEntry): Severity => typeof entry === 'string' ? entry : entry[0]

/** ESLint keeps the options of the previous entry when a later one sets only the severity. */
function withOptions(entry: RuleEntry, previous: RuleEntry | undefined): RuleEntry {
  return typeof entry === 'string' && Array.isArray(previous) ? [entry, ...previous.slice(1)] : entry
}

function isGlobalIgnores(item: Linter.Config): boolean {
  return item.ignores !== undefined && item.ignores !== null && Object.keys(item).every(key => key === 'ignores' || key === 'name')
}

function sortedRules(rules: Map<string, RuleEntry>): Record<string, RuleEntry> {
  return Object.fromEntries([...rules].sort(([a], [b]) => compareIds(a, b)))
}

interface RuleIndex {
  onByDefault: Map<string, boolean>
  targetOf: Map<string, string>
  sourceOf: Map<string, string>
  sharedOwned: Set<string>
}

function indexRules(builtinRules: BuiltinRules, ruleMap: Record<string, string>): RuleIndex {
  const onByDefault = new Map<string, boolean>()
  for (const rule of builtinRules.rules) {
    for (const id of [rule.id, ...rule.aliases]) {
      onByDefault.set(id, rule.on_by_default)
    }
  }

  const targetOf = new Map<string, string>()
  const sourceOf = new Map<string, string>()
  const sharedOwned = new Set<string>()
  for (const [source, target] of Object.entries(ruleMap)) {
    if (!onByDefault.has(target) || onByDefault.has(source)) {
      continue
    }
    if (sourceOf.has(target)) {
      throw new Error(`Both "${sourceOf.get(target)}" and "${source}" map to "${target}"`)
    }
    targetOf.set(source, target)
    sourceOf.set(target, source)
    // `bun lint` runs a core rule and its `@typescript-eslint` version as one
    // rule, so the core rule's entries would shadow the mapped one.
    const core = target.replace(/^@typescript-eslint\//, '')
    if (core !== target && onByDefault.has(core)) {
      sharedOwned.add(core)
    }
  }
  return { onByDefault, targetOf, sourceOf, sharedOwned }
}

function collectRules(item: Linter.Config, index: RuleIndex): Map<string, RuleEntry> {
  const { onByDefault, targetOf, sourceOf, sharedOwned } = index
  const rules = new Map<string, RuleEntry>()
  for (const [name, value] of Object.entries(item.rules ?? {})) {
    const rule = targetOf.get(name) ?? name
    if (value === undefined || !onByDefault.has(rule) || sharedOwned.has(name)) {
      continue
    }
    const entry = toNativeOptions(toEntry(value, name), rule)
    if (sourceOf.has(name)) {
      if (severityOf(entry) !== 'off') {
        throw new Error(`"${name}" is on, but "${sourceOf.get(name)}" is mapped onto it and owns it`)
      }
      continue
    }
    rules.set(rule, entry)
  }
  return rules
}

/** The suffixes of `**\/*<suffix>` globs; throws on a glob that is not made of them. */
function suffixesOf(glob: string): string[] {
  return expandBraces(toBunGlob(glob)).flatMap(expandClasses).map((alternative) => {
    const suffix = /^\*\*\/\*([^*?[\]{}\\/]*)$/.exec(alternative)?.[1]
    if (suffix === undefined) {
      throw new Error(`Cannot intersect the files glob "${glob}": only **/*<suffix> globs are supported`)
    }
    return suffix
  })
}

/**
 * The globs for a `files` entry that is a list, which matches the files that
 * match all of its globs: none when no file can.
 */
function intersectGlobs(patterns: string[]): string[] {
  const suffixes = patterns.map(suffixesOf).reduce((common, next) => common.flatMap(a => next.flatMap((b) => {
    if (a.endsWith(b)) {
      return [a]
    }
    return b.endsWith(a) ? [b] : []
  })), [''])
  return [...new Set(suffixes)].map(suffix => `**/*${suffix}`)
}

/** The files an item's rules apply to: `undefined` for every file, an empty list when no linted file matches. */
function scopeOf(item: Linter.Config, excludeFiles: string[]): string[] | undefined {
  if (item.files !== undefined && item.files !== null) {
    return fileGlobs(item.files).filter(isLintedGlob)
  }
  if (!excludeFiles.some(isLintedGlob)) {
    return undefined
  }
  // Such ignores leave out every file and put some back: `['**/*', '!**/*.md']`.
  const onlyPutsBackOthers = excludeFiles.includes('**/*') && !excludeFiles.some(glob => glob.startsWith('!') && isLintedGlob(glob))
  return onlyPutsBackOthers ? [] : ['**/*']
}

/**
 * [lint.rules] comes before every override, so an override's options for its
 * files survive a global entry only when it sets just the severity.
 */
function applyGlobalRules(base: Map<string, RuleEntry>, overrides: Override[], rules: Map<string, RuleEntry>): Override[] {
  for (const [rule, entry] of rules) {
    base.set(rule, withOptions(entry, base.get(rule)))
    for (const override of overrides) {
      const previous = override.rules.get(rule)
      if (typeof entry === 'string' && Array.isArray(previous)) {
        override.rules.set(rule, withOptions(entry, previous))
      }
      else {
        override.rules.delete(rule)
      }
    }
  }
  return overrides.filter(override => override.rules.size > 0)
}

function pruneRules(rules: Map<string, RuleEntry>, later: Override[], onByDefault: Map<string, boolean>, turnedOn: Set<string>): void {
  for (const [rule, entry] of rules) {
    if (severityOf(entry) !== 'off') {
      turnedOn.add(rule)
    }
    else if (Array.isArray(entry) && later.some(override => typeof override.rules.get(rule) === 'string')) {
      continue
    }
    else if (onByDefault.get(rule) || turnedOn.has(rule)) {
      rules.set(rule, 'off')
    }
    else {
      rules.delete(rule)
    }
  }
}

const TS_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts'])

/** The linted extensions a file matched by `globs` can have. */
function extensionsOf(globs: string[]): Set<string> {
  const extensions = new Set<string>()
  for (const alternative of globs.flatMap(expandBraces).flatMap(expandClasses)) {
    if (VIRTUAL_FILE.test(alternative)) {
      continue
    }
    const last = alternative.slice(alternative.lastIndexOf('/') + 1)
    const extension = last.slice(Math.max(0, last.lastIndexOf('.')))
    if (/[*?]/.test(extension)) {
      LINTED_EXTENSIONS.forEach(ext => extensions.add(ext))
    }
    else if (LINTED_EXTENSIONS.includes(extension)) {
      extensions.add(extension)
    }
  }
  return extensions
}

/** The linted extensions `globs` match every file of: those of its `**\/*` and `**\/*.<ext>` globs. */
function extensionsMatchedEverywhere(globs: string[]): Set<string> {
  const matched = new Set<string>()
  for (const alternative of globs.flatMap(expandBraces).flatMap(expandClasses)) {
    if (alternative === '**/*') {
      LINTED_EXTENSIONS.forEach(ext => matched.add(ext))
    }
    else if (alternative.startsWith('**/*.') && LINTED_EXTENSIONS.includes(alternative.slice('**/*'.length))) {
      matched.add(alternative.slice('**/*'.length))
    }
  }
  return matched
}

/** The extensions an override matches every file of: none when it has excludeFiles. */
function coveredExtensions(override: Override): Set<string> {
  return override.excludeFiles === undefined ? extensionsMatchedEverywhere(override.files) : new Set()
}

/**
 * `bun lint` runs a core rule and its `@typescript-eslint` version as one
 * rule, but ESLint runs two: an override that sets one of them gets the
 * other's latest entry while that one is on. With both in one override, Bun
 * reads the `@typescript-eslint` entry for TypeScript files and the core one
 * for the rest, so the copied entry only has to hold for the override's files
 * of that language, leaving out the extensions its excludeFiles drop, and is
 * not copied when there are none. Throws when the latest earlier entry does
 * not match all of them and some earlier entry is on, since the right value
 * then differs from file to file.
 */
function completePairs(overrides: Override[], base: Map<string, RuleEntry>, index: RuleIndex, builtinRules: BuiltinRules): void {
  const pairs = builtinRules.rules
    .filter(rule => rule.id.startsWith('@typescript-eslint/') && index.onByDefault.has(rule.id.slice('@typescript-eslint/'.length)))
    .map(rule => [rule.id.slice('@typescript-eslint/'.length), rule.id])
  overrides.forEach((override, i) => {
    const earlier = [
      ...overrides.slice(0, i).reverse().map(earlierOverride => ({ ...earlierOverride, covered: coveredExtensions(earlierOverride) })),
      { files: ['**/*'], rules: base, covered: new Set(LINTED_EXTENSIONS) },
    ]
    const excluded = extensionsMatchedEverywhere(override.excludeFiles ?? [])
    const extensions = [...extensionsOf(override.files)].filter(ext => !excluded.has(ext))
    for (const pair of pairs) {
      const missing = pair.filter(rule => !override.rules.has(rule))
      if (missing.length !== 1) {
        continue
      }
      const rule = missing[0]!
      const isTypeScript = rule.startsWith('@typescript-eslint/')
      const relevant = extensions.filter(ext => TS_EXTENSIONS.has(ext) === isTypeScript)
      const sources = earlier.filter(({ rules }) => rules.has(rule))
      if (relevant.length === 0 || sources.length === 0) {
        continue
      }
      const latest = sources[0]!
      const uncovered = relevant.filter(ext => !latest.covered.has(ext))
      if (uncovered.length > 0 && sources.some(({ rules }) => severityOf(rules.get(rule)!) !== 'off')) {
        throw new Error(`Cannot complete "${rule}" for the override on ${override.files.join(', ')}: its latest earlier entry, on ${latest.files.join(', ')}, does not match all of its ${uncovered.join(', ')} files`)
      }
      const previous = latest.rules.get(rule)!
      if (severityOf(previous) !== 'off') {
        override.rules.set(rule, previous)
      }
    }
  })
}

function matches(globs: string[], path: string): boolean {
  return globs.some(glob => new Bun.Glob(glob).match(path))
}

/** The rules `configs` set for the file at `path`, as ESLint combines them. */
function rulesForFile(configs: Linter.Config[], path: string, index: RuleIndex): Map<string, RuleEntry> {
  const rules = new Map<string, RuleEntry>()
  for (const item of configs) {
    const applies = item.files === undefined || matches(fileGlobs(item.files), path)
    if (item.rules === undefined || !applies || matches(toGlobs(item.ignores ?? []), path)) {
      continue
    }
    for (const [rule, entry] of collectRules(item, index)) {
      rules.set(rule, withOptions(entry, rules.get(rule)))
    }
  }
  return rules
}

/** Moves the entry of every core rule to its `@typescript-eslint` version, unless that one is on. */
function mergePairs(rules: Map<string, RuleEntry>, index: RuleIndex): void {
  for (const id of index.onByDefault.keys()) {
    const core = id.replace(/^@typescript-eslint\//, '')
    const entry = rules.get(core)
    if (core === id || entry === undefined || !index.onByDefault.has(core)) {
      continue
    }
    rules.delete(core)
    if (severityOf(rules.get(id) ?? 'off') === 'off') {
      rules.set(id, entry)
    }
  }
}

/**
 * The entries of `wanted` that `base` does not have. The lint command for
 * component scripts turns the default rules off, so a rule that is on is
 * written even when `bun lint` turns it on by itself.
 */
function changedRules(wanted: Map<string, RuleEntry>, base: Map<string, RuleEntry>, index: RuleIndex): Map<string, RuleEntry> {
  const rules = new Map<string, RuleEntry>()
  for (const [rule, entry] of wanted) {
    const previous = base.get(rule)
    if (severityOf(entry) === 'off') {
      const wasOn = previous === undefined ? index.onByDefault.get(rule) === true : severityOf(previous) !== 'off'
      if (wasOn) {
        rules.set(rule, 'off')
      }
      continue
    }
    if (Bun.deepEquals(entry, previous)) {
      continue
    }
    const wouldKeepOptions = !Array.isArray(entry) && Array.isArray(previous)
    if (wouldKeepOptions) {
      throw new Error(`"${rule}" has no options for component scripts, but would keep those of [lint.rules]`)
    }
    rules.set(rule, entry)
  }
  return rules
}

/**
 * The override for the scripts of one component type: how the rules `configs`
 * set for such a file differ from `base`. `bun lint` reads these scripts as
 * TypeScript, also without `lang="ts"`, so of a core rule and its
 * `@typescript-eslint` version, only the entry of the latter counts.
 */
function componentOverride(type: ComponentType, configs: Linter.Config[], base: Map<string, RuleEntry>, overrides: Override[], index: RuleIndex): Override {
  // The files do not have to exist.
  const path = `src/Component.${type}`
  if (overrides.some(({ files }) => matches(files, path))) {
    throw new Error(`An override for JS and TS files also matches ${path}`)
  }
  const wanted = rulesForFile(configs, path, index)
  const before = new Map(base)
  mergePairs(wanted, index)
  mergePairs(before, index)
  Object.keys(LEFT_OUT_COMPONENT_RULES[type]).forEach(rule => wanted.set(rule, 'off'))
  return { files: [`**/*.${type}`], rules: changedRules(wanted, before, index) }
}

/** ignorePatterns are .gitignore lines, which have no braces. */
function addIgnorePatterns(ignorePatterns: Set<string>, globs: string[]): void {
  for (const glob of globs) {
    expandBraces(glob).forEach(pattern => ignorePatterns.add(pattern))
  }
}

export type PluginSpec = string | { name: string, specifier: string }

interface LintTables {
  ignorePatterns?: string[]
  plugins?: PluginSpec[]
  rules: Record<string, RuleEntry>
  overrides: Array<Omit<Override, 'rules'> & { rules: Record<string, RuleEntry> }>
}

/**
 * Maps resolved ESLint flat configs to the `[lint]` tables of a bunfig.toml,
 * keeping only the rules in `builtinRules` and the files `bun lint` reads.
 * Flat-config order is kept: global rules go to `[lint.rules]` (and win over
 * earlier file-scoped settings), file-scoped ones to `[[lint.overrides]]`.
 * A rule in `ruleMap` whose native target is in `builtinRules` is written as
 * that target and owns it: eslint-config's own entries for the target are
 * dropped, and any of them that is not `off` throws.
 * `plugins` are the ESLint plugins `bun lint` loads, whose rules
 * `builtinRules` then also has to hold.
 * `componentConfigs` are the same configs with the component types on. They add
 * one override for the scripts of each type and change nothing else.
 */
export function generateLintToml(configs: Linter.Config[], builtinRules: BuiltinRules, ruleMap: Record<string, string> = RULE_MAP, header: string = HEADER, plugins: PluginSpec[] = [], componentConfigs?: Linter.Config[]): string {
  const index = indexRules(builtinRules, ruleMap)
  const ignorePatterns = new Set<string>()
  const base = new Map<string, RuleEntry>()
  let overrides: Override[] = []

  for (const item of configs) {
    if (isGlobalIgnores(item)) {
      addIgnorePatterns(ignorePatterns, toGlobs(item.ignores!))
      continue
    }
    const rules = collectRules(item, index)
    if (rules.size === 0) {
      continue
    }

    const excludeFiles = toGlobs(item.ignores ?? [])
    const files = scopeOf(item, excludeFiles)
    if (files?.length === 0) {
      continue
    }
    if (files === undefined) {
      overrides = applyGlobalRules(base, overrides, rules)
      continue
    }
    // Severity-only entries stay that way: `bun lint` resolves their options
    // per file from the earlier matching entries, as ESLint does.
    overrides.push(excludeFiles.length > 0 ? { files, excludeFiles, rules } : { files, rules })
  }

  const turnedOn = new Set<string>()
  pruneRules(base, overrides, index.onByDefault, turnedOn)
  overrides.forEach((override, i) => pruneRules(override.rules, overrides.slice(i + 1), index.onByDefault, turnedOn))
  completePairs(overrides, base, index, builtinRules)
  if (componentConfigs !== undefined) {
    overrides.push(...COMPONENT_TYPES.map(type => componentOverride(type, componentConfigs, base, overrides, index)))
  }

  const lint: Partial<LintTables> = {}
  if (ignorePatterns.size > 0) {
    lint.ignorePatterns = [...ignorePatterns]
  }
  if (plugins.length > 0) {
    lint.plugins = plugins
  }
  lint.rules = sortedRules(base)
  lint.overrides = overrides
    .filter(override => override.rules.size > 0)
    .map(({ rules, ...override }) => ({ ...override, rules: sortedRules(rules) }))
  return `${header}\n${stringify({ lint })}`
}

/**
 * Maps the `strict` config among `configs` to a `[[lint.overrides]]` table to
 * add after other `[lint]` tables: its options then win over theirs. Throws
 * when `bun lint` cannot run one of its rules.
 */
export function generateStrictToml(configs: Linter.Config[], builtinRules: BuiltinRules): string {
  const item = configs.find(config => config.name === STRICT_CONFIG)
  if (item === undefined) {
    throw new Error(`The ESLint config has no "${STRICT_CONFIG}" config`)
  }
  const rules = collectRules(item, indexRules(builtinRules, RULE_MAP))
  const missing = Object.keys(item.rules ?? {}).filter(id => !rules.has(id))
  if (missing.length > 0) {
    throw new Error(`Bun has no built-in version of the strict rules ${missing.join(', ')}`)
  }
  const excludeFiles = toGlobs(item.ignores ?? [])
  const override = { files: scopeOf(item, excludeFiles) ?? ['**/*'], excludeFiles, rules: sortedRules(rules) }
  // `bun fmt` puts no spaces inside an array, and the file has to pass its check.
  const toml = stringify({ lint: { overrides: [override] } }).replace(/= \[ (.*) \]$/gm, '= [$1]')
  return `${STRICT_HEADER}\n${toml}`
}
