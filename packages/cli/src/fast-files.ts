import type { SpawnSyncReturns } from 'node:child_process'
import type { Dirent, Stats } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { readdirSync, realpathSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { selfAndAncestors } from './fs-utils.js'

// The directories in the `ignorePatterns` of the mode. Neither command loads a config or checks a file there.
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
// The file patterns in the `ignorePatterns` of the mode that can match a component file, or a directory above one.
const UNCHECKED_NAME = /^LICENSE|\.min\.|^vite\.config\..*\.timestamp-/

export function readDir(dir: string): Dirent[] {
  try {
    return readdirSync(dir, { withFileTypes: true })
  }
  catch {
    return []
  }
}

export interface IgnoreCheck {
  isIgnored: (path: string) => boolean
  /** Whether all of these entries of a directory are ignored. One process answers for up to `MAX_IGNORE_ARGS` of them. */
  areAllIgnored: (dir: string, paths: string[]) => boolean
}

// Keeps the command below the shortest limit, about 32,000 characters on Windows, where a name has at most 255.
const MAX_IGNORE_ARGS = 100

const NOTHING_IGNORED: IgnoreCheck = { isIgnored: () => false, areAllIgnored: () => false }

function git(dir: string, args: string[]): SpawnSyncReturns<string> {
  return spawnSync('git', ['-C', dir, ...args], { encoding: 'utf-8' })
}

// Bun does not apply the global ignore file of the user, which an empty `core.excludesFile` switches off.
function checkIgnore(dir: string, paths: string[], settings: string[]): SpawnSyncReturns<string> {
  return git(dir, ['-c', 'core.excludesFile=', ...settings, 'check-ignore', '--no-index', ...paths.map(path => `./${basename(path)}`)])
}

/**
 * Whether git ignores a file or directory inside the project. Each path on the way down is asked about in the repository
 * of its parent, so an ignored submodule or embedded repository counts, and outside git nothing is ignored. In a project
 * that is an ignored directory of its own repository, nothing counts as ignored either. That can report more than Bun
 * 1.5.0 loads there: `bun fmt` loads no nested config, and `bun lint` none below a directory that a pattern matches itself.
 *
 * `settings` are options for git, before the name of its command.
 */
export function gitIgnoreCheck(cwd: string, settings: string[] = []): IgnoreCheck {
  const known = new Map<string, boolean>()
  const ask = (path: string): boolean => {
    const answer = known.get(path) ?? checkIgnore(dirname(path), [path], settings).status === 0
    known.set(path, answer)
    return answer
  }
  // At the root of a repository or worktree, `ask(cwd)` asks the repository around it, so it cannot tell on its own.
  if (ask(cwd) && git(cwd, ['rev-parse', '--show-prefix']).stdout.trim() !== '') {
    return NOTHING_IGNORED
  }
  const isIgnored = (path: string): boolean => {
    const chain = selfAndAncestors(path)
    return chain.slice(0, chain.indexOf(cwd)).reverse().some(ask)
  }
  return {
    isIgnored,
    areAllIgnored: (dir, paths) => {
      if (isIgnored(dir)) {
        return true
      }
      for (let i = 0; i < paths.length; i += MAX_IGNORE_ARGS) {
        const some = paths.slice(i, i + MAX_IGNORE_ARGS)
        // git prints one line for each ignored path, with a line break in a name escaped.
        const { stdout } = checkIgnore(dir, some, settings)
        if (stdout?.split('\n').filter(Boolean).length !== some.length) {
          return false
        }
      }
      return true
    },
  }
}

/** Whether the `ignorePatterns` of the mode leave a directory inside the project to be checked. */
function isReached(cwd: string, dir: string): boolean {
  const path = `${relative(cwd, dir).split(sep).join('/')}/`
  return !UNCHECKED_DIRS.has(basename(dir)) && !UNCHECKED_PATH.test(path)
}

/** The project directory and the ones inside it that `bun lint` and `bun fmt` reach, apart from what git ignores. */
export function* reachedDirs(cwd: string, dir = cwd): Generator<{ dir: string, entries: Dirent[] }> {
  const entries = readDir(dir)
  yield { dir, entries }
  for (const entry of entries) {
    const inside = join(dir, entry.name)
    // A symlink to a directory is not one here, so the walk cannot run in a circle.
    if (entry.isDirectory() && isReached(cwd, inside)) {
      yield* reachedDirs(cwd, inside)
    }
  }
}

// `bun lint` matches the case of an ignored name. git does not by default on macOS and Windows, and
// neither does `bun fmt` there.
const MATCH_CASE = ['-c', 'core.ignorecase=false']

const COMPONENT_FILE = /\.(?:vue|svelte|astro)$/

function statOrNull(path: string): Stats | null {
  try {
    return statSync(path)
  }
  catch {
    // A dangling or cyclic link.
    return null
  }
}

interface Reached {
  dir: string
  entries: Dirent[]
}

interface Found {
  files: string[]
  links: string[]
}

/** Whether a file pattern of the mode matches the path, or a directory above it inside the project. */
function hasUncheckedName(project: string, path: string): boolean {
  return relative(project, path).split(sep).some(name => UNCHECKED_NAME.test(name))
}

/** The component files of a directory, and the linked directories in it that are not ignored by name. */
function componentsAndLinks(project: string, { dir, entries }: Reached): Found {
  const files: string[] = []
  const links: string[] = []
  for (const entry of entries) {
    const path = join(dir, entry.name)
    const target = entry.isSymbolicLink() ? statOrNull(path) : entry
    if (hasUncheckedName(project, path)) {
      continue
    }
    if (target?.isFile() && COMPONENT_FILE.test(entry.name)) {
      files.push(path)
    }
    else if (entry.isSymbolicLink() && target?.isDirectory() && isReached(project, path)) {
      links.push(path)
    }
  }
  return { files, links }
}

/** Adds the links whose target is not walked yet to `roots`, which holds each root by its target. */
function addRoots(links: string[], roots: Map<string, string>): void {
  for (const link of links) {
    const target = realpathSync(link)
    if (!roots.has(target)) {
      roots.set(target, link)
    }
  }
}

/**
 * Whether the project has a Vue, Svelte, or Astro file that `bun lint` would check, also behind a symlink. Outside a
 * git repository, and for the files in a linked directory, it can count a file that a .gitignore makes Bun ignore,
 * which only adds a command that checks nothing. The same is so for a file that only .eslintignore excludes.
 *
 * It can also miss a file: .eslintignore is not read, so one that git ignores and a `!` there includes again is not
 * counted. And a directory with several links is walked through the first one only, so a file that is ignored under the
 * path of that link alone, such as `skills/` behind a link whose name starts with a dot, is missed.
 */
export function hasComponentFiles(cwd: string): boolean {
  const project = resolve(cwd)
  const gitIgnore = gitIgnoreCheck(project, MATCH_CASE)
  // The project, then the linked directories in it. Each target is walked once, so a cyclic link ends.
  const roots = new Map([[realpathSync(project), project]])
  for (const root of roots.values()) {
    // git cannot answer for a path beyond a link, and about the target it would answer what Bun does not apply.
    const { isIgnored, areAllIgnored } = root === project ? gitIgnore : NOTHING_IGNORED
    for (const reached of reachedDirs(project, root)) {
      const { files, links } = componentsAndLinks(project, reached)
      if (files.length > 0 && !areAllIgnored(reached.dir, files)) {
        return true
      }
      addRoots(links.filter(path => !isIgnored(path)), roots)
    }
  }
  return false
}
