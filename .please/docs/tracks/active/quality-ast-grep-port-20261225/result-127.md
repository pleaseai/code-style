## Step 1 result: `quality/*` rules in ast-grep

All 12 `quality/*` rules now have an ast-grep version in `packages/ast-grep-config/quality/`. The set is opt-in: a project turns it on by adding `node_modules/@pleaseai/ast-grep-config/quality` to `ruleDirs`. The default setup does not change.

A test runs ESLint and ast-grep on the same 289 upstream cases and compares what they report:

- ESLint accepts 138 cases. ast-grep accepts all of them too.
- ESLint reports 151 cases. ast-grep finds 109 of them. The other 42 are listed in the rule guides, and the test fails if that list is wrong.

| Rule                                 | Decision       | Found | Missed |
| ------------------------------------ | -------------- | ----- | ------ |
| `no-chained-type-assertions`         | Ship           | 4     | 0      |
| `no-conditional-empty-object-spread` | Ship           | 2     | 0      |
| `no-reflect-apply`                   | Ship           | 2     | 0      |
| `no-reflect-get`                     | Ship with gaps | 2     | 0      |
| `no-widen-then-assert`               | Ship with gaps | 1     | 0      |
| `no-array-filter-map`                | Ship with gaps | 12    | 1      |
| `no-reduce-accumulator-copy`         | Ship with gaps | 18    | 2      |
| `no-object-parameters`               | Ship with gaps | 8     | 3      |
| `no-unknown-type-aliases`            | Ship with gaps | 6     | 2      |
| `no-unknown-returns`                 | Ship with gaps | 9     | 3      |
| `no-unsafe-dictionary-type`          | Ship with gaps | 29    | 12     |
| `no-known-value-widening`            | Ship with gaps | 16    | 19     |

No rule had to stay in ESLint only. `no-reflect-get` and `no-widen-then-assert` match every upstream case, but miss some extra cases written for this comparison.

I also ran both tools on 25,831 real TypeScript and JavaScript files: this repository's sources and `node_modules`, without duplicates. ESLint reported 3,835 places. ast-grep found 3,755 of them, missed 80, and reported nothing that ESLint accepts. An earlier, smaller comparison had hidden five false positives and a crash on very large union types; the code review found them, and both are fixed.

**What is missed.** Almost all misses are values or types that go through another name, such as a type alias with parameters or a second variable. ast-grep looks at the syntax of one file and does not follow names. `no-known-value-widening` is the weakest port: it misses about half of the upstream cases.

**Not carried over.** The false positive in #88 exists only in the ESLint rule.

**Recommendation: go ahead with step 2 (`bun fmt`).** The rules are good enough for a fast local check, and they add no false positives. ESLint with `quality` turned on should stay in CI for projects that need every report.

This issue stays open for steps 2 and 3.
