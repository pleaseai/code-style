import type { JsonValue } from './fs-utils.js'
import type { Tool, ToolApplyResult, ToolContext, ToolId } from './tools.js'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { confirmOverwrite, TOOLS, usesPlugNPlay } from './appliers.js'
import {
  BUN_LINT_PACKAGE,
  BUNFIG_MARKERS,
  FAST_MODE_NOTE,
  hasOwnFormatSettings,
  hasOwnLintSettings,
  inheritedFormatSettings,
  readBunfig,
  readBunLintFile,
  withoutBlockFormatSettings,
} from './bunfig.js'
import { buildMarkerBlock, isJsonObject, readFileOrNull, readPackageJson, upsertBlock, upsertBlockKeepingEol, writePackageJson } from './fs-utils.js'
import { t } from './i18n.js'

/** An older Bun has no `bun lint`: it runs the `lint` script instead, which then calls itself without end. */
export const FAST_MODE_BUN = '1.5.0'

export const FAST_MODE_SCRIPTS = {
  'lint': 'bun lint --no-script && ast-grep scan',
  'lint:fix': 'bun lint --no-script --fix',
  'format': 'bun fmt --no-script',
  'format:check': 'bun fmt --no-script --check',
} as const

const FAST_MODE_TOOL_IDS: Set<ToolId> = new Set(['editorconfig', 'agents-md', 'ast-grep', 'bun-lint-config'])

/** Tools of the ESLint setup that the fast mode replaces. */
export const REPLACED_TOOL_IDS: ToolId[] = ['eslint-config', 'prettier-config']

// Every config that `bun lint` or `bun fmt` 1.5.0 reads besides bunfig.toml, from the project or a directory above it.
// Of the TypeScript Oxlint and Oxfmt configs, only .ts and .mts are read.
const LINT_CONFIG = /^(?:eslint\.config\.[cm]?[jt]s|\.eslintrc(?:\.\w+)?|\.oxlintrc\.jsonc?|oxlint\.config\.m?ts)$/
const FORMAT_CONFIG = /^(?:prettier\.config\.[cm]?[jt]s|\.prettierrc(?:\.\w+)?|\.oxfmtrc\.jsonc?|oxfmt\.config\.m?ts)$/
const YAML_PRETTIER_KEY = /^(?:prettier|"prettier"|'prettier')[ \t]*:/m

function listFiles(dir: string): string[] {
  try {
    return readdirSync(dir)
  }
  catch {
    return []
  }
}

function packageJsonKeys(dir: string): string[] {
  try {
    const parsed: unknown = JSON.parse(readFileOrNull(join(dir, 'package.json')) ?? '{}')
    return isJsonObject(parsed) ? Object.keys(parsed) : []
  }
  catch {
    return []
  }
}

function packageYamlKeys(dir: string): string[] {
  return YAML_PRETTIER_KEY.test(readFileOrNull(join(dir, 'package.yaml')) ?? '') ? ['prettier'] : []
}

function configConflicts(cwd: string): string[] {
  const conflicts: string[] = []
  for (let dir = resolve(cwd); ; dir = dirname(dir)) {
    const files = listFiles(dir)
    const keys = packageJsonKeys(dir)
    const label = (name: string): string => relative(cwd, join(dir, name))
    const lint = [...files.filter(file => LINT_CONFIG.test(file)), ...keys.filter(key => key === 'eslintConfig').map(key => `package.json#${key}`)]
    const format = [
      ...files.filter(file => FORMAT_CONFIG.test(file)),
      ...keys.filter(key => key === 'prettier').map(key => `package.json#${key}`),
      ...packageYamlKeys(dir).map(key => `package.yaml#${key}`),
    ]
    conflicts.push(...lint.map(name => t('fastLintConflict')(label(name))), ...format.map(name => t('fastFormatConflict')(label(name))))
    if (dirname(dir) === dir) {
      return conflicts
    }
  }
}

function hasFastModeFiles(cwd: string): boolean {
  return readBunLintFile(cwd, 'lint-fmt.toml') !== null && readBunLintFile(cwd, 'fmt.toml') !== null
}

