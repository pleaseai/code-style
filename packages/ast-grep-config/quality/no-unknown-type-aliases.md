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

ESLint reports the code below and this rule does not. Every case is checked by a
test.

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
