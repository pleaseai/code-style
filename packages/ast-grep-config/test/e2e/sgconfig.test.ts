import { writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, test } from 'bun:test'
import { createFixture, scanMatches } from '../test-utils/ast-grep'

// Rule tests (`ast-grep test`) cover the patterns; this covers what they
// cannot: the `files`/`ignores` globs and both ways a consumer wires the rules.
const PACKAGE = fileURLToPath(new URL('../../', import.meta.url))

let cleanup = (): void => {}
afterEach(() => cleanup())

const PROJECT = {
  'src/user-service.ts': 'export default class UserService {}',
  'src/payment.ts': 'export class PaymentDeclinedError extends Error {}',
  'src/errors.ts': 'export class NotFoundError extends Error {}',
  'src/sum.ts': 'export const sum = 1\nif (import.meta.vitest) { run() }',
  'test/sum.test.ts': 'class TestOnlyError extends Error {}',
  'src/foo.test.mts': 'export class FooError extends Error {}',
  'src/foo.spec.cts': 'export class FooError extends Error {}',
  'src/__tests__/setup.ts': 'class SetupError extends Error {}',
  'src/__tests__/render.tsx': 'class RenderError extends Error {}',
  'vite.config.ts': 'export default defineConfig({})',
  'app/pages/index.ts': 'export default definePageMeta({})',
  'app/app.config.ts': 'export default defineAppConfig({})',
  'server/api/users.get.ts': 'export default defineEventHandler(() => [])',
  // Nuxt 3 root layout: not allowlisted (a bare `plugins/` glob would hide
  // every directory with that name).
  'pages/about.ts': 'export default {}',
  'packages/core/plugins/loader.ts': 'export default function load() {}',
  'src/button.stories.tsx': 'export default { title: "Button" }',
  'src/card.tsx': 'export default function Card() { return <div /> }',
  '.vitepress/config.mts': 'export default {}',
  'lib/auth/errors.dart': 'class AuthException implements Exception {}',
  'lib/auth/token_store.dart': 'class InvalidToken implements Exception {}',
  'src/main/kotlin/com/acme/Errors.kt': 'class A : RuntimeException()',
  'src/main/kotlin/com/acme/Billing.kt': 'class B : RuntimeException()',
  'shared/src/commonMain/kotlin/com/acme/Sync.kt': 'class C : RuntimeException()',
  'shared/src/commonTest/kotlin/com/acme/Fakes.kt': 'class D : RuntimeException()',
  'shared/src/iosTest/kotlin/com/acme/Fakes.kt': 'class E : RuntimeException()',
  'app/src/androidUnitTest/kotlin/com/acme/Fakes.kt': 'class F : RuntimeException()',
  'src/main/java/com/acme/error/AException.java': 'public class AException extends RuntimeException {}',
  'src/androidTest/java/com/acme/CException.java': 'public class CException extends RuntimeException {}',
  'src/main/java/com/acme/BException.java': 'public class BException extends RuntimeException {}',
  'crate/src/error.rs': 'pub enum Error { Io }',
  'crate/src/lib.rs': 'pub use crate::model::*;\npub struct ParseError;',
}

// Everything else in PROJECT is a designated or framework-dictated file.
const EXPECTED = [
  'crate/src/lib.rs:1 rust-no-glob-reexport',
  'crate/src/lib.rs:2 rust-error-outside-error-file',
  'lib/auth/token_store.dart:1 dart-error-outside-errors-file',
  'packages/core/plugins/loader.ts:1 ts-no-default-export',
  'pages/about.ts:1 ts-no-default-export',
  'shared/src/commonMain/kotlin/com/acme/Sync.kt:1 kotlin-error-outside-errors-file',
  'src/card.tsx:1 tsx-no-default-export',
  'src/main/java/com/acme/BException.java:1 java-error-outside-error-package',
  'src/main/kotlin/com/acme/Billing.kt:1 kotlin-error-outside-errors-file',
  'src/payment.ts:1 ts-error-outside-errors-file',
  'src/sum.ts:2 ts-no-in-source-test',
  'src/user-service.ts:1 ts-no-default-export',
]

