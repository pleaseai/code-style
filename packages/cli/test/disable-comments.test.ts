import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, expect, test } from 'bun:test'
import { COMPONENT_LINT_ARGS } from '../../bun-lint-config/src/component-rules.js'
import { peerDependencies } from '../package.json'
import { bun, copyCliWithoutAstGrep, DATA_LINT, dir, hasBunFmt, installPluginPackages, read, root, run, setUp, snapshot, useFastProject, write, YAML_LINT } from './test-utils/fast-project.js'

const OLD = 'ts/no-explicit-any'
const NEW = '@typescript-eslint/no-explicit-any'
const OK = 'Rule names in disable comments: OK'
const HEADING = '`bun lint` ignores these rule names in disable comments. Use the new names:'
const USELESS_HEADING = 'No disable comment works for these rules in JSON files, and `bun lint` reports the names as unknown. Delete them:'
const YAML_HEADING = 'ast-grep checks YAML files and does not read `eslint-disable` comments. Put the new comment on the line above the problem:'
const NAMES_FILE = 'node_modules/@pleaseai/bun-lint-config/rule-names.json'

useFastProject()

function writeFiles(files: Record<string, string>): void {
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true })
    write(name, content)
  }
}

function doctor(options: Parameters<typeof run>[1] = {}): string {
  const res = run(['doctor'], options)
  expect(res.stderr).toBe('')
  expect(res.status).toBe(0)
  return res.stdout
}

function listed(options?: Parameters<typeof run>[1]): string[] {
  const output = doctor(options)
  const lines = output.split('\n').flatMap(line => /^│ {6}\S.*:\d+ {2}\S/.test(line) ? [line.replace(/^[│\s]+/, '')] : [])
  expect(output.includes(OK)).toBe(lines.length === 0)
  expect(output.includes(HEADING)).toBe(lines.some(line => line.includes(' -> ') && !line.includes('ast-grep-ignore')))
  expect(output.includes(USELESS_HEADING)).toBe(lines.some(line => !line.includes(' -> ')))
  expect(output.includes(YAML_HEADING)).toBe(lines.some(line => line.includes('ast-grep-ignore')))
  return lines
}

function lint(command: string, ...args: string[]) {
  const { scripts } = JSON.parse(read('package.json')) as { scripts: Record<string, string> }
  expect(scripts.lint!.split(' && ')).toContain(command)
  write('package.json', JSON.stringify({ scripts: { ...scripts, one: command } }))
  const { status, stdout, stderr } = bun('run', 'one', ...args)
  return { status, stdout, output: `${stdout}${stderr}` }
}

function usePlugins(): void {
  installPluginPackages()
  const res = run(['init', '--fast', '--plugins', '--yes'])
  expect(res.status).toBe(0)
}

