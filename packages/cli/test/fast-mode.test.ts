import type { PackageJson } from '../src/fs-utils.js'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import * as prompts from '@clack/prompts'
import { beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { FAST_MODE_TOOLS, fastModeConflicts } from '../src/fast-mode.js'
import { fastModeScripts } from '../src/fast-scripts.js'
import { bin, bun, declarePackages, dir, hasBunFmt, installPackages, nestRepositoryInIgnoredDir, problems, read, root, run, setUp, snapshot, stubBun, useFastProject, write } from './test-utils/fast-project.js'

const ESLINT_AND_PRETTIER = /eslint|prettier/

useFastProject()

describe.skipIf(!hasBunFmt)('init --fast', () => {
  test('sets up a project whose lint and format check pass, without ESLint or Prettier', () => {
    setUp()
    expect((JSON.parse(read('package.json')) as PackageJson).scripts).toEqual(fastModeScripts(dir, false))
    expect(readFileSync(join(root, 'install.txt'), 'utf-8')).not.toMatch(ESLINT_AND_PRETTIER)
    expect(read('sgconfig.yml')).not.toContain('quality')

    const check = bun('run', 'format:check')
    expect(check.stdout + check.stderr).toContain('files are formatted')
    expect(check.status).toBe(0)
    expect(bun('run', 'lint').status).toBe(0)
    write('bad.ts', 'export default 1\n')
    expect(bun('run', 'lint').stdout).toContain('no-default-export')
    write('bad.ts', 'var x = 1\nexport { x }\n')
    expect(bun('run', 'lint').stdout).toContain('no-var')
  })

  test('changes no file when it runs again, also after `bun fmt` and without --fast', () => {
    setUp()
    const first = snapshot()
    expect(run(['init', '--fast', '--yes']).status).toBe(0)
    expect(snapshot()).toEqual(first)

    expect(bun('fmt', '--no-script').status).toBe(0)
    expect(snapshot()).toEqual(first)

    expect(run(['init', '--yes']).status).toBe(0)
    expect(snapshot()).toEqual(first)
    expect(readFileSync(join(root, 'install.txt'), 'utf-8')).not.toMatch(ESLINT_AND_PRETTIER)
  })

  test('replaces the block of the plain bun lint setup', () => {
    write('bunfig.toml', '[install]\nexact = true\n\n# >>> @pleaseai/bun-lint-config\n[lint.rules]\nindent = "error"\n# <<< @pleaseai/bun-lint-config\n')
    setUp()
    expect(read('bunfig.toml')).toStartWith('[install]\nexact = true\n\n# >>> @pleaseai/bun-lint-config\n# Mode: fast lint')
    expect(read('bunfig.toml').match(/# >>> /g)).toHaveLength(1)
    expect(read('bunfig.toml')).not.toContain('indent = "error"')
  })

  for (const { name, eol } of [{ name: 'LF', eol: '\n' }, { name: 'CRLF', eol: '\r\n' }]) {
    test(`keeps a project's own [fmt] table and adds only the lint settings (${name})`, () => {
      const own = ['[fmt]', 'printWidth = 80', ''].join(eol)
      write('bunfig.toml', own)
      setUp()
      const text = read('bunfig.toml')
      expect(text).toStartWith(own)
      expect(text.match(/\[fmt\]/g)).toHaveLength(1)
      expect(text).toContain('[lint.rules]')
      expect(text.split('\n').every(line => line === '' || line.endsWith('\r') === (eol === '\r\n'))).toBe(true)

      expect(run(['init', '--fast', '--yes']).status).toBe(0)
      expect(read('bunfig.toml')).toBe(text)
    })
  }

  for (const { name, eol } of [{ name: 'LF', eol: '\n' }, { name: 'CRLF', eol: '\r\n' }]) {
    test(`stays parseable and stable with endOfLine = "crlf" (${name} bunfig.toml)`, () => {
      write('bunfig.toml', ['[fmt]', 'endOfLine = "crlf"', ''].join(eol))
      setUp()
      expect(read('bunfig.toml')).not.toContain('\r\r')
      expect(read('bunfig.toml').split('\n').every(line => line === '' || line.endsWith('\r') === (eol === '\r\n'))).toBe(true)

      expect(bun('fmt', '--no-script').status).toBe(0)
      const formatted = snapshot()
      expect(run(['init', '--fast', '--yes']).status).toBe(0)
      expect(snapshot()).toEqual(formatted)
      expect(bun('lint', '--no-script').status).toBe(0)
    })
  }

  test('keeps the AGENTS.md block and guides that `bun fmt` wrapped by the project\'s own [fmt] table', () => {
    write('bunfig.toml', '[fmt]\nproseWrap = "always"\nprintWidth = 60\n')
    setUp()
    const unwrapped = read('AGENTS.md')
    expect(bun('fmt', '--no-script').status).toBe(0)
    expect(read('AGENTS.md')).not.toBe(unwrapped)
    const formatted = snapshot()
    expect(run(['init', '--fast', '--yes']).status).toBe(0)
    expect(snapshot()).toEqual(formatted)

    write('AGENTS.md', read('AGENTS.md').replace('Conventional', 'Unconventional'))
    write('.agents/code-style/general.md', `${read('.agents/code-style/general.md')}stale\n`)
    expect(run(['init', '--fast', '--yes']).status).toBe(0)
    expect(read('AGENTS.md')).toContain('- Conventional Commits')
    expect(read('.agents/code-style/general.md')).not.toContain('stale')
  })

  test('keeps the AGENTS.md block and guides whose table delimiters `bun fmt` shortened', () => {
    write('bunfig.toml', '[fmt]\nproseWrap = "never"\n')
    setUp()
    const unformatted = read('.agents/code-style/NOTICE.md')
    expect(bun('fmt', '--no-script').status).toBe(0)
    expect(read('.agents/code-style/NOTICE.md')).toContain('| --- |')
    expect(unformatted).not.toContain('| --- |')
    const formatted = snapshot()
    expect(run(['init', '--fast', '--yes']).status).toBe(0)
    expect(snapshot()).toEqual(formatted)
  })

  test('formats the block with the bun the project directory selects', () => {
    const shim = `#!/bin/sh\nif [ -f pnpm-lock.yaml ]; then exec "${process.execPath}" "$@"; fi\necho 'Script not found "fmt"' >&2\nexit 1\n`
    writeFileSync(join(bin, 'bun'), shim, { mode: 0o755 })
    setUp()
    expect(read('bunfig.toml')).toContain('[lint.rules]')
  })

  test('points to the packages hoisted to the workspace root', () => {
    installPackages()
    const pkg = join(dir, 'packages/lib')
    mkdirSync(pkg, { recursive: true })
    writeFileSync(join(pkg, 'package.json'), '{}')
    writeFileSync(join(pkg, 'pnpm-lock.yaml'), '')
    const rules = join(dir, 'node_modules/@pleaseai/ast-grep-config/rules')
    mkdirSync(rules, { recursive: true })
    writeFileSync(join(pkg, 'sgconfig.yml'), 'ruleDirs:\n  - node_modules/@pleaseai/ast-grep-config/rules\n')

    expect(run(['init', '--fast', '--yes'], { cwd: pkg }).status).toBe(0)
    expect(readFileSync(join(pkg, 'sgconfig.yml'), 'utf-8')).toContain('  - ../../node_modules/@pleaseai/ast-grep-config/rules\n')
    expect(readFileSync(join(pkg, '.editorconfig'), 'utf-8')).toBe(read('node_modules/@pleaseai/editorconfig/.editorconfig'))

    const first = snapshot()
    expect(run(['init', '--fast', '--yes'], { cwd: pkg }).stdout).not.toContain('sgconfig.yml')
    expect(snapshot()).toEqual(first)
  })

  test('keeps the [fmt] table that a workspace package inherits from the root bunfig.toml', () => {
    installPackages()
    write('bunfig.toml', '[fmt]\nprintWidth = 40\nsemi = true\n')
    const pkg = join(dir, 'packages/lib')
    mkdirSync(pkg, { recursive: true })
    writeFileSync(join(pkg, 'package.json'), '{}')
    writeFileSync(join(pkg, 'pnpm-lock.yaml'), '')

    expect(run(['init', '--fast', '--yes'], { cwd: pkg }).status).toBe(0)
    const text = readFileSync(join(pkg, 'bunfig.toml'), 'utf-8')
    expect(text).toContain('[lint.rules]')
    expect(text).not.toMatch(/^\[fmt\]/m)

    expect(spawnSync(process.execPath, ['fmt', '--no-script'], { cwd: pkg, timeout: 20_000 }).status).toBe(0)
    const formatted = snapshot()
    expect(run(['init', '--fast', '--yes'], { cwd: pkg }).status).toBe(0)
    expect(snapshot()).toEqual(formatted)
    expect(run(['doctor'], { cwd: pkg }).stdout).toContain('bunfig.toml [fmt]: OK')
  })

  test('keeps a [[lint.overrides]] table after the block', () => {
    setUp()
    const own = '\n[[lint.overrides]]\nfiles = ["*.test.ts"]\n\n[lint.overrides.rules]\nno-var = "off"\n'
    write('bunfig.toml', `${read('bunfig.toml').replace('no-var = "error"', 'no-var = "warn"')}${own}`)
    expect(run(['init', '--fast', '--yes']).status).toBe(0)
    expect(read('bunfig.toml')).toContain('no-var = "error"')
    expect(read('bunfig.toml')).toEndWith(own)
  })

  test('keeps the strict settings added after the block, which lint then applies', () => {
    setUp()
    const strict = readFileSync(new URL('../../bun-lint-config/strict.toml', import.meta.url), 'utf-8')
    write('isUnset.ts', 'export const isUnset = (value: unknown) => value == null\n')
    expect(bun('run', 'lint').status).toBe(0)

    write('bunfig.toml', `${read('bunfig.toml')}\n${strict}`)
    const before = snapshot()
    expect(run(['init', '--fast', '--yes']).status).toBe(0)
    expect(snapshot()).toEqual(before)
    expect(bun('run', 'lint').stdout).toContain('eqeqeq')
    expect(bun('run', 'format:check').status).toBe(0)
  })

  test('keeps the shared [fmt] table next to [[fmt.overrides]] tables after the block', () => {
    setUp()
    const own = '\n[[fmt.overrides]]\nfiles = ["*.test.ts"]\n\n[fmt.overrides.options]\nsemi = true\n'
    write('bunfig.toml', `${read('bunfig.toml')}${own}`)
    const before = snapshot()
    expect(run(['init', '--fast', '--yes']).status).toBe(0)
    expect(read('bunfig.toml')).toContain('\n[fmt]\n')
    expect(snapshot()).toEqual(before)
  })

  test('switches to a [fmt] table written above the block, with bun as the package manager', () => {
    setUp()
    // `add` only loads the project's bunfig.toml, as the real one does before it installs.
    const shim = `#!/bin/sh\nif [ "$1" = add ]; then exec "${process.execPath}" -e 0; fi\nexec "${process.execPath}" "$@"\n`
    writeFileSync(join(bin, 'bun'), shim, { mode: 0o755 })
    rmSync(join(dir, 'pnpm-lock.yaml'))
    write('bun.lock', '')
    write('bunfig.toml', `[fmt]\nprintWidth = 80\n\n${read('bunfig.toml')}`)

    // The CLI runs on Node.js, which does not read bunfig.toml; `--config` keeps this `bun` from reading it too.
    writeFileSync(join(root, 'empty.toml'), '')
    const res = run(['init', '--fast', '--yes'], { bunArgs: [`--config=${join(root, 'empty.toml')}`] })
    expect(res.stderr).toBe('')
    expect(res.status).toBe(0)
    expect(read('bunfig.toml').match(/^\[fmt\]/gm)).toHaveLength(1)
    expect(read('bunfig.toml')).toContain('[lint.rules]')
    expect(bun('-e', '0').status).toBe(0)
  })

  test('writes no file of the mode when bun fmt rejects the [fmt] table', () => {
    installPackages()
    write('bunfig.toml', '[fmt]\nprintWidth = "wide"\n')
    const before = snapshot()
    expect(run(['init', '--fast', '--yes']).status).toBe(1)
    expect(snapshot()).toEqual(before)
  })

  test('formats the block by a kept .editorconfig, which a second run keeps', async () => {
    installPackages()
    write('.editorconfig', 'root = true\n\n[*]\nindent_style = tab\n')
    write('bunfig.toml', '[fmt]\nprintWidth = 80\n')
    const confirm = spyOn(prompts, 'confirm').mockResolvedValue(false)
    async function apply(): Promise<void> {
      for (const tool of FAST_MODE_TOOLS.filter(({ id }) => id === 'editorconfig' || id === 'bun-lint-config')) {
        await tool.apply({ cwd: dir, autoAccept: false, fast: true })
      }
    }
    try {
      await apply()
      const first = snapshot()
      expect(read('bunfig.toml')).toContain('\n\t')
      expect(bun('fmt', '--no-script', '--check', 'bunfig.toml').status).toBe(0)
      await apply()
      expect(snapshot()).toEqual(first)
    }
    finally {
      confirm.mockRestore()
    }
  })

  test('keeps a declined script and adds the missing ones', async () => {
    installPackages()
    write('package.json', '{\n  "scripts": {\n    "lint": "my-lint"\n  }\n}\n')
    const confirm = spyOn(prompts, 'confirm').mockResolvedValue(false)
    try {
      const tool = FAST_MODE_TOOLS.find(({ id }) => id === 'bun-lint-config')
      const result = await tool?.apply({ cwd: dir, autoAccept: false, fast: true })
      expect(result?.skipped).toEqual(['package.json#scripts.lint'])
    }
    finally {
      confirm.mockRestore()
    }
    expect((JSON.parse(read('package.json')) as PackageJson).scripts).toEqual({ ...fastModeScripts(dir, false), lint: 'my-lint' })
  })
})

describe('init without --fast', () => {
  test('--yes still sets up ESLint and Prettier and adds no scripts', () => {
    installPackages()
    expect(run(['init', '--yes']).status).toBe(0)
    expect(readFileSync(join(root, 'install.txt'), 'utf-8')).toContain('@pleaseai/eslint-config eslint')
    const pkg = JSON.parse(read('package.json')) as PackageJson
    expect(pkg.prettier).toBe('@pleaseai/prettier-config')
    expect(pkg.scripts).toBeUndefined()
    expect([...snapshot(dir).keys()]).toContain('eslint.config.mjs')
    expect([...snapshot(dir).keys()]).not.toContain('bunfig.toml')
    expect(read('AGENTS.md')).toContain('- Formatter: `@pleaseai/eslint-config`')
  })
})

describe('init --fast stops before any change', () => {
  function expectStop(message: string, cwd = dir): void {
    const before = snapshot()
    const res = run(['init', '--fast', '--yes'], { cwd })
    expect(res.stderr).toContain(message)
    expect(res.status).toBe(1)
    expect(snapshot()).toEqual(before)
    expect(readdirSync(root)).not.toContain('install.txt')
  }

  beforeEach(() => {
    installPackages()
    stubBun('1.5.0')
  })

  for (const name of ['eslint.config.mjs', '.eslintrc.json', '.oxlintrc.json', '.prettierrc', 'prettier.config.ts', '.oxfmtrc.json', 'oxlint.config.ts', 'oxlint.config.mts', 'oxfmt.config.ts', 'oxfmt.config.mts']) {
    test(`on ${name}`, () => {
      write(name, '')
      expectStop(`- ${name}: `)
    })
  }

  test('on the prettier and eslintConfig keys of package.json', () => {
    write('package.json', '{ "prettier": "x", "eslintConfig": {} }')
    expectStop('- package.json#prettier: ')
    expectStop('- package.json#eslintConfig: ')
  })

  test('on the prettier key of package.yaml, also in a parent directory', () => {
    writeFileSync(join(root, 'package.yaml'), 'name: root\n"prettier":\n  semi: false\n')
    expectStop('- ../package.yaml#prettier: ')
  })

  test('on a config of the workspace root', () => {
    write('eslint.config.js', '')
    write('package.json', '{ "prettier": {} }')
    const pkg = join(dir, 'packages/lib')
    mkdirSync(pkg, { recursive: true })
    writeFileSync(join(pkg, 'package.json'), '{}')
    expectStop('- ../../eslint.config.js: ', pkg)
    expectStop('- ../../package.json#prettier: ', pkg)
  })

  test('on a config inside the project', () => {
    // Bun also reads a config that git ignores by name, and one in an embedded repository.
    spawnSync('git', ['init', '-q'], { cwd: dir })
    write('.gitignore', 'node_modules\nsrc/*\n')
    mkdirSync(join(dir, 'vendor/lib'), { recursive: true })
    spawnSync('git', ['init', '-q'], { cwd: join(dir, 'vendor/lib') })
    write('vendor/lib/.prettierrc', '')
    mkdirSync(join(dir, 'src'))
    mkdirSync(join(dir, 'packages/a'), { recursive: true })
    write('src/eslint.config.mjs', '')
    write('packages/a/package.json', '{ "prettier": {} }')
    expectStop('- src/eslint.config.mjs: ')
    expectStop('- packages/a/package.json#prettier: ')
    expectStop('- vendor/lib/.prettierrc: ')
  })

  test('on a symlinked config outside git', () => {
    mkdirSync(join(dir, 'src'))
    symlinkSync('../index.ts', join(dir, 'src/eslint.config.js'))
    expectStop('- src/eslint.config.js: ')
  })

  test('but not on a config that Bun does not load', () => {
    spawnSync('git', ['init', '-q'], { cwd: dir })
    write('.gitignore', 'node_modules\nignored\n')
    // The directory patterns of the mode, without the ones for files.
    const patterns = [...read('node_modules/@pleaseai/bun-lint-config/fmt.toml').matchAll(/"\*\*\/([^"]+)"/g)]
      .flatMap((match) => {
        const pattern = match[1]!.replace('.*', '.x')
        return /\*|lock|\.ts$/.test(pattern) ? [] : [pattern]
      })
    expect(patterns).toContain('.x/skills')
    for (const path of ['ignored', 'ignored/repo', ...patterns]) {
      mkdirSync(join(dir, path), { recursive: true })
      write(join(path, 'eslint.config.js'), '')
    }
    // Tracked files and a repository of its own do not bring an ignored directory back.
    spawnSync('git', ['add', '-f', 'ignored/eslint.config.js'], { cwd: dir })
    spawnSync('git', ['init', '-q'], { cwd: join(dir, 'ignored/repo') })
    mkdirSync(join(dir, 'src'))
    write('src/.eslintrc.bak', '')
    write('src/.prettierrc.jsonc', '')
    expect(fastModeConflicts(dir)).toEqual([])
  })

  test('nor on an ignored one when the project is a repository inside an ignored directory', () => {
    nestRepositoryInIgnoredDir()
    expect(fastModeConflicts(dir)).toEqual([])
  })

  test('on lint settings outside the managed block', () => {
    for (const own of ['[lint]\ntypeAware = true\n', '[[lint.overrides]]\nfiles = ["*.ts"]\n', 'lint.typeAware = true\n']) {
      write('bunfig.toml', own)
      expectStop('bunfig.toml has its own lint settings')
    }
    write('bunfig.toml', '# >>> @pleaseai/bun-lint-config\n# <<< @pleaseai/bun-lint-config\n\n[lint.rules]\nno-var = "off"\n')
    expectStop('bunfig.toml has its own lint settings')
  })

  test('on an older Bun, and names every problem at once', () => {
    stubBun('1.4.4')
    write('eslint.config.mjs', '')
    expectStop('Bun 1.4.4 is too old')
    expectStop('Install Bun 1.5.0 or later')
    expectStop('- eslint.config.mjs: ')
  })

  test('on a bun of the dependencies that does not start', () => {
    // The `bun` package without its postinstall script leaves a placeholder without a shebang.
    mkdirSync(join(dir, 'node_modules/.bin'), { recursive: true })
    writeFileSync(join(dir, 'node_modules/.bin/bun'), 'exit 1\n', { mode: 0o755 })
    expectStop('The `bun` that package scripts run does not start')
  })

  test('without the Bun of a directory that pnpm leaves off PATH', () => {
    write('pnpm-workspace.yaml', '')
    stubBun('1.4.4', join(dir, 'packages/node_modules/.bin'))
    const pkg = join(dir, 'packages/lib')
    mkdirSync(pkg, { recursive: true })
    writeFileSync(join(pkg, 'package.json'), '{}')
    write('eslint.config.js', '')
    const res = run(['init', '--fast', '--yes'], { cwd: pkg })
    expect(res.stderr).toContain('- ../../eslint.config.js: ')
    expect(res.stderr).not.toContain('too old')
  })

  test('without a package.json', () => {
    rmSync(join(dir, 'package.json'))
    expectStop('There is no package.json')
  })

  test('under Yarn Plug\'n\'Play', () => {
    rmSync(join(dir, 'node_modules'), { recursive: true })
    write('.pnp.cjs', '')
    expectStop('Yarn Plug\'n\'Play')
  })

  test('on a @pleaseai/bun-lint-config from before the format settings', () => {
    rmSync(join(dir, 'node_modules/@pleaseai/bun-lint-config/fmt.toml'))
    expectStop('Upgrade it to the latest version')
  })

  test('writes no settings when the install brings an older Bun', () => {
    const projectBin = join(dir, 'node_modules/.bin')
    stubBun('1.4.4', join(root, 'old'))
    writeFileSync(join(bin, 'pnpm'), `#!/bin/sh\nmkdir -p "${projectBin}"\ncp "${join(root, 'old/bun')}" "${projectBin}"\n`, { mode: 0o755 })
    const before = snapshot(dir)
    const res = run(['init', '--fast', '--yes'])
    expect(res.stderr).toContain('no settings were written')
    expect(res.stderr).toContain('Bun 1.4.4 is too old')
    expect(res.status).toBe(1)
    expect(snapshot(dir)).toEqual(before)
  })

  test('writes no settings when the install brings such a version', () => {
    rmSync(join(dir, 'node_modules/@pleaseai/bun-lint-config'), { recursive: true })
    const before = snapshot()
    const res = run(['init', '--fast', '--yes'])
    expect(res.status).toBe(1)
    expect(res.stderr).toContain('no settings were written')
    expect(snapshot()).toEqual(before)
  })
})

describe.skipIf(!hasBunFmt)('update and doctor in a fast mode project', () => {
  test('update keeps the tools of the mode in the AGENTS.md block', () => {
    setUp()
    declarePackages()
    const before = read('AGENTS.md')
    expect(before).toContain('formatter: `bun fmt`')
    expect(before).toContain('`ast-grep scan`')
    expect(before).not.toContain('@pleaseai/eslint-config')
    expect(run(['update']).status).toBe(0)
    expect(read('AGENTS.md')).toBe(before)
  })

  test('doctor reports a complete setup without a missing or optional item', () => {
    setUp()
    declarePackages()
    const { stdout } = run(['doctor'])
    expect(stdout).toContain(`Bun ${Bun.version}: OK`)
    expect(stdout).toContain('package.json#scripts.lint: OK')
    expect(stdout).toContain('bunfig.toml [fmt]: OK')
    expect(stdout).not.toMatch(ESLINT_AND_PRETTIER)
    expect(problems()).toEqual([])
  })

  test('update and doctor ignore the ESLint plugins of a leftover @pleaseai/eslint-config', () => {
    setUp()
    declarePackages()
    const pkg = JSON.parse(read('package.json')) as PackageJson
    write('package.json', JSON.stringify({ ...pkg, devDependencies: { ...pkg.devDependencies, '@pleaseai/eslint-config': '*' } }))
    const installs = readFileSync(join(root, 'install.txt'), 'utf-8')
    expect(run(['update', '--yes']).status).toBe(0)
    expect(readFileSync(join(root, 'install.txt'), 'utf-8')).toBe(installs)
    expect(run(['doctor']).stdout).not.toMatch(ESLINT_AND_PRETTIER)
  })

  test('doctor does not count [[fmt.overrides]] tables as [fmt] settings', () => {
    setUp()
    const text = read('bunfig.toml').replace(/^\[fmt\]\n[\s\S]*(?=# <<<)/m, '')
    write('bunfig.toml', `${text}\n[[fmt.overrides]]\nfiles = ["*.ts"]\n`)
    expect(problems().join('\n')).toContain('bunfig.toml [fmt]: missing')
  })

  test('doctor reports conflicts and missing parts', () => {
    setUp()
    write('eslint.config.ts', '')
    mkdirSync(join(dir, 'src'))
    write('src/.prettierrc', '{}')
    const pkg = JSON.parse(read('package.json')) as PackageJson
    write('package.json', JSON.stringify({ ...pkg, scripts: { lint: 'eslint .' } }))
    const report = problems().join('\n')
    expect(report).toContain('Conflict: eslint.config.ts')
    expect(report).toContain('Conflict: src/.prettierrc')
    expect(report).toContain('package.json#scripts.lint: differs from')
    expect(report).toContain('package.json#scripts.format: missing')
    expect(report).toContain('@pleaseai/bun-lint-config (bunfig.toml [lint]): missing')
  })

  test('init and doctor check the Bun of the dependencies, which package scripts run first', () => {
    setUp()
    stubBun('1.5.0')
    stubBun('1.4.4', join(dir, 'node_modules/.bin'))
    const before = snapshot()
    const res = run(['init', '--fast', '--yes'])
    expect(res.stderr).toContain('Bun 1.4.4 is too old')
    expect(res.status).toBe(1)
    expect(snapshot()).toEqual(before)
    expect(problems().join('\n')).toContain('Bun 1.4.4 is too old')
  })

  test('doctor finishes with an old Bun and without one', () => {
    setUp()
    stubBun('1.4.4')
    expect(problems().join('\n')).toContain('Bun 1.4.4 is too old')
    expect(problems({ path: join(root, 'empty') }).join('\n')).toContain('There is no `bun` on PATH')
  })
})
