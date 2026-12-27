/** The opt-in plugin rules of the fast mode: the packages that `lint-plugins.toml` needs. */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { cancel, confirm, isCancel } from '@clack/prompts'
import { readBunLintFile, usesPluginRules } from './bunfig.js'
import { isJsonObject, isPackageInstalled, readPackageJsonOrNull, selfAndAncestors } from './fs-utils.js'
import { t } from './i18n.js'

const VERSION = /^(\d+)\.(\d+)\.(\d+)(-[^+]*)?(?:\+.*)?$/
const CARET_RANGE = /^\^(\d+)\.(\d+)\.(\d+)$/

/**
 * Whether `version` satisfies a `^x.y.z` range, the form of every range in `pluginPackages` but the one of `typescript`,
 * which is never compared. A prerelease and a range of any other form do not count, so the package is installed.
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
export function installPluginPackages(cwd: string, install: (specs: string[]) => void): void {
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