/** Whether the JSON output of either lint command has a `no-debugger` problem in `file`. */
function hasDebuggerProblem(output: string, file: string): boolean {
  const start = output.search(/[[{]/)
  const report = JSON.parse(output.slice(start)) as { filePath: string, messages: { ruleId: string | null }[] }[] | { diagnostics: { code: string, filename: string }[] }
  return Array.isArray(report)
    ? report.some(({ filePath, messages }) => filePath.endsWith(`/${file}`) && messages.some(({ ruleId }) => ruleId === 'no-debugger'))
    : report.diagnostics.some(({ code, filename }) => filename === file && code === 'eslint(no-debugger)')
}

/** Files whose line with `debugger` has a comment for the rule `name`. */
const FORMS: ((name: string) => string)[] = [
  name => `// eslint-disable-next-line ${name}\ndebugger`,
  name => `//eslint-disable-next-line ${name}\ndebugger`,
  name => `/* eslint-disable-next-line ${name} */\ndebugger`,
  name => `/*eslint-disable-next-line ${name}*/\ndebugger`,
  name => `debugger // eslint-disable-line ${name}`,
  name => `/* eslint-disable ${name} */\ndebugger`,
  name => `// eslint-disable ${name}\ndebugger`,
  name => `/* eslint-disable-next-line\n  no-alert,\n  ${name}\n*/\ndebugger`,
  name => `/* eslint-disable-next-line\r\n  no-alert,\r\n  ${name}\r\n*/\r\ndebugger`,
  name => `/*\n  eslint-disable-next-line ${name}\n*/\ndebugger`,
  name => `debugger /* eslint-disable-line\n  ${name} */`,
  name => `// eslint-disable-next-line no-alert,${name}\ndebugger`,
  name => `// eslint-disable-next-line no-alert ${name}\ndebugger`,
  name => `// eslint-disable-next-line , ${name},\ndebugger`,
  name => `// eslint-disable-next-line\t${name}\ndebugger`,
  name => `// eslint-disable-next-line '${name}'\ndebugger`,
  name => `// eslint-disable-next-line "${name}"\ndebugger`,
  name => `// eslint-disable-next-line \`${name}\`\ndebugger`,
  name => `// eslint-disable-next-line ${name} -- why\ndebugger`,
  name => `// eslint-disable-next-line ${name} --\ndebugger`,
  name => `/* eslint-disable-next-line ${name} --*/\ndebugger`,
  name => `// eslint-disable-next-line ${name} --- why\ndebugger`,
  name => `/* eslint-disable-next-line ${name}\n-- why */\ndebugger`,
  name => `// eslint-disable-next-line ${name}--why\ndebugger`,
  name => `// eslint-disable-next-line ${name} --why\ndebugger`,
  name => `// eslint-disable-next-line ${name} - why\ndebugger`,
  name => `// eslint-disable-next-line ${name} because\ndebugger`,
  name => `// eslint-disable-next-line no-alert -- see ${name}\ndebugger`,
  name => `/*\n * eslint-disable-next-line ${name}\n */\ndebugger`,
  name => `/* eslint-disable-next-line\n * ${name}\n */\ndebugger`,
  name => `/** eslint-disable-next-line ${name} */\ndebugger`,
  name => `/// eslint-disable-next-line ${name}\ndebugger`,
  name => `// eslint-disable-next-line no-alert, ${name} */\ndebugger`,
  name => `// eslint-disable-next-line: ${name}\ndebugger`,
  name => `// see eslint-disable-next-line ${name}\ndebugger`,
  name => `// ESLINT-DISABLE-NEXT-LINE ${name}\ndebugger`,
]

describe.skipIf(!hasBunFmt)('doctor: disable comments', () => {
  test('lists each old name with its file, line, and new name, and changes no file', () => {
    setUp()
    writeFiles({
      'src/a.ts': `${'\n'.repeat(11)}// eslint-disable-next-line ${OLD}\nexport let a: any\n`,
      'src/b.ts': `/* eslint-enable ${OLD} */\n/* eslint-disable\n  no-alert,\n  ${OLD}, antfu/no-top-level-await -- see ts/no-namespace\n*/\n`,
      'src/crlf.ts': `/* eslint-disable\r\n  no-alert,\r\n  ${OLD}\r\n*/\r\n`,
      // Text, names that work, pairs of the old name with a name Bun knows, and rules that Bun lacks or the mode leaves to the formatter.
      'src/c.tsx': `export const a = '// eslint-disable-line ${OLD}'\nexport const b = \`// eslint-disable-line ${OLD}\`\nexport const c = <p>// eslint-disable-line ${OLD}</p>\n`,
      'src/d.ts': `// eslint-disable-next-line node/no-path-concat, typescript/no-explicit-any\n/* eslint-disable ${OLD}, ${NEW} */\n/* eslint-disable ${OLD}, typescript/no-explicit-any */\n/* eslint-disable quality/no-array-delete, style/semi, style/jsx-indent-props, jsdoc/check-types, constructor */\n/* eslint-disable */\n`,
    })
    const before = snapshot()
    expect(doctor()).toContain(`${HEADING}\n│      src/a.ts:12  ${OLD} -> ${NEW}`)
    expect(listed()).toEqual([
      `src/a.ts:12  ${OLD} -> ${NEW}`,
      `src/b.ts:1  ${OLD} -> ${NEW}`,
      `src/b.ts:4  ${OLD} -> ${NEW}`,
      'src/b.ts:4  antfu/no-top-level-await -> n/no-top-level-await',
      `src/crlf.ts:3  ${OLD} -> ${NEW}`,
    ])
    expect(snapshot()).toEqual(before)
    expect(doctor({ env: { LC_ALL: 'ko_KR.UTF-8' } })).toContain('새 이름을 사용하세요:')
  }, 30_000)

  test('reports OK without old names, and nothing outside the fast mode', () => {
    setUp()
    expect(listed()).toEqual([])
    expect(doctor({ env: { LC_ALL: 'ko_KR.UTF-8' } })).toContain('비활성화 주석의 규칙 이름: ')
    rmSync(join(dir, 'bunfig.toml'))
    write('index.ts', `// eslint-disable-next-line ${OLD}\n`)
    expect(doctor()).not.toContain('disable comments')
  }, 30_000)

  test('lists the names of the plugin rules only when the project uses them', () => {
    setUp()
    writeFiles({ 'a.ts': '/* eslint-disable jsdoc/check-types, antfu/no-top-level-await */\n', 'a.vue': '<script>\n/* eslint-disable jsdoc/check-types */\n</script>\n' })
    expect(listed()).toEqual(['a.ts:1  antfu/no-top-level-await -> n/no-top-level-await'])
    usePlugins()
    expect(listed()).toEqual([
      'a.ts:1  jsdoc/check-types -> jsdoc-js/check-types',
      'a.ts:1  antfu/no-top-level-await -> n/no-top-level-await',
      'a.vue:2  jsdoc/check-types -> jsdoc-js/check-types',
    ])
  }, 30_000)

  test.each(['ts', 'vue'])('reads each form of a comment as `bun lint` does in .%s files', (extension) => {
    const isComponent = extension === 'vue'
    const wrap = (code: string): string => isComponent ? `<script>\n${code}\n</script>\n` : `${code}\n`
    const oldName = isComponent ? 'test/no-only-tests' : OLD
    const fileOf = (index: number): string => `form-${index}.${extension}`
    const indexes = (matches: (file: string) => boolean): number[] => FORMS.flatMap((_, index) => matches(fileOf(index)) ? [index] : [])
    if (isComponent) {
      write('App.vue', '<script>\n</script>\n')
    }
    setUp()

    writeFiles(Object.fromEntries(FORMS.map((form, index) => [fileOf(index), wrap(form('no-debugger'))])))
    const args = isComponent ? [...COMPONENT_LINT_ARGS, '**/*.vue'] : []
    const { stdout } = bun('lint', '--no-script', ...args, '--format=json')
    const honored = indexes(file => !hasDebuggerProblem(stdout, file))
    expect(honored.length).toBeGreaterThan(10)
    expect(honored.length).toBeLessThan(FORMS.length)

    writeFiles(Object.fromEntries(FORMS.map((form, index) => [fileOf(index), wrap(form(oldName))])))
    const reported = new Set(listed().map(line => line.split(':')[0]))
    expect(indexes(file => reported.has(file))).toEqual(honored)
  }, 30_000)

  test('checks the files that the lint commands check', () => {
    setUp()
    const comment = `// eslint-disable-next-line ${OLD}, test/no-only-tests\n`
    const script = `<p>Hi</p>\n<script lang="ts">\n${comment}</script>\n`
    writeFiles({
      '.storybook/main.ts': comment,
      'my dir/a.ts': comment,
      'global.ts': comment,
      'a.vue': `<template>\n  <!-- eslint-disable-next-line test/no-only-tests -->\n  <p>Hi</p>\n</template>\n${script}`,
      'two.vue': `<script lang="ts">\n${comment}</script>\n<script setup lang="ts">\n${comment}</script>\n`,
      'a.svelte': script,
      'a.astro': script,
      // Read as JavaScript, this type would hide the comment.
      'plain.astro': `<script>\nconst list: Array<HTMLElement> = []\n${comment}</script>\n`,
      // `ast-grep-ignore` is for the rules of the project.
      'suppressed.ts': `// ast-grep-ignore\n\n// ast-grep-ignore\n${comment}`,
      // The output of ast-grep for all comments of this bundle would be larger than 3 GB.
      'bundle.js': `${'/*#__PURE__*/a();'.repeat(3000)}${'x'.repeat(1_000_000)}\n`,
      'page.html': `<script>\n${comment}</script>\n`,
      'dist/a.ts': comment,
      'src/dist/a.ts': comment,
      'node_modules/a/a.ts': comment,
      'ignored.ts': comment,
    })
    writeFileSync(join(root, 'linked.ts'), comment)
    symlinkSync(join(root, 'linked.ts'), join(dir, 'linked.ts'))
    symlinkSync('.', join(dir, 'loop'))
    write('.gitignore', 'node_modules\nignored.ts\n')
    writeFileSync(join(root, 'ignore'), 'global.ts\n')
    writeFileSync(join(root, 'gitconfig'), `[core]\n\texcludesFile = ${join(root, 'ignore')}\n`)
    const options = { env: { GIT_CONFIG_GLOBAL: join(root, 'gitconfig'), HOME: root } }
    writeFileSync(join(root, '.gitconfig'), `[core]\n\texcludesFile = ${join(root, 'ignore')}\n`)
    const TEST_NAME = 'test/no-only-tests -> vitest/no-focused-tests'
    const both = (file: string): string[] => [`${file}:1  ${OLD} -> ${NEW}`, `${file}:1  ${TEST_NAME}`]
    const expected = [
      ...both('.storybook/main.ts'),
      `a.astro:3  ${TEST_NAME}`,
      `a.svelte:3  ${TEST_NAME}`,
      `a.vue:7  ${TEST_NAME}`,
      ...both('global.ts'),
    ]
    const rest = [...both('linked.ts'), ...both('my dir/a.ts'), `plain.astro:3  ${TEST_NAME}`, ...both('suppressed.ts').map(line => line.replace(':1', ':4')), `two.vue:2  ${TEST_NAME}`, `two.vue:5  ${TEST_NAME}`]
    // Without a repository, the patterns of the settings still apply.
    expect(listed(options)).toEqual([...expected, ...both('ignored.ts'), ...rest])
    spawnSync('git', ['init', '-q'], { cwd: dir })
    write('.git/a.ts', comment)
    expect(listed(options)).toEqual([...expected, ...rest])
  }, 30_000)

  test('lists the names in JSON and YAML files, and the new comments work', () => {
    setUp()
    writeFiles({
      'a.jsonc': '{\n  "a": 1,\n  // eslint-disable-next-line jsonc/no-dupe-keys\n  "a": 2\n}\n',
      'b.json': '/* eslint-disable\n  jsonc/sort-keys */\n{ "b": 1, "a": 2 }\n/* eslint-enable jsonc/sort-keys */\n',
      'c.json5': '// eslint-disable jsonc/no-dupe-keys, json/no-duplicate-keys\n{ a: \'\', a: \'it\\\'s\' }\n',
      'd.json5': '// eslint-disable json/no-empty-keys -- not jsonc/quotes\n{ a: \'// eslint-disable jsonc/quotes\', b: "/* eslint-disable jsonc/quotes */" }\n',
      'crlf.json5': '{ a: \'x\\\r\n// eslint-disable jsonc/quotes -- why\', b: "x\\\r\n// eslint-disable jsonc/quotes -- why" }\r\n',
      'e.yml': '# eslint-disable-next-line yaml/no-empty-key\n: 1\n',
      'f.yaml': 'a:\n  # eslint-disable-next-line yaml/no-empty-sequence-entry -- until eslint-enable\n  -\n# eslint-enable yaml/no-empty-sequence-entry -- after eslint-disable\n',
      'g.yml': 'a: "# eslint-disable yaml/no-empty-key"\nb: |\n  # eslint-disable yaml/no-empty-key\n# eslint-disable yaml/quotes\n',
    })
    const before = snapshot()
    expect(listed()).toEqual([
      'a.jsonc:3  jsonc/no-dupe-keys -> json/no-duplicate-keys',
      'c.json5:1  jsonc/no-dupe-keys -> json/no-duplicate-keys',
      'b.json:2  jsonc/sort-keys',
      'b.json:4  jsonc/sort-keys',
      'e.yml:1  yaml/no-empty-key -> ast-grep-ignore: yaml-no-empty-key',
      'f.yaml:2  yaml/no-empty-sequence-entry -> ast-grep-ignore: yaml-no-empty-sequence-entry',
    ])
    const korean = doctor({ env: { LC_ALL: 'ko_KR.UTF-8' } })
    expect(korean).toContain('이름을 지우세요:')
    expect(korean).toContain('바로 위에 새 주석을 쓰세요:')
    expect(snapshot()).toEqual(before)
    const json = lint(DATA_LINT, '--format=json')
    expect(json.status).toBe(1)
    expect(json.stdout.match(/Definition for rule 'jsonc\/[^']+' was not found/g)).toHaveLength(4)
    expect(lint(YAML_LINT).status).toBe(1)

    writeFiles({
      'a.jsonc': read('a.jsonc').replace('jsonc/no-dupe-keys', 'json/no-duplicate-keys'),
      'b.json': '{ "b": 1, "a": 2 }\n',
      'c.json5': read('c.json5').replace('jsonc/no-dupe-keys, ', ''),
      'e.yml': '# ast-grep-ignore: yaml-no-empty-key\n: 1\n',
      'f.yaml': 'a:\n  # ast-grep-ignore: yaml-no-empty-sequence-entry\n  -\n',
    })
    expect(listed()).toEqual([])
    expect(lint(DATA_LINT)).toMatchObject({ status: 0 })
    expect(lint(YAML_LINT)).toMatchObject({ status: 0 })
  }, 60_000)

  test('reads each form of a comment as `bun lint` does in JSON files', () => {
    setUp()
    const name = 'jsonc/no-dupe-keys'
    const fileOf = (index: number): string => `form-${index}.jsonc`
    writeFiles(Object.fromEntries(FORMS.map((form, index) => [fileOf(index), `${form(name).replace('debugger', '{}')}\n`])))
    const { stdout } = lint(DATA_LINT, '--format=json')
    const report = JSON.parse(stdout) as { filePath: string, messages: { message: string }[] }[]
    const indexes = (matches: (file: string) => boolean): number[] => FORMS.flatMap((_, index) => matches(fileOf(index)) ? [index] : [])
    const unknown = indexes(file => report.some(({ filePath, messages }) => filePath.endsWith(`/${file}`) && messages.some(({ message }) => message.includes(`'${name}' was not found`))))
    expect(unknown.length).toBeGreaterThan(10)
    expect(unknown.length).toBeLessThan(FORMS.length)

    const reported = new Set(listed().map(line => line.split(':')[0]))
    expect(indexes(file => reported.has(file))).toEqual(unknown)
  }, 30_000)

  test('checks the JSON and YAML files that the lint commands check', () => {
    setUp()
    spawnSync('git', ['init', '-q'], { cwd: dir })
    write('.gitignore', 'node_modules\nignored\n')
    const json = '// eslint-disable jsonc/quotes\n{}\n'
    const yaml = '# eslint-disable-next-line yaml/no-empty-key\n: 1\n'
    const paths = ['', '.github/', 'my dir/', 'dist/', 'ignored/', 'node_modules/a/']
    writeFiles(Object.fromEntries(paths.flatMap(path => [[`${path}a.jsonc`, json], [`${path}a.yml`, yaml]])))
    const names = listed().map(line => line.split(':')[0]!)
    const checked = (command: string, extension: string): string[] => {
      const { output } = lint(command, command === DATA_LINT ? '--format=json' : '--json=compact')
      const files = Array.from(output.matchAll(/"(?:filePath|file)":\s*"([^"]+)"/g), match => match[1]!.replace(/^.*\/app\//, ''))
      return [...new Set(files)].filter(file => file.endsWith(extension)).sort()
    }
    expect(names.filter(file => file.endsWith('.jsonc'))).toEqual(['.github/a.jsonc', 'a.jsonc', 'my dir/a.jsonc'])
    expect(checked(DATA_LINT, '.jsonc')).toEqual(['.github/a.jsonc', 'a.jsonc', 'my dir/a.jsonc'])
    expect(names.filter(file => file.endsWith('.yml'))).toEqual(checked(YAML_LINT, '.yml'))
  }, 30_000)

  test('says why it did not check the comments, and finishes', () => {
    setUp()
    write('index.ts', `// eslint-disable-next-line ${OLD}\n`)
    const names = read(NAMES_FILE)
    const unchecked = (options?: Parameters<typeof run>[1]): string => {
      const output = doctor(options)
      expect(output).not.toContain(OK)
      expect(output).not.toContain(HEADING)
      expect(output.match(/were not checked/g)).toHaveLength(1)
      return output
    }

    for (const data of ['{', 'null', '{"code":{"base":{},"plugins":{}}}', '{"code":{"base":{"a":1},"plugins":{}},"components":{"base":{},"plugins":{}}}', JSON.stringify({ ...JSON.parse(names) as object, data: undefined })]) {
      write(NAMES_FILE, data)
      expect(unchecked()).toContain('Update it: pnpm add -D @pleaseai/bun-lint-config@latest')
    }
    // A copy further up may belong to another version.
    cpSync(join(dir, 'node_modules'), join(root, 'node_modules'), { recursive: true })
    writeFileSync(join(root, NAMES_FILE), names)
    rmSync(join(dir, NAMES_FILE))
    expect(unchecked()).toContain('Update it: pnpm add -D @pleaseai/bun-lint-config@latest')

    write(NAMES_FILE, names)
    expect(unchecked({ cli: copyCliWithoutAstGrep() })).toContain(`ast-grep, which finds the comments, is not installed. Install it: pnpm add -D "@ast-grep/cli@${peerDependencies['@ast-grep/cli']}"`)

    writeFiles({ 'node_modules/@ast-grep/cli/package.json': '{ "name": "@ast-grep/cli" }', 'node_modules/@ast-grep/cli/postinstall.js': `module.exports = { resolveBinaryPath: () => ${JSON.stringify(join(root, 'broken'))} }\n` })
    writeFileSync(join(root, 'broken'), '#!/bin/sh\necho boom >&2\nexit 3\n', { mode: 0o755 })
    expect(unchecked()).toContain('ast-grep exited with 3: boom')
    // The exit code of `ast-grep run` when nothing matches.
    writeFileSync(join(root, 'broken'), '#!/bin/sh\necho boom >&2\nexit 1\n')
    expect(unchecked()).toContain('ast-grep exited with 1: boom')
  }, 60_000)
})
