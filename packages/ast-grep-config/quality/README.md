# `quality` rules

Opt-in ast-grep versions of the `quality/*` rules from
[`@pleaseai/eslint-config`](../../eslint-config/README.md). They reject types that
carry little information and a few wasteful array and object patterns, without
running ESLint.

The rules are not part of `rules/` or of this package's `sgconfig.yml`. Turn them on
by listing this directory in your own `sgconfig.yml`:

```yaml
ruleDirs:
  - node_modules/@pleaseai/ast-grep-config/rules
  - node_modules/@pleaseai/ast-grep-config/quality
```

To turn off a single rule, use `ast-grep scan --off=<rule id>`, for example
`--off=ts-quality-no-array-filter-map`. If you also run ESLint with `quality`
turned on, leave this directory out: both would report the same code.

## Decisions

A rule ships only if it never reports code that the ESLint rule accepts. Missing a
report is allowed, and every known miss is listed in the rule's guide. ast-grep
matches the syntax of one file and does not resolve scopes or type aliases, so most
rules miss some indirect cases. No rule had to stay in ESLint only.

ast-grep's TypeScript parser also fails on some valid code, for example
`import('m').Type[]` as a type. Reports close to such code can be missing. This
mostly affects generated `.d.ts` files.

Names are compared as source text, so a shadowing declaration spelled with a
unicode escape (`const R\u0065flect = custom`) is not seen.

ast-grep itself overflows its stack on a union of about 5000 members, which aborts
the scan.

"Found" is the number of upstream cases ESLint reports that this rule reports too,
in TypeScript.

| Rule                                                                            | Decision       | Languages                   | Found    | Notes                                                                                                                               |
| ------------------------------------------------------------------------------- | -------------- | --------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| [`no-array-filter-map`](./no-array-filter-map.md)                               | Ship with gaps | TypeScript, TSX, JavaScript | 12 of 13 | Finds arrays visible in the file, not a second variable for the same array.                                                         |
| [`no-chained-type-assertions`](./no-chained-type-assertions.md)                 | Ship           | TypeScript, TSX             | 4 of 4   | Syntax only.                                                                                                                        |
| [`no-conditional-empty-object-spread`](./no-conditional-empty-object-spread.md) | Ship           | TypeScript, TSX, JavaScript | 2 of 2   | Syntax only.                                                                                                                        |
| [`no-known-value-widening`](./no-known-value-widening.md)                       | Ship with gaps | TypeScript, TSX             | 16 of 35 | Finds literals next to a broad type. Values and types that go through a name are missed, which is about half of the upstream cases. |
| [`no-object-parameters`](./no-object-parameters.md)                             | Ship with gaps | TypeScript, TSX             | 8 of 11  | Finds `object` and plain aliases to it, not aliases with type parameters.                                                           |
| [`no-reduce-accumulator-copy`](./no-reduce-accumulator-copy.md)                 | Ship with gaps | TypeScript, TSX, JavaScript | 18 of 20 | Finds direct copies of the accumulator, not copies through another variable.                                                        |
| [`no-reflect-apply`](./no-reflect-apply.md)                                     | Ship           | TypeScript, TSX, JavaScript | 2 of 2   | Syntax only, plus a check for a local `Reflect`.                                                                                    |
| [`no-reflect-get`](./no-reflect-get.md)                                         | Ship with gaps | TypeScript, TSX, JavaScript | 2 of 2   | All upstream cases match. A local `Reflect` turns the rule off for the file.                                                        |
| [`no-unknown-returns`](./no-unknown-returns.md)                                 | Ship with gaps | TypeScript, TSX             | 9 of 12  | Finds `unknown`, `Promise<unknown>`, and plain aliases, not aliases with type parameters.                                           |
| [`no-unknown-type-aliases`](./no-unknown-type-aliases.md)                       | Ship with gaps | TypeScript, TSX             | 6 of 8   | Finds `unknown` and plain aliases to it, not aliases with type parameters.                                                          |
| [`no-unsafe-dictionary-type`](./no-unsafe-dictionary-type.md)                   | Ship with gaps | TypeScript, TSX             | 29 of 41 | Finds `Record`, index signatures, and mapped types, not aliases with type parameters.                                               |
| [`no-widen-then-assert`](./no-widen-then-assert.md)                             | Ship with gaps | TypeScript, TSX             | 1 of 1   | All upstream cases match. Fewer kinds of declaration are recognized than in ESLint.                                                 |

In total, 109 of the 151 upstream cases that ESLint reports are found. All 138
cases ESLint accepts are accepted here as well.

[`test/quality-parity.test.ts`](https://github.com/pleaseai/code-style/blob/main/packages/ast-grep-config/test/quality-parity.test.ts)
runs both tools on every upstream case and on extra cases. It fails when a rule
reports something ESLint does not, when a miss is not listed in the guide, and when
a listed miss no longer happens.

## Changing a rule

ast-grep rules cannot share helpers across files without another setting in every
project, so each file repeats what it needs. Make the same change in the
`typescript/`, `tsx/`, and `javascript/` file of a rule; the test compares the
TypeScript and TSX files.

Order matters for speed. Inside one mapping, ast-grep always checks `kind` and
`regex` first, then `has` and `inside`, then `any`, `all`, `matches`, and `not`, in
whatever order you write them. Only the items of an `all:` list run in the listed
order. So put the cheap check first in an `all:` list, above all in a helper that
matches itself. Finding a parent is slow in very long literals, so check the position
once before the detailed `inside` checks.

Do not let a helper recurse once per union member or chained call: the stack
overflows and the whole scan aborts. Search the nested nodes with `has` and a
`stopBy` rule instead, as the union and method chain helpers do.

## License

MIT. The rules are ported from
[`nkzw-tech/oxlint-config`](https://github.com/nkzw-tech/oxlint-config) v3.0.1,
which adapted them from
[`dmmulroy/anti-slop`](https://github.com/dmmulroy/anti-slop). See
[`LICENSE`](./LICENSE) for the upstream notice.
