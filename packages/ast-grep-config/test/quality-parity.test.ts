import type { AstGrepMatch } from './test-utils/ast-grep'
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import parser from '@typescript-eslint/parser'
import { afterAll, describe, expect, test } from 'bun:test'
import { Linter } from 'eslint'
import { pluginQuality } from '../../eslint-config/src/quality'
import { createFixture, scanMatches } from './test-utils/ast-grep'
import { EXTRA_CASES, MULTILINE_GAPS } from './test-utils/quality-cases'

// Runs the `quality/` rules and the ESLint rules they are ported from on the
// same code. ESLint is the reference: ast-grep may only miss what a rule's
// guide lists under "Known gaps", and may never report anything else.
const PACKAGE = fileURLToPath(new URL('../', import.meta.url))
const QUALITY = join(PACKAGE, 'quality')
const COLLECT = fileURLToPath(new URL('./test-utils/collect-upstream-cases.ts', import.meta.url))

// The upstream test files run on import, so a separate process collects their cases.
const collected = spawnSync(process.execPath, [COLLECT], { encoding: 'utf-8' })
if ((collected.error !== null && collected.error !== undefined) || collected.status !== 0) {
  throw new Error(`collecting the upstream cases failed: ${collected.error?.message ?? collected.stderr}`)
}
const cases = new Map(Object.entries(JSON.parse(collected.stdout) as Record<string, string[]>))

const LANGUAGES = [
  { dir: 'typescript', prefix: 'ts', extension: 'ts', languageOptions: { parser } },
  { dir: 'tsx', prefix: 'tsx', extension: 'tsx', languageOptions: { parser, parserOptions: { ecmaFeatures: { jsx: true } } } },
  { dir: 'javascript', prefix: 'js', extension: 'js', languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } },
] as const
type Language = (typeof LANGUAGES)[number]

const TYPED = ['typescript', 'tsx'] as const
const ALL = [...TYPED, 'javascript'] as const

// The rules and languages that ship, declared here so that a lost file fails.
const SHIPPED = new Map<string, readonly Language['dir'][]>(Object.entries({
  'no-array-filter-map': ALL,
  'no-chained-type-assertions': TYPED,
  'no-conditional-empty-object-spread': ALL,
  'no-known-value-widening': TYPED,
  'no-object-parameters': TYPED,
  'no-reduce-accumulator-copy': ALL,
  'no-reflect-apply': ALL,
  'no-reflect-get': ALL,
  'no-unknown-returns': TYPED,
  'no-unknown-type-aliases': TYPED,
  'no-unsafe-dictionary-type': TYPED,
  'no-widen-then-assert': TYPED,
}))

const linter = new Linter()

/** Start positions ESLint reports, or null when the code is not valid in the language. */
function eslintPositions(rule: string, code: string, { extension, languageOptions }: Language): string[] | null {
  const messages = linter.verify(code, [{
    files: ['**/*.{ts,tsx,js}'],
    plugins: { quality: pluginQuality },
    languageOptions,
    rules: { [`quality/${rule}`]: 'error' },
  }], { filename: `case.${extension}` })
  return messages.some(m => m.fatal) ? null : messages.map(m => `${m.line}:${m.column}`).sort()
}

function ruleFile(rule: string, { dir, prefix }: Language): string {
  return join(QUALITY, dir, `${prefix}-quality-${rule}.yml`)
}

