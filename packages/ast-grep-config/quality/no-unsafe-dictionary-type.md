# `no-unsafe-dictionary-type`

|             |                                                                                                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule files  | [`ts-quality-no-unsafe-dictionary-type`](./typescript/ts-quality-no-unsafe-dictionary-type.yml), [`tsx-quality-no-unsafe-dictionary-type`](./tsx/tsx-quality-no-unsafe-dictionary-type.yml) |
| Languages   | TypeScript (`.ts`, `.mts`, `.cts`), TSX (`.tsx`)                                                                                                                                            |
| Severity    | `warning`                                                                                                                                                                                   |
| ESLint rule | `quality/no-unsafe-dictionary-type` in [`@pleaseai/eslint-config`](../../eslint-config/README.md)                                                                                           |
| Decision    | Ship with gaps                                                                                                                                                                              |

## Why

`Record<string, unknown>` says that a key may exist and nothing about its value.
Every read needs a check or an assertion, and a misspelled key compiles.

## Wrong

```ts
const commands: Record<string, any> = {}
```

## Right

```ts
interface Command {
  run: () => void
}

const commands: Record<string, Command> = {}
```

## How to fix

1. Name the value type and use it: `Record<string, Command>`.
2. If the keys are known, list them in an interface instead.
3. For external data, keep the payload as `unknown` until it is parsed.

## Known gaps

The rule reads `Record`, mapped types, and index signatures (of type literals,
interfaces, and classes), also in parentheses or in `Readonly`, `Partial`,
`Required`, `NonNullable`, `Pick`, or `Omit`. The value type has to be `unknown`,
`any`, `object`, `{}`, a union with one of these, an intersection that has a bare
`any` (not one in a wrapper) or only these, one of these in `Readonly`, `Partial`,
`Required`, or `NonNullable`, or a name the file declares as such an alias or as an empty
interface. A type is read only when both parsers group it the same way (see
[Shared limits](./README.md#shared-limits)). Everything else is missed on purpose.

The samples below are examples of what is missed. ESLint reports each of them, and
a test checks them.

Aliases and interfaces with type parameters are not followed. The case with
`Inner` and `Outer` is the one from
[#88](https://github.com/pleaseai/code-style/issues/88), which only ESLint reports.
That report is a mistake in the ESLint rule: the values of `X` are strings.

```txt
type Index<T> = Record<string, T>; type A = Index<unknown>;
type Wrapped<T> = Readonly<T>; type A = Record<string, Wrapped<unknown>>;
type Index<T = unknown> = Record<string, T>; type A = Index;
type Index<T, U = T> = Record<string, U>; type A = Index<string, unknown>;
type Index<T, U = T> = Record<string, U>; type A = Index<unknown>;
type Value<T> = T; type Index<T, U = Value<T>> = Record<string, U>; type A = Index<unknown>;
type Marker<T> = { readonly __brand?: never }; type Index<T, U = Marker<T>> = Record<string, U>; type A = Index<Item>;
function outer() { type Identity<T> = T; type A = Record<string, Identity<unknown>>; }
type Inner<T, U> = Record<string, U>; type Outer<T, U> = Inner<U, T>; export type X = Outer<string, unknown>;
type Id<T> = T; type A = Id<Record<string, unknown>>;
type Box<T> = { value: T }; type A = Box<Record<string, unknown>>;
type List<T> = Record<string, T>; type A = List<Record<string, unknown>>;
interface Escape<T> {} type A = Record<string, Escape<string>>;
```

`Pick` and `Omit` of an alias, and an alias of an unsafe alias, are missed. The
declaration they refer to is reported.

```txt
type Source = Record<string, unknown>; type A = Pick<Source, string>;
type Source = Record<string, unknown>; type A = Omit<Source, never>;
type Unsafe = Record<string, unknown>; type AlsoUnsafe = Unsafe; const x: Unsafe = {};
```

Any other declaration of an alias or interface name in the file, in any scope, turns
the match off for that name.

```txt
interface E {} function f() { interface E { a: 1 } } type A = Record<string, E>;
```

A local `Record` anywhere in the file turns the `Record` check off for the file.

```txt
function local() { type Record<K, V> = { key: K; value: V }; type A = Record<string, unknown>; } function global() { type A = Record<string, unknown>; }
```

The argument of a generic type is not reported when a type alias anywhere in the
file has that name, even if the alias is not the one in use.

```txt
namespace N { type Box<T> = T } type A = Box<Record<string, unknown>>;
```

A dictionary inside another one whose value type is named by an alias is not
reported, because the alias may make the outer dictionary the one ESLint reports.

```txt
type U = unknown; type V = U; type A = { [k: string]: V; a: Record<string, unknown> };
type Id<T> = T; type A = { [k: string]: Id<unknown>; a: Record<string, unknown> };
type A = Record<string, any>; type B = Pick<A, keyof Record<string, any>>;
```

A file that declares a wrapper name (`Readonly`, `Partial`, `Required`,
`NonNullable`, `Pick`, or `Omit`) does not report a dictionary inside any of
those wrappers.

```txt
import type { Omit } from './types'; export type A = Partial<Record<string, unknown>>;
type Required<T> = T; function f(x: Readonly<Record<string, unknown>>) {}
class Pick {} type A = Readonly<Record<string, unknown>>;
function g() { interface Readonly<T> {} } type A = Readonly<Record<string, any>>;
```

A dictionary in a union or intersection inside another one is not reported when
any member, also the one that holds the dictionary, is more than a plain type or
a dictionary, because the outer dictionary may be the one ESLint reports.

```txt
interface E<T> {} type A = Record<string, E<string> | Record<string, any>>;
type A = Record<string, (Readonly<any> & string) | Record<string, any>>;
type U = unknown; type V = U; type A = Record<string, Readonly<V> | Record<string, any>>;
type A = Record<string, { a: Record<string, any> } | null>;
type A = { [k: string]: { data: Record<string, unknown> } | undefined };
```

A wrapped `any` in an intersection with another type is not read.

```txt
export type A = Record<string, Readonly<any> & { id: string }>;
```

A static index signature with a template key is not read.

```txt
class C { static [k: `x-${string}`]: unknown }
```

A dictionary that is the value of a static index signature is not read.

```txt
class Registry { static [name: string]: Record<string, unknown>; }
```

A type argument of a tagged template is not read.

```txt
const rows = await sql<Record<string, unknown>>`select`;
styled.div<{ a: Record<string, unknown> }>`a`;
```

`Readonly` of an alias, an alias of an alias, and an alias inside an intersection
are not followed.

```txt
type Source = Record<string, unknown>; type A = Readonly<Source>;
type U = unknown; type V = U; type A = Record<string, V>;
type U = any; type A = Record<string, U & string>;
```

An index signature of a class or interface may not be reported when a line break,
also one in a comment, separates it from its `static` or `readonly` modifier.
