import { mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { afterEach } from 'bun:test'

const NODE_MODULES = fileURLToPath(new URL('../../../../node_modules', import.meta.url))

/** Returns a function that creates a temporary project with the packages of this repository, removed after the test. */
export function useBunProjects(): () => string {
  const dirs: string[] = []
  afterEach(() => {
    dirs.splice(0).forEach(dir => rmSync(dir, { recursive: true, force: true }))
  })
  return () => {
    const dir = mkdtempSync(join(tmpdir(), 'bun-lint-config-'))
    dirs.push(dir)
    // Plugins resolve from the directory of bunfig.toml upward.
    symlinkSync(NODE_MODULES, join(dir, 'node_modules'))
    return dir
  }
}

/** Runs the Bun of this test run in `dir`. */
export function bunIn(dir: string, ...args: string[]) {
  const { exitCode, stdout, stderr } = Bun.spawnSync([process.execPath, ...args], { cwd: dir, env: { ...process.env, NO_COLOR: '1' } })
  return { exitCode, stdout: `${stdout}`, output: `${stdout}${stderr}` }
}
