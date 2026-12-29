import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'bun:test'
import { ESLint } from 'eslint'
import { pleaseai } from '../../eslint-config/src/index'
import { createFixture, scanMatches } from './test-utils/ast-grep'

const PACKAGE = fileURLToPath(new URL('../', import.meta.url))
const SCAN = ['-c', join(PACKAGE, 'yaml.sgconfig.yml'), '--no-ignore', 'hidden']

const RULES = {
  'yaml-no-duplicate-key': {
    // ESLint has no rule for it: the YAML parser reports a syntax error.
    eslint: 'Map keys must be unique',
    invalid: [
      'a: 1\na: 2\n',
      'm:\n  a: 1\n  b: 2\n  # comment\n  a: 3\n',
      '{ a: 1, b: 2, a: 3 }\n',
      '"a b": 1\n"a b": 2\n',
      '? a\n: 1\na: 2\n',
    ],
    valid: [
      '[a: 1, a: 2]\n',
      '- a: 1\n- a: 2\n',
      'a: 1\n---\na: 2\n',
      'a: { b: 1 }\nc: { b: 1 }\n',
      'a:\n  a:\n    a: 1\n',
      // The keys differ in the trailing space.
      '? |-\n  a\n: 1\n? |-\n  a \n: 2\n',
    ],
  },
  'yaml-no-empty-key': {
    eslint: 'yaml/no-empty-key',
    invalid: [': 1\n', '{ : 1 }\n', '? # comment\n: 1\n', 'a:\n  : 1\n', '[: 1]\n'],
    valid: ['a:\n', '{ a: }\n', '"": 1\n', '~: 1\n'],
  },
  'yaml-no-empty-sequence-entry': {
    eslint: 'yaml/no-empty-sequence-entry',
    invalid: ['-\n', 'a:\n  -\n  - 1\n', '- # comment\n- 1\n', '- - 1\n-\n'],
    valid: ['- null\n', '- ~\n', '- ""\n', '-\n  a: 1\n', '-\n  - 1\n'],
  },
} as const
const ruleEntries = Object.entries(RULES)

const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: await pleaseai({ canonicalPluginNames: true, typescript: false, vue: false, gitignore: false, isInEditor: false }),
})

/** Whether ESLint reports `expected`, a rule or a part of a message, for each sample. */
async function eslintReports(samples: readonly string[], expected: string): Promise<boolean[]> {
  return Promise.all(samples.map(async (text) => {
    const [result] = await eslint.lintText(text, { filePath: 'a.yml' })
    return result!.messages.some(({ ruleId, message }) => ruleId === expected || message.includes(expected))
  }))
}

function scan(files: Record<string, string>) {
  const fixture = createFixture(files)
  try {
    return scanMatches(fixture.root, SCAN)
  }
  finally {
    fixture.cleanup()
  }
}

/** The names of the rules that report each sample. */
function astGrepReports(samples: readonly string[]): string[][] {
  const matches = scan(Object.fromEntries(samples.map((text, i) => [`${i}.yml`, text])))
  return samples.map((_, i) => matches.filter(({ file }) => file.replace('./', '') === `${i}.yml`).map(({ ruleId }) => ruleId))
}

/** The samples under "Known gaps" in the guide of a rule. */
function knownGaps(rule: string): string[] {
  const guide = readFileSync(join(PACKAGE, 'yaml', `${rule}.md`), 'utf-8')
  return Array.from(guide.slice(guide.indexOf('## Known gaps')).matchAll(/```txt\n(.*?)```/gs), ([, sample]) => sample!)
}

describe.each(ruleEntries)('%s', (rule, { eslint: expected, invalid, valid }) => {
  test('reports what ESLint reports', async () => {
    expect(await eslintReports(invalid, expected)).toEqual(invalid.map(() => true))
    expect(astGrepReports(invalid)).toEqual(invalid.map(() => [rule]))
  })

  test('accepts what ESLint accepts', async () => {
    expect(await eslintReports(valid, expected)).toEqual(valid.map(() => false))
    expect(astGrepReports(valid)).toEqual(valid.map(() => []))
  })

  test('misses the known gaps of its guide', async () => {
    const gaps = knownGaps(rule)
    expect(gaps.length).toBeGreaterThan(0)
    expect(await eslintReports(gaps, expected)).toEqual(gaps.map(() => true))
    expect(astGrepReports(gaps)).toEqual(gaps.map(() => []))
  })
})

describe('yaml.sgconfig.yml', () => {
  const broken = 'a: 1\na: 2\n: 3\nb:\n  -\n'

  test('fails for each rule, also in hidden directories', () => {
    const matches = scan({ '.github/workflows/ci.yml': broken })
    expect(matches.map(({ ruleId }) => ruleId).sort()).toEqual(Object.keys(RULES).sort())
    expect(new Set(matches.map(({ severity }) => severity))).toEqual(new Set(['error']))
  })

  test('skips the paths that fmt.toml of `@pleaseai/bun-lint-config` ignores', () => {
    const { fmt } = Bun.TOML.parse(readFileSync(join(PACKAGE, '../bun-lint-config/fmt.toml'), 'utf-8')) as { fmt: { ignorePatterns: string[] } }
    const names = fmt.ignorePatterns.map(pattern => pattern.replace('**/', '').replaceAll('*', 'x'))
    const directories = names.filter(name => !/(?:\.(?:json|lock|lockb|yaml|md|ts|x)|timestamp-x|LICENSEx)$/.test(name))
    expect(directories).toContain('.vitepress/cache')
    // `LICENSE*` and `*.min.*` name files and directories. git keeps its own files in `.git`.
    const others = ['LICENSE.yml', 'a.min.yml', 'LICENSE-x/a.yml', 'a.min.x/a.yml', '.git/a.yml']
    const files = ['pnpm-lock.yaml', ...others, ...directories.map(name => `${name}/a.yml`)]
    const paths = [...files, ...files.map(name => `packages/b/${name}`)]
    expect(scan(Object.fromEntries(paths.map(path => [path, broken]))).map(({ file }) => file)).toEqual([])
  })
})