/** What keeps the fast mode from working in this project, apart from the Bun version. */
export function fastModeConflicts(cwd: string): string[] {
  const conflicts = configConflicts(cwd)
  if (hasOwnLintSettings(readBunfig(cwd) ?? '')) {
    conflicts.push(t('fastOwnLintSettings'))
  }
  if (usesPlugNPlay(cwd, `${BUN_LINT_PACKAGE}/lint.toml`)) {
    conflicts.push(t('fastPlugNPlay'))
  }
  if (readBunLintFile(cwd, 'lint.toml') !== null && !hasFastModeFiles(cwd)) {
    conflicts.push(t('fastOutdatedConfig'))
  }
  return conflicts
}

/** The version of the `bun` on `PATH`, or undefined when there is none. */
function bunVersion(cwd: string): string | undefined {
  const res = spawnSync('bun', ['--version'], { cwd, encoding: 'utf-8' })
  return res.status === 0 ? res.stdout.trim() : undefined
}

function isOlder(version: string, minimum: string): boolean {
  const parts = version.split(/[.-]/).map(Number)
  for (const [index, wanted] of minimum.split('.').map(Number).entries()) {
    const part = parts[index] ?? 0
    if (part !== wanted) {
      return part < wanted
    }
  }
  return false
}

export type BunStatus = { ok: true, version: string } | { ok: false, problem: string }

export function bunStatus(cwd: string): BunStatus {
  const version = bunVersion(cwd)
  if (version === undefined) {
    return { ok: false, problem: t('fastBunMissing')(FAST_MODE_BUN) }
  }
  return isOlder(version, FAST_MODE_BUN)
    ? { ok: false, problem: t('fastBunOld')(version, FAST_MODE_BUN) }
    : { ok: true, version }
}

/** Throws when `init --fast` cannot finish here. Runs before anything is installed or written. */
export function assertFastModePossible(cwd: string, hasPackageJson: boolean): void {
  const bun = bunStatus(cwd)
  const problems = [
    ...(hasPackageJson ? [] : [t('fastNoPackageJson')]),
    ...(bun.ok ? [] : [bun.problem]),
    ...fastModeConflicts(cwd),
  ]
  if (problems.length > 0) {
    throw new Error([t('fastStopped'), ...problems.map(problem => `  - ${problem}`)].join('\n'))
  }
}

/** Throws when the install left a `@pleaseai/bun-lint-config` without the files of the mode. */
export function assertFastModeFiles(cwd: string): void {
  if (!hasFastModeFiles(cwd)) {
    throw new Error(t('fastFilesMissing'))
  }
}

/**
 * The `bun` the project selects. A version manager's shim picks one by directory, so running `bun` in a temporary
 * directory could start another version.
 */
function projectBun(cwd: string): string {
  const res = spawnSync('bun', ['-e', 'process.stdout.write(process.execPath)'], { cwd, encoding: 'utf-8' })
  return res.status === 0 && existsSync(res.stdout) ? res.stdout : 'bun'
}

/**
 * Formats the managed block with the `[fmt]` settings the finished file will have, in a temporary directory, so the
 * project's file is written once and its own part is not reformatted. An `inherited` `bunfig.toml` goes into a parent
 * of that directory, where Bun finds it. Returns LF line endings, whatever `[fmt] endOfLine` says.
 */
