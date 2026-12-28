import type { Dirent } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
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
    const args = ['-C', dirname(path), 'check-ignore', '-q', '--no-index', `./${basename(path)}`]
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

/** The project directory and the ones inside it that `bun lint` and `bun fmt` reach, apart from what git ignores. */
export function* reachedDirs(cwd: string, dir = cwd): Generator<{ dir: string, entries: Dirent[] }> {
  const entries = readDir(dir)
  yield { dir, entries }
  for (const entry of entries) {
    const inside = join(dir, entry.name)
    const path = `${relative(cwd, inside).split(sep).join('/')}/`
    // A symlink to a directory is not one here, so the walk cannot run in a circle.
    if (entry.isDirectory() && !UNCHECKED_DIRS.has(entry.name) && !UNCHECKED_PATH.test(path)) {
      yield* reachedDirs(cwd, inside)
    }
  }
}

const COMPONENT_FILE = /\.(?:vue|svelte|astro)$/

/** Whether the project has a Vue, Svelte, or Astro file that `bun lint` would check. */
export function hasComponentFiles(cwd: string): boolean {
  const project = resolve(cwd)
  const isIgnored = gitIgnoreCheck(project)
  for (const { dir, entries } of reachedDirs(project)) {
    const files = entries.filter(entry => entry.isFile() && COMPONENT_FILE.test(entry.name))
    // The directory first: one answer covers all of its files.
    if (files.length > 0 && !isIgnored(dir) && files.some(file => !isIgnored(join(dir, file.name)))) {
      return true
    }
  }
  return false
}