function knownGaps(rule: string): string[] {
  const guide = readFileSync(join(QUALITY, `${rule}.md`), 'utf-8')
  const section = guide.split(/^## Known gaps$/m)[1]?.split(/^## /m)[0] ?? ''
  const listed = [...section.matchAll(/^```txt\n(?<cases>[\s\S]*?)^```$/gm)].flatMap(m => m.groups!.cases!.trim().split('\n'))
  return [...listed, ...MULTILINE_GAPS.get(rule) ?? []]
}

/** Items of `left` that `right` does not have, counting duplicates. */
function difference(left: string[], right: string[]): string[] {
  const rest = [...right]
  return left.filter((item) => {
    const index = rest.indexOf(item)
    if (index !== -1) {
      rest.splice(index, 1)
    }
    return index === -1
  })
}

const shipped = [...SHIPPED.keys()].sort()

function languagesOf(rule: string): Language[] {
  return LANGUAGES.filter(({ dir }) => SHIPPED.get(rule)!.includes(dir))
}

/** The upstream cases of a rule, then the extra ones. */
function allCases(rule: string): string[] {
  return [...cases.get(rule)!, ...EXTRA_CASES.get(rule) ?? []]
}

const files = shipped.flatMap(rule => LANGUAGES.flatMap(({ extension }) =>
  allCases(rule).flatMap((code, index) => [
    [`${rule}/${index}.${extension}`, code] as const,
    [`${rule}/crlf-${index}.${extension}`, `\r\n${code.replaceAll(/\r?\n/g, '\r\n')}\r\n`] as const,
  ])))
const fixture = createFixture(Object.fromEntries([['sgconfig.yml', `ruleDirs:\n  - ${QUALITY}\n`], ...files]))
afterAll(fixture.cleanup)
const matches = new Map<string, AstGrepMatch[]>()
for (const match of scanMatches(fixture.root, [])) {
  matches.set(match.file, [...matches.get(match.file) ?? [], match])
}

function astGrepPositions(file: string, id: string): string[] {
  return (matches.get(file) ?? [])
    .filter(m => m.ruleId === id)
    .map(m => `${m.range.start.line + 1}:${m.range.start.column + 1}`)
    .sort()
}

test('every upstream rule and case is collected', () => {
  expect([...cases.keys()].sort()).toEqual(Object.keys(pluginQuality.rules ?? {}).sort())
  expect([...cases.values()].flat().length).toBeGreaterThanOrEqual(289)
})

test('the rule files are the shipped rules and languages', () => {
  expect(shipped.filter(rule => !cases.has(rule))).toEqual([])
  const expected = shipped.flatMap(rule => languagesOf(rule).map(language => ruleFile(rule, language)))
  const actual = LANGUAGES.flatMap(({ dir }) => readdirSync(join(QUALITY, dir)).map(name => join(QUALITY, dir, name)))
  expect(actual.sort()).toEqual(expected.sort())
})

test('the TypeScript and TSX files of a rule differ only in id and language', () => {
  const [typescript, tsx] = LANGUAGES
  for (const rule of shipped) {
    // TSX has no angle-bracket assertions, so its grammar has no such node.
    const body = (language: Language) => readFileSync(ruleFile(rule, language), 'utf-8')
      .split('\n')
      .slice(2)
      .filter(line => !line.includes('kind: type_assertion'))
      .join('\n')
    expect(body(tsx)).toBe(body(typescript))
  }
})

for (const rule of shipped) {
  describe(rule, () => {
    for (const language of languagesOf(rule)) {
      const id = `${language.prefix}-quality-${rule}`

      test(`${id} matches ESLint except for the known gaps`, () => {
        const falsePositives: string[] = []
        const missed: string[] = []
        const parsed: string[] = []
        for (const [index, code] of allCases(rule).entries()) {
          const expected = eslintPositions(rule, code, language)
          if (expected === null) {
            continue
          }
          parsed.push(code)
          const actual = astGrepPositions(`${rule}/${index}.${language.extension}`, id)
          // Line endings must not change a result: same findings one line lower.
          const crlf = astGrepPositions(`${rule}/crlf-${index}.${language.extension}`, id)
          expect(crlf).toEqual(actual.map(p => p.replace(/^\d+/, line => `${Number(line) + 1}`)).sort())
          if (difference(actual, expected).length > 0) {
            falsePositives.push(code)
          }
          if (difference(expected, actual).length > 0) {
            missed.push(code)
          }
        }
        expect(falsePositives).toEqual([])
        expect(missed.sort()).toEqual(knownGaps(rule).filter(code => parsed.includes(code)).sort())
        expect(parsed.length).toBeGreaterThan(0)
      })
    }

    test('every known gap is a tested case', () => {
      const tested = new Set(allCases(rule))
      expect(knownGaps(rule).filter(code => !tested.has(code))).toEqual([])
    })
  })
}
