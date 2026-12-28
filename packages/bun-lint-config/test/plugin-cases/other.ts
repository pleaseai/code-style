import type { PluginCases } from './types'

/** Own examples for the plugins with few rules. */
export const OTHER_CASES: PluginCases = {
  'antfu/import-dedupe': [
    `import { basename, dirname, basename } from 'node:path'

export const parts = [basename('a'), dirname('b')]
`,
    // Only the plugin rule reports the second name here.
    `declare module 'shop' {
  import type { Stats, Stats } from 'node:fs'

  export type Info = Stats
}
`,
  ],
  'antfu/no-import-dist': [
    'import a from \'../dist/a\'\n\nexport default a\n',
    'import a from \'./dist\'\nimport b from \'b/dist/b\'\n\nexport default [a, b]\n',
    ['bin/case.ts', 'import a from \'../dist/a\'\n\nexport default a\n'],
  ],
  'antfu/no-import-node-modules-by-path': [
    'import a from \'../node_modules/a\'\n\nexport default a\n',
    ['case.cjs', 'module.exports = require(\'./node_modules/a\')\n'],
  ],
  'antfu/top-level-function': [
    'export const add = (a: number, b: number) => {\n  return a + b\n}\n',
    'const first = async <T>(items: T[]): Promise<T | undefined> => {\n  return items[0]\n}\nconst typed: () => number = () => {\n  return 1\n}\nconst old = function () {\n  return 1\n}\nexport { first, old, typed }\n',
    ['case.tsx', 'export const Title = ({ text }: { text: string }) => {\n  // Shown first\n  return <h1>{text}</h1>\n}\n'],
    // Reported only after `bun fmt` has put the body on its own line.
    'const joinLines = (count: number, line: (index: number) => string) => Array.from({ length: count }, (_, i) => line(i)).join(\'\')\nexport { joinLines }\n',
  ],
  'command/command': [
    '/// to-function\nexport const add = (a: number, b: number): number => a + b\n',
    'export const one = 1\n\n/// to-arrow\nexport function add(a: number, b: number): number {\n  return a + b\n}\n\n/// keep-sorted\nexport const sizes = {\n  b: 1,\n  a: 2,\n}\n',
    ['case.js', '/// to-arrow\nexport function add(a, b) {\n  return a + b\n}\n\nexport const one = 1\n'],
  ],
  'e18e/prefer-array-fill': [
    'export const zeros = Array.from({ length: 3 }, () => 0)\nexport const ones = [...Array(3)].map(() => 1)\n',
    'export const texts = Array.from({ length: 3 }, function () {\n  return \'a\'\n})\n',
  ],
  'e18e/prefer-includes': [
    'export const has = (items: string[]) => !~items.indexOf(\'a\')\nexport const bits = (text: string) => ~text.indexOf(\'b\')\n',
    'export const found = (items: string[]) => items.indexOf(\'a\') !== -1\n',
  ],
  'e18e/prefer-nullish-coalescing': [
    'export const pick = (a: string | null) => a === null || a === undefined ? \'b\' : a\n',
    'export function fill(options: { size?: number }) {\n  if (options.size === undefined || options.size === null) {\n    options.size = 1\n  }\n  return options.size !== null && options.size !== undefined ? options.size : 2\n}\n',
  ],
  'e18e/prefer-string-fromcharcode': ['export const letter = String.fromCodePoint(97)\nexport const both = String.fromCodePoint(0x61, 0x62)\nexport const face = String.fromCodePoint(0x1F600)\n'],
  'e18e/prefer-timer-args': [
    'export function later(run: (a: number) => void) {\n  setTimeout(() => run(1), 10)\n  globalThis.setInterval(run.bind(null, 2), 20)\n}\n',
  ],
  'e18e/prefer-url-canparse': [
    'export function isUrl(text: string) {\n  try {\n    new URL(text)\n    return true\n  }\n  catch {\n    return false\n  }\n}\n',
  ],
  'eslint-comments/no-aggregating-enable': [
    '/* eslint-disable no-alert */\n/* eslint-disable no-eval */\nalert(eval(\'1\'))\n/* eslint-enable */\n',
  ],
  'eslint-comments/no-duplicate-disable': [
    '/* eslint-disable no-alert */\nalert(1) // eslint-disable-line no-alert\n// eslint-disable-next-line no-alert, no-eval\nalert(eval(\'1\'))\n',
  ],
  'eslint-comments/no-unlimited-disable': [
    'alert(1) // eslint-disable-line\n// eslint-disable-next-line\nalert(2)\n',
    '/* eslint-disable */\nalert(1)\n/* eslint-enable */\n',
    ['case.d.ts', '/* eslint-disable */\nexport const size: number\n'],
  ],
  'eslint-comments/no-unused-enable': [
    '/* eslint-disable no-alert */\nalert(1)\n/* eslint-enable no-alert, no-eval */\n/* eslint-enable no-console */\n',
  ],
  'node/no-deprecated-api': [
    'import { exists } from \'node:fs\'\nimport { Buffer } from \'node:buffer\'\n\nexists(\'a\', () => {})\nexport const bytes = new Buffer(1)\n',
    ['case.cjs', 'const url = require(\'node:url\')\nconst { isArray } = require(\'util\')\n\nmodule.exports = [url.parse(\'a\'), isArray([]), new Buffer(1), process.binding(\'fs\')]\n'],
    // Deprecated as globals, and a local name that hides one.
    'export const paths = require.extensions\nexport function load(process: { binding: (name: string) => string }) {\n  return process.binding(\'a\')\n}\n',
  ],
  'node/prefer-global/buffer': [
    'export const bytes = Buffer.from(\'a\')\n',
    'import { Buffer as Bytes } from \'node:buffer\'\n\nexport const own = Bytes.from(\'a\')\nexport const both = [globalThis.Buffer, typeof Buffer]\nexport function hide(Buffer: string[]) {\n  return Buffer.length\n}\n',
    ['case.js', 'export const bytes = Buffer.from(\'a\')\n'],
  ],
  'node/prefer-global/process': [
    'export const env = process.env\n',
    'export const all = [globalThis.process.pid, typeof process]\nexport function hide(process: { pid: number }) {\n  return process.pid\n}\n',
    ['case.test.ts', 'export const env = process.env\n'],
    ['case.jsx', 'export const Env = () => <p>{process.env.NAME}</p>\n'],
  ],
  'perfectionist/sort-exports': [
    'export * from \'./b\'\nexport * from \'./a\'\n',
    'export * from \'./b10\'\nexport * from \'./b9\'\n\nexport * from \'./a\'\n// A comment\nexport { z } from \'./A\'\nexport type { y } from \'./0\'\n',
  ],
  'perfectionist/sort-named-exports': [
    'const b = 1\nconst a = 2\nexport { b, a }\n',
    'export {\n  b10,\n  // About b9\n  b9,\n  type C,\n  a as d,\n} from \'./b\'\n',
  ],
  'unused-imports/no-unused-imports': [
    'import { join } from \'node:path\'\nimport fs, { existsSync } from \'node:fs\'\n\nexport default existsSync\n',
    // Used only as a type, in JSDoc, as JSX, and under a hidden name.
    'import type { A, B } from \'./a\'\nimport { C } from \'./c\'\nimport { D } from \'./d\'\n\n/** See {@link C}. */\nexport const a: A = 1\nexport function hide(D: number) {\n  return D\n}\n',
    ['case.tsx', 'import { Button, Link } from \'./ui\'\nimport React from \'react\'\n\nexport const Page = () => <Button />\n'],
    ['case.d.ts', 'import type { A, B } from \'./a\'\nimport { C } from \'./c\'\n\nexport declare const size: A\n'],
  ],
}

/** Cases that show the entries of `KNOWN_PLUGIN_DIFFERENCES`. */
export const DIFFERENT_CASES: PluginCases = {
  'command/command': [
    '/// to-arrow\nexport function add(a: number): number {\n  return a\n}\n\nexport const one = 1\n',
    '/// keep-sorted\nexport const sizes = { b: 1, a: 2 }\nexport const one = 1\n',
  ],
}

/** Code with a disable comment for `NAME`, one for each plugin that `bun lint` loads under another name. */
export const DISABLE_COMMENT_CASES = {
  'jsdoc/check-types': '/* eslint-disable NAME */\n/** @type {String} */\nexport const name = \'a\'\n',
  'eslint-comments/no-unlimited-disable': '/* eslint-disable NAME */\nalert(1) // eslint-disable-line\n',
  'node/prefer-global/process': 'export const env = process.env // eslint-disable-line NAME\n',
} satisfies Record<string, string>
