import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import * as prompts from '@clack/prompts'
import { describe, expect, spyOn, test } from 'bun:test'
import { COMPONENT_LINT_ARGS } from '../../bun-lint-config/src/component-rules.js'
import { hasComponentFiles } from '../src/fast-files.js'
import { FAST_MODE_TOOLS, fastModeConflicts } from '../src/fast-mode.js'
import { fastModeScripts, readScripts } from '../src/fast-scripts.js'
import { readPackageJson } from '../src/fs-utils.js'
import { bin, bun, DATA_LINT, declarePackages, dir, hasBunFmt, installPackages, problems, read, root, run, setUp, snapshot, useFastProject, write, YAML_LINT } from './test-utils/fast-project.js'

const VUE = '<script setup lang="ts">\nconst props = defineProps<{ name: string }>()\n</script>\n\n<template>\n  <p>{{ props.name }}</p>\n</template>\n'

useFastProject()

function init(): void {
  const res = run(['init', '--yes'])
  expect(res.stderr).toBe('')
  expect(res.status).toBe(0)
}

describe.skipIf(!hasBunFmt)('init --fast with component files', () => {
  test('sets up commands that check the scripts of all three types, also without a JS or TS file', () => {
    write('App.vue', VUE)
    setUp()
    const components = (fix = ''): string => `bun lint --no-script --flavor=oxlint --allow=correctness --import-plugin --node-plugin${fix} --no-error-on-unmatched-pattern "**/*.{vue,svelte,astro}"`
    expect(readScripts(dir)).toEqual({
      'lint': `bun lint --no-script --no-error-on-unmatched-pattern && ${components()} && ${DATA_LINT} && ast-grep scan && ${YAML_LINT}`,
      'lint:fix': `bun lint --no-script --fix --no-error-on-unmatched-pattern && ${components(' --fix')}`,
      'format': 'bun fmt --no-script',
      'format:check': 'bun fmt --no-script --check',
    })
    expect(bun('run', 'lint').status).toBe(0)

    rmSync(join(dir, 'index.ts'))
    const files = {
      'Bad.vue': '<script setup>\ndebugger\n</script>\n',
      'Bad.svelte': '<script>\n  debugger\n</script>\n',
      'Bad.astro': '---\ndebugger\n---\n<p>Hi</p>\n',
    }
    for (const [name, code] of Object.entries(files)) {
      write(name, code)
      const res = bun('run', 'lint')
      expect(res.stdout).toContain('no-debugger')
      expect(res.stdout).toContain(name)
      expect(res.status).not.toBe(0)
      rmSync(join(dir, name))
    }
  })

  test('sets up a lint:fix that changes nothing but the problem', () => {
    const code = (body: string): string => `<script setup lang="ts">\nimport Child from './Child.vue'\n\nconst props = defineProps<{ on: boolean }>()\n${body}\n</script>\n\n<template>\n  <Child   :on = "props.on"/>\n</template>\n\n<style>\np{color:red}\n</style>\n`
    write('App.vue', code('if (props.on)\n  close()'))
    setUp()
    bun('run', 'lint:fix')
    // Only the braces: spacing and line breaks are left to `bun fmt`.
    expect(read('App.vue')).toBe(code('if (props.on)\n  {close()}'))
  })

  test('follows the component files of the project, and changes nothing in a second run', () => {
    setUp()
    expect(readScripts(dir)).toEqual(fastModeScripts(dir, false))
    const without = snapshot()

    write('App.vue', VUE)
    init()
    expect(readScripts(dir)).toEqual(fastModeScripts(dir, true))
    const first = snapshot()
    init()
    expect(snapshot()).toEqual(first)

    rmSync(join(dir, 'App.vue'))
    // Until then, the lint command still passes.
    expect(bun('run', 'lint').status).toBe(0)
    init()
    expect(snapshot()).toEqual(without)
  })

  test('doctor and AGENTS.md report whether the lint script checks the component files', () => {
    const CHECKED = 'also checks the scripts of Vue, Svelte, and Astro files, but not their templates'
    const UNCHECKED = 'do not check them: lint, lint:fix. Run `please-style init`'
    const GONE = 'lint, lint:fix, but this project has none. Run `please-style init`'
    const doctor = (): string => run(['doctor']).stdout
    setUp()
    declarePackages()
    expect(problems()).toEqual([])
    expect(doctor()).not.toMatch(/Vue/)
    expect(read('AGENTS.md')).not.toContain('Vue')

    write('App.vue', VUE)
    expect(doctor()).toContain(UNCHECKED)
    // `update` does not change the scripts, so the block keeps describing them.
    expect(run(['update']).status).toBe(0)
    expect(read('AGENTS.md')).not.toContain('Vue')

    init()
    expect(problems()).toEqual([])
    expect(doctor()).toContain('package.json#scripts.lint: OK')
    expect(doctor()).not.toMatch(/Vue/)
    const agents = read('AGENTS.md')
    expect(agents).toContain(CHECKED)

    rmSync(join(dir, 'App.vue'))
    expect(doctor()).toContain(GONE)
    expect(run(['update']).status).toBe(0)
    expect(read('AGENTS.md')).toBe(agents)
  })

  test('AGENTS.md names the component check also without the TypeScript guide', () => {
    write('App.vue', VUE)
    installPackages()
    expect(run(['init', '--fast', '--yes', '--lang', 'go']).status).toBe(0)
    const agents = read('AGENTS.md')
    expect(agents).toContain('also checks the scripts of Vue, Svelte, and Astro files')
    expect(agents).not.toContain('Linters:')
  })

  test('doctor names a lint:fix that was kept without the component files', () => {
    setUp()
    declarePackages()
    write('App.vue', VUE)
    const pkg = readPackageJson(dir)
    write('package.json', JSON.stringify({ ...pkg, scripts: { ...fastModeScripts(dir, true), 'lint:fix': fastModeScripts(dir, false)['lint:fix'] } }))
    expect(run(['doctor']).stdout).toContain('do not check them: lint:fix. Run `please-style init`')
  })

  test('asks before it replaces a script', async () => {
    setUp()
    write('App.vue', VUE)
    const confirm = spyOn(prompts, 'confirm').mockResolvedValue(false)
    try {
      const tool = FAST_MODE_TOOLS.find(({ id }) => id === 'bun-lint-config')
      const result = await tool?.apply({ cwd: dir, autoAccept: false, fast: true })
      expect(result?.skipped).toEqual(['package.json#scripts.lint', 'package.json#scripts.lint:fix'])
    }
    finally {
      confirm.mockRestore()
    }
    expect(readScripts(dir)).toEqual(fastModeScripts(dir, false))
  })
})

