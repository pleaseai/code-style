# Formatter settings for the fast lint mode

> Track: bun-fmt-settings-20261226

## Overview

The fast lint mode in [#127](https://github.com/pleaseai/code-style/issues/127) checks code with `bun lint` and ast-grep and loads no ESLint config, so nothing in it formats code yet. This track defines the shared `bun fmt` settings for that mode and a lint rule set that does not fight the formatter. It is step 2 of #127.

Today, a project that formats with `bun fmt` and lints with the published `bun lint` settings can get stuck: the linter reports layout that the formatter just produced, and the lint fix and the formatter keep undoing each other. After this track, a project can copy matching format and lint settings and run both without that loop, except when the first statement after the imports starts with `;` (`import/newline-after-import`). The package README shows how to write that code instead.

The formatter follows Prettier's style. [#59](https://github.com/pleaseai/code-style/issues/59) rejected it as a replacement for the ESLint formatting rules, and that decision stands. Projects that choose the fast mode accept the Prettier style. #59 was measured on a pre-release build, so its findings are checked again on stable Bun 1.5.0.

## Requirements

### Functional Requirements

- [x] FR-1: provide shared format settings for the fast mode: 2-space indent, single quotes, no semicolons, line width 120, spaces inside object braces, no parentheses around a single arrow function parameter, and sorted imports.
- [x] FR-2: ship the format settings in the form that a project adds to its Bun configuration file, so that they do not depend on a Prettier config.
- [x] FR-3: provide a second set of lint settings for projects that format with `bun fmt`, equal to the existing set except for the rules that FR-4 leaves out.
- [x] FR-4: leave out only rules that contradict the formatter or that check nothing but layout the formatter decides, and record the reason for each one.
- [x] FR-5: re-check the #59 findings on stable Bun 1.5.0 and record for each whether it still holds: the five rule families the formatter cannot express, the skipped TOML files next to a Prettier config, the matching Markdown output, and the JSX layout that #59 did not verify.
- [x] FR-6: document in English and Korean how to add both settings by hand, what style a project gets, and what to do with an existing Prettier config or ESLint setup.
- [x] FR-7: update `docs/research/eslint-replacement.md` with the results and the new state of the gaps this track closes.

### Non-functional Requirements

- [x] NFR-1: Leave the existing `lint.toml` unchanged, so that projects that use it without `bun fmt` see no difference after an upgrade.
- [x] NFR-2: Fail the package's tests when the second set of lint settings is out of date with its source.
- [x] NFR-3: Leave `@pleaseai/eslint-config` and `@pleaseai/prettier-config` unchanged.

## Acceptance Criteria

- [x] AC-001 (FR-1): When a file contains `const f = (x) => ({a: x});`, the formatter with the shared settings shall print `const f = x => ({ a: x })`.
- [x] AC-002 (FR-1): When a file imports a relative module before a built-in module, the formatter with the shared settings shall move the built-in module first.
- [x] AC-003 (FR-1): When a file has a side-effect import between two other imports, the formatter with the shared settings shall keep the side-effect import in its place.
- [x] AC-004 (FR-2): When a project has the shared format settings and no Prettier config, the formatter shall also format the project's TOML files.
- [x] AC-005 (FR-3): When formatted JSX puts text and an element on one line, `bun lint` with the second set of lint settings shall report no layout problem.
- [x] AC-006 (FR-3): When a formatted file contains `0xabcdef`, `bun lint` with the second set of lint settings shall not report the letter case of the number.
- [x] AC-007 (FR-3): When the lint fix with the second set of lint settings and then the formatter have run on the sample files, running the same lint fix again shall change no file.
- [x] AC-008 (FR-4): When a file contains `<Card title={'x'} />`, `bun lint` with the second set of lint settings shall still report the unneeded braces.

## Out of Scope

- `please-style init` support, `package.json` scripts, the docs site page, and timing on a larger repository (step 3 of #127).
- Changing the style that `@pleaseai/eslint-config` enforces, or formatting this repository with `bun fmt`.
- Aligning `@pleaseai/prettier-config` with the new settings.
- Sorting Tailwind CSS classes or `package.json` keys, and rewriting JSDoc comments.
- Formatting Astro files, which `bun fmt` does not support.

## Assumptions

- The style, the separate lint settings, and import sorting were chosen by the maintainer on 2026-12-26.
- The format settings belong in the project's Bun configuration file. On Bun 1.5.0, `bun fmt` still refuses TOML files when a Prettier config is present, even if the Bun configuration also has format settings.
- The rules expected to be left out are ten `react/jsx-*` layout rules and `unicorn/number-literal-case`. They are the rules in `lint.toml` that `eslint-config-prettier` 10.1.8 turns off outright. The two confirmed conflicts so far are `react/jsx-one-expression-per-line` and `unicorn/number-literal-case`.
- A project that also runs the full ESLint config must turn off its formatting and import sorting rules there, because the formatter uses a different style and import order.
