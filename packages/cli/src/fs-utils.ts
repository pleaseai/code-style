import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import process from 'node:process'

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export interface PackageJson {
  name?: string
  version?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  prettier?: string | { [key: string]: JsonValue }
  [key: string]: JsonValue | undefined
}

export type PackageManager = 'bun' | 'pnpm' | 'yarn' | 'npm'

const PM_LOCKFILES: Array<{ pm: PackageManager, files: string[] }> = [
  { pm: 'bun', files: ['bun.lock', 'bun.lockb'] },
  { pm: 'pnpm', files: ['pnpm-lock.yaml'] },
  { pm: 'yarn', files: ['yarn.lock'] },
  { pm: 'npm', files: ['package-lock.json'] },
]

export function detectPackageManager(cwd: string = process.cwd()): PackageManager {
  for (const { pm, files } of PM_LOCKFILES) {
    if (files.some(f => existsSync(resolve(cwd, f)))) {
      return pm
    }
  }
  return 'bun'
}

export function installCommand(pm: PackageManager, packages: string[], cwd: string = process.cwd()): [string, string[]] {
  switch (pm) {
    case 'bun':
      return ['bun', ['add', '-d', ...packages]]
    case 'pnpm':
      return readFileOrNull(resolve(cwd, 'pnpm-workspace.yaml')) === null
        ? ['pnpm', ['add', '-D', ...packages]]
        : ['pnpm', ['add', '-D', '-w', ...packages]]
    case 'yarn':
      return ['yarn', ['add', '-D', ...packages]]
    case 'npm':
      return ['npm', ['install', '-D', ...packages]]
  }
}

export function execCommand(pm: PackageManager): string {
  switch (pm) {
    case 'bun':
      return 'bunx'
    case 'pnpm':
      return 'pnpm exec'
    case 'yarn':
      return 'yarn'
    case 'npm':
      return 'npx'
  }
}

export function isJsonObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function readPackageJson(cwd: string = process.cwd()): PackageJson {
  const pkgPath = resolve(cwd, 'package.json')
  const parsed: unknown = JSON.parse(readFileSync(pkgPath, 'utf-8'))
  if (!isJsonObject(parsed)) {
    throw new Error(`${pkgPath} does not contain a JSON object`)
  }
  return parsed as PackageJson
}

/** Like `readPackageJson`, with null for a missing or invalid file. */
export function readPackageJsonOrNull(cwd: string): PackageJson | null {
  const raw = readFileOrNull(resolve(cwd, 'package.json'))
  if (raw === null) {
    return null
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    return isJsonObject(parsed) ? parsed as PackageJson : null
  }
  catch {
    return null
  }
}

export function writePackageJson(pkg: PackageJson, cwd: string = process.cwd()): void {
  const pkgPath = resolve(cwd, 'package.json')
  const current = readFileOrNull(pkgPath)
  const indent = /^([ \t]+)"/m.exec(current ?? '')?.[1] ?? 2
  const text = `${JSON.stringify(pkg, null, indent)}\n`
  writeFileSync(pkgPath, matchEol(text, current))
}

export function isPackageInstalled(pkg: PackageJson, name: string): boolean {
  return Boolean(pkg.dependencies?.[name] ?? pkg.devDependencies?.[name])
}

export interface Markers {
  begin: string
  end: string
}

const MARKDOWN_MARKERS: Markers = {
  begin: '<!-- pleaseai-code-style:start -->',
  end: '<!-- pleaseai-code-style:end -->',
}

export function buildMarkerBlock(body: string, markers: Markers = MARKDOWN_MARKERS): string {
  return `${markers.begin}\n${body.trim()}\n${markers.end}`
}

export function readMarkerBlock(content: string): string | undefined {
  const begin = content.indexOf(MARKDOWN_MARKERS.begin)
  const end = content.indexOf(MARKDOWN_MARKERS.end)
  if (begin === -1 || end === -1 || end < begin) {
    return undefined
  }
  return content.slice(begin + MARKDOWN_MARKERS.begin.length, end)
}

