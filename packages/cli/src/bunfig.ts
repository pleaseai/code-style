import type { Markers } from './fs-utils.js'
import { dirname, resolve as joinPath } from 'node:path'
import { readFileOrNull } from './fs-utils.js'

export const BUN_LINT_PACKAGE = 'node_modules/@pleaseai/bun-lint-config'

export const BUNFIG_MARKERS: Markers = {
  begin: '# >>> @pleaseai/bun-lint-config',
  end: '# <<< @pleaseai/bun-lint-config',
}

export const BUNFIG_NOTE = `# Managed by @pleaseai/code-style: do not edit inside this block, run
# \`please-style init\` to refresh it. Keep it at the end of the file, since
# keys after it would belong to its last table.`

export const FAST_MODE_COMMENT = '# Mode: fast lint (bun lint, ast-grep scan, and bun fmt)'

export const FAST_MODE_NOTE = `${FAST_MODE_COMMENT}
# Managed by @pleaseai/code-style: do not edit inside this block, run
# \`please-style init --fast\` to refresh it. To change a rule, add a
# [[lint.overrides]] table after the block.`

interface BunfigParts {
  before: string
  block: string
  after: string
}

/** Splits `bunfig.toml` around the managed block; without a block, everything is `before`. */
function splitBunfig(text: string): BunfigParts {
  const begin = text.indexOf(BUNFIG_MARKERS.begin)
  const end = text.indexOf(BUNFIG_MARKERS.end)
  if (begin === -1 || end < begin) {
    return { before: text, block: '', after: '' }
  }
  const blockEnd = end + BUNFIG_MARKERS.end.length
  return { before: text.slice(0, begin), block: text.slice(begin, blockEnd), after: text.slice(blockEnd) }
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
export function definesBeyondOverrides(toml: string, name: 'lint' | 'fmt'): boolean {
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
  for (let dir = joinPath(cwd); dirname(dir) !== dir;) {
    dir = dirname(dir)
    const text = readBunfig(dir)
    if (text !== null && definesTable(text, 'fmt')) {
      return { dir, text }
    }
  }
  return undefined
}

/** `text` without the `[fmt]` tables of the managed block, which are the last tables in it. */
export function withoutBlockFormatSettings(text: string): string {
  const { before, block, after } = splitBunfig(text)
  const end = BUNFIG_MARKERS.end
  return `${before}${block.replace(new RegExp(String.raw`^\[fmt[.\]][\s\S]*(?=${end})`, 'm'), '')}${after}`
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

/**
 * Reads a file of `@pleaseai/bun-lint-config` from the nearest `node_modules` up the directory tree, so a workspace
 * package finds the copy hoisted to the workspace root.
 */
export function readBunLintFile(cwd: string, file: string): string | null {
  for (let dir = joinPath(cwd); ; dir = dirname(dir)) {
    const text = readFileOrNull(joinPath(dir, BUN_LINT_PACKAGE, file))
    if (text !== null || dirname(dir) === dir) {
      return text
    }
  }
}
