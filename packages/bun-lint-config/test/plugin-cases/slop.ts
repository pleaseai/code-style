import type { PluginCases } from './types'

const words = (count: number): string => Array.from({ length: count }, (_, i) => `word${i}`).join(' ')
const lines = (count: number): string => Array.from({ length: count }, (_, i) => `// line ${i} has some six words`).join('\n')

/** Own examples for `eslint-plugin-slop`. */
export const SLOP_CASES: PluginCases = {
  'slop/max-comment-length': [
    `export const a = 1\n// ${words(60)}\nexport const b = 2\n`,
    `export const a = 1\n${lines(12)}\nexport const b = 2\n\n/* ${words(55)} */\nexport const c = 3\n\n/** ${words(70)} */\nexport const d = 4\n`,
  ],
  'slop/no-chained-type-assertions': [
    'export const read = (text: unknown) => text as unknown as string\n',
    'declare const box: unknown\nexport const all = [(box as object) as string[], <number>(box as unknown), box as const as const]\n',
  ],
  'slop/no-em-dash': [
    'export const text = \'a \u2014 b\'\n// one \u2014 two\n',
    ['case.svelte.ts', '/** one \u2014 two */\nexport const text = `\n  a \u2014 b \u2014 c\n`\n'],
    ['case.jsx', 'export const Text = () => <p>a \u2014 b</p>\n'],
  ],
  'slop/no-jargon': [
    '// We utilize a robust approach and delve into it\nexport const a = 1\n',
    '/**\n * Leverages the size.\n */\nexport const a = 1\n/* `utilize` and "delve" are quoted, seamlessly is not */\nexport const b = 2\n',
  ],
  'slop/no-trivial-functions': [
    'function nameOf(user: { name: string }) {\n  return user.name\n}\n\nexport const name = nameOf({ name: \'a\' })\n',
    // Counting references needs the scopes: exported later, recursive, and used as a type.
    'const size = (list: string[]) => list.length\nconst forward = (a: number) => Math.abs(a)\nconst shared = (a: number) => Math.ceil(a)\nexport type Size = typeof size\nexport { shared }\nexport const all = [size([]), forward(1)]\n',
    'const size = (list: string[]) => list.length\nexport const all = [size([]), size([]), size([]), size([]), size([])]\n',
  ],
  'slop/no-trivial-type-aliases': [
    'export type Name = string\ntype Data = unknown\nexport type Alias = Data\n',
    'type Id = Key\ntype Key = Raw\ntype Raw = number\nexport type List = Id[]\nexport type Brand = string & { brand: true }\n',
  ],
  'slop/prefer-jsdoc': [
    '// The size in meters\nexport const size = 1\n',
    'export interface Door {\n  // The size\n  // in meters\n  size: number\n}\n\nexport class Box {\n  // Opens it\n\n  open() {}\n}\n\n// eslint-disable-next-line no-alert\nexport const shown = alert(1)\n',
  ],
}
