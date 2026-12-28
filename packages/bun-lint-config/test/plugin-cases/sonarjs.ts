import type { PluginCases } from './types'

/** Own examples for `eslint-plugin-sonarjs`, written for this repository and not taken from its tests. */
export const SONARJS_CASES: PluginCases = {
  'sonarjs/cognitive-complexity': [
    `export function route(kind: string, items: number[], strict: boolean) {
  for (const item of items) {
    if (item > 1) {
      while (strict) {
        if (kind === 'a' && item > 2) {
          for (const other of items) {
            if (other === item || strict) {
              return other
            }
          }
        }
      }
    }
  }
  return 0
}
`,
    `export class Router {
  readonly find = (items: number[]) => items.map((item) => {
    if (item > 1) {
      if (item > 2) {
        if (item > 3) {
          if (item > 4) {
            return item > 5 ? 1 : 2
          }
          else if (item < 0) {
            return 3
          }
        }
      }
    }
    return item ? 4 : 5
  })
}
`,
    ['case.jsx', `export function List({ items, open, wide, tall }) {
  if (!open) {
    return null
  }
  return (
    <ul>
      {items.map(item => item.on
        ? (item.big ? <b>{wide ? (tall ? 1 : 2) : 3}</b> : <i>{wide && <u />}</i>)
        : (item.big ? <s>{tall ? 1 : 2}</s> : <em>{tall ? 3 : 4}</em>))}
    </ul>
  )
}
`],
  ],
  'sonarjs/no-all-duplicated-branches': [
    `export function pay(total: number) {
  if (total > 10) {
    console.warn('pay', total)
  }
  else {
    console.warn('pay', total)
  }
  return total > 5 ? total + 1 : total + 1
}
`,
    `export function pay(kind: string) {
  switch (kind) {
    case 'cash':
      console.warn('paid')
      break
    default:
      // The same with a comment.
      console.warn('paid')
  }
}
`,
  ],
  'sonarjs/no-collapsible-if': [
    `export function greet(name: string, polite: boolean) {
  if (name) {
    if (polite) {
      console.warn(name)
    }
  }
}
`,
    `export function greet(name: string, polite: boolean) {
  if (name) {
    // Only for polite people.
    if (polite) {
      console.warn(name)
    }
  }
  if (polite) {
    if (name) {
      console.warn(name)
    }
    else {
      console.warn('')
    }
  }
}
`,
  ],
  'sonarjs/no-dead-store': [
    `export function trimName(raw: string) {
  let name = raw
  name = raw.trim()
  return name
}
`,
    `export function measure(input: number) {
  let value = input
  try {
    value = input + 1
    value = input + 2
  }
  catch {
    console.warn(input)
  }
  return value
}
`,
    // Default initializers, which neither linter may report.
    `export function label(open: boolean) {
  let text = ''
  let size = 0
  let owner = null
  let ready = false
  if (open) {
    text = 'open'
    size = 1
    owner = 'shop'
    ready = true
  }
  else {
    text = 'closed'
    size = 2
    owner = 'none'
    ready = open
  }
  return [text, size, owner, ready]
}
`,
    `export function skip(total: number) {
  const unused = total
  return total
}
`,
  ],
  'sonarjs/no-duplicated-branches': [
    `export function rate(age: number) {
  if (age < 6) {
    console.warn('free')
    return 0
  }
  else if (age < 18) {
    return 5
  }
  else if (age > 65) {
    console.warn('free')
    return 0
  }
  return 10
}
`,
    `export function rate(kind: string) {
  switch (kind) {
    case 'child': {
      console.warn('free')
      return 0
    }
    case 'adult':
      return 10
    case 'senior': {
      console.warn('free')
      return 0
    }
    default:
      return 1
  }
}
`,
  ],
  'sonarjs/no-element-overwrite': [
    `export function fill(list: string[]) {
  list[0] = 'a'
  list[0] = 'b'
  return list
}
`,
    `const sizes = new Map<string, number>()
sizes.set('a', 1)
sizes.set('b', 2)
sizes.set('a', 3)
const names = new Set<string>()
names.add('a')
names.add('a')
export { names, sizes }
`,
  ],
  'sonarjs/no-empty-collection': [
    `const list: string[] = []
export function read() {
  return list[0]
}
`,
    `export function show() {
  const names = new Set<string>()
  const sizes = new Map<string, number>()
  names.forEach(name => console.warn(name))
  for (const size of sizes) {
    console.warn(size)
  }
  const filled: string[] = []
  filled.push('a')
  return filled[0]
}
`,
  ],
  'sonarjs/no-gratuitous-expressions': [
    `export function check(open: boolean) {
  if (open) {
    if (open) {
      console.warn('open')
    }
  }
}
`,
    `export function check(open: boolean, wide: boolean) {
  if (open && wide) {
    return wide ? 1 : 2
  }
  if (!open) {
    return open || wide
  }
  let changed = wide
  if (changed) {
    changed = open
    if (changed) {
      return 4
    }
  }
  return 3
}
`,
  ],
  'sonarjs/no-identical-expressions': [
    `export function same(a: number, b: number) {
  return a === b && a === b
}
`,
    `export function same(a: number, list: number[]) {
  return [
    a - a,
    list[0] / list[0],
    a !== a,
    1 << 1,
    list.length > /* the same */ list.length,
  ]
}
`,
  ],
  'sonarjs/no-identical-functions': [
    `export function first(list: number[]) {
  const sorted = [...list].sort()
  console.warn(sorted)
  return sorted[0]
}

export function smallest(list: number[]) {
  const sorted = [...list].sort()
  console.warn(sorted)
  return sorted[0]
}
`,
    `export class Lists {
  open(list: number[]) {
    const sorted = [...list].sort()
    console.warn(sorted)
    return sorted[0]
  }

  close = (list: number[]) => {
    // Not in the other one.
    const sorted = [...list].sort()
    console.warn(sorted)
    return sorted[0]
  }
}
`,
  ],
  'sonarjs/no-invariant-returns': [
    `export function level(size: number) {
  if (size > 10) {
    return 1
  }
  if (size > 5) {
    return 1
  }
  return 1
}
`,
    `export function level(size: number) {
  const fixed = 3
  if (size > 10) {
    return fixed
  }
  console.warn(size)
  return fixed
}
`,
  ],
  'sonarjs/no-inverted-boolean-check': [
    `export const differs = (a: number, b: number) => !(a === b)
`,
    `export function check(a: number, b: number) {
  if (!(a !== b)) {
    return !(a > b)
  }
  return !(a == b)
}
`,
  ],
  'sonarjs/no-redundant-boolean': [
    `export function check(open: boolean) {
  if (open === true) {
    return 1
  }
  return 2
}
`,
    `export function check(open: () => boolean, wide: boolean) {
  if (open() == false) {
    return !true
  }
  return wide || false ? open() && true : wide !== false
}
`,
  ],
  'sonarjs/no-redundant-jump': [
    `export function show(list: string[]) {
  for (const item of list) {
    console.warn(item)
    continue
  }
}
`,
    `export function show(list: string[]) {
  for (const item of list) {
    if (item) {
      console.warn(item)
    }
    else {
      console.warn('')
      continue
    }
  }
  console.warn(list)
  return
}
`,
  ],
  'sonarjs/no-unused-collection': [
    `export function collect(items: number[]) {
  const seen: number[] = []
  for (const item of items) {
    seen.push(item)
  }
}
`,
    `const names = new Set<string>()
names.add('a')
const sizes = new Map<string, number>()
sizes.set('a', 1)
const used: string[] = []
used.push('a')
const typed: string[] = []
typed[0] = 'a'
export type Typed = typeof typed
export { used }
`,
  ],
  'sonarjs/no-use-of-empty-return-value': [
    `function log(text: string) {
  console.warn(text)
}

export const result = log('a')
`,
    `const log = (text: string) => {
  console.warn(text)
}
async function wait() {
  await Promise.resolve()
}
declare function outside(): void

export function run(open: boolean) {
  if (log('a')) {
    return wait()
  }
  open && log('b')
  return [outside(), log('c')]
}
`,
  ],
  'sonarjs/prefer-single-boolean-return': [
    `export function isBig(size: number) {
  if (size > 10) {
    return true
  }
  else {
    return false
  }
}
`,
    `export function isBig(size: number, wide: string) {
  if (wide) {
    if (size > 10) {
      return false
    }
    return true
  }
  if (size) {
    return true
  }
  return false
}
`,
  ],
}
