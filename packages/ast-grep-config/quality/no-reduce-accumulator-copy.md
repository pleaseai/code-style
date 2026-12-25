# `no-reduce-accumulator-copy`

|             |                                                                                                                                                                                                                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule files  | [`ts-quality-no-reduce-accumulator-copy`](./typescript/ts-quality-no-reduce-accumulator-copy.yml), [`tsx-quality-no-reduce-accumulator-copy`](./tsx/tsx-quality-no-reduce-accumulator-copy.yml), [`js-quality-no-reduce-accumulator-copy`](./javascript/js-quality-no-reduce-accumulator-copy.yml) |
| Languages   | TypeScript (`.ts`, `.mts`, `.cts`), TSX (`.tsx`), JavaScript (`.js`, `.jsx`, `.mjs`, `.cjs`)                                                                                                                                                                                                       |
| Severity    | `warning`                                                                                                                                                                                                                                                                                          |
| ESLint rule | `quality/no-reduce-accumulator-copy` in [`@pleaseai/eslint-config`](../../eslint-config/README.md)                                                                                                                                                                                                 |
| Decision    | Ship with gaps                                                                                                                                                                                                                                                                                     |

## Why

Copying the accumulator in every step of `reduce` copies all earlier results
again. The work grows with the square of the list length, which is invisible in
tests with three items.

## Wrong

```ts
const byId = users.reduce(
  (acc, user) => Object.assign({}, acc, { [user.id]: user }),
  {},
)
```

## Right

```ts
const byId = Object.fromEntries(users.map(user => [user.id, user]))
```

## How to fix

1. Use the built-in that builds the result: `Object.fromEntries`, `map`, `flatMap`,
   or `Object.groupBy`.
2. Otherwise pass a new object or array as the initial value, change it in the
   callback, and return it.
3. Do not change an initial value that other code still uses.

## Known gaps

ESLint reports the code below and this rule does not. Every case is checked by a
test.

A variable that refers to the accumulator is not followed.

```txt
items.reduce((acc, item) => { const alias = acc; return Object.assign({}, alias, item); }, {});
items.reduce((acc, item) => { const alias = acc; return alias.concat(item); }, []);
```

Object and array spreads (`{ ...acc }`, `[...acc]`) are not part of this rule,
neither here nor in ESLint.
Any other declaration of the name in the file, in any scope, also turns the rule
off for that name. ast-grep does not resolve scopes, and a missed finding is
better than a report on correct code.

A method name written with parentheses is not read.

```txt
items.reduce(acc => Array[("from")](acc), []);
```

A computed method name in the callback counts as a function of its own.

```txt
items.reduce(acc => ({ [Array.from(acc)]() {} }), []);
```

A file with a `for` header that declares with `using` is not checked at all. The
parser reads many of these headers wrongly, and the loop may bind a name the rule
looks up.

```txt
for (using item of items) {} list.reduce(acc => Array.from(acc), []);
```

A seed declared after the function that uses it is not followed.

```txt
const run = () => xs.reduce((a, x) => a.concat(x), seed); const seed = [];
```
