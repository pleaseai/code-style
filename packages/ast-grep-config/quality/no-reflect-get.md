# `no-reflect-get`

|             |                                                                                                                                                                                                                            |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule files  | [`ts-quality-no-reflect-get`](./typescript/ts-quality-no-reflect-get.yml), [`tsx-quality-no-reflect-get`](./tsx/tsx-quality-no-reflect-get.yml), [`js-quality-no-reflect-get`](./javascript/js-quality-no-reflect-get.yml) |
| Languages   | TypeScript (`.ts`, `.mts`, `.cts`), TSX (`.tsx`), JavaScript (`.js`, `.jsx`, `.mjs`, `.cjs`)                                                                                                                               |
| Severity    | `warning`                                                                                                                                                                                                                  |
| ESLint rule | `quality/no-reflect-get` in [`@pleaseai/eslint-config`](../../eslint-config/README.md)                                                                                                                                     |
| Decision    | Ship with gaps                                                                                                                                                                                                             |

## Why

`Reflect.get(owner, key)` returns `any`, so a typo in the key or a changed
property type is not a compile error, and searching for the property name does not
find the read.

## Wrong

```ts
const name = Reflect.get(user, 'name')
```

## Right

```ts
const name = user.name
```

## How to fix

1. Read the property directly: `owner.key` or `owner[key]`.
2. If the owner has no type for that property, parse the value into a named type
   first.

Keep a call that passes a third argument (`Reflect.get(target, key, receiver)`)
and suppress the rule there. A getter reads `receiver` as `this`, so dropping it
changes behavior, typically in a `Proxy` `get` trap.

## Known gaps

The rule reads a call written as `Reflect.get(...)` or `Reflect['get'](...)`, also
with parentheses around `Reflect` or around the whole `Reflect.get`, in a file that
declares no `Reflect` of its own. Everything else is missed on purpose.

The samples below are examples of what is missed. ESLint reports each of them, and
a test checks them.

A local `Reflect` anywhere in the file turns the rule off for the whole file, so
a call on the global object in the same file is missed.

```txt
function f(Reflect) {} Reflect.get(owner, key);
```

A method name written with parentheses or an escape is not read.

```txt
Reflect[("get")](target, key);
Reflect["g\x65t"](target, key);
```

A loop that assigns to the global `Reflect` counts as a local declaration.

```txt
for (Reflect of items) {} Reflect.get(owner, key);
```

A file with a `for` header that declares with `using` is not checked at all. The
parser reads many of these headers wrongly, and the loop may bind a name the rule
looks up.

```txt
for (using item of items) {} Reflect.get(owner, key);
```
