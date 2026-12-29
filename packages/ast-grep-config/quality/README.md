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
turned on, leave this directory out: ESLint already reports everything these rules
find.

## Decisions

A rule ships only if it never reports code that the ESLint rule accepts. Missing a
report is allowed, and every known miss is listed in the rule's guide or under
[Shared limits](#shared-limits). ast-grep matches the syntax of one file and does
not resolve scopes or type aliases, so most rules miss some indirect cases. No rule
had to stay in ESLint only.

"Found" is the number of upstream cases ESLint reports that this rule reports too,
in TypeScript.

| Rule                                                                            | Decision       | Languages                   | Found    | Notes                                                                                                                               |
| ------------------------------------------------------------------------------- | -------------- | --------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| [`no-array-filter-map`](./no-array-filter-map.md)                               | Ship with gaps | TypeScript, TSX, JavaScript | 12 of 13 | Finds arrays visible in the file, not a second variable for the same array.                                                         |
| [`no-chained-type-assertions`](./no-chained-type-assertions.md)                 | Ship with gaps | TypeScript, TSX             | 4 of 4   | Syntax only. A chain mixed with operators, `await`, or `!` can be missed.                                                           |
| [`no-conditional-empty-object-spread`](./no-conditional-empty-object-spread.md) | Ship           | TypeScript, TSX, JavaScript | 2 of 2   | Syntax only.                                                                                                                        |
| [`no-known-value-widening`](./no-known-value-widening.md)                       | Ship with gaps | TypeScript, TSX             | 16 of 35 | Finds literals next to a broad type. Values and types that go through a name are missed, which is about half of the upstream cases. |
| [`no-object-parameters`](./no-object-parameters.md)                             | Ship with gaps | TypeScript, TSX             | 8 of 11  | Finds `object` and plain aliases to it, not aliases with type parameters.                                                           |
| [`no-reduce-accumulator-copy`](./no-reduce-accumulator-copy.md)                 | Ship with gaps | TypeScript, TSX, JavaScript | 18 of 20 | Finds direct copies of the accumulator, not copies through another variable.                                                        |
| [`no-reflect-apply`](./no-reflect-apply.md)                                     | Ship with gaps | TypeScript, TSX, JavaScript | 2 of 2   | All upstream cases match. A local `Reflect` turns the rule off for the file.                                                        |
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

## Shared limits

These limits come from ast-grep and its parser and can affect several rules.

The TypeScript parser fails on some valid code, for example
`import('m').Type[]` as a type. Reports close to such code can be missing. This
mostly affects generated `.d.ts` files.

Names are compared as source text, so a shadowing declaration spelled with a
unicode escape (`const R\u0065flect = custom`) is not seen. For the same reason a
method name written with parentheses or an escape (`Reflect[("get")]`,
`[1][("filter")]`, `Reflect["g\x65t"]`) is not read.

A name that stands in an assignment target or in a `for` head, other than in a
member access or a computed key, counts as written, even where it is only read.
The same holds next to a syntax the parser cannot read.

The parser reads many `for (using name ...)` headers wrongly, in ways that depend
on the loop body and the code around it. The rules that look up a value name skip a
file with such a header, even one in a comment or a string.

ast-grep itself overflows its stack on a union of about 5000 members, which aborts
the scan. Types nested a few hundred deep in parentheses or generics, such as
`Readonly<Readonly<...>>`, abort it too.

The parser groups some types differently from TypeScript. The rules for types
therefore read a union or intersection only when every member is a name, a
literal, a generic, object, array, tuple, or parenthesized type, or another simple
type; a `keyof` or `typeof` type; or a `readonly` array. A union with a
constructor, function, or conditional type that has no parentheses is not read.
They also report nothing in a statement or class member that has a syntax error, so one
construct the parser cannot read hides the other types of that statement.
The parser also does not know `keyof readonly T[]`, so these rules,
`no-known-value-widening`, `no-array-filter-map`, and
`no-reduce-accumulator-copy` skip a whole file that has `keyof readonly` in it,
even in a comment or a string.

A rule that looks up a name searches the whole file for each candidate, so its
time grows at least with the square of the file size. The table has one measured
run of a single rule on one thread with ast-grep 0.51.4, on files of generated
one-line statements. The machine was busy and ran several rows at once, so compare
the rows rather than the absolute times. `no-widen-then-assert` is the slowest.

| File content                                 | Rule                        | 500 lines | 1000 lines | 2000 lines |
| -------------------------------------------- | --------------------------- | --------- | ---------- | ---------- |
| `type R = Record<string, Foo>`               | `no-unsafe-dictionary-type` | 0.11 s    | 0.54 s     | 2.1 s      |
| `function f(v: Foo): Bar`                    | `no-unknown-returns`        | 0.09 s    | 0.35 s     | 2.6 s      |
| `type R = Record<string, any>`               | `no-unsafe-dictionary-type` | 2.8 s     | 9.4 s      | 40 s       |
| `const x: Record<string, number> = { a: 1 }` | `no-known-value-widening`   | 3.4 s     | 12 s       | 51 s       |
| `const a = [x]; a.filter(f).map(g)`          | `no-array-filter-map`       | 3.9 s     | 12 s       | 52 s       |
| `const p = v as User` (`v: unknown`)         | `no-widen-then-assert`      | 8.4 s     | 34 s       | 94 s       |

`no-reflect-get` and `no-reflect-apply` skip the search, and stay under 0.5 s on
2000 calls, when a dot follows every `Reflect` in the file.

Exclude large generated files with `ignores` in the rule, or with
`--globs '!path/**'` on the command line.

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

The parser gives the whole file an `ERROR` root instead of `program` when it
cannot read part of it, even when TypeScript can. A check that searches the whole
file has to accept both kinds.

Do not let a helper recurse once per union member or chained call: the stack
overflows and the whole scan aborts. Search the nested nodes with `has` and a
`stopBy` rule instead, as the union and method chain helpers do.

## License

MIT. The rules are ported from
[`nkzw-tech/oxlint-config`](https://github.com/nkzw-tech/oxlint-config) v3.0.1,
which adapted them from
[`dmmulroy/anti-slop`](https://github.com/dmmulroy/anti-slop). See
[`LICENSE`](./LICENSE) for the upstream notice.
