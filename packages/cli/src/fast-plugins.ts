/** The opt-in plugin rules of the fast mode: the packages that `lint-plugins.toml` needs. */
import type { PackageManager } from './fs-utils.js'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { cancel, confirm, isCancel, log } from '@clack/prompts'
import { outsideBunfigBlock, readBunfig, readBunLintFile, usesPluginRules } from './bunfig.js'
import { isJsonObject, isPackageInstalled, readPackageJsonOrNull, selfAndAncestors } from './fs-utils.js'
import { t } from './i18n.js'

const VERSION = /^(\d+)\.(\d+)\.(\d+)(-[^+]*)?(?:\+.*)?$/
const CARET_RANGE = /^\^(\d+)\.(\d+)\.(\d+)$/
const BOUNDED_RANGE = /^>=(\d+\.\d+\.\d+) <(\d+\.\d+\.\d+)$/

/**
 * Whether `version` satisfies a `^x.y.z` range, the form of every range in `pluginPackages` but the one of `typescript`,
 * which `satisfiesBounds` compares. A prerelease and a range of any other form do not count, so the package is installed.
 */
export function satisfiesCaret(version: string, range: string): boolean {
  const have = VERSION.exec(version)
  const want = CARET_RANGE.exec(range)
  if (have === null || want === null || have[4] !== undefined) {
    return false
  }
  const [major, minor, patch] = want.slice(1).map(Number) as [number, number, number]
  const [haveMajor, haveMinor, havePatch] = have.slice(1, 4).map(Number) as [number, number, number]
  if (haveMajor !== major) {
    return false
  }
  // Below 1.0.0 a new minor is breaking, and below 0.1.0 a new patch is.
  if (major === 0 && (haveMinor !== minor || (minor === 0 && havePatch !== patch))) {
    return false
  }
  return haveMinor > minor || (haveMinor === minor && havePatch >= patch)
}

/** `satisfiesCaret` for a `>=x.y.z <a.b.c` range, the form of the `typescript` range. */
function satisfiesBounds(version: string, range: string): boolean {
  const have = VERSION.exec(version)
  const want = BOUNDED_RANGE.exec(range)
  if (have === null || want === null || have[4] !== undefined) {
    return false
  }
  const release = have.slice(1, 4).join('.')
  const compare = (bound: string): number => release.localeCompare(bound, 'en', { numeric: true })
  return compare(want[1]!) >= 0 && compare(want[2]!) < 0
}

/** The packages that the installed `@pleaseai/bun-lint-config` lists for its plugin rules; null when it lists none. */
function readPluginPackages(cwd: string): [name: string, range: string][] | null {
  const text = readBunLintFile(cwd, 'package.json')
  const manifest = text === null ? null : JSON.parse(text) as { pluginPackages?: unknown }
  const listed = manifest?.pluginPackages
  return isJsonObject(listed) ? Object.entries(listed as Record<string, string>) : null
}

/** The version of the copy of `name` that a file in `cwd` gets; null without one. */
function resolvedVersion(cwd: string, name: string): string | null {
  for (const dir of selfAndAncestors(cwd)) {
    const pkg = readPackageJsonOrNull(join(dir, 'node_modules', name))
    if (pkg !== null) {
      return pkg.version ?? ''
    }
  }
  return null
}

/** Whether the project or its workspace root lists `name`. pnpm lets `bun lint` reach no other package. */
function isDirectDependency(cwd: string, name: string): boolean {
  const dirs = selfAndAncestors(cwd)
  const root = dirs.find(dir => existsSync(join(dir, 'pnpm-workspace.yaml')) || readPackageJsonOrNull(dir)?.workspaces !== undefined)
  return [dirs[0], root].some((dir) => {
    const pkg = dir === undefined ? null : readPackageJsonOrNull(dir)
    return pkg !== null && isPackageInstalled(pkg, name)
  })
}

