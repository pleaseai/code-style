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

/**
 * Whether git ignores a file or directory inside the project. Each path on the way down is asked about in the repository
 * of its parent, so an ignored submodule or embedded repository counts, and outside git nothing is ignored. In a project
 * that is an ignored directory of its own repository, nothing counts as ignored either. That can report more than Bun
 * 1.5.0 loads there: `bun fmt` loads no nested config, and `bun lint` none below a directory that a pattern matches itself.
 */
export function gitIgnoreCheck(cwd: string): (path: string) => boolean {
  const known = new Map<string, boolean>()
  const ask = (path: string): boolean => {
    // Bun does not apply the global ignore file of the user, which an empty `core.excludesFile` switches off.
    const args = ['-C', dirname(path), '-c', 'core.excludesFile=', 'check-ignore', '-q', '--no-index', `./${basename(path)}`]
    const answer = known.get(path) ?? spawnSync('git', args).status === 0
    known.set(path, answer)
    return answer
  }
  // At the root of a repository or worktree, `ask(cwd)` asks the repository around it, so it cannot tell on its own.
  const isBelowRoot = (): boolean => spawnSync('git', ['-C', cwd, 'rev-parse', '--show-prefix'], { encoding: 'utf-8' }).stdout.trim() !== ''
  const ignoredItself = ask(cwd) && isBelowRoot()
  return (path) => {
    const chain = selfAndAncestors(path)
    return chain.slice(0, chain.indexOf(cwd)).reverse().some(ask) && !ignoredItself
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
    if (target?.isFile() && COMPONENT_FILE.test(entry.name)) {
      if (!hasUncheckedName(project, path)) {
        files.push(path)
      }
    }
    else if (entry.isSymbolicLink() && target?.isDirectory() && isReached(project, path) && !hasUncheckedName(project, path)) {
      links.push(path)
    }
  }
  return { files, links }
}

/** Adds the links whose target is not walked yet to `roots`. */
function addRoots(links: string[], targets: Set<string>, roots: string[]): void {
  for (const link of links) {
    const target = realpathSync(link)
    if (!targets.has(target)) {
      targets.add(target)
      roots.push(link)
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
  const isGitIgnored = gitIgnoreCheck(project)
  // The project, then the linked directories in it. Each target is walked once, so a cyclic link ends.
  const roots = [project]
  const targets = new Set([realpathSync(project)])
  for (const root of roots) {
    // git cannot answer for a path beyond a link, and about the target it would answer what Bun does not apply.
    const isIgnored = root === project ? isGitIgnored : () => false
    for (const reached of reachedDirs(project, root)) {
      const { files, links } = componentsAndLinks(project, reached)
      // The directory first: one answer covers all of its files.
      if (files.length > 0 && !isIgnored(reached.dir) && files.some(file => !isIgnored(file))) {
        return true
      }
      addRoots(links.filter(path => !isIgnored(path)), targets, roots)
    }
  }
  return false
}
