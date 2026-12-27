import type { Dirent } from 'node:fs'
import type { JsonValue } from './fs-utils.js'
import type { Tool, ToolApplyResult, ToolContext, ToolId } from './tools.js'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, delimiter, dirname, join, relative, resolve, sep } from 'node:path'
import process from 'node:process'
import { confirmOverwrite, TOOLS, usesPlugNPlay } from './appliers.js'
import {
  BUN_LINT_PACKAGE,
  BUNFIG_MARKERS,
  fastModeNote,
  hasOwnFormatSettings,
  hasOwnLintSettings,
  inheritedFormatSettings,
  readBunfig,
  readBunLintFile,
  usesPluginRules,
  withoutBlockFormatSettings,
} from './bunfig.js'
import {
  buildMarkerBlock,
  readFileOrNull,
  readPackageJson,
  readPackageJsonOrNull,
  selfAndAncestors,
  upsertBlock,
  upsertBlockKeepingEol,
  writePackageJson,
} from './fs-utils.js'
import { t } from './i18n.js'
import { mergeResults } from './tools.js'

/** An older Bun has no `bun lint`: it runs the `lint` script instead, which then calls itself without end. */
const FAST_MODE_BUN = '1.5.0'

export const FAST_MODE_SCRIPTS = {
  'lint': 'bun lint --no-script && ast-grep scan',
  'lint:fix': 'bun lint --no-script --fix',
  'format': 'bun fmt --no-script',
  'format:check': 'bun fmt --no-script --check',
} as const

/** In the order they apply. */
const FAST_MODE_ORDER: ToolId[] = ['editorconfig', 'bun-lint-config', 'agents-md', 'ast-grep']
const FAST_MODE_TOOL_IDS = new Set(FAST_MODE_ORDER)

/** Tools of the ESLint setup that the fast mode replaces. */
export const REPLACED_TOOL_IDS: ToolId[] = ['eslint-config', 'prettier-config']

// Every config that `bun lint` or `bun fmt` 1.5.0 reads besides bunfig.toml, from the project, a directory above it,
// or a directory inside it. Of the TypeScript Oxlint and Oxfmt configs, only .ts and .mts are read.
const JS_AND_TS = ['js', 'mjs', 'cjs', 'ts', 'mts', 'cts']
const LINT_CONFIGS = new Set([
  ...JS_AND_TS.map(ext => `eslint.config.${ext}`),
  '.eslintrc',
  ...['json', 'yaml', 'yml', 'js', 'cjs'].map(ext => `.eslintrc.${ext}`),
  '.oxlintrc.json',
  '.oxlintrc.jsonc',
  'oxlint.config.ts',
  'oxlint.config.mts',
])
const FORMAT_CONFIGS = new Set([
  ...JS_AND_TS.map(ext => `prettier.config.${ext}`),
  '.prettierrc',
  ...['json', 'json5', 'yaml', 'yml', 'toml', ...JS_AND_TS].map(ext => `.prettierrc.${ext}`),
  '.oxfmtrc.json',
  '.oxfmtrc.jsonc',
  'oxfmt.config.ts',
  'oxfmt.config.mts',
])
const YAML_PRETTIER_KEY = /^(?:prettier|"prettier"|'prettier')[ \t]*:/m

// The directories in the `ignorePatterns` of the mode. Neither command loads a config from one.
const UNCHECKED_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'output',
  'coverage',
  'temp',
  '.temp',
  'tmp',
  '.tmp',
  '.history',
  '.nuxt',
  '.next',
  '.svelte-kit',
  '.vercel',
  '.changeset',
  '.idea',
  '.cache',
  '.output',
  '.vite-inspect',
  '.yarn',
  '__snapshots__',
  '.context',
  '.claude',
  '.agents',
])
const UNCHECKED_PATH = /(?:^|\/)(?:\.vitepress\/cache|\.[^/]*\/skills)\//

