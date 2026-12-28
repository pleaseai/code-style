# Add an opt-in plugin mode to the fast lint setup

> Track: bun-lint-plugins-20261227

## Overview

The fast lint mode (`please-style init --fast`) drops 129 of the 359 JS/TS rules that `@pleaseai/eslint-config` turns on, because `bun lint` has no built-in version of them. `docs/research/eslint-replacement.md` lists them under "Open gaps". `bun lint` can also load the original ESLint plugins, without an ESLint config.

This track lets a project turn those rules on as an opt-in part of the fast mode. The project gets most of the dropped rules back and pays with lint time: on this repository's 70 package source files, about 2 seconds instead of about 0.02, where the full ESLint config takes 6 to 9 seconds on a similar set of files. The default fast mode does not change.

It also ships the `strict` rules of the ESLint config as a separate opt-in settings file. Bun has all of them built in, so they need no plugin.

## Requirements

### Functional Requirements

- [x] FR-1: let users turn on the plugin rules in the fast mode through `init --fast --plugins`, and through a second question in the interactive `init` after they choose the fast mode, with the plugin rules off by default unless the project already uses them.
- [x] FR-2: install every package the plugin rules need, including `eslint`, only in projects that turn the plugin rules on, and create no ESLint config.
- [x] FR-3: provide lint settings that turn on, with the same options and for the same files as `@pleaseai/eslint-config`, each of the 129 rules that `bun lint` runs with the same result as ESLint, and leave out only the rules listed with a reason under FR-6.
- [x] FR-4: keep the plugin rules from contradicting `bun fmt` with the shared format settings, or from reporting a problem that a built-in rule already reports.
- [x] FR-5: compare every plugin rule under `bun lint` with the same rule under ESLint, on at least one case per rule that ESLint reports.
- [x] FR-6: of the 129 rules, record each one that the plugin settings leave out, with the reason, and each known difference of a rule that they include.
- [x] FR-7: keep the plugin rules on or off, as the project has them, when `init` or `update` runs again without a new choice, and let users turn them off through the interactive `init`.
- [x] FR-8: report in `doctor` whether the plugin rules are on, and which of their packages are missing.
- [x] FR-9: name the plugin rules in the managed `AGENTS.md` block when they are on.
- [x] FR-10: provide the rules of the `strict` option of `@pleaseai/eslint-config` as a separate settings file that a project can add after the managed block, with or without the plugin rules.
- [x] FR-11: document both opt-ins on the docs site in English and Korean and in the package README: how to turn them on and off, what they cover, what they still miss, the lint time, the added packages, and the rule names to use in disable comments.
- [x] FR-12: update `docs/research/eslint-replacement.md` with the coverage, the remaining gaps, and the measured times of the plugin rules.

### Non-functional Requirements

- [x] NFR-1: Leave the settings, packages, and lint time of the fast mode unchanged for projects that do not turn the plugin rules on, and leave the ESLint setup unchanged.
- [x] NFR-2: Provide every new CLI message in English and Korean.
- [x] NFR-3: Copy no source code or tests from `eslint-plugin-sonarjs` into this repository, because its license does not allow that in these MIT packages.

## Acceptance Criteria

- [x] AC-001 (FR-1): When `init --fast --yes` runs without `--plugins` in a project that does not use the plugin rules, the system shall write the same settings and install the same packages as before this change.
- [x] AC-002 (FR-1): If `--plugins` is given without `--fast` in a project that does not use the fast mode, then `init` shall say that the option needs the fast mode and change no file.
- [x] AC-003 (FR-1, FR-2): When `init --fast --plugins --yes` has run in an empty TypeScript project, the project's lint and format check commands shall pass, and no ESLint config file shall exist.
- [x] AC-004 (FR-3): When a file in that project has the regular expression `/[0-9]/`, the project's lint command shall report `regexp/prefer-d`.
- [x] AC-005 (FR-4): When `bun fmt` and the lint fix command have both run on a set of source files, running the two again shall change no file because of a plugin rule.
- [x] AC-006 (FR-5): If a plugin rule reports a problem on the comparison cases under only one of `bun lint` and ESLint, then the plugin settings shall leave that rule out or list the difference.
- [x] AC-007 (FR-3, FR-6): When `@pleaseai/eslint-config` turns on a JS/TS rule that is not a layout rule, has no built-in version in `bun lint`, and is in neither the plugin settings nor the list of left-out rules, the package's tests shall fail.
- [x] AC-008 (FR-7): When `init --yes` runs in a project that uses the plugin rules, the system shall refresh the settings and keep the plugin rules on.
- [x] AC-009 (FR-7): When `init --fast --plugins` runs twice in a row, the second run shall change no file.
- [x] AC-010 (FR-7): When a user declines the plugin rules in the interactive `init` of a project that uses them, the system shall remove the plugin settings and name the packages that the project may no longer need.
- [x] AC-011 (FR-8): When one plugin package is missing from a project that uses the plugin rules, `doctor` shall name that package.
- [x] AC-012 (FR-10): When a project adds the strict settings after the managed block, `init --fast` shall keep them.
- [x] AC-013 (FR-10): When a file compares two values with `== null` in a project with the strict settings, the lint command shall report `eqeqeq`.
- [x] AC-014 (FR-1): When `init --plugins` runs without `--fast` in a project that uses the fast mode, the system shall turn the plugin rules on.
- [x] AC-015 (FR-1): When `init --fast` runs without `--plugins`, the system shall not ask about the plugin rules.

## Out of Scope

- Making the plugin rules or the strict rules the default of the fast mode.
- Porting the 129 rules to ast-grep or to other tools. Oxlint was measured: it finds about the same problems by loading the same plugins, and would add a second linter.
- The 91 rules for JSON, YAML, TOML, and Markdown, and linting Vue, Svelte, and Astro files. `bun lint` does not read these files without an ESLint config.
- A CLI option for the strict rules.
- Uninstalling packages when the plugin rules are turned off.
- Using the fast mode in this repository.

## Assumptions

- The maintainer chose loading the plugins over porting the rules, the question plus `--plugins`, installing `eslint` for the rules that need it, and a separate file for the strict rules, on 2026-12-27.
- With Bun 1.5.0, `eslint-plugin-jsdoc` (17 rules) and `eslint-plugin-unused-imports` (1 rule) do not load unless the `eslint` package is installed. The other nine plugins load without it. ESLint itself never runs.
- On 203 files, `bun lint` found 759 of the 801 problems that ESLint found with the same 129 rules, and nothing that ESLint did not. The 42 missing ones came from two rules: `sonarjs/no-commented-code` (38), which reports nothing under `bun lint`, and `e18e/prefer-includes` (4), which `unicorn/prefer-includes` already covers. Both were expected to be left out. The FR-5 comparison kept `e18e/prefer-includes`, which also reports the bitwise `~` forms; the seven rules left out, `sonarjs/no-commented-code` among them, are listed in `packages/bun-lint-config/src/plugin-rules.ts`.
- Only 34 of the 129 rules reported anything in that comparison, so the others are only known to load. FR-5 closes that.
- Rules that sort imports or lay out lists and call chains are expected to contradict `bun fmt`: `perfectionist/sort-imports`, `antfu/consistent-list-newline`, and `antfu/consistent-chaining`. The comparison decides.
- `bun lint` reserves the name `jsdoc` for its built-in plugin, so the plugin's rules need another prefix, which disable comments then have to use.
- The `strict` option has five rules. Four are missing from the current settings, and `eqeqeq` is there with a looser option.
- The times come from one macOS machine under load. FR-12 measures them again.