/** Splits `text` around the marker block; undefined when it has none. */
export function splitMarkerBlock(text: string, markers: Markers): { before: string, block: string, after: string } | undefined {
  const begin = text.indexOf(markers.begin)
  const end = text.indexOf(markers.end)
  if (begin === -1 || end < begin) {
    return undefined
  }
  const blockEnd = end + markers.end.length
  return { before: text.slice(0, begin), block: text.slice(begin, blockEnd), after: text.slice(blockEnd) }
}

/**
 * Writes `body` into the marker block of AGENTS.md (or any other
 * marker-managed file), appending a block when there is none. The CLI owns
 * only the content *between* the markers; anything else in the file is user
 * content and is preserved verbatim.
 */
export function upsertMarkerBlock(existing: string | null, body: string, markers: Markers = MARKDOWN_MARKERS): string {
  return upsertBlock(existing, buildMarkerBlock(body, markers), markers)
}

/** Like `upsertMarkerBlock`, for a `block` that already includes its markers and has its final layout. */
export function upsertBlock(existing: string | null, block: string, markers: Markers = MARKDOWN_MARKERS): string {
  if (existing === null) {
    return `${block}\n`
  }

  const parts = splitMarkerBlock(existing, markers)
  if (parts !== undefined) {
    return `${parts.before}${block}${parts.after}`
  }
  const sep = existing.endsWith('\n') ? '\n' : '\n\n'
  return `${existing}${sep}${block}\n`
}

/** Whether every line ends with CRLF, so new content can follow without mixing line endings. */
function usesCrlf(text: string | null): text is string {
  return text !== null && text.includes('\r\n') && !text.replaceAll('\r\n', '').includes('\n')
}

function toCrlf(text: string): string {
  return text.replaceAll(/\r?\n/g, '\r\n')
}

/** `text` with CRLF line endings when `like` uses them throughout. */
export function matchEol(text: string, like: string | null): string {
  return usesCrlf(like) ? toCrlf(text) : text
}

/** Like `upsertBlock`, keeping CRLF line endings in a file that uses them throughout. */
export function upsertBlockKeepingEol(existing: string | null, block: string, markers: Markers = MARKDOWN_MARKERS): string {
  return usesCrlf(existing)
    ? toCrlf(upsertBlock(existing.replaceAll('\r\n', '\n'), block, markers))
    : upsertBlock(existing, block, markers)
}

/**
 * Whether two texts differ at most in line breaks, spacing, and the dash count of table delimiter rows, as after a
 * formatter reflows Markdown.
 */
export function sameExceptWhitespace(a: string, b: string): boolean {
  const collapse = (text: string): string => text
    .replaceAll(/^[ \t]*\|(?:[ \t]*:?-+:?[ \t]*\|)+[ \t\r]*$/gm, row => row.replaceAll(/-+/g, '-'))
    .replaceAll(/\s+/g, ' ')
    .trim()
  return collapse(a) === collapse(b)
}

/** `dir` and every directory above it, nearest first. */
export function selfAndAncestors(dir: string): string[] {
  const current = resolve(dir)
  const parent = dirname(current)
  return parent === current ? [current] : [current, ...selfAndAncestors(parent)]
}

export function readFileOrNull(path: string): string | null {
  try {
    return readFileSync(path, 'utf-8')
  }
  catch {
    return null
  }
}

/**
 * Yarn Plug'n'Play installs packages as zip archives without `node_modules`, so a package file read from
 * `node_modules` does not exist. A workspace package's `.pnp.cjs` lives at the workspace root, so the enclosing
 * directories are searched too; an `installed` path that exists means this project is not under Plug'n'Play,
 * whatever an ancestor holds.
 */
export function usesPlugNPlay(cwd: string, installed: string): boolean {
  if (existsSync(resolve(cwd, installed))) {
    return false
  }
  return selfAndAncestors(cwd).some(dir => existsSync(resolve(dir, '.pnp.cjs')) || existsSync(resolve(dir, '.pnp.js')))
}

/**
 * The path of `installed` in the project, or in the nearest directory above it that has it, for a `node_modules`
 * hoisted to a workspace root. Without any copy, and under Plug'n'Play, it is the path in the project.
 */
export function findInstalled(cwd: string, installed: string): string {
  const local = resolve(cwd, installed)
  if (usesPlugNPlay(cwd, installed)) {
    return local
  }
  return selfAndAncestors(cwd).map(dir => resolve(dir, installed)).find(path => existsSync(path)) ?? local
}
