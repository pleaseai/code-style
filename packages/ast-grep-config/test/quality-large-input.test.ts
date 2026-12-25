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
