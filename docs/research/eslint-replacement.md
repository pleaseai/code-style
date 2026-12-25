# Replacing ESLint with Bun and ast-grep

Tracks whether a project can drop ESLint and lint and format with `bun lint`, `ast-grep scan`, and `bun fmt` only. [#127](https://github.com/pleaseai/code-style/issues/127) builds that setup as an opt-in fast mode. This document records what the setup covers, what it loses, and what would have to change before it could replace `@pleaseai/eslint-config`.

[`bun-lint-compatibility.md`](./bun-lint-compatibility.md) answers a different question: how the ESLint config behaves when `bun lint` runs it. Here, no ESLint config is loaded at all.

- **Status:** not a full replacement. It works as a fast mode for JS/TS projects that accept the losses below.
- **Last measured:** 2026-12-26, Bun `1.5.0+9749a871a`, `@antfu/eslint-config` 10.0.0, ESLint 10.12.0, on macOS x64.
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

`bun fmt` follows Prettier, so it changes the code style. With `semi = false`, `singleQuote = true`, `arrowParens = "avoid"`, and `sortImports = true`, it rewrote 70 of this repo's 86 linted JS/TS files. ESLint then reported 642 problems:

| Rule                           | Reports |
| ------------------------------ | ------- |
| `style/quotes`                 | 220     |
| `style/operator-linebreak`     | 176     |
| `style/brace-style`            | 86      |
| `perfectionist/sort-imports`   | 67      |
| `style/arrow-parens`           | 36      |
| `style/member-delimiter-style` | 27      |
| Six other rules                | 30      |

The five rule families that [#59](https://github.com/pleaseai/code-style/issues/59) found on a canary build still conflict on stable 1.5.0. Import sorting also uses a different order than `perfectionist/sort-imports`.

### Speed

The same 86 JS/TS files, on a busy machine (load average about 18), so treat the times as rough:

| Command                         | Time          |
| ------------------------------- | ------------- |
| `eslint --no-cache` (one run)   | 11.9 s        |
| `bun lint` with `lint.toml`     | 0.04 s        |
| `ast-grep scan` with `quality/` | 0.36 – 0.41 s |
| `bun fmt --check`               | 0.03 s        |

The ESLint time includes the rules that have no replacement, so this is not a like-for-like comparison of the engines.

## Open gaps

The routes are candidates, not decisions. "Drop" means accepting the loss.

| Gap                                       | Rules | Candidate route                                                                                                                                                                                               | State    |
| ----------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `regexp/*`                                | 60    | Native rules for a few (`no-empty-character-class` and `no-invalid-regexp` report on a probe, but `lint.toml` turns both off). ast-grep does not parse inside a regex literal. Drop the rest, or wait for Bun | open     |
| `sonarjs/*`                               | 19    | ast-grep for the syntactic ones, such as `no-identical-conditions`; the data-flow ones, such as `no-dead-store`, stay in ESLint                                                                               | open     |
| `jsdoc/*`                                 | 17    | Drop, or wait for Bun. `bun fmt` has a `--jsdoc` option for layout, not tested                                                                                                                                | open     |
| `slop/*`                                  | 7     | `no-chained-type-assertions` has an ast-grep port; the comment rules need a prototype                                                                                                                         | open     |
| `antfu/*`                                 | 6     | `consistent-chaining` and `consistent-list-newline` are layout; ast-grep for `top-level-function` and the two import path rules                                                                               | open     |
| `e18e/*`                                  | 6     | `prefer-includes`: the native `unicorn/prefer-includes` in `lint.toml` already reports it. Try ast-grep for the rest                                                                                          | open     |
| `perfectionist/*`                         | 4     | `bun fmt` `sortImports`, with a different order                                                                                                                                                               | open     |
| `eslint-comments/*`                       | 4     | `unicorn/no-abusive-eslint-disable` for `no-unlimited-disable`; native in Bun, not set in `lint.toml`                                                                                                         | open     |
| `node/*`                                  | 4     | ast-grep for `prefer-global/*`; `no-deprecated-api` needs an API list                                                                                                                                         | open     |
| `unused-imports/no-unused-imports`        | 1     | The mapped `no-unused-vars` reports unused imports. The autofix is not checked                                                                                                                                | open     |
| `command/command`                         | 1     | Drop: it runs codemods from comments, not a check                                                                                                                                                             | open     |
| `strict` rules missing from `lint.toml`   | 4     | All four are native in Bun; generate an opt-in `strict` variant                                                                                                                                               | open     |
| `quality/*` cases the ast-grep ports miss | –     | Accepted per rule in #127 step 1, documented in each guide                                                                                                                                                    | accepted |
| JSON, YAML, TOML, Markdown rules          | 91    | `bun fmt` for layout. Checks such as `jsonc/no-dupe-keys` and `markdown/no-missing-link-fragments` need another tool or stay in ESLint                                                                        | open     |
| Astro, Vue, Svelte files                  | –     | Wait for Bun; until then these projects keep ESLint                                                                                                                                                           | open     |
| Code style of `bun fmt`                   | 54    | Accept Prettier style, or wait for options in Bun                                                                                                                                                             | open     |
| Disable comments                          | –     | Mapped rules need the native name: `eslint-disable antfu/no-top-level-await` does not silence `n/no-top-level-await`. ast-grep uses `ast-grep-ignore`                                                         | open     |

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

3. In a scratch copy of the repo, delete `eslint.config.ts`, append `lint.toml` to `bunfig.toml`, and run the three tools. `--no-script` is needed because the repo has a `lint` script:

   ```bash
   bun lint --no-script
   bun fmt --check --no-script
   ast-grep scan -c <sgconfig with the quality/ directories>
   ```

4. For the formatting table, add the `[fmt]` settings above to a second copy that still has `eslint.config.ts`. Run `bun fmt --no-script` on the JS/TS files, then `eslint --no-cache` on the same files.
5. Lint one file of each type in the file type table that contains a `debugger` statement, a duplicate key, or a broken link.
6. Update the tables, the gap states, "Last measured", and the log.

## Watch list

- Bun releases: new native rules, `bun fmt` layout options, and support for Vue, Svelte, Astro, or data files in `bun lint`
- [#127](https://github.com/pleaseai/code-style/issues/127): steps 2 (`bun fmt`) and 3 (`please-style init`) of the fast mode
- [#73](https://github.com/pleaseai/code-style/issues/73): Oxlint support in `@antfu/eslint-config`, an alternative route

## Log

| Date       | Bun               | Uncovered JS/TS rules | Notes                                                                     |
| ---------- | ----------------- | --------------------- | ------------------------------------------------------------------------- |
| 2026-12-26 | `1.5.0+9749a871a` | 129 of 359            | First measurement, after the ast-grep ports of `quality/*` landed in #128 |
