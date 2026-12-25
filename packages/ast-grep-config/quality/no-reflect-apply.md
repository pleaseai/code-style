# `no-reflect-apply`

|             |                                                                                                                                                                                                                                        |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule files  | [`ts-quality-no-reflect-apply`](./typescript/ts-quality-no-reflect-apply.yml), [`tsx-quality-no-reflect-apply`](./tsx/tsx-quality-no-reflect-apply.yml), [`js-quality-no-reflect-apply`](./javascript/js-quality-no-reflect-apply.yml) |
| Languages   | TypeScript (`.ts`, `.mts`, `.cts`), TSX (`.tsx`), JavaScript (`.js`, `.jsx`, `.mjs`, `.cjs`)                                                                                                                                           |
| Severity    | `warning`                                                                                                                                                                                                                              |
| ESLint rule | `quality/no-reflect-apply` in [`@pleaseai/eslint-config`](../../eslint-config/README.md)                                                                                                                                               |
| Decision    | Ship with gaps                                                                                                                                                                                                                         |

## Why

`Reflect.apply(fn, thisArg, args)` hides an ordinary call. Its loose signature
accepts any function and any argument list, so the arguments are not checked
against the parameters.

## Wrong

```ts
const result = Reflect.apply(client.send, client, [message])
```

## Right

```ts
const result = client.send(message)
```

## How to fix

1. Call the function directly, or use `fn.call(thisArg, ...args)` when `this`
   matters.
2. If the function is chosen at run time, give the choices a shared interface and
   call its method.

## Known gaps

The rule reads a call written as `Reflect.apply(...)` or `Reflect['apply'](...)`,
also with parentheses around `Reflect` or around the whole `Reflect.apply`, in a
file that declares no `Reflect` of its own. Everything else is missed on purpose.

The samples below are examples of what is missed. ESLint reports each of them, and
a test checks them.

A method name written with parentheses or an escape is not read.

```txt
Reflect[("apply")](target, key);
Reflect["appl\x79"](target, key);
```

A file that declares its own `Reflect` is not checked by this rule at all, because
ast-grep does not resolve scopes.

A loop that assigns to the global `Reflect` counts as a local declaration.

```txt
for (Reflect of items) {} Reflect.apply(target, self, args);
```

A file with a `for` header that declares with `using` is not checked at all. The
parser reads many of these headers wrongly, and the loop may bind a name the rule
looks up.

```txt
for (using item of items) {} Reflect.apply(target, self, args);
```