function readDir(dir: string): Dirent[] {
  try {
    return readdirSync(dir, { withFileTypes: true })
  }
  catch {
    return []
  }
}

function dirConflicts(cwd: string, dir: string, files: string[]): string[] {
  const pkg = files.includes('package.json') ? readPackageJsonOrNull(dir) ?? {} : {}
  const yaml = files.includes('package.yaml') ? readFileOrNull(join(dir, 'package.yaml')) ?? '' : ''
  const label = (name: string): string => relative(cwd, join(dir, name))
  const lint = [
    ...files.filter(file => LINT_CONFIGS.has(file)),
    ...('eslintConfig' in pkg ? ['package.json#eslintConfig'] : []),
  ]
  const format = [
    ...files.filter(file => FORMAT_CONFIGS.has(file)),
    ...('prettier' in pkg ? ['package.json#prettier'] : []),
    ...(YAML_PRETTIER_KEY.test(yaml) ? ['package.yaml#prettier'] : []),
  ]
  return [...lint.map(name => t('fastLintConflict')(label(name))), ...format.map(name => t('fastFormatConflict')(label(name)))]
}

/**
 * Whether git ignores a directory inside the project. Each directory on the way down is asked about in the repository of
 * its parent, so an ignored submodule or embedded repository counts, and outside git nothing is ignored. In a project
 * that is an ignored directory of its own repository, nothing counts as ignored either. That can report more than Bun
 * 1.5.0 loads there: `bun fmt` loads no nested config, and `bun lint` none below a directory that a pattern matches itself.
 */
function gitIgnoreCheck(cwd: string): (dir: string) => boolean {
  const known = new Map<string, boolean>()
  const ask = (dir: string): boolean => {
    const args = ['-C', dirname(dir), 'check-ignore', '-q', '--no-index', `./${basename(dir)}`]
    const answer = known.get(dir) ?? spawnSync('git', args).status === 0
    known.set(dir, answer)
    return answer
  }
  // At the root of a repository or worktree, `ask(cwd)` asks the repository around it, so it cannot tell on its own.
  const isBelowRoot = (): boolean => spawnSync('git', ['-C', cwd, 'rev-parse', '--show-prefix'], { encoding: 'utf-8' }).stdout.trim() !== ''
  const ignoredItself = ask(cwd) && isBelowRoot()
  return (dir) => {
    const chain = selfAndAncestors(dir)
    return chain.slice(0, chain.indexOf(cwd)).reverse().some(ask) && !ignoredItself
  }
}

/** The conflicts in the directories inside the project that `bun lint` and `bun fmt` reach. */
function nestedConflicts(cwd: string): string[] {
  const isIgnored = gitIgnoreCheck(cwd)
  const visit = (parent: string, entries: Dirent[]): string[] => entries.flatMap((entry) => {
    const dir = join(parent, entry.name)
    const path = `${relative(cwd, dir).split(sep).join('/')}/`
    // A symlink to a directory is not one here, so the walk cannot run in a circle.
    if (!entry.isDirectory() || UNCHECKED_DIRS.has(entry.name) || UNCHECKED_PATH.test(path)) {
      return []
    }
    const inside = readDir(dir)
    const found = dirConflicts(cwd, dir, inside.map(({ name }) => name))
    return [...found.length > 0 && isIgnored(dir) ? [] : found, ...visit(dir, inside)]
  })
  return visit(cwd, readDir(cwd))
}

