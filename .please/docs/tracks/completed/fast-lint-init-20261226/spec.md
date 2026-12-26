# Set up the fast lint mode with `please-style init`

> Track: fast-lint-init-20261226

## Overview

The fast lint mode in [#127](https://github.com/pleaseai/code-style/issues/127) lints with `bun lint` and ast-grep and formats with `bun fmt`. It needs no ESLint config and no JavaScript lint plugins. The rules and the format settings exist since steps 1 and 2, but a project has to copy them by hand, `init` and `doctor` do not know the mode, and the docs site does not describe it.

This track is step 3, the last step of #127. After it, one command sets up the mode in a project without ESLint, `doctor` reports whether the setup is complete, and the docs site says what the mode covers, what it drops, and how fast it is. The ESLint setup stays the default.

## Requirements

### Functional Requirements

- [x] FR-1: let users choose between the ESLint setup and the fast mode at the start of an interactive `init`, with the ESLint setup preselected unless the project already uses the fast mode, and choose the fast mode without the question through `init --fast`.
- [x] FR-2: set up lint, structural rules, and formatting together in the fast mode: install the packages the mode needs, write the matching lint and format settings, write the ast-grep config, and set up `.editorconfig` and the managed `AGENTS.md` block as the default setup does, without installing ESLint, Prettier, or their plugins.
- [x] FR-3: keep a project's own format settings when the fast mode is set up, and add the shared ones only when the project has none.
- [x] FR-4: stop before installing or changing anything when the project has its own lint settings in the Bun configuration file, apart from override blocks after the managed block, or when the project or a directory above it has an ESLint or Prettier config, and list what to remove.
- [x] FR-5: add lint, lint fix, format, and format check commands to the project's `package.json`, asking before replacing a script that differs.
- [x] FR-6: refuse to set up the mode when the installed Bun is missing or older than 1.5.0, because an older Bun runs a `lint` script that calls `bun lint` in an endless loop.
- [x] FR-7: refresh a fast mode setup when `init` runs again, without turning it back into the plain `bun lint` setup.
- [x] FR-8: describe the formatter and linter of the chosen mode in the managed `AGENTS.md` block, and keep that description when `update` refreshes the block.
- [x] FR-9: report in `doctor` whether each part of the fast mode is in place, whether the installed Bun is 1.5.0 or later, and what conflicts with it, without reporting the ESLint and Prettier parts as missing.
- [x] FR-10: document the mode on the docs site in English and Korean: setup, pinning Bun 1.5.0 or later for the team and CI, commands for `package.json` and CI, moving from ESLint, the coverage table, and what the mode drops.
- [x] FR-11: measure and publish the time of the fast mode, `eslint .`, and `bun lint` with the ESLint config, on this repository and on a larger public one, using `@pleaseai/eslint-config` for both ESLint runs, with the versions, the machine, and the commands to repeat it.
- [x] FR-12: correct the package docs that describe the mode as manual only or that recommend a `lint` script without naming the Bun version it needs.

### Non-functional Requirements

- [x] NFR-1: Leave `init`, `init --yes`, `update`, and `doctor` unchanged for projects that do not use the fast mode, apart from the new first question in the interactive `init`.
- [x] NFR-2: Provide every new CLI message in English and Korean.

## Acceptance Criteria

- [x] AC-001 (FR-1): When `init --yes` runs without `--fast` in a project that does not use the fast mode, the system shall set up the same tools as before this change.
- [x] AC-002 (FR-2): When `init --fast --yes` has run in an empty TypeScript project, the project's lint and format check commands shall pass with neither `eslint` nor `prettier` among its dependencies.
- [x] AC-003 (FR-3): When the Bun configuration file already has a `[fmt]` table with `printWidth = 80`, `init --fast` shall keep that table unchanged and add only the lint settings.
- [x] AC-004 (FR-4): If the project has an `eslint.config.mjs`, then `init --fast --yes` shall name that file, change no file, install no package, and exit with an error code.
- [x] AC-005 (FR-4): If `package.json` has a `prettier` key, then `init --fast` shall name that key and change no file.
- [x] AC-006 (FR-5): When `package.json` already has a different `lint` script and the user declines the replacement, `init --fast` shall keep that script and still add the missing ones.
- [x] AC-007 (FR-6): If the installed Bun is 1.4.4, then `init --fast` shall name the required version and change no file.
- [x] AC-008 (FR-7): When `init --fast` runs twice in a row, the second run shall change no file.
- [x] AC-009 (FR-7): When a project uses the plain `bun lint` setup from an earlier `init`, `init --fast` shall replace the managed block instead of adding a second one.
- [x] AC-010 (FR-8): When `update` runs in a fast mode project, the `AGENTS.md` block shall name `bun fmt` as the formatter and shall not name `@pleaseai/eslint-config`.
- [x] AC-011 (FR-9): When an `eslint.config.ts` is added to a fast mode project, `doctor` shall report it as a conflict.
- [x] AC-012 (FR-9): When a fast mode project is complete, `doctor` shall report no missing item for ESLint or Prettier.
- [x] AC-013 (FR-7): When `init --yes` runs without `--fast` in a fast mode project, the system shall refresh the fast mode setup and shall not install ESLint or Prettier.
- [x] AC-014 (FR-7): When `bun fmt` has run in a project set up by `init --fast`, running `init --fast` again shall change no file.
- [x] AC-015 (FR-4): When a project has added a `[[lint.overrides]]` block after the managed block, `init --fast` shall refresh the managed block and keep the added one.

## Out of Scope

- Removing an existing ESLint or Prettier setup automatically. `init` only says what to remove.
- Turning on the opt-in `quality` ast-grep rules by default. The docs show how to add them.
- Making the fast mode the default, or changing `@pleaseai/eslint-config`, `lint.toml`, `lint-fmt.toml`, or `fmt.toml`.
- Closing the coverage gaps listed in `docs/research/eslint-replacement.md`.
- Using the fast mode in this repository.
- Writing CI workflow files. The docs show the commands.

## Assumptions

- The maintainer chose the first question plus `--fast`, and stopping on an existing ESLint or Prettier setup, on 2026-12-26.
- `--yes` accepts replacing a different script, as it already does for config files. Existing `[fmt]` settings are never replaced, because #127 asks for that.
- The mode is recognized from what `init` wrote in the project, so no separate settings file is needed.
- The endless loop was reproduced on Bun 1.4.4, also with `--no-script`. On 1.5.0 the same script runs normally.
- `bun lint` and `bun fmt` also use an ESLint or Prettier config from a directory above the project. This was checked on Bun 1.5.0.
- Without its own override blocks, a project could not turn off a single rule and still use `init` to refresh the settings.
- The fast mode needs a `package.json` and a `node_modules` directory. Without them (for example, with Yarn Plug'n'Play), `init --fast` stops with a message and does not set up a part of the mode.
- The larger repository for the timings is public open source at a fixed commit, so that others can repeat the measurement.
