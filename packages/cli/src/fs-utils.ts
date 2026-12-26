import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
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

export function writePackageJson(pkg: PackageJson, cwd: string = process.cwd()): void {
  const pkgPath = resolve(cwd, 'package.json')
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`)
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

  const begin = existing.indexOf(markers.begin)
  const end = existing.indexOf(markers.end)
  if (begin !== -1 && end !== -1 && end > begin) {
    const before = existing.slice(0, begin)
    const after = existing.slice(end + markers.end.length)
    return `${before}${block}${after}`
  }
  const sep = existing.endsWith('\n') ? '\n' : '\n\n'
  return `${existing}${sep}${block}\n`
}

export function readFileOrNull(path: string): string | null {
  try {
    return readFileSync(path, 'utf-8')
  }
  catch {
    return null
  }
}