test('the commands use the options that the settings are tested with', () => {
  expect(fastModeScripts(dir, true).lint).toContain(`bun lint --no-script ${COMPONENT_LINT_ARGS.join(' ')} `)
  expect(fastModeScripts(dir, true)['lint:fix']).toContain(`bun lint --no-script ${COMPONENT_LINT_ARGS.join(' ')} --fix `)
})

test('does not count component files that the lint commands skip', () => {
  spawnSync('git', ['init', '-q'], { cwd: dir })
  write('.gitignore', 'node_modules\nignored\nGenerated.vue\n')
  write('Generated.vue', VUE)
  for (const path of ['node_modules/lib', 'dist', 'ignored/deep', '.nuxt']) {
    mkdirSync(join(dir, path), { recursive: true })
    write(join(path, 'App.vue'), VUE)
  }
  expect(hasComponentFiles(dir)).toBe(false)

  mkdirSync(join(dir, 'src/pages'), { recursive: true })
  write('src/pages/index.astro', '')
  expect(hasComponentFiles(dir)).toBe(true)
})

test('finds the one component file that git does not ignore among many', () => {
  spawnSync('git', ['init', '-q'], { cwd: dir })
  write('.gitignore', '*.vue\n!Kept.vue\n')
  for (let i = 0; i < 250; i++) {
    write(`App${i}.vue`, '')
  }
  expect(hasComponentFiles(dir)).toBe(false)

  write('Kept.vue', '')
  expect(hasComponentFiles(dir)).toBe(true)
})

// `bun lint` matches the case of an ignored name, and `bun fmt` does not.
test('counts a component file that .gitignore names in another case, but no format config there', () => {
  spawnSync('git', ['init', '-q'], { cwd: dir })
  spawnSync('git', ['config', 'core.ignorecase', 'true'], { cwd: dir })
  write('.gitignore', 'lower\n')
  mkdirSync(join(dir, 'Lower'))
  write('Lower/App.vue', VUE)
  write('Lower/.prettierrc', '')
  expect(hasComponentFiles(dir)).toBe(true)
  expect(fastModeConflicts(dir).filter(conflict => conflict.includes('.prettierrc'))).toEqual([])
})

test('counts component files that only the global ignore file of git names', () => {
  spawnSync('git', ['init', '-q'], { cwd: dir })
  const excludes = join(root, 'global-ignore')
  writeFileSync(excludes, 'App.vue\n')
  spawnSync('git', ['config', 'core.excludesFile', excludes], { cwd: dir })
  write('App.vue', VUE)
  expect(hasComponentFiles(dir)).toBe(true)
})

test('walks the target of a link whose name the mode ignores through another link', () => {
  spawnSync('git', ['init', '-q'], { cwd: dir })
  write('.gitignore', 'node_modules\ndist\n')
  mkdirSync(join(dir, 'dist'))
  write('dist/App.vue', VUE)
  symlinkSync('dist', join(dir, 'LICENSE-alias'))
  expect(hasComponentFiles(dir)).toBe(false)

  // The file system sets the order of the walk, so the ignored name can come first.
  symlinkSync('dist', join(dir, 'pages'))
  expect(hasComponentFiles(dir)).toBe(true)
})

