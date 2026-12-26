# Plan: Formatter settings for the fast lint mode

> Track: bun-fmt-settings-20261226
> Spec: [spec.md](./spec.md)

## Overview

- **Source**: /please:plan
- **Track**: bun-fmt-settings-20261226
- **Issue**: #127
- **Created**: 2026-12-26
- **Approach**: Add two files to `@pleaseai/bun-lint-config`: a hand-written `fmt.toml` and a generated `lint-fmt.toml`
- **Plan Depth**: lightweight
- **Planned At**: c00485c

## Purpose

After this change, a project can append `fmt.toml` and `lint-fmt.toml` to its `bunfig.toml` and run `bun fmt` and `bun lint --fix` without one undoing the other, except for the `import/newline-after-import` case in the Decision Log. The README gives the order for the first run.

## Context

### Problem

`lint.toml` is generated from `@pleaseai/eslint-config`. It includes eleven rules that check layout or letter case that `bun fmt` decides: ten `react/jsx-*` rules and `unicorn/number-literal-case`. None of them is on by default in Bun, so leaving them out of the file is enough to turn them off.

`bun fmt` and `bun lint` need Bun 1.5.0, which `mise.toml` pins and CI installs. The behavior tests run the Bun that runs the test suite.

### Non-Goals

- Everything under Out of Scope in the spec, including `please-style init` and `doctor`, which know only the `lint.toml` block until step 3 of #127.

Considered and not built:

- A new package for the format settings. The two files are used together and need the same Bun version, and a package adds its own release setup. Reconsider if a project needs the format settings without `bun lint`.
- Computing the left-out rules from `eslint-config-prettier`. The list is eleven rules, each needs a written reason, and the package would add a dependency for the generator only. Reconsider if the list grows often.

## Architecture Decision

Both files go in `packages/bun-lint-config`, next to `lint.toml`. `fmt.toml` is written by hand, because no source in this repository has these values: the ESLint config has no Prettier options, and `@pleaseai/prettier-config` differs on purpose (NFR-3).

`lint-fmt.toml` comes from the same generator run as `lint.toml`, minus a list of rules kept in the source with a reason for each. The generator fails when Bun does not run a listed rule natively, and a test fails when a listed rule is no longer in `lint.toml`, so the list cannot go stale unnoticed. A complete second file was chosen over a small file that turns the rules off, because `bunfig.toml` has no `extends` and TOML does not allow a table to be defined twice.

## Tasks

- [x] T001 Ship `fmt.toml` and `lint-fmt.toml` with tests that run both tools (file: packages/bun-lint-config/src/generate.ts) [FR-1, FR-2, FR-3, FR-4, NFR-1, NFR-2, NFR-3, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008]
      Validation: `bun fmt` and `bun lint` with the two files together in one `bunfig.toml` give the results in AC-001 to AC-008, on samples that include wrapped JSX text, a hexadecimal literal, and an `if` without braces; `lint-fmt.toml` differs from `lint.toml` only by the listed rules, each with a reason; the tests fail when `lint-fmt.toml` is stale or a listed rule is unknown; `lint.toml` has no diff; the packed archive contains both new files.
      Method: in `packages/bun-lint-config`, `bun run test` on Bun 1.5.0 and `bun pm pack --dry-run`; at the root, `git diff --exit-code c00485c -- packages/bun-lint-config/lint.toml packages/eslint-config packages/perttier-config`
      STOP: a rule outside the expected eleven also keeps changing formatted code. Report it with the sample before adding it to the list.
- [x] T002 Check the #59 findings on Bun 1.5.0 and update the replacement status (file: docs/research/eslint-replacement.md) (depends on T001) [FR-5, FR-7]
      Validation: the document says for each finding whether it still holds, with the Bun version and the numbers measured with `fmt.toml`: the five rule families, TOML files next to a Prettier config, Markdown output compared with Prettier, and JSX layout; the gap rows and the log show what this track closes and what stays open.
      Method: run the commands in the document's reproduction section on copies of the repository outside the working tree
- [x] T003 Document manual use in English and Korean (file: packages/bun-lint-config/README.md) (depends on T001, T002) [FR-6]
      Validation: both READMEs explain how to add the two files, that an existing `lint.toml` block must be removed first, the resulting style with one before and after example, the left-out rules and why, and that `init` and `doctor` do not manage these files yet; for an existing Prettier config they say that Bun skips TOML files without an error, and for an ESLint setup which rules to turn off; `AGENTS.md` describes the new files.
      Method: follow the README steps in an empty project with the packed archive, then `bun run lint` and `bun run test` at the root

## Key Files

### Create

- `packages/bun-lint-config/fmt.toml`: shared `[fmt]` settings
- `packages/bun-lint-config/lint-fmt.toml`: generated `[lint]` tables for projects that use `bun fmt`

### Modify

- `packages/bun-lint-config/src/generate.ts`
- `packages/bun-lint-config/scripts/generate.ts`
- `packages/bun-lint-config/test/generate.test.ts`
- `packages/bun-lint-config/package.json`
- `packages/bun-lint-config/README.md`
- `packages/bun-lint-config/README.ko.md`
- `docs/research/eslint-replacement.md`
- `eslint.config.ts`
- `AGENTS.md`

### Reuse

- `packages/bun-lint-config/src/rule-map.ts`: how rule lists with comments are kept

## Verification

### Automated Tests

- [x] `cd packages/bun-lint-config && bun run test` passes on Bun 1.5.0 (AC-001 to AC-008)
- [x] `bun run lint` and `bun run test` pass at the root