/**
 * Installs the packages of the plugin rules that the project lacks, and throws when the rules could not load afterwards.
 * Runs before any setting of the mode is written.
 */
export function installPluginPackages(cwd: string, pm: PackageManager, install: (specs: string[]) => void): void {
  const packages = readPluginPackages(cwd)
  if (packages === null || readBunLintFile(cwd, 'lint-plugins.toml') === null) {
    throw new Error(t('pluginsFilesMissing'))
  }
  const specs = packages.flatMap(([name, range]) => {
    const version = resolvedVersion(cwd, name)
    // The project's TypeScript is its own choice: any version stays.
    const kept = version !== null
      && (name === 'typescript' || (satisfiesCaret(version, range) && isDirectDependency(cwd, name)))
    return kept ? [] : [`${name}@${range}`]
  })
  const typescript = resolvedVersion(cwd, 'typescript')
  const range = packages.find(([name]) => name === 'typescript')?.[1]
  if (typescript !== null && range !== undefined && !satisfiesBounds(typescript, range)) {
    // npm fails with ERESOLVE on a peer range that the project does not meet; other package managers only warn.
    if (pm === 'npm' && specs.length > 0) {
      throw new Error(t('pluginsTypeScriptStop')(typescript, range))
    }
    log.warn(t('pluginsTypeScriptWarning')(typescript, range))
  }
  if (specs.length > 0) {
    install(specs)
  }
  const unresolved = missingPluginPackages(cwd) ?? []
  if (unresolved.length > 0) {
    throw new Error(t('pluginsUnresolved')(unresolved.join(', ')))
  }
}

/** The packages of the plugin rules that `bun lint` cannot reach from the project; null when their list is missing. */
export function missingPluginPackages(cwd: string): string[] | null {
  return readPluginPackages(cwd)?.map(([name]) => name).filter(name => resolvedVersion(cwd, name) === null) ?? null
}

/** The plugin packages that the project's package.json lists. TypeScript stays out, as projects use it anyway. */
export function leftoverPluginPackages(cwd: string): string[] {
  const pkg = readPackageJsonOrNull(cwd) ?? {}
  return (readPluginPackages(cwd) ?? [])
    .map(([name]) => name)
    .filter(name => name !== 'typescript' && isPackageInstalled(pkg, name))
}

/**
 * The entries of `bunfig.toml` outside the managed block that name a plugin rule. Without the plugins, `bun lint` stops
 * on them. A plugin's prefix is one that `lint-plugins.toml` uses and `lint-fmt.toml` does not.
 */
export function leftoverPluginRuleEntries(cwd: string): string[] {
  const prefixes = (file: string): string[] => Array.from(
    (readBunLintFile(cwd, file) ?? '').matchAll(/^"((?:@[^"/]+\/)?[^"/]+)\/[^"]+" =/gm),
    match => match[1]!,
  )
  const native = new Set(prefixes('lint-fmt.toml'))
  const plugin = new Set(prefixes('lint-plugins.toml').filter(prefix => !native.has(prefix)))
  const own = outsideBunfigBlock(readBunfig(cwd) ?? '').replace(/^[ \t]*#.*$/gm, '')
  // A rule name has a `/`, so as a key it is always quoted.
  const rules = Array.from(own.matchAll(/(["'])((?:@[^"'/\n]+\/)?[^"'/\n]+)(\/[^"'\n]+)\1[ \t]*=/g))
    .flatMap(([, , prefix, name]) => plugin.has(prefix!) ? [`${prefix}${name}`] : [])
  return [...new Set(rules)]
}

/** Asks whether to run the plugin rules, starting from what the project has. */
export async function askPluginRules(cwd: string): Promise<boolean> {
  const answer = await confirm({
    message: t('pluginsConfirm'),
    initialValue: usesPluginRules(cwd),
  })
  if (isCancel(answer)) {
    cancel(t('cancelled'))
    process.exit(0)
  }
  return answer
}