test('counts component files behind symlinks as bun lint does, and ends on cyclic links', () => {
  spawnSync('git', ['init', '-q'], { cwd: dir })
  write('.gitignore', 'node_modules\ndist\nignored-link\n')
  mkdirSync(join(dir, 'dist'))
  write('dist/page.txt', VUE)
  symlinkSync('.', join(dir, 'self'))
  symlinkSync('missing.vue', join(dir, 'Dangling.vue'))
  symlinkSync('Loop.vue', join(dir, 'Loop.vue'))
  symlinkSync('dist', join(dir, 'ignored-link'))
  expect(hasComponentFiles(dir)).toBe(false)

  symlinkSync('dist/page.txt', join(dir, 'Page.vue'))
  expect(hasComponentFiles(dir)).toBe(true)
  rmSync(join(dir, 'Page.vue'))

  write('dist/App.vue', VUE)
  expect(hasComponentFiles(dir)).toBe(false)
  symlinkSync('dist', join(dir, 'pages'))
  expect(hasComponentFiles(dir)).toBe(true)
  rmSync(join(dir, 'pages'))

  const outside = join(root, 'shared')
  mkdirSync(outside)
  writeFileSync(join(outside, 'App.vue'), VUE)
  symlinkSync(outside, join(dir, 'shared'))
  expect(hasComponentFiles(dir)).toBe(true)
})

test('does not count component files that the ignore patterns of the mode name', () => {
  for (const name of ['App.min.vue', 'LICENSE.vue', 'vite.config.ts.timestamp-1.svelte']) {
    write(name, VUE)
  }
  mkdirSync(join(dir, 'LICENSES'))
  write('LICENSES/App.vue', VUE)
  expect(hasComponentFiles(dir)).toBe(false)

  write('CHANGELOG.svelte', VUE)
  expect(hasComponentFiles(dir)).toBe(true)
})

// The patterns that only match files of another type.
const NOT_COMPONENT_PATTERNS = new Set(['**/package-lock.json', '**/yarn.lock', '**/pnpm-lock.yaml', '**/bun.lockb', '**/CHANGELOG*.md', '**/auto-import.d.ts', '**/auto-imports.d.ts', '**/components.d.ts'])

test('does not count a component file that any ignore pattern of lint-fmt.toml matches', () => {
  const settings = readFileSync(new URL('../../bun-lint-config/lint-fmt.toml', import.meta.url), 'utf-8')
  const { ignorePatterns } = (Bun.TOML.parse(settings) as { lint: { ignorePatterns: string[] } }).lint
  const counted = ignorePatterns.filter(pattern => !NOT_COMPONENT_PATTERNS.has(pattern)).filter((pattern) => {
    // A pattern that does not end in a component file name is taken as one of a directory.
    const name = pattern.replace('**/', '').replace(/\.?\*$/, '.vue').replaceAll('*', 'x')
    const path = name.endsWith('.vue') ? name : `${name}/App.vue`
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    write(path, VUE)
    const isCounted = hasComponentFiles(dir)
    rmSync(join(dir, path))
    return isCounted
  })
  expect(counted).toEqual([])
})

describe('a @pleaseai/bun-lint-config from before the component settings', () => {
  const OLD = '[lint.rules]\nno-var = "error"\n'
  const settings = 'node_modules/@pleaseai/bun-lint-config/lint-fmt.toml'

  test.skipIf(!hasBunFmt)('stops init before any change, only with component files', () => {
    installPackages()
    write(settings, OLD)
    write('App.vue', VUE)
    const before = snapshot()
    const res = run(['init', '--fast', '--yes'])
    expect(res.stderr).toContain('has no settings for the scripts of Vue, Svelte, and Astro files')
    expect(res.status).toBe(1)
    expect(snapshot()).toEqual(before)
    expect(readdirSync(root)).not.toContain('install.txt')

    rmSync(join(dir, 'App.vue'))
    expect(run(['init', '--fast', '--yes']).status).toBe(0)
  })

  test.skipIf(!hasBunFmt)('stops init before it writes when the install brings one', () => {
    installPackages()
    write('App.vue', VUE)
    write('old.toml', OLD)
    writeFileSync(join(bin, 'pnpm'), `#!/bin/sh\ncp old.toml "${settings}"\n`, { mode: 0o755 })
    const before = snapshot(dir)
    const res = run(['init', '--fast', '--yes'])
    expect(res.stderr).toContain('no settings were written')
    expect(res.stderr).toContain('has no settings for the scripts')
    expect(res.status).toBe(1)
    expect(snapshot(dir)).toEqual(before)
  })
})
