import type { Linter } from 'eslint'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { describe, expect, test } from 'bun:test'
import { ESLint } from 'eslint'
import { DATA_PATHS, DATA_RULES, groupOf } from '../src/data-rules'
import { isOn } from '../src/plugin-rules'
import { CODE_PATHS, loadEslintConfigs } from '../src/sources'
import { DATA_CASES } from './data-cases'
import { bunIn, createProject, useBunProjects } from './test-utils/bun-project'

const PACKAGE = 'node_modules/@pleaseai/bun-lint-config'
const LINT_DATA = [`-c=${PACKAGE}/data.toml`, 'lint', '--no-script', '--flavor', 'eslint', '--config', `${PACKAGE}/data.config.mjs`, '--no-error-on-unmatched-pattern']
const PATTERN = '**/*.{json,jsonc,json5,md}'
const FENCE = '```'

interface DataResult {
  exitCode: number
  found: Record<string, string[]>
}

const read = (name: string): string => readFileSync(new URL(`../${name}`, import.meta.url), 'utf-8')
const inGroup = (group: string): string[] => Object.keys(DATA_RULES).filter(id => groupOf(id) === group)
const caseEntries = Object.entries(DATA_CASES)
/** Each case in a directory of its own. */
const caseFiles = Object.fromEntries(caseEntries.map(([, [file, text]], i) => [`cases/${i}/${file}`, text]))

const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: await loadEslintConfigs() })

async function eslintRules(file: string, text: string): Promise<(string | null)[]> {
  const [result] = await eslint.lintText(text, { filePath: file })
  return result!.messages.map(({ ruleId }) => ruleId)
}

describe('DATA_RULES', () => {
  test('has a group for each data file rule of the ESLint config', async () => {
    const rulesOf = async (paths: string[]): Promise<string[]> => {
      const configs = await Promise.all(paths.map(path => eslint.calculateConfigForFile(path) as Promise<Linter.Config>))
      return configs.flatMap(({ rules = {} }) => Object.keys(rules).filter(id => isOn(rules[id])))
    }
    const code = new Set(await rulesOf(CODE_PATHS))
    const data = new Set((await rulesOf(DATA_PATHS)).filter(id => !code.has(id)))
    expect(Object.keys(DATA_RULES).sort()).toEqual([...data].sort())
  })

  test('has a case that breaks each rule', async () => {
    expect(Object.keys(DATA_CASES)).toEqual(Object.keys(DATA_RULES).filter(id => !id.includes('/vue-custom-block/')))
    const reported = await Promise.all(caseEntries.map(([id, [file, text]]) => eslintRules(file, text).then(rules => rules.includes(id))))
    expect(caseEntries.filter((_, i) => !reported[i]).map(([id]) => id)).toEqual(['yaml/no-tab-indent'])
  })
})

