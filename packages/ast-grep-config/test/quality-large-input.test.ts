import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'bun:test'
import { createFixture, scanMatches } from './test-utils/ast-grep'

// A rule that recurses once per union member or chained call overflowed the
// native stack at about 600 members or 230 calls, which aborts the whole scan.
// `has` with a `stopBy` rule still overflows near 5000 members.
const QUALITY = fileURLToPath(new URL('../quality/typescript/', import.meta.url))
const MEMBERS = 1000
const CALLS = 400

const names = Array.from({ length: MEMBERS }, (_, i) => `T${i}`)
const union = names.join(' | ')
const chain = '.map(v => v)'.repeat(CALLS)
const sources = {
  'union.ts': [
    `type A = ${union};`,
    `type B = Record<string, ${union}>;`,
    `function f(a: ${union}): ${union} { return a }`,
    `const c: Record<${union}, 1> = { a: 1 };`,
    `const v: unknown = {}; f(v as Record<${union}, any>);`,
  ].join('\n'),
  'intersection.ts': `type B = Record<string, ${names.join(' & ')}>;`,
  'chain.ts': `[1]${chain}.filter(x).map(y); items.reduce((acc, i) => acc.concat(i), [1]${chain});`,
}

test('large unions and long method chains do not crash a rule', () => {
  const fixture = createFixture({ 'sgconfig.yml': `ruleDirs:\n  - ${QUALITY}\n`, ...sources })
  try {
    expect(readdirSync(QUALITY).length).toBeGreaterThan(0)
    const found = scanMatches(fixture.root, []).map(m => `${m.file}:${m.ruleId}`).sort()
    expect(found).toEqual([
      'chain.ts:ts-quality-no-array-filter-map',
      'chain.ts:ts-quality-no-array-filter-map',
      'chain.ts:ts-quality-no-reduce-accumulator-copy',
      'union.ts:ts-quality-no-known-value-widening',
      'union.ts:ts-quality-no-unsafe-dictionary-type',
      'union.ts:ts-quality-no-widen-then-assert',
    ])
  }
  finally {
    fixture.cleanup()
  }
}, 60_000)

// A helper that recursed once per wrapper aborted the scan at about 800 of them.
const DEPTH = 800

// Name lookups search the whole file, so these also guard against a slow step
// inside them.
const LINES = 1000
const NAMES = 300

function wrap(code: string, depth = DEPTH): string {
  return `${'('.repeat(depth)}${code}${')'.repeat(depth)}`
}

const casts = ' as number'.repeat(DEPTH)
const lines = (count: number, line: (i: number) => string) => Array.from({ length: count }, (_, i) => line(i)).join('\n')
const deep = {
  'casts.ts': `const c: unknown = 0${casts};`,
  'parentheses.ts': `const c: unknown = ${wrap('0')};`,
  'empty.ts': `const c: Record<string, string> = ${wrap('{}')};`,
  'receiver.ts': `const u = ${wrap('[a]')}; ${wrap('u')}.filter(f).map(g);`,
  'callee.ts': `${wrap('Reflect.get')}(o, k); items.reduce(${wrap('(acc, i) => acc.concat(i)')}, ${wrap('[]')});`,
  'asserted.ts': `const v: unknown = ${wrap('{}')}; ${wrap('v')} as User;`,
  'write.ts': `let u: T[] = x; ${wrap('u')} = y; u.filter(f).map(g);`,
  'dictionaries.ts': lines(LINES, i => `export type R${i} = Record<string, Foo${i}>`),
  // Deeper than the others: this one aborted only above 800.
  'spread.ts': `const a = { ...(c ? ${wrap('{}', DEPTH * 3)} : { x }) };`,
  'arrays.ts': lines(NAMES, i => `const a${i} = [x]; a${i}.filter(f).map(g)`),
}

test('deep wrappers and many names do not crash a rule', () => {
  const fixture = createFixture({ 'sgconfig.yml': `ruleDirs:\n  - ${QUALITY}\n`, ...deep })
  try {
    const counts: Record<string, number> = {}
    for (const match of scanMatches(fixture.root, [])) {
      const key = `${match.file}:${match.ruleId.replace('ts-quality-no-', '')}`
      counts[key] = (counts[key] ?? 0) + 1
    }
    // `empty.ts`, `write.ts`, and `dictionaries.ts` have nothing to report.
    expect(counts).toEqual({
      'arrays.ts:array-filter-map': NAMES,
      'asserted.ts:known-value-widening': 1,
      'asserted.ts:widen-then-assert': 1,
      'callee.ts:reduce-accumulator-copy': 1,
      'callee.ts:reflect-get': 1,
      'casts.ts:chained-type-assertions': 1,
      'casts.ts:known-value-widening': 1,
      'parentheses.ts:known-value-widening': 1,
      'receiver.ts:array-filter-map': 1,
      'spread.ts:conditional-empty-object-spread': 1,
    })
  }
  finally {
    fixture.cleanup()
  }
}, 120_000)
