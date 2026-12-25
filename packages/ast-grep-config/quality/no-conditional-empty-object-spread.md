# `no-conditional-empty-object-spread`

|             |                                                                                                                                                                                                                                                                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule files  | [`ts-quality-no-conditional-empty-object-spread`](./typescript/ts-quality-no-conditional-empty-object-spread.yml), [`tsx-quality-no-conditional-empty-object-spread`](./tsx/tsx-quality-no-conditional-empty-object-spread.yml), [`js-quality-no-conditional-empty-object-spread`](./javascript/js-quality-no-conditional-empty-object-spread.yml) |
| Languages   | TypeScript (`.ts`, `.mts`, `.cts`), TSX (`.tsx`), JavaScript (`.js`, `.jsx`, `.mjs`, `.cjs`)                                                                                                                                                                                                                                                       |
| Severity    | `warning`                                                                                                                                                                                                                                                                                                                                          |
| ESLint rule | `quality/no-conditional-empty-object-spread` in [`@pleaseai/eslint-config`](../../eslint-config/README.md)                                                                                                                                                                                                                                         |
| Decision    | Ship                                                                                                                                                                                                                                                                                                                                               |

## Why

`...(value ? { value } : {})` spreads an empty object only to leave a property
out. The reader has to work out that the empty branch means "omit", and every
such spread creates an extra object.

## Wrong

```ts
const options = { name, ...(timeout ? { timeout } : {}) }
```

## Right

```ts
const options: Options = { name }
if (timeout) {
  options.timeout = timeout
}
```

## How to fix

1. Create the object with the properties it always has.
2. Set each optional property in an `if` statement.

## Known gaps

None in the tested cases.
