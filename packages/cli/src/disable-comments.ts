import { join } from 'node:path'
import { blockIgnorePatterns, ignorePatternsOf, readNearestBunLintFile, usesPluginRules } from './bunfig.js'
import { extractComments, extractYamlComments, findJsonFiles } from './check/ast-grep.js'
import { isJsonObject, readFileOrNull } from './fs-utils.js'

/** A rule name in a disable comment that has no effect. */
export type IgnoredName = {
  /** Path relative to the project, `/`-separated. */
  file: string
  /** 1-based line of the name. */
  line: number
  name: string
} & (
  /** `bun lint` has the rule under the name `use`. */
  | { kind: 'renamed', use: string }
  /** No comment turns the rule off. */
  | { kind: 'useless' }
  /** ast-grep checks the rule, and reads the comment `use`. */
  | { kind: 'yaml', use: string }
)

/** The names one lint command ignores, by the name to use, as `rule-names.json` has them. */
interface NameLists {
  base: Record<string, string>
  plugins: Record<string, string>
}

interface RuleNames {
  code: Map<string, string>
  components: Map<string, string>
  json: Map<string, string | null>
  yaml: Map<string, string>
  aliases: Map<string, string>
}

const DISABLE_OR_ENABLE = /eslint-(?:disable|enable)/
const CODE_FILE = /\.[cm]?[jt]sx?$/
const COMPONENT_FILE = /\.(?:vue|svelte|astro)$/

function isNameMap(value: unknown): value is Record<string, string> {
  return isJsonObject(value) && Object.values(value).every(name => typeof name === 'string')
}

function isNameLists(value: unknown): value is NameLists {
  return isJsonObject(value) && 'base' in value && isNameMap(value.base) && 'plugins' in value && isNameMap(value.plugins)
}

function isDataNames(value: unknown): value is { json: Record<string, string | null>, yaml: Record<string, string> } {
  return isJsonObject(value) && 'json' in value && isJsonObject(value.json) && Object.values(value.json).every(name => name === null || typeof name === 'string')
    && 'yaml' in value && isNameMap(value.yaml)
}

/** Orders files as in a directory listing, in the same way for every locale. */
function byCodeUnit(a: string, b: string): number {
  return a < b ? -1 : 1
}

/** The names that the installed `@pleaseai/bun-lint-config` publishes; null when it has none, or none this CLI can read. */
function readRuleNames(cwd: string): RuleNames | null {
  let data: unknown
  try {
    data = JSON.parse(readNearestBunLintFile(cwd, 'rule-names.json') ?? 'null')
  }
  catch {
    return null
  }
  if (!isJsonObject(data) || !('code' in data) || !isNameLists(data.code) || !('components' in data) || !isNameLists(data.components) || !('data' in data) || !isDataNames(data.data) || !('aliases' in data) || !isNameMap(data.aliases)) {
    return null
  }
  const plugins = usesPluginRules(cwd)
  const toMap = (lists: NameLists): Map<string, string> => new Map([lists.base, ...plugins ? [lists.plugins] : []].flatMap(names => Object.entries(names)))
  return {
    code: toMap(data.code),
    components: toMap(data.components),
    json: new Map(Object.entries(data.data.json)),
    yaml: new Map(Object.entries(data.data.yaml)),
    aliases: new Map(Object.entries(data.aliases)),
  }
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

function lineAt(text: string, index: number, line = 1): number {
  return line + text.slice(0, index).split('\n').length - 1
}

/** A name next to its new name, or to an alias of that, is left out: that comment works. */
function namesInCode(cwd: string, ruleNames: RuleNames): IgnoredName[] {
  return extractComments(cwd, blockIgnorePatterns(cwd), DISABLE_OR_ENABLE).flatMap(({ file, line, text }) => {
    const isComponent = COMPONENT_FILE.test(file)
    if (!isComponent && !CODE_FILE.test(file)) {
      return []
    }
    const names = namesInComment(text, isComponent)
    const used = new Set(names.map(({ name }) => ruleNames.aliases.get(name) ?? name))
    return names.flatMap(({ name, index }) => {
      const use = ruleNames[isComponent ? 'components' : 'code'].get(name)
      return use === undefined || used.has(use)
        ? []
        : [{ file, line: lineAt(text, index, line), name, kind: 'renamed' as const, use }]
    })
  })
}

function dataIgnorePatterns(cwd: string): string[] {
  return ignorePatternsOf(readNearestBunLintFile(cwd, 'fmt.toml') ?? '')
}

// ast-grep cannot read the strings in single quotes that JSON5 has, so it could take text in them for a comment.
const JSON_STRING_OR_COMMENT = /"(?:[^"\\\n]|\\(?:\r\n|[\s\S]))*"|'(?:[^'\\\n]|\\(?:\r\n|[\s\S]))*'|\/\/.*|\/\*[\s\S]*?\*\//g

/** `bun lint` reports these names as unknown, also next to the new name. */
function namesInJson(cwd: string, ruleNames: RuleNames): IgnoredName[] {
  return findJsonFiles(cwd, dataIgnorePatterns(cwd), DISABLE_OR_ENABLE).flatMap((file) => {
    const content = readFileOrNull(join(cwd, file)) ?? ''
    return Array.from(content.matchAll(JSON_STRING_OR_COMMENT)).flatMap(({ 0: text, index: start }) =>
      namesInComment(text, false).flatMap(({ name, index }): IgnoredName[] => {
        const use = ruleNames.json.get(name)
        const found = { file, line: lineAt(content, start + index), name }
        if (use === undefined) {
          return []
        }
        return [use === null ? { ...found, kind: 'useless' } : { ...found, kind: 'renamed', use }]
      }))
  })
}

/** An `eslint-enable` comment is left out: ast-grep has no such comment, and without `eslint-disable` it does nothing. */
function namesInYaml(cwd: string, ruleNames: RuleNames): IgnoredName[] {
  return extractYamlComments(cwd, dataIgnorePatterns(cwd), /eslint-disable/).filter(({ text }) => /^#\s*eslint-disable/.test(text)).flatMap(({ file, line, text }) =>
    namesInComment(text.replace(/^#/, '//'), false).flatMap(({ name }) => {
      const id = ruleNames.yaml.get(name)
      return id === undefined ? [] : [{ file, line, name, kind: 'yaml' as const, use: `ast-grep-ignore: ${id}` }]
    }))
}

/**
 * The rule names in the disable comments of a fast mode project that have no effect, although the mode checks the rules
 * in another way, or that `bun lint` reports as unknown. Null when the installed `@pleaseai/bun-lint-config` does not
 * publish the names. Throws when ast-grep, which finds the comments, is missing or fails.
 */
export function ignoredNames(cwd: string): IgnoredName[] | null {
  const ruleNames = readRuleNames(cwd)
  if (ruleNames === null) {
    return null
  }
  return [...namesInCode(cwd, ruleNames), ...namesInJson(cwd, ruleNames), ...namesInYaml(cwd, ruleNames)]
    .sort((a, b) => a.file === b.file ? a.line - b.line : byCodeUnit(a.file, b.file))
}