function configConflicts(cwd: string): string[] {
  const project = resolve(cwd)
  const around = selfAndAncestors(project).flatMap(dir => dirConflicts(project, dir, readDir(dir).map(({ name }) => name)))
  return [...around, ...nestedConflicts(project)]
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

// Windows ignores the case of the name and usually spells it `Path`.
function pathKey(): string {
  return Object.keys(process.env).find(name => process.platform === 'win32' && name.toUpperCase() === 'PATH') ?? 'PATH'
}

/** The directories whose `node_modules/.bin` package scripts search. pnpm adds only the package's and the workspace root's. */
function binOwners(cwd: string): string[] {
  const dirs = selfAndAncestors(cwd)
  const workspace = dirs.find(dir => existsSync(join(dir, 'pnpm-workspace.yaml')))
  return workspace === undefined ? dirs : [...new Set([resolve(cwd), workspace])]
}

/** The environment of a package script, where a `bun` among the dependencies comes before the one on `PATH`. */
function scriptEnv(cwd: string): NodeJS.ProcessEnv {
  const key = pathKey()
  const bins = binOwners(cwd).map(dir => join(dir, 'node_modules', '.bin'))
  return { ...process.env, [key]: [...bins, process.env[key]].filter(Boolean).join(delimiter) }
}

/** Runs the `bun` that package scripts run. `args` must be fixed strings, as Windows passes them through a shell. */
function spawnBun(cwd: string, args: string[]) {
  const options = { cwd, env: scriptEnv(cwd), encoding: 'utf-8' as const }
  // Only a shell runs `bun.cmd`, the shim that npm and pnpm put in `node_modules/.bin` on Windows.
  return process.platform === 'win32'
    ? spawnSync(['bun', ...args.map(arg => `"${arg}"`)].join(' '), { ...options, shell: true })
    : spawnSync('bun', args, options)
}

function isBunMissing(cwd: string, error: NodeJS.ErrnoException | undefined): boolean {
  if (process.platform !== 'win32') {
    return error?.code === 'ENOENT'
  }
  // A shell reports a missing command like a failing one, so look for the file.
  const dirs = [cwd, ...(scriptEnv(cwd)[pathKey()] ?? '').split(delimiter)]
  return !dirs.some(dir => ['.com', '.exe', '.bat', '.cmd'].some(ext => existsSync(join(dir, `bun${ext}`))))
}

/** Whether the `x.y.z` of `version` is below `minimum`. */
export function isOlder(version: string, minimum: string): boolean {
  const parts = version.split(/[.-]/).map(Number)
  for (const [index, wanted] of minimum.split('.').map(Number).entries()) {
    const part = parts[index] ?? 0
    if (part !== wanted) {
      return part < wanted
    }
  }
  return false
}

type BunStatus = { ok: true, version: string } | { ok: false, problem: string }

export function bunStatus(cwd: string): BunStatus {
  const res = spawnBun(cwd, ['--version'])
  if (res.status !== 0) {
    const problem = isBunMissing(cwd, res.error) ? t('fastBunMissing') : t('fastBunBroken')
    return { ok: false, problem: problem(FAST_MODE_BUN) }
  }
  const version = res.stdout.trim()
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

/** Throws when the install brought a `bun` that the scripts of the mode cannot run on. */
export function assertFastModeBun(cwd: string): void {
  const bun = bunStatus(cwd)
  if (!bun.ok) {
    throw new Error(t('fastBunAfterInstall')(bun.problem))
  }
}

/**
 * The `bun` the project selects. A version manager's shim picks one by directory, so running `bun` in a temporary
 * directory could start another version.
 */
function projectBun(cwd: string): string {
  const res = spawnBun(cwd, ['-e', 'process.stdout.write(process.execPath)'])
  return res.status === 0 && existsSync(res.stdout) ? res.stdout : 'bun'
}

/** The `.editorconfig` files `bun fmt` reads for the project: from there up to the first with `root = true`. */
function editorConfigs(cwd: string): { dir: string, text: string }[] {
  const found: { dir: string, text: string }[] = []
  for (const dir of selfAndAncestors(cwd)) {
    const text = readFileOrNull(join(dir, '.editorconfig'))
    if (text === null) {
      continue
    }
    found.push({ dir, text })
    // `root` counts only before the first section.
    if (/^[ \t]*root[ \t]*=[ \t]*true[ \t]*$/im.test(text.split(/^[ \t]*\[/m)[0] ?? '')) {
      break
    }
  }
  return found
}

/**
 * Formats the managed block with the `[fmt]` and `.editorconfig` settings the finished file will have, in a temporary
 * directory, so the project's file is written once and its own part is not reformatted. The `.editorconfig` files and
 * an `inherited` `bunfig.toml` keep their places relative to the project, where Bun finds them. Returns LF line
 * endings, whatever `[fmt] endOfLine` says.
 */
function formatBunfigBlock(cwd: string, existing: string | null, block: string, inherited?: { dir: string, text: string }): string {
  const bun = projectBun(cwd)
  const copies = [
    ...editorConfigs(cwd).map(file => ({ ...file, name: '.editorconfig' })),
    ...(inherited === undefined ? [] : [{ ...inherited, name: 'bunfig.toml' }]),
  ]
  // Every one is the project or a directory above it, so the shortest path is the topmost.
  const top = copies.reduce((path, copy) => copy.dir.length < path.length ? copy.dir : path, resolve(cwd))
  const dir = mkdtempSync(join(tmpdir(), 'please-style-'))
  try {
    const project = join(dir, relative(top, cwd))
    mkdirSync(project, { recursive: true })
    for (const copy of copies) {
      writeFileSync(join(dir, relative(top, copy.dir), copy.name), copy.text)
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

interface FastBlock {
  existing: string | null
  block: string
}

/** The `bunfig.toml` of the project and the formatted block that goes into it. Writes nothing. */
function formatFastBlock({ cwd, plugins = usesPluginRules(cwd) }: ToolContext): FastBlock {
  const existing = readBunfig(cwd)
  const inherited = inheritedFormatSettings(cwd)
  const keepsFormat = inherited !== undefined || hasOwnFormatSettings(existing ?? '')
  const lint = plugins ? 'lint-plugins.toml' : 'lint-fmt.toml'
  const files = keepsFormat ? [lint] : [lint, 'fmt.toml']
  const settings = files.map(file => readBunLintFile(cwd, file)?.trim() ?? '')
  const unformatted = buildMarkerBlock([fastModeNote(plugins), ...settings].join('\n\n'), BUNFIG_MARKERS)
  return { existing, block: formatBunfigBlock(cwd, existing, unformatted, inherited) }
}

function applyFastBunfig(ctx: ToolContext): ToolApplyResult {
  const { existing, block } = formatFastBlock(ctx)
  const next = upsertBlockKeepingEol(existing, block, BUNFIG_MARKERS)
  const result: ToolApplyResult = { created: [], updated: [], skipped: [] }
  if (next !== existing) {
    writeFileSync(resolve(ctx.cwd, 'bunfig.toml'), next)
    result[existing === null ? 'created' : 'updated'].push('bunfig.toml')
  }
  return result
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
  return mergeResults([applyFastBunfig(ctx), await applyScripts(ctx)])
}

/**
 * The tools `init --fast` applies: the existing ones, with the fast mode settings in place of plain `lint.toml`.
 * `editorconfig` comes first, since `bun fmt` formats those settings by its file. It formats them once before it writes,
 * so a `[fmt]` value that `bun fmt` rejects stops the run before any file of the mode is written.
 */
export const FAST_MODE_TOOLS: Tool[] = TOOLS
  .filter(tool => FAST_MODE_TOOL_IDS.has(tool.id))
  .map((tool): Tool => {
    if (tool.id === 'editorconfig') {
      return {
        ...tool,
        apply: async (ctx) => {
          formatFastBlock(ctx)
          return tool.apply(ctx)
        },
      }
    }
    return tool.id === 'bun-lint-config' ? { ...tool, apply: applyFastSettings } : tool
  })
  .sort((a, b) => FAST_MODE_ORDER.indexOf(a.id) - FAST_MODE_ORDER.indexOf(b.id))
