import type { PackageJson } from '../../src/fs-utils.js'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, expect } from 'bun:test'
import { FAST_MODE_TOOLS } from '../../src/fast-mode.js'

/** The commands of the `lint` script for data files, written out so that the tests do not take them from the code. */
export const DATA_LINT = 'bun -c=node_modules/@pleaseai/bun-lint-config/data.toml lint --no-script --flavor eslint --config node_modules/@pleaseai/bun-lint-config/data.config.mjs --no-error-on-unmatched-pattern "**/*.{json,jsonc,json5,md}"'
export const YAML_LINT = 'ast-grep scan -c node_modules/@pleaseai/ast-grep-config/yaml.sgconfig.yml --no-ignore hidden'

const CLI = fileURLToPath(new URL('../../src/index.ts', import.meta.url))
const PACKAGES = fileURLToPath(new URL('../../..', import.meta.url))
export const hasBunFmt = Bun.semver.satisfies(Bun.version, '>=1.5.0')

export const root = join(tmpdir(), `pleaseai-cli-fast-${crypto.randomUUID()}`)
export const dir = join(root, 'app')
export const bin = join(root, 'bin')

/** Gives each test a fresh project `dir` inside `root`, with a `pnpm` stub in `bin`. */
export function useFastProject(): void {
  beforeEach(() => {
    mkdirSync(dir, { recursive: true })
    mkdirSync(bin)
    // The package manager only records its arguments; the packages are copied in by `installPackages`.
    writeFileSync(join(bin, 'pnpm'), `#!/bin/sh\necho "$@" >> "${join(root, 'install.txt')}"\n`, { mode: 0o755 })
    write('pnpm-lock.yaml', '')
    write('package.json', '{\n  "name": "app"\n}\n')
    write('index.ts', 'export const answer = 42\n')
    write('.gitignore', 'node_modules\n')
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })
}

export function write(name: string, content: string): void {
  writeFileSync(join(dir, name), content)
}

export function read(name: string): string {
  return readFileSync(join(dir, name), 'utf-8')
}

export function installPackages(): void {
  const files = ['bun-lint-config/lint.toml', 'bun-lint-config/lint-fmt.toml', 'bun-lint-config/fmt.toml', 'bun-lint-config/lint-plugins.toml', 'bun-lint-config/rule-names.json', 'bun-lint-config/package.json', 'bun-lint-config/data.toml', 'bun-lint-config/data.config.mjs', 'editorconfig/.editorconfig', 'ast-grep-config/rules', 'ast-grep-config/yaml', 'ast-grep-config/yaml.sgconfig.yml']
  for (const file of files) {
    cpSync(join(PACKAGES, file), join(dir, 'node_modules/@pleaseai', file), { recursive: true })
  }
}

/** Makes `dir` a repository inside a directory that the one around it ignores, whose own `*` rule ignores a config. */
export function nestRepositoryInIgnoredDir(): void {
  spawnSync('git', ['init', '-q'], { cwd: root })
  writeFileSync(join(root, '.gitignore'), 'app/\n')
  spawnSync('git', ['init', '-q'], { cwd: dir })
  write('.gitignore', '*\n!/src\n!/index.ts\n')
  mkdirSync(join(dir, 'ignored'))
  write('ignored/eslint.config.js', '')
}

/** Puts a `bun` that only answers `--version` into `into`, by default before the real one on `PATH`. */
export function stubBun(version: string, into = bin): void {
  mkdirSync(into, { recursive: true })
  writeFileSync(join(into, 'bun'), `#!/bin/sh\necho ${version}\n`, { mode: 0o755 })
}

export function run(args: string[], options: { cwd?: string, path?: string, bunArgs?: string[], env?: Record<string, string>, cli?: string } = {}) {
  const env = { ...process.env, LC_ALL: 'en_US.UTF-8', PATH: options.path ?? `${bin}:${process.env.PATH}`, ...options.env }
  const res = spawnSync(process.execPath, [...options.bunArgs ?? [], options.cli ?? CLI, ...args], { cwd: options.cwd ?? dir, encoding: 'utf-8', env, stdio: ['ignore', 'pipe', 'pipe'] })
  return { status: res.status, stdout: res.stdout, stderr: res.stderr }
}