// `bun fmt` and `bun lint` are new in Bun 1.5.0, the version mise.toml pins.
describe.skipIf(!Bun.semver.satisfies(Bun.version, '>=1.5.0'))('with the Bun that runs the tests', () => {
  const createBareProject = useBunProjects(createProject)

  /** A project with the shipped files, and without the ESLint packages. */
  function project(files: Record<string, string>): string {
    const shipped = Object.fromEntries(['data.config.mjs', 'data.toml', 'fmt.toml'].map(name => [`${PACKAGE}/${name}`, read(name)]))
    return createBareProject({ 'bunfig.toml': `${read('fmt.toml')}\n${read('lint-fmt.toml')}`, ...shipped, ...files })
  }

  /** The names of the rules that report, or `syntax` for a syntax error, by file. */
  function lintData(dir: string): DataResult {
    const { exitCode, stdout, output } = bunIn(dir, ...LINT_DATA, '--format', 'json', PATTERN)
    expect(stdout, output).toStartWith('[')
    const results = JSON.parse(stdout) as ESLint.LintResult[]
    const found = results
      .filter(({ messages }) => messages.length > 0)
      .map(({ filePath, messages }) => [filePath.slice(dir.length + 1), messages.map(({ ruleId }) => ruleId ?? 'syntax')])
    return { exitCode, found: Object.fromEntries(found) as Record<string, string[]> }
  }

  test('bun fmt corrects or rejects a case of each rule in the formatter group, and of no other', async () => {
    const dir = project(caseFiles)
    const { output } = bunIn(dir, 'fmt', 'cases')
    const covered = await Promise.all(caseEntries.map(async ([id, [file]], i) => {
      const path = `cases/${i}/${file}`
      return output.includes(`at ${path}:`) || !(await eslintRules(file, readFileSync(join(dir, path), 'utf-8'))).includes(id)
    }))
    expect(caseEntries.filter((_, i) => covered[i]).map(([id]) => id)).toEqual(inGroup('formatter'))
  })

  test('data.config.mjs reports a case of each JSON and Markdown rule in the check group', () => {
    const { exitCode, found } = lintData(project(caseFiles))
    expect(exitCode).toBe(1)
    const reported = caseEntries.filter(([id, [file]], i) => {
      const jsonRule = id === 'jsonc/no-dupe-keys' ? 'json/no-duplicate-keys' : 'syntax'
      return groupOf(id) === 'check' && found[`cases/${i}/${file}`]?.includes(id.startsWith('markdown/') ? id : jsonRule)
    })
    // The YAML rules are in `@pleaseai/ast-grep-config`.
    expect(reported.map(([id]) => id)).toEqual(inGroup('check').filter(id => !id.startsWith('yaml/')))
  })

  test('data.config.mjs accepts what bun fmt writes and what the mode allows', () => {
    const { exitCode, found } = lintData(project({
      'tsconfig.json': '{\n  // comment\n  "compilerOptions": { "strict": true } /* comment */\n}\n',
      'a.jsonc': '{\n  "a": [1, 2,],\n}\n',
      'a.json5': '{ a: 0xff, b: \'x\', c: +1, }\n',
      'front-matter.md': '---\ntitle: A\n---\n\n# B\n',
      'disabled.md': '# A\n\n<!-- eslint-disable-next-line markdown/no-multiple-h1 -->\n# B\n',
      'code.md': `# A\n\n${FENCE}json\n{ "a": 1, "a": 2 }\n${FENCE}\n`,
    }))
    expect(found).toEqual({})
    expect(exitCode).toBe(0)
  })

  test('data.config.mjs passes a project without JSON and Markdown files', () => {
    const { exitCode, output } = bunIn(project({}), ...LINT_DATA, PATTERN)
    expect(exitCode, output).toBe(0)
  })

  const broken = '{ "a": 1, "a": 2 }\n'

  test('data.config.mjs skips the ignored paths of fmt.toml', () => {
    const { found } = lintData(project({ 'dist/a.json': broken, 'packages/b/dist/a.json': broken, 'CHANGELOG.md': '# A\n\n# B\n', 'package-lock.json': broken, 'src/a.json': broken }))
    expect(Object.keys(found)).toEqual(['src/a.json'])
  })

  test('data.config.mjs skips what git ignores, and nothing else with such a name', () => {
    const ignored = ['out/a.json', 'r[id]/a.json', 'star*.json', '!neg.json', 'a(b).json', '{x,y}.json', '한글.json', 'tracked.json', 'packages/b/local.json', '#local/a.json', '#draft.json']
    const kept = ['src/out.json', 'ri/a.json', 'star-1.json', 'x.json', 'local.json', '.github/a.json', 'packages/b/a.json', 'src/#draft.json']
    const dir = project({
      '.gitignore': ['/out/', '/r\\[id\\]/', '/star\\*.json', '/\\!neg.json', '/a(b).json', '/{x,y}.json', '/한글.json', '/tracked.json', '/#local/', '/#draft.json'].join('\n'),
      'packages/b/.gitignore': 'local.json\n',
      ...Object.fromEntries([...ignored, ...kept].map(name => [name, broken])),
    })
    for (const args of [['init', '-q'], ['add', '-f', 'tracked.json']]) {
      expect(Bun.spawnSync(['git', ...args], { cwd: dir }).exitCode).toBe(0)
    }
    expect(Object.keys(lintData(dir).found).sort()).toEqual([...kept].sort())
  })

  test('data.config.mjs matches the case of an ignored name, as `bun lint` does for code', () => {
    const dir = project({ '.gitignore': 'Foo.*\n', 'foo.json': broken })
    for (const args of [['init', '-q'], ['config', 'core.ignorecase', 'true']]) {
      expect(Bun.spawnSync(['git', ...args], { cwd: dir }).exitCode).toBe(0)
    }
    expect(Object.keys(lintData(dir).found)).toEqual(['foo.json'])
  })

  test('data.config.mjs reads the root .gitignore in a subdirectory with GIT_DIR set, as in a hook', () => {
    const dir = project({ '.gitignore': 'local.json\n', 'packages/b/local.json': broken, 'packages/b/a.json': broken })
    expect(Bun.spawnSync(['git', 'init', '-q'], { cwd: dir }).exitCode).toBe(0)
    const args = LINT_DATA.map(arg => arg.replace(PACKAGE, `../../${PACKAGE}`))
    const previous = process.env.GIT_DIR
    process.env.GIT_DIR = join(dir, '.git')
    try {
      const { output } = bunIn(join(dir, 'packages/b'), ...args, PATTERN)
      expect(output).toContain('a.json')
      expect(output).not.toContain('local.json')
    }
    finally {
      if (previous === undefined) {
        delete process.env.GIT_DIR
      }
      else {
        process.env.GIT_DIR = previous
      }
    }
  })

  test('bun fmt sorts package.json, and changes nothing on a second run', () => {
    const dir = project({ 'package.json': '{\n  "version": "1.0.0",\n  "name": "x"\n}\n' })
    const format = (): string => {
      const { exitCode, output } = bunIn(dir, 'fmt', 'package.json')
      expect(exitCode, output).toBe(0)
      return readFileSync(join(dir, 'package.json'), 'utf-8')
    }
    const formatted = format()
    expect(formatted).toBe('{\n  "name": "x",\n  "version": "1.0.0"\n}\n')
    expect(format()).toBe(formatted)
  })
})