function formatBunfigBlock(cwd: string, existing: string | null, block: string, inherited?: { dir: string, text: string }): string {
  const bun = projectBun(cwd)
  const dir = mkdtempSync(join(tmpdir(), 'please-style-'))
  try {
    const project = inherited === undefined ? dir : join(dir, relative(inherited.dir, cwd))
    if (inherited !== undefined) {
      mkdirSync(project, { recursive: true })
      writeFileSync(join(dir, 'bunfig.toml'), inherited.text)
    }
    writeFileSync(join(project, 'bunfig.toml'), upsertBlock(existing, block, BUNFIG_MARKERS))
    const res = spawnSync(bun, ['fmt', '--no-script', '--stdin-filepath', 'bunfig.toml'], { cwd: project, input: `${block}\n`, encoding: 'utf-8' })
    if (res.status !== 0) {
      throw new Error(t('fastFormatFailed')((res.stderr ?? '').trim()))
    }
    return res.stdout.replaceAll('\r\n', '\n').trimEnd()
  }
  finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/**
 * Removes the block's `[fmt]` tables once the project has its own. Both together define a table twice, so Bun cannot
 * load `bunfig.toml`, not even to install the packages.
 */
export function dropReplacedFormatSettings(cwd: string): void {
  const existing = readBunfig(cwd)
  if (existing === null || !hasOwnFormatSettings(existing)) {
    return
  }
  const next = withoutBlockFormatSettings(existing)
  if (next !== existing) {
    writeFileSync(resolve(cwd, 'bunfig.toml'), next)
  }
}

function applyFastBunfig(ctx: ToolContext): ToolApplyResult {
  const existing = readBunfig(ctx.cwd)
  const inherited = inheritedFormatSettings(ctx.cwd)
  const keepsFormat = inherited !== undefined || hasOwnFormatSettings(existing ?? '')
  const files = keepsFormat ? ['lint-fmt.toml'] : ['lint-fmt.toml', 'fmt.toml']
  const settings = files.map(file => readBunLintFile(ctx.cwd, file)?.trim() ?? '')
  const unformatted = buildMarkerBlock([FAST_MODE_NOTE, ...settings].join('\n\n'), BUNFIG_MARKERS)
  const block = formatBunfigBlock(ctx.cwd, existing, unformatted, inherited)
  const next = upsertBlockKeepingEol(existing, block, BUNFIG_MARKERS)
  if (next === existing) {
    return { created: [], updated: [], skipped: [] }
  }
  writeFileSync(resolve(ctx.cwd, 'bunfig.toml'), next)
  return existing === null
    ? { created: ['bunfig.toml'], updated: [], skipped: [] }
    : { created: [], updated: ['bunfig.toml'], skipped: [] }
}

export function readScripts(cwd: string): { [key: string]: JsonValue } {
  const { scripts } = readPackageJson(cwd)
  return typeof scripts === 'object' && scripts !== null && !Array.isArray(scripts) ? { ...scripts } : {}
}

async function applyScripts(ctx: ToolContext): Promise<ToolApplyResult> {
  const result: ToolApplyResult = { created: [], updated: [], skipped: [] }
  const scripts = readScripts(ctx.cwd)
  for (const [name, command] of Object.entries(FAST_MODE_SCRIPTS)) {
    const label = `package.json#scripts.${name}`
    const current = scripts[name]
    if (current === command) {
      continue
    }
    if (current !== undefined && !await confirmOverwrite(label, ctx.autoAccept)) {
      result.skipped.push(label)
      continue
    }
    scripts[name] = command
    result[current === undefined ? 'created' : 'updated'].push(label)
  }
  if (result.created.length + result.updated.length > 0) {
    writePackageJson({ ...readPackageJson(ctx.cwd), scripts }, ctx.cwd)
  }
  return result
}

async function applyFastSettings(ctx: ToolContext): Promise<ToolApplyResult> {
  const bunfig = applyFastBunfig(ctx)
  const scripts = await applyScripts(ctx)
  return {
    created: [...bunfig.created, ...scripts.created],
    updated: [...bunfig.updated, ...scripts.updated],
    skipped: [...bunfig.skipped, ...scripts.skipped],
  }
}

/**
 * The tools `init --fast` applies: the existing ones, with the fast mode settings in place of plain `lint.toml`. Those
 * come first, so a `[fmt]` value that `bun fmt` rejects stops the run before any file of the mode is written.
 */
export const FAST_MODE_TOOLS: Tool[] = TOOLS
  .filter(tool => FAST_MODE_TOOL_IDS.has(tool.id))
  .map(tool => tool.id === 'bun-lint-config' ? { ...tool, apply: applyFastSettings } : tool)
  .sort((a, b) => Number(b.id === 'bun-lint-config') - Number(a.id === 'bun-lint-config'))
