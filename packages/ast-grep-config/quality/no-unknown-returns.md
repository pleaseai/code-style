# `no-unknown-returns`

|             |                                                                                                                                                                 |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule files  | [`ts-quality-no-unknown-returns`](./typescript/ts-quality-no-unknown-returns.yml), [`tsx-quality-no-unknown-returns`](./tsx/tsx-quality-no-unknown-returns.yml) |
| Languages   | TypeScript (`.ts`, `.mts`, `.cts`), TSX (`.tsx`)                                                                                                                |
| Severity    | `warning`                                                                                                                                                       |
| ESLint rule | `quality/no-unknown-returns` in [`@pleaseai/eslint-config`](../../eslint-config/README.md)                                                                      |
| Decision    | Ship with gaps                                                                                                                                                  |

## Why

A function that returns `unknown` passes the parsing work to every caller, and
each caller tends to solve it with an assertion. The function that reads the value
knows best what it should be.

## Wrong

```ts
function loadConfig(): Promise<unknown> {
  return readJson('config.json')
}
```

## Right

```ts
async function loadConfig(): Promise<Config> {
  return parseConfig(await readJson('config.json'))
}
```

## How to fix

1. Validate the value inside the function with a schema or a type guard.
2. Declare the parsed type as the return type.
3. Type guards (`value is User`) are not reported and may take `unknown`.

## Known gaps

The rule reads a written return type, of a function, method, signature, or
function type, when it is `unknown`, a union with `unknown` as a member, a
`Promise` or `PromiseLike` of one of these, or a name the file declares as a type
alias of one of these, also in parentheses. A union is read only when every member
is a type both parsers group the same way (see
[Shared limits](./README.md#shared-limits)). Everything else is missed on purpose.

The samples below are examples of what is missed. ESLint reports each of them, and
a test checks them.

Aliases with type parameters are not followed.

```txt
type Identity<T> = T; function load(): Identity<unknown> { return input; }
type Identity<T> = T; type Wrapped<T> = Promise<Identity<T>>; function load(): Wrapped<unknown> { return promise; }
```

Any other declaration of the alias name in the file, in any scope, turns the
alias check off for that name.

```txt
type Item = unknown; type Fallback<Input> = Input extends infer Item ? string : () => Item;
type Item = unknown; function f(): Item {} function g() { type Item = string }
```

An alias of an alias is not followed.

```txt
type A = unknown; type B = A; function f(): B { return 1 }
```

A local type or an import named `Promise` or `PromiseLike` anywhere in the file turns
the check of both off.

```txt
type PromiseLike<T> = T; function f(): Promise<unknown> { return 1 }
import { a as Promise } from 'x'; function f(): Promise<unknown> {}
```

The parser reads `new () => X | unknown` as a union with a constructor type, so
`unknown` after the first member is missed, and so is a parenthesized first member.

```txt
function f(): new () => X | unknown {}
type Factory = new () => string | unknown;
type F = new () => (unknown | A) | B;
```