/** Runs the Bun of this test run, which package scripts find too, next to the `ast-grep` of this repository. */
export function bun(...args: string[]) {
  const path = [dirname(process.execPath), join(PACKAGES, '../node_modules/.bin'), process.env.PATH].join(delimiter)
  return spawnSync(process.execPath, args, { cwd: dir, encoding: 'utf-8', env: { ...process.env, PATH: path }, timeout: 20_000 })
}

export function snapshot(path = root) {
  const files = new Map<string, string>()
  for (const name of readdirSync(path, { recursive: true, encoding: 'utf-8' })) {
    const file = join(path, name)
    if (!name.includes('node_modules') && !name.endsWith('install.txt') && statSync(file).isFile()) {
      files.set(name, readFileSync(file, 'utf-8'))
    }
  }
  return files
}

export function setUp(): void {
  installPackages()
  const res = run(['init', '--fast', '--yes'])
  expect(res.stderr).toBe('')
  expect(res.status).toBe(0)
}

/** Copies this CLI to where it does not find the `ast-grep` of this repository, and returns its entry point. */
export function copyCliWithoutAstGrep(): string {
  const source = join(PACKAGES, 'cli')
  const copy = join(root, 'cli')
  cpSync(join(source, 'src'), join(copy, 'src'), { recursive: true })
  cpSync(join(source, 'package.json'), join(copy, 'package.json'))
  const { dependencies } = JSON.parse(readFileSync(join(source, 'package.json'), 'utf-8')) as { dependencies: Record<string, string> }
  for (const name of Object.keys(dependencies)) {
    const link = join(copy, 'node_modules', name)
    mkdirSync(dirname(link), { recursive: true })
    symlinkSync(join(PACKAGES, '../node_modules', name), link)
  }
  return join(copy, 'src/index.ts')
}

/** The `doctor` lines that are not OK. */
export function problems(options: { path?: string } = {}): string[] {
  const res = run(['doctor'], options)
  expect(res.status).toBe(0)
  return res.stdout.split('\n').filter(line => /missing|Conflict|differs|not selected|too old|no `bun`|disable comments\. Use|No disable comment works|`eslint-disable` comments|not checked|does not check/.test(line))
}

export function declarePackages(): void {
  const pkg = JSON.parse(read('package.json')) as PackageJson
  const names = FAST_MODE_TOOLS.flatMap(tool => tool.packages)
  write('package.json', JSON.stringify({ ...pkg, devDependencies: Object.fromEntries(names.map(name => [name, '*'])) }))
}

export const PLUGIN_PACKAGES = Object.entries(
  (JSON.parse(readFileSync(join(PACKAGES, 'bun-lint-config/package.json'), 'utf-8')) as { pluginPackages: Record<string, string> }).pluginPackages,
)

/** Links the plugin packages of this repository into the project, as `node_modules` of an install would hold them. */
export function installPluginPackages(): void {
  for (const [name] of PLUGIN_PACKAGES) {
    const link = join(dir, 'node_modules', name)
    mkdirSync(dirname(link), { recursive: true })
    symlinkSync(join(PACKAGES, '../node_modules', name), link)
  }
}

/** A `pnpm` that also lists the plugin packages it was given in `devDependencies`, as the real one does. It leaves out the packages of the tools. */
export function recordDependencies(): void {
  const script = join(root, 'add.js')
  writeFileSync(script, `const fs = require('fs')
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf-8'))
for (const spec of process.argv.slice(2)) {
  const at = spec.indexOf('@', 1)
  if (at > 0 && !['@ast-grep/cli', '@pleaseai/ast-grep-config'].includes(spec.slice(0, at))) pkg.devDependencies = { ...pkg.devDependencies, [spec.slice(0, at)]: spec.slice(at + 1) }
  if (spec.startsWith('typescript@') && !fs.existsSync('node_modules/typescript')) {
    fs.symlinkSync(${JSON.stringify(join(PACKAGES, '../node_modules/typescript'))}, 'node_modules/typescript')
  }
}
fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\\n')
`)
  writeFileSync(join(bin, 'pnpm'), `#!/bin/sh\necho "$@" >> "${join(root, 'install.txt')}"\nexec "${process.execPath}" "${script}" "$@"\n`, { mode: 0o755 })
}
