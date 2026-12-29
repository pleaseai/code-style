import type { Markers } from './fs-utils.js'
import { existsSync } from 'node:fs'
import { resolve as joinPath } from 'node:path'
import { readFileOrNull, selfAndAncestors, splitMarkerBlock } from './fs-utils.js'

export const BUN_LINT_PACKAGE = 'node_modules/@pleaseai/bun-lint-config'

export const BUNFIG_MARKERS: Markers = {
  begin: '# >>> @pleaseai/bun-lint-config',
  end: '# <<< @pleaseai/bun-lint-config',
}

export const BUNFIG_NOTE = `# Managed by @pleaseai/code-style: do not edit inside this block, run
# \`please-style init\` to refresh it. Keep it at the end of the file, since
# keys after it would belong to its last table.`

const FAST_MODE_COMMENT = '# Mode: fast lint (bun lint, ast-grep scan, and bun fmt)'

const PLUGIN_RULES_COMMENT = '# Plugin rules: on (bun lint also runs ESLint plugins)'

/** The comment at the top of the block of the fast mode, whose first lines record what `init` was asked for. */
export function fastModeNote(plugins: boolean): string {
  const recorded = plugins ? [FAST_MODE_COMMENT, PLUGIN_RULES_COMMENT] : [FAST_MODE_COMMENT]
  return `${recorded.join('\n')}
# Managed by @pleaseai/code-style: do not edit inside this block, run
# \`please-style init --fast\` to refresh it. To change a rule, add a
# [[lint.overrides]] table after the block.`
}

/** Splits `bunfig.toml` around the managed block; without a block, everything is `before`. */
function splitBunfig(text: string): { before: string, block: string, after: string } {
  return splitMarkerBlock(text, BUNFIG_MARKERS) ?? { before: text, block: '', after: '' }
}

/** The `bunfig.toml` text without the managed block. */
export function outsideBunfigBlock(text: string): string {
  const { before, after } = splitBunfig(text)
  return before + after
}

/** Whether the TOML sets anything under the top-level `name` table, as a table header or as a dotted key. */
export function definesTable(toml: string, name: 'lint' | 'fmt'): boolean {
  const key = `(?:${name}|"${name}"|'${name}')`
  const header = new RegExp(String.raw`^\[\[?\s*${key}\s*[.\]]`)
  const topLevelKey = new RegExp(String.raw`^${key}\s*[.=]`)
  let inTable = false
  for (const line of toml.split(/\r?\n/).map(l => l.trim())) {
    if (header.test(line)) {
      return true
    }
    if (line.startsWith('[')) {
      inTable = true
    }
    else if (!inTable && topLevelKey.test(line)) {
      return true
    }
  }
  return false
}

/**
 * `definesTable`, but `[[name.overrides]]` tables and their nested tables do not count: they extend the shared settings
 * instead of replacing them.
 */
function definesBeyondOverrides(toml: string, name: 'lint' | 'fmt'): boolean {
  const header = new RegExp(String.raw`^\s*\[\[?\s*["']?${name}["']?\s*\.\s*["']?overrides["']?\s*[.\]]`)
  return definesTable(toml.split(/\r?\n/).filter(line => !header.test(line)).join('\n'), name)
}

/**
 * Whether `bunfig.toml` has lint settings that the fast mode block would clash with. `[[lint.overrides]]` tables after
 * the block extend it, so they are allowed.
 */
export function hasOwnLintSettings(text: string): boolean {
  const { before, after } = splitBunfig(text)
  return definesTable(before, 'lint') || definesBeyondOverrides(after, 'lint')
}

/** Whether the project formats with its own `[fmt]` settings in place of the ones in the managed block. */
export function hasOwnFormatSettings(text: string): boolean {
  return definesBeyondOverrides(outsideBunfigBlock(text), 'fmt')
}

/**
 * The `bunfig.toml` above `cwd` that Bun takes `[fmt]` from: the nearest one that sets anything under `fmt`, also in a
 * managed block or as `[[fmt.overrides]]` only. Any `fmt` key in the project's own file replaces it as a whole.
 */
export function inheritedFormatSettings(cwd: string): { dir: string, text: string } | undefined {
  if (definesTable(outsideBunfigBlock(readBunfig(cwd) ?? ''), 'fmt')) {
    return undefined
  }
  for (const dir of selfAndAncestors(cwd).slice(1)) {
    const text = readBunfig(dir)
    if (text !== null && definesTable(text, 'fmt')) {
      return { dir, text }
    }
  }
  return undefined
}

/** Whether `bun fmt` finds `[fmt]` settings for the project: its own, the ones in the managed block, or inherited ones. */
export function hasFormatSettings(cwd: string): boolean {
  return definesBeyondOverrides(readBunfig(cwd) ?? '', 'fmt') || inheritedFormatSettings(cwd) !== undefined
}

/** `text` without the `[fmt]` tables of the managed block, which are the last tables in it. */
export function withoutBlockFormatSettings(text: string): string {
  const { before, block, after } = splitBunfig(text)
  const tables = new RegExp(String.raw`^\[fmt[.\]][\s\S]*(?=${BUNFIG_MARKERS.end})`, 'm')
  return `${before}${block.replace(tables, '')}${after}`
}

export function readBunfig(cwd: string): string | null {
  return readFileOrNull(joinPath(cwd, 'bunfig.toml'))
}

/** Whether `bunfig.toml` holds the block `init` writes. */
export function hasBunLintBlock(cwd: string): boolean {
  return readBunfig(cwd)?.includes(BUNFIG_MARKERS.begin) === true
}

/** Whether `init --fast` set this project up. */
export function usesFastMode(cwd: string): boolean {
  return splitBunfig(readBunfig(cwd) ?? '').block.includes(FAST_MODE_COMMENT)
}

/** Whether the fast mode of this project runs the plugin rules. */
export function usesPluginRules(cwd: string): boolean {
  return splitBunfig(readBunfig(cwd) ?? '').block.includes(PLUGIN_RULES_COMMENT)
}

/** The `ignorePatterns` of `[lint]` in the managed block, where that table comes first. */
export function blockIgnorePatterns(cwd: string): string[] {
  return ignorePatternsOf(splitBunfig(readBunfig(cwd) ?? '').block)
}

export function ignorePatternsOf(toml: string): string[] {
  const list = /^ignorePatterns\s*=\s*\[(.*?)\]\s*$/ms.exec(toml)?.[1] ?? ''
  return Array.from(list.matchAll(/"(?:[^"\\]|\\.)*"/g), ([pattern]) => JSON.parse(pattern) as string)
}

/**
 * Reads a file of the `@pleaseai/bun-lint-config` that the project uses, the nearest one up the directory tree. Unlike
 * `readBunLintFile`, it does not go on to another copy, maybe of another version, when that one has no such file.
 */
export function readNearestBunLintFile(cwd: string, file: string): string | null {
  const dir = selfAndAncestors(cwd).map(parent => joinPath(parent, BUN_LINT_PACKAGE)).find(path => existsSync(path))
  return dir === undefined ? null : readFileOrNull(joinPath(dir, file))
}

/**
 * Reads a file of `@pleaseai/bun-lint-config` from the nearest `node_modules` up the directory tree, so a workspace
 * package finds the copy hoisted to the workspace root.
 */
export function readBunLintFile(cwd: string, file: string): string | null {
  for (const dir of selfAndAncestors(cwd)) {
    const text = readFileOrNull(joinPath(dir, BUN_LINT_PACKAGE, file))
    if (text !== null) {
      return text
    }
  }
  return null
}