### Observable Outcomes

- In a project with both files in `bunfig.toml`, running `bun lint --fix`, `bun fmt`, and `bun lint --fix` again leaves the files unchanged on the last run

## Progress

- [x] (2026-12-26 07:18 KST) T001 `fmt.toml` and `lint-fmt.toml`
      Evidence: `bun run test` on Bun 1.5.0 → 36 pass, 0 fail; `lint.toml`, `eslint-config`, and `prettier-config` have no diff; `bun pm pack --dry-run` lists both files. On copies of 1,008 source files (843 of them TSX from installed packages), a second lint fix after `bun fmt` changed 0 files with `lint-fmt.toml` and 82 with `lint.toml`, so the STOP condition did not apply
      Also changed: `eslint.config.ts` ignores the generated `lint-fmt.toml`, as it does `lint.toml`
- [x] (2026-12-26 07:22 KST) T002 #59 findings checked on Bun 1.5.0
      Evidence: on copies of the repository, `bun fmt` with `fmt.toml` rewrote 70 of 90 linted files and ESLint then reported 520 problems, 434 of them from the five families; TOML next to a Prettier config is still skipped; 108 Markdown files match Prettier 3.9.10 byte for byte without `sortImports`; 141 formatted TSX files give 93 `style/jsx-*` reports
- [x] (2026-12-26 07:22 KST) T003 READMEs and `AGENTS.md`
      Evidence: the README steps work in an empty project with the packed archive, and a second `[lint]` table fails with "Cannot redefine table", as documented; `bun run lint` → exit 0; `bun run test` → 6 of 6 tasks, 815 pass, 0 fail
- [x] (2026-12-26 16:58 KST) Review-stage commits (SHA: `325896d`, `11dfd40`, `1df1524`, `28bfe05`, `cbb4f68`, `8f0d6dc`, `7a9b4d2`, `a678891`, `f6df06d`, `06e41e1`, `78681de`, `a798aa1`)

## Decision Log

- Decision: Prettier-like style aligned with the ESLint config, a separate lint file, and sorted imports
  Rationale: the closest `bun fmt` gets to the current style, and no change for existing `lint.toml` users
  Date/Author: 2026-12-26 / user

- Decision: run the three tasks in the main session instead of one subagent per task
  Rationale: small tasks that build on the same measurements
  Date/Author: 2026-12-26 / agent

- Decision: set `experimentalOperatorPosition = "start"`, found in review round 3
  Rationale: it matches the ESLint config and takes its reports after `bun fmt` from 520 to 482. It is experimental and does not settle on some comments inside intersection types, which the README says
  Date/Author: 2026-12-26 / agent

- Decision: do not set `quoteProps = "consistent"`; added after review round 3 and removed after round 4
  Rationale: `bun fmt` then quotes method names, `object-shorthand` reports them, and the lint fix turns a method that uses `super` into a syntax error
  Date/Author: 2026-12-26 / agent

- Decision: set `quoteProps = "as-needed"`, the default, found in review round 7
  Rationale: `bun fmt` reads options that `[fmt]` does not set from a Prettier config, so a project that still has `quoteProps: "consistent"` there would get the quoted method names
  Date/Author: 2026-12-26 / agent

- Decision: keep `import/newline-after-import` in `lint-fmt.toml` and document its loop with a leading `;` after the imports
  Rationale: `bun fmt` does not add the blank line after imports, so leaving the rule out would lose a check on ordinary code
  Date/Author: 2026-12-26 / agent

## Surprises & Discoveries

- `sortImports` also sorts named imports, in a different order than `perfectionist/sort-named-imports`. A project that keeps ESLint must turn off both that rule and `perfectionist/sort-imports`; with only the second one off, 2 of 141 TSX files kept changing
- `sortImports` puts a blank line between import groups, also in Markdown code blocks. This is the only difference from Prettier's Markdown output

## Outcomes & Retrospective

### What Was Shipped

- `fmt.toml` holds the shared `bun fmt` settings, and `lint-fmt.toml` is `lint.toml` without the eleven rules that contradict the formatter or only check its layout. One generator run writes both lint files. `lint.toml` did not change.
- Tests run `bun fmt` and `bun lint` with both files together and cover AC-001 to AC-008.
- On copies of 1,010 source files, a second lint fix after `bun fmt` changed 0 files with `lint-fmt.toml` and 81 with `lint.toml`.
- The READMEs describe the first run, the style, the known loop, and what to do with an existing Prettier or ESLint config. `docs/research/eslint-replacement.md` records which #59 findings still hold on Bun 1.5.0.

### What Went Well

- Running both tools on real source files showed early that the eleven expected rules were enough.
- Every review finding was reproduced with Bun 1.5.0 before it was fixed, and fixes to the settings got a test.

### What Could Improve

- The review took eleven rounds, and most of the later findings were about README steps. Following the steps in projects with an old block, a Prettier config, and unusual code before the review would have found several of them earlier.
- `quoteProps = "consistent"` was added in one round and removed in the next, because it was not run through the lint fix first. A new format option should go through both tools on the sample files before it is committed.
- The last commit, `a798aa1` (READMEs and one test), was checked by the tests and CI but not by a review engine.

### Tech Debt Created

- `bun fmt` and `import/newline-after-import` keep undoing each other when the first statement after the imports starts with `;` (TD-007).
- `please-style init`, `doctor`, and the docs site do not know the two new files yet. This is step 3 of #127, not debt.
