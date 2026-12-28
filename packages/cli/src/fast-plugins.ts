/** The opt-in plugin rules of the fast mode: the packages that `lint-plugins.toml` needs. */
import type { PackageJson, PackageManager } from './fs-utils.js'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { cancel, confirm, isCancel, log } from '@clack/prompts'
import { outsideBunfigBlock, readBunfig, readBunLintFile, usesPluginRules } from './bunfig.js'
import { isOlder } from './fast-mode.js'
import { isJsonObject, isPackageInstalled, readPackageJsonOrNull, selfAndAncestors } from './fs-utils.js'
import { t } from './i18n.js'

const RELEASE = /^(\d+\.\d+\.\d+)(?:\+.*)?$/
const CARET_RANGE = /^\^(\d+)\.(\d+)\.(\d+)$/
const BOUNDED_RANGE = /^>=(\d+\.\d+\.\d+) <(\d+\.\d+\.\d+)$/

/**
 * Whether `version` satisfies a `^x.y.z` range, the form of every range in `pluginPackages` but the one of `typescript`,
 * which has bounds. A prerelease and a range of any other form do not count, so the package is installed.
 */
export function satisfiesCaret(version: string, range: string): boolean {
  const want = CARET_RANGE.exec(range)
  if (want === null) {
    return false
  }
  const [major, minor, patch] = want.slice(1).map(Number) as [number, number, number]
  let ceiling = `${major + 1}.0.0`
  // Below 1.0.0 a new minor is breaking, and below 0.1.0 a new patch is.
  if (major === 0) {
    ceiling = minor === 0 ? `0.0.${patch + 1}` : `0.${minor + 1}.0`
  }
  return satisfiesBounds(version, `>=${range.slice(1)} <${ceiling}`)
}

/** Whether `version` satisfies a `>=x.y.z <a.b.c` range, the form of the `typescript` range. */
function satisfiesBounds(version: string, range: string): boolean {
  const release = RELEASE.exec(version)?.[1]
  const want = BOUNDED_RANGE.exec(range)
  return release !== undefined && want !== null && !isOlder(release, want[1]!) && isOlder(release, want[2]!)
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

/** Like `isPackageInstalled`, but also counts peer and optional dependencies. */
function isListedAnywhere(pkg: PackageJson, name: string): boolean {
  return isPackageInstalled(pkg, name) || [pkg.peerDependencies, pkg.optionalDependencies]
    .some(field => isJsonObject(field) && Object.hasOwn(field, name))
}

/** Whether the project or its workspace root lists `name`. pnpm lets `bun lint` reach no other package. */
function isDirectDependency(cwd: string, name: string, isListed = isPackageInstalled): boolean {
  const dirs = selfAndAncestors(cwd)
  const root = dirs.find(dir => existsSync(join(dir, 'pnpm-workspace.yaml')) || readPackageJsonOrNull(dir)?.workspaces !== undefined)
  return [dirs[0], root].some((dir) => {
    const pkg = dir === undefined ? null : readPackageJsonOrNull(dir)
    return pkg !== null && isListed(pkg, name)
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
  // A TypeScript that the project lists is its own choice: any version stays. One that only another package brings
  // stays when it is in the range, and otherwise the package manager puts the right one next to it.
  const ownTypeScript = isDirectDependency(cwd, 'typescript', isListedAnywhere)
  const isKept = (name: string, range: string, version: string): boolean => name === 'typescript'
    ? ownTypeScript || satisfiesBounds(version, range)
    : satisfiesCaret(version, range) && isDirectDependency(cwd, name)
  const specs = packages.flatMap(([name, range]) => {
    const version = resolvedVersion(cwd, name)
    return version !== null && isKept(name, range, version) ? [] : [`${name}@${range}`]
  })
  const typescript = resolvedVersion(cwd, 'typescript')
  const range = packages.find(([name]) => name === 'typescript')?.[1]
  if (ownTypeScript && typescript !== null && range !== undefined && !satisfiesBounds(typescript, range)) {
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
