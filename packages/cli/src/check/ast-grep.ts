import type { SpawnSyncReturns } from 'node:child_process'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { AST_GREP_SPEC } from '../ast-grep-package.js'
import { readFileOrNull } from '../fs-utils.js'
import { AstGrepError, MissingDependencyError } from './errors.js'

/** Extraction rule files shipped in `extract/`, one per ast-grep language. */
export type ExtractLanguage = 'typescript' | 'tsx' | 'dart' | 'kotlin' | 'java' | 'rust'

/** One extraction match: the name node a rule in `extract/<lang>.yml` matched. */
export interface ExtractMatch {
  ruleId: string
  /** Path relative to the scanned root, `/`-separated. */
  file: string
  /** 1-based line of the match. */
  line: number
  text: string
  /** Captured single metavariables (`$SRC`, `$PATH`), when the rule has any. */
  vars: Record<string, string>
}

interface RawMatch {
  ruleId: string
  file: string
  text: string
  range: { start: { line: number } }
  metaVariables?: { single?: Record<string, { text: string }> }
}

const MISSING_BINARY = 'cannot resolve @ast-grep/cli from the checked project or this CLI. '
  + `Install it as a devDependency of the checked project: bun add -D "${AST_GREP_SPEC}"`
const MISSING_CONFIG = 'cannot resolve @pleaseai/ast-grep-config from this CLI or the checked project. '
  + 'It ships with @pleaseai/code-style; reinstall the CLI'

/** The ast-grep binary and the directory holding the extraction rules. */
export interface Toolchain {
  bin: string
  extractDir: string
}

/**
 * Resolution anchors for `roots`: the checked project first, in the given order
 * (its own pinned ast-grep version wins), then this CLI's install as a fallback.
 */
export function resolutionAnchors(...roots: string[]): string[] {
  return [...roots.map(root => join(root, 'package.json')), fileURLToPath(import.meta.url)]
}

function packageDir(name: string, anchor: string): string | null {
  try {
    return dirname(createRequire(anchor).resolve(`${name}/package.json`))
  }
  catch {
    return null
  }
}

/**
 * Locates the native ast-grep binary from `@ast-grep/cli` as seen from
 * `anchor`. Goes straight to the platform binary so a package manager that
 * blocked the postinstall step (bun does by default) does not add a warning
 * per call.
 */
function astGrepBinary(anchor: string): string | null {
  const cliDir = packageDir('@ast-grep/cli', anchor)
  if (cliDir === null) {
    return null
  }
  try {
    const { resolveBinaryPath } = createRequire(anchor)(join(cliDir, 'postinstall.js')) as {
      resolveBinaryPath: () => string | null
    }
    const native = resolveBinaryPath()
    if (native !== null && existsSync(native)) {
      return native
    }
  }
  catch {
    // Fall through to the shim.
  }
  const shim = join(cliDir, process.platform === 'win32' ? 'ast-grep.exe' : 'ast-grep')
  return existsSync(shim) ? shim : null
}

function firstResolved(anchors: string[], resolve: (anchor: string) => string | null): string | null {
  for (const anchor of anchors) {
    const found = resolve(anchor)
    if (found !== null) {
      return found
    }
  }
  return null
}

/**
 * Resolves the ast-grep binary and `@pleaseai/ast-grep-config/extract`.
 * The binary tries `anchors` in order (project first). The extract rules are an
 * implementation detail of `check` and must match this CLI's code, so they try
 * the anchors in reverse (this CLI's own copy first); the project's copy only
 * serves lint `rules/` and is a last-resort fallback here.
 */
export function resolveToolchain(anchors: string[]): Toolchain {
  const bin = firstResolved(anchors, astGrepBinary)
  if (bin === null) {
    throw new MissingDependencyError(MISSING_BINARY, '@ast-grep/cli')
  }
  const configDir = firstResolved([...anchors].reverse(), anchor => packageDir('@pleaseai/ast-grep-config', anchor))
  if (configDir === null) {
    throw new MissingDependencyError(MISSING_CONFIG, '@pleaseai/ast-grep-config')
  }
  return { bin, extractDir: join(configDir, 'extract') }
}

/**
 * One `--json=stream` line. A line that is not JSON means the output cannot be
 * trusted to be complete, and skipping it could drop a match and turn into a
 * wrong finding, so it fails the run with the offending line.
 */
function parseMatchLine(line: string): RawMatch {
  try {
    return JSON.parse(line) as RawMatch
  }
  catch {
    throw new AstGrepError(`unexpected ast-grep output (not a JSON match): ${line.length > 200 ? `${line.slice(0, 200)}…` : line}`)
  }
}

function spawnAstGrep(root: string, bin: string, args: string[]): SpawnSyncReturns<string> {
  const res = spawnSync(bin, args, {
    cwd: root,
    encoding: 'utf-8',
    maxBuffer: 512 * 1024 * 1024,
  })
  if (res.error !== null && res.error !== undefined) {
    throw new AstGrepError(`failed to run ast-grep (${bin}): ${res.error.message}`)
  }
  return res
}

