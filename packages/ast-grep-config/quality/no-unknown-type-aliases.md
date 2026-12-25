# `no-unknown-type-aliases`

|             |                                                                                                                                                                                     |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule files  | [`ts-quality-no-unknown-type-aliases`](./typescript/ts-quality-no-unknown-type-aliases.yml), [`tsx-quality-no-unknown-type-aliases`](./tsx/tsx-quality-no-unknown-type-aliases.yml) |
| Languages   | TypeScript (`.ts`, `.mts`, `.cts`), TSX (`.tsx`)                                                                                                                                    |
| Severity    | `warning`                                                                                                                                                                           |
| ESLint rule | `quality/no-unknown-type-aliases` in [`@pleaseai/eslint-config`](../../eslint-config/README.md)                                                                                     |
| Decision    | Ship with gaps                                                                                                                                                                      |

## Why

`type Payload = unknown` looks like a domain type but gives no information. A
reader sees `Payload` in a signature and has to look it up to learn that nothing
is known about the value.

## Wrong

```ts
type Payload = unknown
```

## Right

```ts
interface Payload {
  id: string
}
```

## How to fix

1. Write `unknown` where the unparsed value enters the program.
2. Give the name to the type the value has after parsing.

## Known gaps

The rule reads the value of a type alias when it is `unknown`, a union with
`unknown` as a member, or a name the file declares as a type alias of one of
these, also in parentheses. A union is read only when every member is a type both
parsers group the same way (see [Shared limits](./README.md#shared-limits)).
Everything else is missed on purpose.

The samples below are examples of what is missed. ESLint reports each of them, and
a test checks them.

Aliases with type parameters are not followed.

```txt
type Identity<T> = T; type Payload = Identity<unknown>;
type Identity<T> = T; type Wrapped<T> = Identity<T>; type Payload = Wrapped<unknown>;
```

Any other declaration of the alias name in the file, in any scope, turns the
alias check off for that name.

```txt
type P = unknown; type Q = P; function g<P>(x: P) {}
```

An alias of an alias is not followed.

```txt
type A = unknown; type B = A; type C = B;
```

A union can be missed when `unknown` comes after a `readonly` array, or when the
union has an array of an imported type in it.

```txt
type A = import('m').B[] | unknown;
type A = unknown | import('m').B[];
type A = readonly string[] | unknown;
type A = string | readonly string[] | unknown[] | unknown;
```
