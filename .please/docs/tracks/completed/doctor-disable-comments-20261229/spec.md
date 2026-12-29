# Report eslint-disable comments that do not work in the fast lint mode

> Track: doctor-disable-comments-20261229

## Overview

A project that moves to the fast lint mode (`please-style init --fast`) keeps its `eslint-disable` comments ([#140](https://github.com/pleaseai/code-style/issues/140)). `bun lint` reads them, but silently ignores a rule name that `@pleaseai/eslint-config` uses and Bun does not, such as `ts/no-wrapper-object-types` for `@typescript-eslint/no-wrapper-object-types`. The problem is reported again, and nothing says why.

This track makes `please-style doctor` list these comments with the name to use. It only reports: the comments stay as they are.

"Disable comments" below means `eslint-disable`, `eslint-disable-line`, `eslint-disable-next-line`, and `eslint-enable` comments. An "old name" is a rule name of the ESLint config that `bun lint` ignores although Bun has the same rule under another name, the "new name".

## Requirements

### Functional Requirements

- [ ] FR-1: list, in the `doctor` output of a fast mode project, each old name in a disable comment with its file, line, and new name.
- [ ] FR-2: read disable comments as `bun lint` does: line and block comments, several rules in one comment, comments over several lines, and a `-- reason` at the end.
- [ ] FR-3: report an old name whenever Bun has the rule, also when the mode has the rule turned off, but not when the mode leaves the rule to the formatter, and say only that `bun lint` ignores the name.
- [ ] FR-4: report the old names of plugin rules only when the project uses the plugin rules, and all other old names in both cases.
- [ ] FR-5: check the files that the lint commands of the mode check, including hidden directories and the scripts of Vue and Svelte files and the client scripts of Astro files, and no ignored ones.
- [ ] FR-6: take the names from the `@pleaseai/bun-lint-config` that the project has installed, which publishes them as generated data, so that the CLI keeps no copy of its own.
- [ ] FR-7: say that the comments were not checked, with the reason and what to do, when the names or the tool that finds the comments are missing or unusable, and continue with the other `doctor` checks.
- [ ] FR-8: document the check on the docs site in English and Korean and in the README of `@pleaseai/bun-lint-config`: `ts/*` and the other old names, `eslint-enable`, the `ast-grep-ignore` form for `quality/*`, and what `doctor` does not find.
- [ ] FR-9: update the row about disable comments in `docs/research/eslint-replacement.md`.

### Non-functional Requirements

- [ ] NFR-1: Change no file, and leave the exit code of `doctor` and its output outside the fast mode as they are.
- [ ] NFR-2: Provide every new CLI message in English and Korean.
- [ ] NFR-3: Fail a test of this repository when the published names are out of date, or when a name listed as old works in `bun lint` or a new name does not.

## Acceptance Criteria

- [ ] AC-001 (FR-1): When line 12 of `src/a.ts` has `// eslint-disable-next-line ts/no-explicit-any`, `doctor` shall print `src/a.ts:12  ts/no-explicit-any -> @typescript-eslint/no-explicit-any`.
- [ ] AC-002 (FR-2): When a comment names `no-alert`, `ts/no-explicit-any`, and `antfu/no-top-level-await` and ends with `-- see ts/no-namespace`, `doctor` shall report the second and third name only.
- [ ] AC-003 (FR-2): When a block comment names an old name on its third line, `doctor` shall report the line of that name.
- [ ] AC-004 (FR-1): When a comment is `/* eslint-enable ts/no-explicit-any */`, `doctor` shall report it with the new name.
- [ ] AC-005 (FR-2): If text such as `// eslint-disable-line ts/no-explicit-any` is in a string, a template literal, or JSX text, then `doctor` shall not report it.
- [ ] AC-006 (FR-2): If a comment is one that `bun lint` does not read as a disable comment, such as `/** eslint-disable-next-line ts/no-explicit-any */`, then `doctor` shall not report it.
- [ ] AC-007 (FR-1): If a comment uses a name that Bun accepts, such as `node/no-path-concat` or `typescript/no-explicit-any`, then `doctor` shall not report it.
- [ ] AC-008 (FR-1): If a comment has the old and the new name of a rule, then `doctor` shall not report it.
- [ ] AC-009 (FR-1): If a comment names a rule that Bun does not have or that the mode replaces with the formatter, such as `quality/no-array-delete`, `style/semi`, or `style/jsx-indent-props`, then `doctor` shall not report it.
- [ ] AC-010 (FR-4): While the project does not use the plugin rules, `doctor` shall not report `jsdoc/check-types`.
- [ ] AC-011 (FR-4): While the project uses the plugin rules, `doctor` shall report `jsdoc/check-types` as `jsdoc-js/check-types`, and `antfu/no-top-level-await` as `n/no-top-level-await`.
- [ ] AC-012 (FR-5): When a Vue or Svelte script has a name in a disable comment that `bun lint` ignores in that file, such as `test/no-only-tests`, or `jsdoc/check-types` with the plugin rules, `doctor` shall report it with its line in that file.
- [ ] AC-013 (FR-5): When a file in `.storybook` has an old name in a disable comment, `doctor` shall report it.
- [ ] AC-014 (FR-5): If the file is in `node_modules` or `dist`, or git ignores it, then `doctor` shall not report it.
- [ ] AC-015 (FR-6): If the nearest installed `@pleaseai/bun-lint-config` does not publish the names and a parent directory has another copy that does, then `doctor` shall not use the other copy.
- [ ] AC-016 (FR-7): If the installed `@pleaseai/bun-lint-config` does not publish the names, or its data cannot be read, then `doctor` shall say so once and name the package to update.
- [ ] AC-017 (FR-7): If ast-grep is not installed or fails, then `doctor` shall say that it did not check the disable comments.
- [ ] AC-018 (FR-1): When a checked fast mode project has no old name in its disable comments, `doctor` shall report that check as OK.
- [ ] AC-019 (FR-7): If `doctor` cannot check the disable comments, then it shall complete the other checks.
- [ ] AC-020 (FR-5): If a Vue, Svelte, or Astro script has a name in a disable comment that `bun lint` accepts in that file, such as `ts/no-explicit-any`, then `doctor` shall not report it.

## Out of Scope

- Rewriting the comments.
- Comments for rules that Bun does not have, such as `quality/*` and most of `style/*`, or that the mode leaves to the formatter, such as `style/jsx-indent-props`. They silence nothing in the mode. The guide explains `ast-grep-ignore`.
- Old names in `/* eslint rule: "off" */` comments and in `oxlint-disable` comments. The guide names both as limits.
- Comments in the frontmatter of Astro files, which ast-grep does not read. The guide says so.
- Disable comments in templates and markup, which the mode does not lint.
- Old names in the rule settings of `bunfig.toml`, where `bun lint` itself reports an unknown rule.
- Rule names that a project defines in its own ESLint config.

## Assumptions

- The maintainer decided on 2026-12-29, after independent proposals from two models that agreed: nothing is printed for rules the mode lacks, `eslint-enable` is included although #140 names only the three disable forms, and the names are published by `@pleaseai/bun-lint-config`.
- `eslint-enable` matters because renaming only the disable comment leaves the rule off to the end of the file, without a message. Checked on Bun 1.5.0.
- Projects get the check only after they update `@pleaseai/bun-lint-config`. A list from another version could name rules the installed settings do not know, so there is no fallback.
- Checked on Bun 1.5.0: an ignored name gives no message; a comment works when it has the old and the new name; `bun lint` checks hidden directories such as `.storybook`; with the plugin rules, mapped names such as `antfu/no-top-level-await` still do not work.
- Checked on Bun 1.5.0: in Vue, Svelte, and Astro files, the lint command of the mode compares only the last part of a built-in rule's name, so most old names work there, such as `ts/no-explicit-any` and `antfu/no-top-level-await`. It ignores a name whose last part changed, such as `test/no-only-tests` for `vitest/no-focused-tests`, and the old name of a plugin rule such as `jsdoc/check-types`.
- The fast mode installs ast-grep, which tells comments from strings, so `doctor` needs no new dependency.