/** Runs ast-grep in `root` and returns its output. */
function runAstGrep(root: string, bin: string, args: string[]): string {
  const res = spawnAstGrep(root, bin, args)
  // Its `run` command exits with 1 when nothing matches, like `grep`. A broken install can exit with 1 too, always.
  const foundNothing = args[0] === 'run' && res.status === 1 && res.stdout === '' && spawnAstGrep(root, bin, ['--version']).status === 0
  if (res.status !== 0 && !foundNothing) {
    throw new AstGrepError(`ast-grep exited with ${res.status}: ${res.stderr.trim()}`)
  }
  return res.stdout
}

function toRelativePath(path: string): string {
  return path.split('\\').join('/').replace(/^\.\//, '')
}

function parseMatches(stdout: string): ExtractMatch[] {
  const matches: ExtractMatch[] = []
  for (const line of stdout.split('\n')) {
    if (line.trim() === '') {
      continue
    }
    const raw = parseMatchLine(line)
    const vars: Record<string, string> = {}
    for (const [name, value] of Object.entries(raw.metaVariables?.single ?? {})) {
      vars[name] = value.text
    }
    matches.push({
      ruleId: raw.ruleId,
      file: toRelativePath(raw.file),
      line: raw.range.start.line + 1,
      text: raw.text,
      vars,
    })
  }
  return matches
}

/**
 * Runs `extract/<language>.yml` over `root` and returns every match. The
 * toolchain resolves from `anchorRoots` (default: `root`) before this CLI's install.
 */
export function runExtraction(root: string, language: ExtractLanguage, paths: string[] = ['.'], anchorRoots: string[] = [root]): ExtractMatch[] {
  const { bin, extractDir } = resolveToolchain(resolutionAnchors(...anchorRoots))
  return parseMatches(runAstGrep(root, bin, ['scan', '-c', join(extractDir, 'sgconfig.yml'), '--rule', join(extractDir, `${language}.yml`), '--json=stream', ...paths]))
}

/** Paths per ast-grep invocation, kept well under OS argv limits. */
export const BATCH_SIZE = 200

type CommentLanguage = 'ts' | 'tsx' | 'js' | 'json' | 'yaml'

function runKind(root: string, language: CommentLanguage, kind: string, args: string[]): string {
  const { bin, extractDir } = resolveToolchain(resolutionAnchors(root))
  return runAstGrep(root, bin, ['run', '-c', join(extractDir, 'components.sgconfig.yml'), '--kind', kind, '--lang', language, ...args])
}

function findFiles(root: string, language: CommentLanguage, kind: string, options: string[], text: RegExp): string[] {
  // ast-grep prints a path once for each script in the file.
  const matched = new Set(runKind(root, language, kind, ['--files-with-matches', ...options, '.']).split(/\r?\n/))
  return [...matched].filter(path => path !== '' && text.test(readFileOrNull(join(root, path)) ?? ''))
}

function findComments(root: string, language: CommentLanguage, options: string[], text: RegExp): ExtractMatch[] {
  // A match has the whole line of the comment, so the matches of a bundle on one line can be too large to read.
  const paths = findFiles(root, language, 'comment', options, text)
  const batches = Array.from({ length: Math.ceil(paths.length / BATCH_SIZE) }, (_, index) => paths.slice(index * BATCH_SIZE, (index + 1) * BATCH_SIZE))
  return batches.flatMap(batch => parseMatches(runKind(root, language, 'comment', ['--json=stream', '--', ...batch])))
}

// Bun does not read the global ignore file of the user, nor `.ignore`.
const BUN_FILES = ['hidden', 'global', 'dot'].flatMap(kind => ['--no-ignore', kind])

function exclude(ignorePatterns: string[]): string[] {
  return ['**/.git', ...ignorePatterns].flatMap(pattern => ['--globs', `!${pattern}`])
}

/**
 * The comments in the scripts below `root`, of the files that contain `text`. These are files `bun lint` checks: also in
 * hidden directories and behind symlinks, but not what git or `ignorePatterns` exclude. HTML files are included, which
 * `bun lint` does not check. A symlink to a directory above `root` is not followed, although `bun lint` does.
 *
 * This is `ast-grep run`, because an `ast-grep-ignore` comment of the project would hide matches of `ast-grep scan`.
 */
export function extractComments(root: string, ignorePatterns: string[], text: RegExp): Array<Pick<ExtractMatch, 'file' | 'line' | 'text'>> {
  const options = ['--follow', ...BUN_FILES, ...exclude(ignorePatterns)]
  const comments = (['ts', 'tsx', 'js'] as const).flatMap(language => findComments(root, language, options, text))
  // The config has some scripts read in two languages.
  return [...new Map(comments.map(comment => [`${comment.file}:${comment.line}:${comment.text}`, comment])).values()]
}

export function extractYamlComments(root: string, ignorePatterns: string[], text: RegExp): Array<Pick<ExtractMatch, 'file' | 'line' | 'text'>> {
  return findComments(root, 'yaml', ['--no-ignore', 'hidden', ...exclude(ignorePatterns)], text)
}

/** A symlink to a file is left out, although `bun lint` checks it: `--follow` would follow directories too, which it does not. */
export function findJsonFiles(root: string, ignorePatterns: string[], text: RegExp): string[] {
  return findFiles(root, 'json', 'document', [...BUN_FILES, ...exclude(ignorePatterns)], text).map(toRelativePath)
}
