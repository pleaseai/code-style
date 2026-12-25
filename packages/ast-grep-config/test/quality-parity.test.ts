import type { AstGrepMatch } from './test-utils/ast-grep'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import parser from '@typescript-eslint/parser'
import { afterAll, describe, expect, mock, test } from 'bun:test'
import { Linter } from 'eslint'
import { pluginQuality } from '../../eslint-config/src/quality'
import { createFixture, scanMatches } from './test-utils/ast-grep'
import { EXTRA_CASES } from './test-utils/quality-cases'

// Runs the `quality/` rules and the ESLint rules they are ported from on the
// same code. ESLint is the reference: ast-grep may only miss what a rule's
// guide lists under "Known gaps", and may never report anything else.
const PACKAGE = fileURLToPath(new URL('../', import.meta.url))
const QUALITY = join(PACKAGE, 'quality')
const UPSTREAM = fileURLToPath(new URL('../../eslint-config/test/quality/', import.meta.url))

type Case = string | { code: string }

// The upstream test files run on import, so swap their RuleTester for one that
// only collects the cases.
const cases = new Map<string, string[]>()
void mock.module(join(UPSTREAM, 'rule-tester.ts'), () => ({
  RuleTester: class {
    run(name: string, _rule: unknown, { valid, invalid }: { valid: Case[], invalid: Case[] }) {
      cases.set(name.replace('anti-slop/', ''), [...valid, ...invalid].map(c => typeof c === 'string' ? c : c.code))
    }
  },
  rule: (name: string) => pluginQuality.rules?.[name],
}))
for (const file of new Bun.Glob('*.test.ts').scanSync(join(UPSTREAM, 'upstream'))) {
  await import(join(UPSTREAM, 'upstream', file))
}

const LANGUAGES = [
  { dir: 'typescript', prefix: 'ts', extension: 'ts', languageOptions: { parser } },
  { dir: 'tsx', prefix: 'tsx', extension: 'tsx', languageOptions: { parser, parserOptions: { ecmaFeatures: { jsx: true } } } },
  { dir: 'javascript', prefix: 'js', extension: 'js', languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } },
] as const
type Language = (typeof LANGUAGES)[number]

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
  return [...section.matchAll(/^```txt\n([\s\S]*?)^```$/gm)].flatMap(m => m[1]!.trim().split('\n'))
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

const shipped = [...cases.keys()].filter(rule => LANGUAGES.some(language => existsSync(ruleFile(rule, language)))).sort()

/** The upstream cases of a rule, then the extra ones. */
function allCases(rule: string): string[] {
  return [...cases.get(rule)!, ...EXTRA_CASES.get(rule) ?? []]
}

const files = shipped.flatMap(rule => LANGUAGES.flatMap(({ extension }) =>
  allCases(rule).flatMap((code, index) => [
    [`${rule}/${index}.${extension}`, code] as const,
    [`${rule}/crlf-${index}.${extension}`, `\r\n${code}\r\n`] as const,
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

test('every rule file belongs to an upstream rule', () => {
  const expected = shipped.flatMap(rule => LANGUAGES.flatMap((language) => {
    const file = ruleFile(rule, language)
    return existsSync(file) ? [file] : []
  }))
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
    for (const language of LANGUAGES.filter(l => existsSync(ruleFile(rule, l)))) {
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
          expect(crlf).toEqual(actual.map(p => p.replace(/^\d+/, line => `${Number(line) + 1}`)))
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
