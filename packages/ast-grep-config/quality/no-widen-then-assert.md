# `no-widen-then-assert`

|             |                                                                                                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule files  | [`ts-quality-no-widen-then-assert`](./typescript/ts-quality-no-widen-then-assert.yml), [`tsx-quality-no-widen-then-assert`](./tsx/tsx-quality-no-widen-then-assert.yml) |
| Languages   | TypeScript (`.ts`, `.mts`, `.cts`), TSX (`.tsx`)                                                                                                                        |
| Severity    | `warning`                                                                                                                                                               |
| ESLint rule | `quality/no-widen-then-assert` in [`@pleaseai/eslint-config`](../../eslint-config/README.md)                                                                            |
| Decision    | Ship with gaps                                                                                                                                                          |

## Why

Declaring a value as `unknown` and asserting it back a few lines later replaces a
checked type with a claim. If the value changes, the assertion still compiles.

## Wrong

```ts
const response: unknown = { id: 'a' }
const user = response as User
```

## Right

```ts
const user: User = { id: 'a' }
```

## How to fix

1. Remove the broad annotation from the declaration.
2. Remove the assertion where the value is used; it is no longer needed.
3. If the value really is unknown (parsed JSON, a request body), validate it once
   and keep the parsed result.

## Known gaps

The rule reads an `as` or `<T>` assertion on a name, to a type that is narrower
than `unknown`, `any`, `object`, and a broad `Record`. The name is declared by a
`const` earlier in a block or switch clause around the assertion, in the same
function. Its type is `unknown` or `any`, by annotation or assertion, and its
value is a literal, object, array, function, class, or `new`, or a `const` without
a type that holds one of these and is declared in the same function, in the same
block or switch clause. Everything else is missed on purpose.

The samples below are examples of what is missed. ESLint reports each of them, and
a test checks them.

A source variable with its own type annotation is not followed.

```txt
const s: Foo = { a: 1 }; const v: unknown = s; f(v as X);
```

Only `unknown` and `any` count as broad for the declaration, not `object`.

```txt
const value: object = { id: 1 }; const parsed = value as { id: number };
```

The declared value has to be a literal, an object, an array, a function, a class,
or `new`, not another assertion.

```txt
const value: unknown = input as User; const parsed = value as User;
```

A source declared in an outer block or an earlier switch clause is not followed.

```txt
const source = {}; { const value: unknown = source; f(value as User); }
switch (a) { case 1: const s = {}; break; case 2: const v: unknown = s; v as Foo }
```

Any other declaration of the name in the file, in any scope, or a write to it,
also turns the rule off for that name. ast-grep does not resolve scopes, and a
missed finding is better than a report on correct code.

The widened declaration and its use, or a source and the declaration that widens
it, have to be in different statements.

```txt
const erased: unknown = 1, value = erased as number;
const value: unknown = {}, x = value as User;
const source = {}, value: unknown = source; value as User;
```

A file with a `for` header that declares with `using` is not checked at all. The
parser reads many of these headers wrongly, and the loop may bind a name the rule
looks up.

```txt
const value: unknown = {}; for (using item of items) {} value as User;
```

An assertion over another one, or a source without a literal, is not followed.

```txt
const value: User = {} as any; value as Admin;
function f(input: User) { const value: unknown = input; return value as User }
```
