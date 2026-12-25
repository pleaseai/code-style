# `no-array-filter-map`

|             |                                                                                                                                                                                                                                                          |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule files  | [`ts-quality-no-array-filter-map`](./typescript/ts-quality-no-array-filter-map.yml), [`tsx-quality-no-array-filter-map`](./tsx/tsx-quality-no-array-filter-map.yml), [`js-quality-no-array-filter-map`](./javascript/js-quality-no-array-filter-map.yml) |
| Languages   | TypeScript (`.ts`, `.mts`, `.cts`), TSX (`.tsx`), JavaScript (`.js`, `.jsx`, `.mjs`, `.cjs`)                                                                                                                                                             |
| Severity    | `warning`                                                                                                                                                                                                                                                |
| ESLint rule | `quality/no-array-filter-map` in [`@pleaseai/eslint-config`](../../eslint-config/README.md)                                                                                                                                                              |
| Decision    | Ship with gaps                                                                                                                                                                                                                                           |

## Why

`items.filter(...).map(...)` walks the list twice and builds an array that is
thrown away. In a hot path or on a long list that costs time and memory for no
gain in clarity.

## Wrong

```ts
const emails = [first, second].filter(isActive).map(user => user.email)
```

## Right

```ts
const emails = [first, second]
  .values()
  .filter(isActive)
  .map(user => user.email)
  .toArray()
```

## How to fix

1. Where iterator helpers are available (Node 22 and later), start with `.values()`
   and end with `.toArray()`. Keep `filter` and `map` in their original order.
2. Otherwise use one `flatMap` that returns `[]` for items to skip, or one loop.
3. Keep the callback order, and check callbacks that use the index: it changes when
   the passes are merged.
4. Iterator helper callbacks get only the value and the index. If a callback uses
   the third `array` argument, keep the array passes, or use a `flatMap` or a loop
   and pass it the array that the callback expects.
5. Iterator helpers take no `thisArg`. Use a `flatMap` or a loop there.
6. Iterator helpers and `for...of` also visit elements that a callback appends to the
   source array. Keep the array passes there, and wherever a callback depends on a
   side effect of the other one: one merged pass runs the callbacks in turn.

## Known gaps

The rule reads `filter` then `map`, or `map` then `filter`, on a receiver it can
see is an array: an array literal, a variable or parameter with an array type
(`T[]`, a tuple, `Array`, `ReadonlyArray`), or a `const` without a type that holds
an array literal. Array methods such as `slice` may be called in between. The
variable is declared before the use in a block or switch clause around it, or is a
parameter of a function around it. Everything else is missed on purpose.

The samples below are examples of what is missed. ESLint reports each of them, and
a test checks them.

A second variable that refers to the same array is not followed.

```txt
const users = []; const alias = users; alias.filter(active).map(email);
```

The array and its use have to be in different statements.

```txt
const users = [], emails = users.filter(active).map(email);
```

The receiver has to be visibly an array: an array literal, a `const` that holds
one, or a variable or parameter with an array type.
Any other declaration of the name in the file, in any scope, or a write to it,
also turns the rule off for that name. ast-grep does not resolve scopes, and a
missed finding is better than a report on correct code.

```txt
function a(lines: string[]) { return lines.filter(f).map(g) } function b() { lines = [] }
```

In TypeScript, a receiver in parentheses right of `>` is not read, because the
parser reads some generic calls as comparisons.

```txt
const v: number[] = f<A>([]).filter(a).map(b); const w = 1 > ([]).filter(a).map(b).length;
```

A method name written with parentheses is not read.

```txt
[1][("filter")](f).map(g);
```

A file with a `for` header that declares with `using` is not checked at all. The
parser reads many of these headers wrongly, and the loop may bind a name the rule
looks up.

```txt
for (using item of items) {} [1].filter(f).map(g);
```

An array declared after the function that uses it is not followed.

```txt
export function f() { return USERS.filter(a).map(b) } const USERS = [a];
const run = () => rows.filter(active).map(project); const rows = []; run();
```

In JavaScript files, `await [a].map(g).filter(h)` is not reported, because the
parser reads `await [a]` as an index access.
