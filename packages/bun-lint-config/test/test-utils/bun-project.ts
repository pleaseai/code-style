import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { afterEach } from 'bun:test'

const NODE_MODULES = fileURLToPath(new URL('../../../../node_modules', import.meta.url))

/** Creates a temporary project with the packages of this repository. The caller removes it. */
export function createBunProject(files: Record<string, string> = {}): string {
  const dir = createProject(files)
  // Plugins resolve from the directory of bunfig.toml upward.
  symlinkSync(NODE_MODULES, join(dir, 'node_modules'))
  return dir
}

/** Creates a temporary project without any package. The caller removes it. */
export function createProject(files: Record<string, string> = {}): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'bun-lint-config-')))
  for (const [file, code] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true })
    writeFileSync(join(dir, file), code)
  }
  return dir
}

/** Returns `create` for the tests of a file, with each project removed after its test. */
export function useBunProjects(create = createBunProject): typeof createBunProject {
  const dirs: string[] = []
  afterEach(() => {
    dirs.splice(0).forEach(dir => rmSync(dir, { recursive: true, force: true }))
  })
  return (files) => {
    const dir = create(files)
    dirs.push(dir)
    return dir
  }
}

export function readFiles(dir: string, names: string[]): Record<string, string> {
  return Object.fromEntries(names.map(name => [name, readFileSync(join(dir, name), 'utf-8')]))
}

/** Runs the Bun of this test run in `dir`. */
export function bunIn(dir: string, ...args: string[]) {
  const { exitCode, stdout, stderr } = Bun.spawnSync([process.execPath, ...args], { cwd: dir, env: { ...process.env, NO_COLOR: '1' } })
  return { exitCode, stdout: `${stdout}`, output: `${stdout}${stderr}` }
}

/** Like `bunIn`, but several can run at once. */
export async function bunInAsync(dir: string, ...args: string[]) {
  const child = Bun.spawn([process.execPath, ...args], { cwd: dir, env: { ...process.env, NO_COLOR: '1' }, stdout: 'pipe', stderr: 'pipe' })
  const [stdout, stderr, exitCode] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
  return { exitCode, stdout, stderr }
}