function scan(cwd: string, args: string[]): string[] {
  return scanMatches(cwd, args).map((m) => {
    expect(m.severity).toBe('warning')
    return `${m.file}:${m.range.start.line + 1} ${m.ruleId}`
  }).sort()
}

describe('consumer wiring of the layer-2 rules', () => {
  test('scanning with the package sgconfig.yml reports violations and honors the framework allowlist', () => {
    const fixture = createFixture(PROJECT)
    cleanup = fixture.cleanup
    expect(scan(fixture.root, ['-c', `${PACKAGE}sgconfig.yml`])).toEqual(EXPECTED)
  })

  test('a consumer sgconfig.yml whose ruleDirs point at the package rules gives the same result', () => {
    const fixture = createFixture(PROJECT)
    cleanup = fixture.cleanup
    // What the CLI writes, with node_modules/@pleaseai/ast-grep-config
    // replaced by the path from the fixture to this package.
    const rules = relative(fixture.root, `${PACKAGE}rules`)
    writeFileSync(join(fixture.root, 'sgconfig.yml'), `ruleDirs:\n  - ${rules}\n`)
    expect(scan(fixture.root, [])).toEqual(EXPECTED)
  })

  test('the documented Nuxt 3 workaround scopes the default-export rule without suppressions', () => {
    const fixture = createFixture(PROJECT)
    cleanup = fixture.cleanup
    const config = ['-c', `${PACKAGE}sgconfig.yml`]
    const rest = scan(fixture.root, [...config, '--off=ts-no-default-export'])
    const scoped = scan(fixture.root, [...config, '--filter', '^ts-no-default-export$', '--globs', '!pages/**'])
    expect([...rest, ...scoped].sort()).toEqual(EXPECTED.filter(e => e !== 'pages/about.ts:1 ts-no-default-export'))
  })
})

describe('opt-in wiring of the quality rules', () => {
  const QUALITY_PROJECT = {
    'src/user.ts': 'const value = input as unknown as User',
    'src/options.tsx': 'const options = { ...(condition ? { value } : {}) }',
    'src/legacy.js': 'Reflect.get(owner, key)',
    'src/local.js': 'const Reflect = createReflect()\nReflect.get(owner, key)',
    'src/windows.ts': 'const first = 1\r\nconst value = input as unknown as User\r\n',
  }

  test('the package sgconfig.yml and a config that lists only rules/ report no quality finding', () => {
    const fixture = createFixture(QUALITY_PROJECT)
    cleanup = fixture.cleanup
    expect(scan(fixture.root, ['-c', `${PACKAGE}sgconfig.yml`])).toEqual([])
    writeFileSync(join(fixture.root, 'sgconfig.yml'), `ruleDirs:\n  - ${relative(fixture.root, `${PACKAGE}rules`)}\n`)
    expect(scan(fixture.root, [])).toEqual([])
  })

  test('a config that also lists quality/ reports them in TypeScript, TSX, and JavaScript', () => {
    const fixture = createFixture(QUALITY_PROJECT)
    cleanup = fixture.cleanup
    const dirs = ['rules', 'quality'].map(dir => `  - ${relative(fixture.root, `${PACKAGE}${dir}`)}\n`).join('')
    writeFileSync(join(fixture.root, 'sgconfig.yml'), `ruleDirs:\n${dirs}`)
    expect(scan(fixture.root, [])).toEqual([
      'src/legacy.js:1 js-quality-no-reflect-get',
      'src/options.tsx:1 tsx-quality-no-conditional-empty-object-spread',
      'src/user.ts:1 ts-quality-no-chained-type-assertions',
      'src/windows.ts:2 ts-quality-no-chained-type-assertions',
    ])
  })
})
