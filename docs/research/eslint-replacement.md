# Replacing ESLint with Bun and ast-grep

Tracks whether a project can drop ESLint and lint and format with `bun lint`, `ast-grep scan`, and `bun fmt` only. [#127](https://github.com/pleaseai/code-style/issues/127) added that setup as an opt-in [fast lint mode](https://code-style.pages.dev/en/fast-lint-mode), `please-style init --fast`. This document records what the setup covers, what it loses, and what would have to change before it could replace `@pleaseai/eslint-config`.

[`bun-lint-compatibility.md`](./bun-lint-compatibility.md) answers a different question: how the ESLint config behaves when `bun lint` runs it. Here, no ESLint config is loaded at all.

- **Status:** not a full replacement. It works as a fast mode for JS/TS projects that accept the losses below.
- **Last measured:** rule coverage on 2026-12-27, the rest on 2026-12-26, with Bun `1.5.0+9749a871a`, `@antfu/eslint-config` 10.0.0, ESLint 10.12.0, on macOS x64; the [speed](#speed) on Linux x64.
- **Exit condition:** every row under [Open gaps](#open-gaps) is either covered or accepted as a loss. Then decide whether `@pleaseai/eslint-config` stays the default.

## Current results

### Rule coverage

Rules that `pleaseai()` turns on for at least one JS/TS file, by the tool that can take them over:

| Covered by                                      | Default | With `quality` and `strict` |
| ----------------------------------------------- | ------- | --------------------------- |
| `bun lint`, the same rule                       | 153     | 153                         |
| `bun lint`, a native rule it is mapped onto     | 23      | 23                          |
| ast-grep `quality/`                             | 0       | 12                          |
| Native in Bun, but not set in `lint.toml`       | 0       | 4                           |
| Layout rules (`style/*`), replaced by `bun fmt` | 54      | 54                          |
| Nothing                                         | 129     | 129                         |
| **Total**                                       | **359** | **375**                     |

Leaving out the 54 layout rules in that row, Bun covers 176 of 305 rules (58%) in the default config; the 176 include the 11 `style/jsx-*` rules mapped onto `react/jsx-*`. Another 91 rules check JSON, YAML, TOML, and Markdown, and none of them has a lint replacement; `bun fmt` takes over only their layout.

The table compares rule names, not behavior. Known differences:

- The ast-grep ports find 109 of the 151 reports in the upstream `quality/*` tests. [`quality/`](../../packages/ast-grep-config/quality/README.md) lists the gaps per rule.
- Some of the 129 rules are partly covered in practice; see [Open gaps](#open-gaps).

### File types

| Files            | Lint                    | Format with `bun fmt` |
| ---------------- | ----------------------- | --------------------- |
| JS, TS, JSX, TSX | `bun lint` and ast-grep | yes                   |
| JSON, YAML, TOML | none                    | yes                   |
| Markdown, MDX    | none                    | yes                   |
| Vue, Svelte      | none                    | yes                   |
| Astro            | none                    | no                    |

`bun lint` configured through `bunfig.toml` ignores every file type except JS/TS, even when `[[lint.overrides]]` names the others.

### Formatting

`bun fmt` follows Prettier, so it changes the code style. With `fmt.toml` from `@pleaseai/bun-lint-config`, it rewrote 70 of this repo's 90 linted JS/TS files (3,926 lines added, 2,559 removed). ESLint then reported 482 problems, up from none:

| Rule                           | Reports |
| ------------------------------ | ------- |
| `style/quotes`                 | 228     |
| `style/brace-style`            | 86      |
| `perfectionist/sort-imports`   | 69      |
| `style/arrow-parens`           | 36      |
| `style/member-delimiter-style` | 29      |
| `style/operator-linebreak`     | 17      |
| Five other rules               | 17      |

[#59](https://github.com/pleaseai/code-style/issues/59) evaluated `bun fmt` on a canary build. Its findings, checked again on stable 1.5.0:

| Finding in #59                                                                                                            | Still holds | Result on 1.5.0                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No option for five rule families: `brace-style`, `operator-linebreak`, `arrow-parens`, `member-delimiter-style`, `quotes` | for four    | `experimentalOperatorPosition = "start"` covers `operator-linebreak` except for a line break around `=`: 17 reports, 55 without it. No option matches the other four, which give 379 of the 482 reports above  |
| TOML files are skipped next to a Prettier config                                                                          | yes         | Naming the file fails with "No parser could be inferred" and exit code 2. Formatting or checking a directory skips the file without a message and exits with 0. A `[fmt]` table does not change this           |
| Markdown output is the same as Prettier's                                                                                 | yes         | 108 `.md` and `.mdx` files are byte-identical to Prettier 3.9.10. With `sortImports`, which Prettier does not have, 4 files differ: Bun also sorts imports in code blocks and puts a blank line between groups |
| JSX layout was not verified                                                                                               | now checked | Conflicts. On 843 formatted TSX files from installed packages, `style/jsx-one-expression-per-line` reports 566 times and four other `style/jsx-*` rules 168 times                                              |

`lint.toml` maps the `style/jsx-*` rules onto native ones, so it fights `bun fmt` too. After `bun lint --fix` and `bun fmt` on 1,010 source files (this repo and 843 TSX files from installed packages), running the lint fix again changed 81 files with `lint.toml` and none with `lint-fmt.toml`, which leaves out eleven rules.

`fmt.toml` sets `quoteProps = "as-needed"`, not `"consistent"`, although the second one matches `style/quote-props` (11 reports). With `"consistent"`, `bun fmt` also quotes method names, which `object-shorthand` reports, and the lint fix then turns a method that uses `super` into a syntax error.

One loop is left with `lint-fmt.toml`: `import/newline-after-import` splits the first statement after the imports when `bun fmt` starts it with `;`, as in `;(async () => {})()`, and `bun fmt` joins it again. The rule stays because `bun fmt` does not add the blank line after imports itself; the package README has the workaround.

### Speed

Measured on 2026-12-26 in [GitHub Actions](https://github.com/pleaseai/code-style/actions/runs/51942945370), on three `ubuntu-latest` runners per repository (4 CPUs, 15 GiB; AMD EPYC 7763, AMD EPYC 9V45, and Intel Xeon 8370C, depending on the runner). Each range runs from the lowest to the highest mean of the three runners, in seconds.

| Command                                  | This repository | VueUse        |
| ---------------------------------------- | --------------- | ------------- |
| `eslint --no-cache .`                    | 8.49 – 12.75    | 15.64 – 23.88 |
| `eslint --no-cache`, JS/TS files         | 4.45 – 7.13     | 9.31 – 15.07  |
| `bun lint` with the ESLint config        | 6.50 – 9.61     | 9.60 – 14.66  |
| `bun lint` with the ESLint config, JS/TS | 3.35 – 5.06     | 5.64 – 9.44   |
| `bun lint` with `lint-fmt.toml`          | 0.015 – 0.021   | 0.028 – 0.052 |
| `ast-grep scan`                          | 0.066 – 0.100   | 0.134 – 0.244 |
| `bun fmt --check`                        | 0.024 – 0.035   | 0.036 – 0.073 |
| `bun fmt --check`, JS/TS files           | 0.009 – 0.014   | 0.020 – 0.041 |

- **Method:** `hyperfine -N`, five runs after one warm-up for the rows that load the ESLint config, 30 runs after three warm-ups for the others. The largest standard deviation on one runner was 1.1 s for `eslint --no-cache .` on VueUse and 0.4 s or less elsewhere.
- **Commands:** in the ESLint copy, `node_modules/.bin/eslint --no-cache .` and `bun lint --no-script`; in the fast mode copy, `bun lint --no-script`, `node_modules/.bin/ast-grep scan`, and `bun fmt --no-script --check`. The JS/TS rows add the pattern `**/*.{js,cjs,mjs,jsx,ts,cts,mts,tsx}`, quoted, in place of `.`. For example:

  ```bash
  hyperfine -i -N -w 1 -r 5 'node_modules/.bin/eslint --no-cache .' 'bun lint --no-script'
  hyperfine -i -N -w 3 -r 30 'bun lint --no-script' 'node_modules/.bin/ast-grep scan' 'bun fmt --no-script --check'
  ```

- **Versions:** Bun 1.5.0, ESLint 10.12.0, ast-grep 0.51.4, Node.js 24.20.0, hyperfine 1.19.0. ast-grep is the version that `init --fast` installed, not the older one in this repository's lockfile.
- **Revision:** this repository at `927b637`, a commit of [#134](https://github.com/pleaseai/code-style/pull/134). The [script that prepared the copies and ran the commands](https://github.com/pleaseai/code-style/blob/dc900a4b19762b356343d15a395fedc56363036b/bench/run.sh) is in a temporary commit on top of it, which is not part of `main`.
- **Files:** ESLint linted 304 files here (93 JS/TS) and 1192 in VueUse (651 JS/TS). `bun lint` linted 92 and 650; the difference is the ESLint config file, which the fast mode copies do not have.
- **Setup:** the fast mode copies use the files `init --fast` writes, from packed packages, and were formatted with `bun fmt` first. Files that this repository's ESLint config ignores were left out of its copy. VueUse is commit `84d6a53b`, without `patches`, `playgrounds`, `skills`, and the SVG files, with `pleaseai({ vue: true })`.
- **Not like for like:** ESLint runs the rules that have no replacement and lints Markdown, JSON, YAML, and Vue. This repository's config also turns on `quality` and `strict`; `ast-grep scan` ran without the `quality` rules.
- **ast-grep:** its postinstall script did not run, as `bun install` blocks it by default, so the times include the Node.js wrapper that starts the binary.
- **Parse error:** `bun fmt` could not parse one VueUse file, `packages/core/useTextSelection/demo.vue`, and exited with code 2.

## Open gaps

The routes are candidates, not decisions. "Drop" means accepting the loss.

| Gap                                       | Rules | Candidate route                                                                                                                                                                                               | State         |
| ----------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `regexp/*`                                | 60    | Native rules for a few (`no-empty-character-class` and `no-invalid-regexp` report on a probe, but `lint.toml` turns both off). ast-grep does not parse inside a regex literal. Drop the rest, or wait for Bun | open          |
| `sonarjs/*`                               | 19    | ast-grep for the syntactic ones, such as `no-identical-conditions`; the data-flow ones, such as `no-dead-store`, stay in ESLint                                                                               | open          |
| `jsdoc/*`                                 | 17    | Drop, or wait for Bun. `bun fmt` has a `--jsdoc` option for layout, not tested                                                                                                                                | open          |
| `slop/*`                                  | 7     | `no-chained-type-assertions` has an ast-grep port; the comment rules need a prototype                                                                                                                         | open          |
| `antfu/*`                                 | 6     | `consistent-chaining` and `consistent-list-newline` are layout; ast-grep for `top-level-function` and the two import path rules                                                                               | open          |
| `e18e/*`                                  | 6     | `prefer-includes`: the native `unicorn/prefer-includes` in `lint.toml` already reports it. Try ast-grep for the rest                                                                                          | open          |
| `perfectionist/*`                         | 4     | `fmt.toml` sorts imports and named imports, in a different order than `perfectionist`. Sorting exports has no replacement                                                                                     | partly closed |
| `eslint-comments/*`                       | 4     | `unicorn/no-abusive-eslint-disable` for `no-unlimited-disable`; native in Bun, not set in `lint.toml`                                                                                                         | open          |
| `node/*`                                  | 4     | ast-grep for `prefer-global/*`; `no-deprecated-api` needs an API list                                                                                                                                         | open          |
| `unused-imports/no-unused-imports`        | 1     | The mapped `no-unused-vars` reports unused imports. The autofix is not checked                                                                                                                                | open          |
| `command/command`                         | 1     | Drop: it runs codemods from comments, not a check                                                                                                                                                             | open          |
| `strict` rules missing from `lint.toml`   | 4     | All four are native in Bun; generate an opt-in `strict` variant                                                                                                                                               | open          |
| `quality/*` cases the ast-grep ports miss | –     | Accepted per rule in #127 step 1, documented in each guide                                                                                                                                                    | accepted      |
| JSON, YAML, TOML, Markdown rules          | 91    | `bun fmt` for layout. Checks such as `jsonc/no-dupe-keys` and `markdown/no-missing-link-fragments` need another tool or stay in ESLint                                                                        | open          |
| Astro, Vue, Svelte files                  | –     | Wait for Bun; until then these projects keep ESLint                                                                                                                                                           | open          |
| Code style of `bun fmt`                   | 54    | Accepted for the fast mode in #127 step 2: `fmt.toml` sets the Prettier style closest to ours, and `lint-fmt.toml` does not contradict it, except for one import case described above                         | accepted      |
| Disable comments                          | –     | Mapped rules need the native name: `eslint-disable antfu/no-top-level-await` does not silence `n/no-top-level-await`. ast-grep uses `ast-grep-ignore`                                                         | open          |

Until these close, a project that needs a rule from this table keeps `@pleaseai/eslint-config`.

## Re-check procedure

Run this when Bun releases a new version, when `@antfu/eslint-config` is upgraded, or when `lint.toml` or `quality/` changes.

1. After a Bun release, update the native rule list and the config. `update-rules` reads the rules from the Bun on `PATH`, or from the one in `BUN_LINT_BIN`:

   ```bash
   cd packages/bun-lint-config
   bun run update-rules
   bun run generate
   ```

2. Count the rules again. `--list` also prints the names:

   ```bash
   bun run coverage
   bun run coverage --list
   ```

3. In a scratch copy of the repo, delete `eslint.config.ts`, append `fmt.toml` and `lint-fmt.toml` to `bunfig.toml`, and run the three tools. `--no-script` is needed because the repo has a `lint` script:

   ```bash
   bun lint --no-script
   bun fmt --check --no-script
   ast-grep scan -c <sgconfig with the quality/ directories>
   ```

4. For the formatting table, append `packages/bun-lint-config/fmt.toml` to `bunfig.toml` in a second copy that still has `eslint.config.ts`. Run `bun fmt --no-script` on the JS/TS files, then `eslint --no-cache` on the same files. For the Markdown row, format one copy of the `.md` and `.mdx` files with `bun fmt` and one with Prettier, using the same options but `sortImports = false` and no `ignorePatterns`, and compare them with `diff -r`. Then format a third copy with `bun fmt` and `sortImports = true`, and compare it with the Prettier copy.
5. Lint one file of each type in the file type table that contains a `debugger` statement, a duplicate key, or a broken link.
6. Update the tables, the gap states, "Last measured", and the log.

## Watch list

- Bun releases: new native rules, `bun fmt` layout options, and support for Vue, Svelte, Astro, or data files in `bun lint`
- [#73](https://github.com/pleaseai/code-style/issues/73): Oxlint support in `@antfu/eslint-config`, an alternative route

## Log

| Date       | Bun               | Uncovered JS/TS rules | Notes                                                                                                                                                          |
| ---------- | ----------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-26 | `1.5.0+9749a871a` | 129 of 359            | First measurement, after the ast-grep ports of `quality/*` landed in #128                                                                                      |
| 2026-12-26 | `1.5.0+9749a871a` | 129 of 359            | #127 step 2: added `fmt.toml` and `lint-fmt.toml`, and checked the #59 findings again                                                                          |
| 2026-12-26 | `1.5.0+9749a871a` | 129 of 359            | #127 step 3: added `please-style init --fast`, and measured the speed again on this repository and VueUse                                                      |
| 2026-12-27 | `1.5.0+9749a871a` | 129 of 359            | Counted again, no change. The canary `1.5.1-canary.1+f4d77acea` lists the same rules, and its `bun fmt` output on this repository with `fmt.toml` is identical |
