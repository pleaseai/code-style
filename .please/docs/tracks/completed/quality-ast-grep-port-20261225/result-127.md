## Step 1 result: `quality/*` rules in ast-grep

All 12 `quality/*` rules now have an ast-grep version in `packages/ast-grep-config/quality/`. The set is opt-in: a project turns it on by adding `node_modules/@pleaseai/ast-grep-config/quality` to `ruleDirs`. The default setup does not change.

A test runs ESLint and ast-grep on the same 289 upstream cases and compares what they report:

- ESLint accepts 138 cases. ast-grep accepts all of them too.
- ESLint reports 151 cases. ast-grep finds 109 of them. The other 42 are listed in the rule guides, and the test fails if that list is wrong.

| Rule                                 | Decision       | Found | Missed |
| ------------------------------------ | -------------- | ----- | ------ |
| `no-chained-type-assertions`         | Ship with gaps | 4     | 0      |
| `no-conditional-empty-object-spread` | Ship           | 2     | 0      |
| `no-reflect-apply`                   | Ship with gaps | 2     | 0      |
| `no-reflect-get`                     | Ship with gaps | 2     | 0      |
| `no-widen-then-assert`               | Ship with gaps | 1     | 0      |
| `no-array-filter-map`                | Ship with gaps | 12    | 1      |
| `no-reduce-accumulator-copy`         | Ship with gaps | 18    | 2      |
| `no-object-parameters`               | Ship with gaps | 8     | 3      |
| `no-unknown-type-aliases`            | Ship with gaps | 6     | 2      |
| `no-unknown-returns`                 | Ship with gaps | 9     | 3      |
| `no-unsafe-dictionary-type`          | Ship with gaps | 29    | 12     |
| `no-known-value-widening`            | Ship with gaps | 16    | 19     |

No rule had to stay in ESLint only. Four of the rules that ship with gaps match every upstream case, but miss some extra cases written for this comparison.

I also ran both tools on two sets of real files:

| Files                                              | ESLint reports | Found  | Missed | Reported although ESLint accepts it |
| -------------------------------------------------- | -------------- | ------ | ------ | ----------------------------------- |
| 13,261 TypeScript sources from other projects      | 39,686         | 37,984 | 1,702  | 0                                   |
| 25,831 files from this repository and its packages | 3,835          | 3,745  | 90     | 0                                   |

The zeros are the state after code review. Earlier versions had false positives, and some rules crashed on large union types that ast-grep itself can read; the review and these comparisons found both, and they are fixed. ast-grep itself still aborts the scan on a union of about 5,000 members, which the guide documents.

**What is missed.** Almost all misses are values or types that go through another name, such as a type alias with parameters or a second variable. ast-grep looks at the syntax of one file and does not follow names. `no-known-value-widening` is the weakest port: it misses about half of the upstream cases.

**Speed.** Rules that look up a name get slow on very large files. On a generated file with 2,000 candidates, `no-array-filter-map` took about 35 seconds and `no-widen-then-assert`, the slowest, more than two minutes on a busy machine. The guide explains how to exclude such files.

**Not carried over.** The false positive in #88 exists only in the ESLint rule.

**Recommendation: go ahead with step 2 (`bun fmt`).** The rules are good enough for a fast local check, and neither set of real files has a false positive. ESLint with `quality` turned on should stay in CI for projects that need every report.

This issue stays open for steps 2 and 3.
