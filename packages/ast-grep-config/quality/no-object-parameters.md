# `no-object-parameters`

|             |                                                                                                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule files  | [`ts-quality-no-object-parameters`](./typescript/ts-quality-no-object-parameters.yml), [`tsx-quality-no-object-parameters`](./tsx/tsx-quality-no-object-parameters.yml) |
| Languages   | TypeScript (`.ts`, `.mts`, `.cts`), TSX (`.tsx`)                                                                                                                        |
| Severity    | `warning`                                                                                                                                                               |
| ESLint rule | `quality/no-object-parameters` in [`@pleaseai/eslint-config`](../../eslint-config/README.md)                                                                            |
| Decision    | Ship with gaps                                                                                                                                                          |

## Why

A parameter typed `object` accepts arrays, functions, and class instances, and
the function cannot read a single property without an assertion. The type states
neither what callers must pass nor what the function needs.

## Wrong

```ts
function save(user: object) {}
```

## Right

```ts
interface User {
  id: string
}

function save(user: User) {}
```

## How to fix

1. Declare a named type with the properties the function reads, and use it.
2. If the function only passes the value through, make it generic.
3. If the value comes from outside the program, parse it before the call.

## Known gaps

The rule reads the type of a function parameter when it is `object`, a union with
`object` as a member, or a name the file declares as a type alias of one of these,
also in parentheses. A union is read only when every member is a type both parsers
group the same way (see [Shared limits](./README.md#shared-limits)). Everything else is missed on purpose.

The samples below are examples of what is missed. ESLint reports each of them, and
a test checks them.

Aliases with type parameters, and aliases of other aliases, are not followed.

```txt
type Identity<T> = T; function consume(value: Identity<object>) {}
type Identity<T> = T; type Wrapped<T> = Identity<T>; function consume(value: Wrapped<object>) {}
type A<T> = object; function f(value: A<string>) {}
type A = object; type B = A; function f(value: B) {}
```

Any other declaration of the alias name in the file, in any scope, turns the
alias check off for that name.

```txt
type Item = object; type Fallback<Input> = Input extends infer Item ? string : (value: Item) => void;
type Item = object; function f(a: Item) {} function g<Item>(a: Item) {}
```
