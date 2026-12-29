import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import process from 'node:process'

// The native binary from the @ast-grep/cli devDependency, skipping the JS shim
// (bun blocks its postinstall by default, and the shim then warns per call).
// Mirrors `astGrepBinary` in packages/cli/src/check/ast-grep.ts.
const require = createRequire(import.meta.url)
const CLI_DIR = dirname(require.resolve('@ast-grep/cli/package.json'))

function astGrepBinary(): string {
  try {
    const { resolveBinaryPath } = require(join(CLI_DIR, 'postinstall.js')) as { resolveBinaryPath: () => string | null }
    const native = resolveBinaryPath()
    if (native !== null && existsSync(native)) {
      return native
    }
  }
  catch {
    // Fall through to the shim.
  }
  return join(CLI_DIR, process.platform === 'win32' ? 'ast-grep.exe' : 'ast-grep')
}

const AST_GREP = astGrepBinary()

export interface AstGrepMatch {
  file: string
  ruleId: string
  severity: string
  range: { start: { line: number, column: number } }
}

export function createFixture(files: Record<string, string>) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'ast-grep-config-test-')))
  for (const [path, contents] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), contents)
  }
  return { root, cleanup: () => rmSync(root, { recursive: true, force: true }) }
}

/** Run `ast-grep scan` in `cwd` and return its matches, with `/` in every path. */
export function scanMatches(cwd: string, args: string[]): AstGrepMatch[] {
  const res = spawnSync(AST_GREP, ['scan', ...args, '--json=stream', '.'], { cwd, encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024 })
  const matches = (res.stdout ?? '').trim().split('\n').filter(Boolean).map((line) => {
    const match = JSON.parse(line) as AstGrepMatch
    return { ...match, file: match.file.replaceAll('\\', '/') }
  })
  // The scan exits with 1 when a rule with the severity `error` matches.
  const expected = matches.some(({ severity }) => severity === 'error') ? 1 : 0
  if ((res.error !== null && res.error !== undefined) || res.status !== expected) {
    throw new Error(`ast-grep scan failed (${AST_GREP}): ${res.error?.message ?? res.stderr}`)
  }
  return matches
}
