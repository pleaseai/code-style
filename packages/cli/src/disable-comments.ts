import { blockIgnorePatterns, readNearestBunLintFile, usesPluginRules } from './bunfig.js'
import { extractComments } from './check/ast-grep.js'
import { isJsonObject } from './fs-utils.js'

/** A rule name in a disable comment that `bun lint` ignores. */
export interface IgnoredName {
  /** Path relative to the project, `/`-separated. */
  file: string
  /** 1-based line of the name. */
  line: number
  name: string
  /** What `bun lint` calls the rule. */
  bunName: string
}

/** The names one lint command ignores, by the name to use, as `rule-names.json` has them. */
interface NameLists {
  base: Record<string, string>
  plugins: Record<string, string>
}

const CODE_FILE = /\.[cm]?[jt]sx?$/
const COMPONENT_FILE = /\.(?:vue|svelte|astro)$/

function isNameMap(value: unknown): value is Record<string, string> {
  return isJsonObject(value) && Object.values(value).every(name => typeof name === 'string')
}

function isNameLists(value: unknown): value is NameLists {
  return isJsonObject(value) && 'base' in value && isNameMap(value.base) && 'plugins' in value && isNameMap(value.plugins)
}

/** Orders files as in a directory listing, in the same way for every locale. */
function byCodeUnit(a: string, b: string): number {
  return a < b ? -1 : 1
}

/** The names that the installed `@pleaseai/bun-lint-config` publishes; null when it has none, or none this CLI can read. */
function readRuleNames(cwd: string): Record<'code' | 'components' | 'aliases', Map<string, string>> | null {
  let data: unknown
  try {
    data = JSON.parse(readNearestBunLintFile(cwd, 'rule-names.json') ?? 'null')
  }
  catch {
    return null
  }
  if (!isJsonObject(data) || !('code' in data) || !isNameLists(data.code) || !('components' in data) || !isNameLists(data.components) || !('aliases' in data) || !isNameMap(data.aliases)) {
    return null
  }
  const plugins = usesPluginRules(cwd)
  const toMap = (lists: NameLists): Map<string, string> => new Map([lists.base, ...plugins ? [lists.plugins] : []].flatMap(names => Object.entries(names)))
  return { code: toMap(data.code), components: toMap(data.components), aliases: new Map(Object.entries(data.aliases)) }
}

interface NamePosition {
  name: string
  /** Index in the text of the comment. */
  index: number
}

/**
 * The rule names in a comment, as `bun lint` reads them. Its command for component files reads some comments in another
 * way: it also separates names at spaces, starts the reason at any `--`, and takes quotes as a part of the name.
 */
export function namesInComment(text: string, isComponent: boolean): NamePosition[] {
  const directive = /^\/[/*]\s*eslint-(disable(?:-next-line|-line)?|enable)(?=\s)/.exec(text)
  // In JS and TS files, a block comment over several lines cannot turn a rule off for its own line.
  if (directive === null || (directive[1] === 'disable-line' && !isComponent && text.includes('\n'))) {
    return []
  }
  const start = directive[0].length
  const rest = text.slice(start, text.startsWith('/*') ? -2 : undefined)
  const reason = rest.search(isComponent ? /--/ : /\s-{2,}(?=\s)/)
  const list = reason === -1 ? rest : rest.slice(0, reason)
  return Array.from(list.matchAll(isComponent ? /[^\s,]+/g : /[^,]+/g), ({ 0: part, index }) => {
    const name = part.trim()
    return { name: isComponent ? name : name.replace(/^(["'])(.*)\1$/, '$2'), index: start + index + part.indexOf(name) }
  })
}

/**
 * The rule names in the disable comments of a fast mode project that `bun lint` ignores, although it runs the rules under
 * other names. Null when the installed `@pleaseai/bun-lint-config` does not publish the names. A name next to its new
 * name, or to an alias of that, is left out: that comment works. Throws when ast-grep, which finds the comments, is
 * missing or fails.
 */
export function ignoredNames(cwd: string): IgnoredName[] | null {
  const ruleNames = readRuleNames(cwd)
  if (ruleNames === null) {
    return null
  }
  return extractComments(cwd, blockIgnorePatterns(cwd), /eslint-(?:disable|enable)/).flatMap(({ file, line, text }) => {
    const isComponent = COMPONENT_FILE.test(file)
    if (!isComponent && !CODE_FILE.test(file)) {
      return []
    }
    const names = namesInComment(text, isComponent)
    const used = new Set(names.map(({ name }) => ruleNames.aliases.get(name) ?? name))
    return names.flatMap(({ name, index }) => {
      const bunName = ruleNames[isComponent ? 'components' : 'code'].get(name)
      return bunName === undefined || used.has(bunName)
        ? []
        : [{ file, line: line + text.slice(0, index).split('\n').length - 1, name, bunName }]
    })
  }).sort((a, b) => a.file === b.file ? a.line - b.line : byCodeUnit(a.file, b.file))
}
