# Plan: Set up the fast lint mode with `please-style init`

> Track: fast-lint-init-20261226
> Spec: [spec.md](./spec.md)

## Overview

- **Source**: /please:plan
- **Track**: fast-lint-init-20261226
- **Issue**: #127
- **Created**: 2026-12-26
- **Approach**: Add the mode to `init` as a fixed set of the existing tools, and mark it in the managed `bunfig.toml` block
- **Plan Depth**: lightweight
- **Planned At**: 3ee853f

## Purpose

`please-style init --fast` turns an empty project into one that lints with `bun lint` and ast-grep and formats with `bun fmt`, without ESLint or Prettier. `doctor` checks the result, and the docs site describes the mode with its coverage and measured times.

## Context

### Problem

`init` can write only `lint.toml`, which contradicts `bun fmt`, and it leaves `[fmt]`, `package.json` scripts, and `AGENTS.md` alone. Facts checked on Bun 1.5.0 that the implementation depends on:

- `fmt.toml` and `lint-fmt.toml` are not formatted the way `bun fmt` prints them, so `bun fmt --check` fails after a plain copy. `bun fmt --stdin-filepath` formats text without writing a file. It keeps the marker comments.
- The `AGENTS.md` block also fails the check, because `bun fmt` adds an empty line between the start marker and the heading.
- `bun lint` uses an `eslint.config.*` from a parent directory, and a Prettier config in a parent directory makes `bun fmt` skip TOML. `.editorconfig` and `.prettierignore` do not.
- A `[[lint.overrides]]` block after the managed block works and passes the format check.
- On Bun 1.4.4, a `lint` script that calls `bun lint` calls itself without end, also with `--no-script`. When testing this, use a short timeout.
- The published `@pleaseai/bun-lint-config` 2.0.1 has no `lint-fmt.toml` or `fmt.toml`. The next release has both.

### Non-Goals

- Everything under Out of Scope in the spec.

Considered and not built:

- A `mode` key in a new config file. The managed block already shows what `init` wrote, and a second file could disagree with it. Reconsider if the mode gets options.
- Scripts that stop by themselves on an old Bun. The user chose a `doctor` report and a note in the docs. Reconsider if a project reports the loop.
- A new package for the mode. It would only combine packages that `init` already installs.

## Architecture Decision

The mode is a named set of existing tools, not a new tool: `editorconfig`, `agents-md`, `ast-grep`, and `bun-lint-config`. This keeps the package installs, the overwrite questions, and the result report in one path. A new entry in the tool list was rejected by the user, because it could be combined with ESLint.

The managed `bunfig.toml` block keeps its markers, so `init --fast` replaces an earlier plain block. In the fast mode, the block starts with a comment that names the mode, and holds `lint-fmt.toml` plus `fmt.toml` when the project has no `[fmt]` settings of its own. `init`, `update`, and `doctor` recognize the mode by that comment. Detecting it from the `[fmt]` table instead would fail for a project with its own `[fmt]`.

All checks that can stop the setup run before the first install or write, so a refused run leaves the project as it was. The managed text is formatted with the project's Bun before it is compared and written. Only managed text is formatted, never the user's part of a file.

The scripts are `lint` (`bun lint --no-script && ast-grep scan`), `lint:fix` (`bun lint --no-script --fix`), `format` (`bun fmt --no-script`), and `format:check` (`bun fmt --no-script --check`). The docs use the same names.

## Tasks

- [x] T001 Set up the fast mode from `init` (file: packages/cli/src/commands.ts) [FR-1, FR-2, FR-3, FR-5, FR-7, NFR-1, NFR-2, AC-001, AC-002, AC-003, AC-006, AC-008, AC-009, AC-013, AC-014]
      Validation: after `init --fast --yes` in a project with one TypeScript file, the four scripts exist, `lint` and `format:check` pass on Bun 1.5.0, and neither ESLint nor Prettier is installed; a second run, also after `bun fmt` or without `--fast`, changes no file; a project's own `[fmt]` table and a declined script stay as they are, also in a `bunfig.toml` with CRLF line endings; without `--fast`, other projects get the same result as before.
      Method: `bun run test` in `packages/cli` on Bun 1.5.0, plus one run of the built CLI in an empty project with packed copies of the workspace packages
- [x] T002 Stop before any change when the mode cannot work (depends on T001, file: packages/cli/src/commands.ts) [FR-4, FR-6, NFR-2, AC-004, AC-005, AC-007, AC-015]
      Validation: with an ESLint config, a Prettier config or `prettier` key (in the project or a directory above it), own lint settings, a missing or older Bun, no `package.json`, or Yarn Plug'n'Play, `init --fast` names the cause, exits with an error code, installs nothing, and leaves every file unchanged; own `[[lint.overrides]]` after the managed block do not stop it; an installed `@pleaseai/bun-lint-config` without the needed files gives a message that asks for an upgrade.
      Method: `bun run test` in `packages/cli`, with a stub `bun` on `PATH` for the version cases
- [x] T003 Describe and check the mode in `AGENTS.md`, `update`, and `doctor` (depends on T001, file: packages/cli/src/appliers.ts) [FR-8, FR-9, NFR-1, NFR-2, AC-010, AC-011, AC-012]
      Validation: in a fast mode project, the block names `bun lint`, ast-grep, and `bun fmt`, says that they replace the ESLint parts of the TypeScript guide, and is the same after `update`; `doctor` reports the Bun version, each part of the mode including the scripts, and every conflict from T002, and lists no ESLint or Prettier item as missing; `doctor` still finishes when `bun` is not on `PATH`; output for other projects is unchanged.
      Method: `bun run test` in `packages/cli`
- [x] T004 Measure the mode against ESLint on two repositories (file: docs/research/eslint-replacement.md) [FR-11]
      Validation: the Speed section has the times of `eslint .`, `bun lint` with the ESLint config, and each fast mode command on this repository and on `vueuse/vueuse` at `84d6a53b`, with `@pleaseai/eslint-config` for both ESLint runs; it states the runs per command, spread, file counts, versions, machine, load, and commands, separates JS/TS from all files, and says that ESLint checks more rules.
      Method: `hyperfine` with a warmup on copies outside the working tree, one command at a time, ESLint without its cache; dependencies of the public repository are installed with `--ignore-scripts`
      STOP: `@pleaseai/eslint-config` does not run on `vueuse/vueuse` without changing its rules. Report it before choosing another repository.
- [x] T005 Document the mode on the docs site and in the READMEs (depends on T001, T002, T003, T004, file: apps/docs/src/content/docs/en/fast-lint-mode.mdx) [FR-10, FR-12, NFR-2]
      Validation: a page in both languages covers setup, the Bun version for the team and CI, the scripts and a CI example, moving from ESLint, changing a rule, turning on the `quality` rules, the coverage table, what the mode drops, and the times; the CLI and bun lint pages and the READMEs of the CLI, `bun-lint-config`, and the repository link to it, no longer say that the mode is manual only, and name Bun 1.5.0 next to the `lint` script; `AGENTS.md` describes the mode.
      Method: `bun run typecheck`, `bun run lint:docs`, and `bun run build` in `apps/docs`, a browser check of both pages with `Skill("please:test-browser")`, and the documented steps followed in an empty project

## Key Files

### Create

- `packages/cli/src/bunfig.ts`
- `packages/cli/src/fast-mode.ts`
- `packages/cli/test/fast-mode.test.ts`
- `apps/docs/src/content/docs/en/fast-lint-mode.mdx`
- `apps/docs/src/content/docs/ko/fast-lint-mode.mdx`

### Modify

- `packages/cli/src/index.ts`
- `packages/cli/src/commands.ts`
- `packages/cli/src/appliers.ts`
- `packages/cli/src/tools.ts`
- `packages/cli/src/i18n.ts`
- `packages/cli/src/fs-utils.ts`
- `packages/cli/README.md`
- `packages/cli/README.ko.md`
- `packages/bun-lint-config/README.md`
- `packages/bun-lint-config/README.ko.md`
- `apps/docs/src/content/docs/en/cli.mdx`
- `apps/docs/src/content/docs/ko/cli.mdx`
- `apps/docs/src/content/docs/en/bun-lint-config.mdx`
- `apps/docs/src/content/docs/ko/bun-lint-config.mdx`
- `docs/research/eslint-replacement.md`
- `README.md`
- `README.ko.md`
- `AGENTS.md`

### Reuse

- `packages/cli/src/fs-utils.ts`: marker blocks and `package.json` access
- `packages/bun-lint-config/fmt.toml`, `packages/bun-lint-config/lint-fmt.toml`: the settings, read from the installed package

## Verification

### Automated Tests

- [x] `bun run lint`, `bun run test`, and `bun run build` pass at the root on Bun 1.5.0

### Observable Outcomes

- In an empty project, one `init --fast --yes` is enough for `bun run lint` and `bun run format:check` to pass
- A project without the fast mode gets the same files from `init --yes` as before

## Review Focus

- `bunfig.toml` with CRLF line endings → the block is refreshed once and own settings are kept (T001)
- An installed `@pleaseai/bun-lint-config` from before the format settings → a message that asks for an upgrade, no file changed (T002)
- An ESLint or Prettier config only in the workspace root → reported as a conflict from a workspace package (T002)
- `bun` missing from `PATH` when the CLI runs with Node → `doctor` reports it and finishes (T003)

## Progress

- [x] (2026-12-26 19:50 KST) T001 Set up the fast mode from `init`
      Evidence: `bun run test` in `packages/cli` on Bun 1.5.0 → 364 pass, 0 fail; built CLI with packed packages in an empty project: `init --fast --yes`, `bun run lint`, and `bun run format:check` exit 0, a second run and `bun run format` change no file, no ESLint or Prettier installed
      Files: also `src/bunfig.ts` and `src/fast-mode.ts` (new, so that `commands.ts` and `appliers.ts` stay small) and `src/fs-utils.ts`
- [x] (2026-12-26 19:50 KST) T002 Stop before any change when the mode cannot work
      Evidence: the same test run, `test/fast-mode.test.ts` covers each conflict, the Bun versions with a stub `bun`, and unchanged files; on Bun 1.4.4 the suite gives 353 pass, 11 skip, 0 fail
- [x] (2026-12-26 19:50 KST) T003 Describe and check the mode in `AGENTS.md`, `update`, and `doctor`
      Evidence: the same test run; the first question driven in a pseudo terminal → ESLint is preselected in a new project, the fast mode in a fast mode project, and canceling changes no file
- [x] (2026-12-26 20:53 KST) T004 Measure the mode against ESLint on two repositories
      Evidence: https://github.com/pleaseai/code-style/actions/runs/51942945370, six jobs (two repositories on three runners each), all passed; results in `docs/research/eslint-replacement.md`
- [x] (2026-12-26 20:54 KST) T005 Document the mode on the docs site and in the READMEs
      Evidence: in `apps/docs` `bun run typecheck` 0 errors, `bun run build` exit 0, `bun run lint:docs` 26 files clean; browser check of both pages: no broken anchors, console errors, or horizontal overflow, and the language switch, code tabs, in-page links, and dark mode work; the documented steps followed in an empty project, including the rule override, `bun pm trust`, the `quality` rules, and `doctor`
- [x] (2026-12-27 03:32 KST) Review-stage commits (SHA: `d2f1729`, `5f599c7`, `5a83240`, `ee8f551`, `992b9bb`, `97a4b8e`, `f29f08e`, `d6d539a`, `9d56e3c`, `076c843`, `996a89b`, `e8735d0`, `0e46b63`, `18656fc`)

## Decision Log

- Decision: a first question plus `--fast`, stop on an existing ESLint or Prettier setup, `doctor` and docs for older Bun, and `.editorconfig` and `AGENTS.md` included
  Rationale: the mode stays an explicit choice, and `init` never deletes a project's own rules
  Date/Author: 2026-12-26 / user

- Decision: allow own `[[lint.overrides]]` blocks after the managed block
  Rationale: without them, a project could not change one rule and still refresh the block with `init`
  Date/Author: 2026-12-26 / agent

- Decision: use `vueuse/vueuse` as the larger repository
  Rationale: it is public, MIT licensed, has about 720 JS/TS files, and already uses `@antfu/eslint-config`, which `@pleaseai/eslint-config` is based on
  Date/Author: 2026-12-26 / agent

- Decision: `init --fast` also stops on `.eslintrc*`, `package.json#eslintConfig`, `.oxlintrc.json(c)`, and `.oxfmtrc.json(c)`
  Rationale: `bun lint` and `bun fmt` 1.5.0 read them too, so they change the result in the same way as an ESLint or Prettier config
  Date/Author: 2026-12-26 / agent

- Decision: choosing the ESLint setup in the question of a fast mode project stops with a message that says what to remove
  Rationale: installing ESLint next to the fast mode block would leave two setups that disagree, and `init` does not remove settings
  Date/Author: 2026-12-26 / agent

- Decision: the new tests are in `test/fast-mode.test.ts` instead of the two existing test files
  Rationale: the mode needs its own fixtures (stub `bun`, installed package files)
  Date/Author: 2026-12-26 / agent

- Decision: measure on GitHub Actions runners instead of the development machine
  Rationale: the load average there was between 30 and 460 from other work, which made the times unusable. The workflow lived on a temporary branch and is not part of the pull request
  Date/Author: 2026-12-26 / user (CI), agent (GitHub Actions)

## Surprises & Discoveries

- Observation: `bun fmt` formats `package.json` the way `JSON.stringify` with two spaces prints it, so writing the scripts needs no extra formatting
  Evidence: `bun run format:check` passes after `init --fast`, checked on Bun 1.5.0

- Observation: `ast-grep scan` prints a warning that its postinstall script did not run, because Bun blocks it by default. The scan still works
  Evidence: the run of the built CLI in an empty project; `bun pm trust @ast-grep/cli` removes the warning

## Outcomes & Retrospective

### What Was Shipped

- `please-style init --fast` sets up `bun lint`, ast-grep, and `bun fmt` with four `package.json` scripts, and no ESLint or Prettier. Without `--fast`, `init` asks which setup to use, with ESLint preselected.
- `init --fast` changes nothing when it finds a conflicting config or a Bun older than 1.5.0. `update` and `doctor` recognize the mode.
- The docs site describes the mode in English and Korean, with its rule coverage and times measured on GitHub Actions runners.

### What Went Well

- The checks ran against the real Bun 1.5.0, which showed behavior its docs do not mention, such as `bun lint` reading an ESLint config from a parent directory.
- Measuring on GitHub Actions runners gave stable times. The load on the development machine made its times unusable.

### What Could Improve

- Most confirmed review findings were about finding conflicting configs: symlinks, submodules, ignored directories, and worktrees. The plan had only the parent directory case. A list of repository layouts in the plan would have found them earlier.
- The fix for ignored directories in `e8735d0` was itself wrong for a repository root whose `.gitignore` matches everything, and needed `0e46b63`. A fix to git path handling needs a test at the repository root and one below it.

### Tech Debt Created

- TD-008 to TD-012 in the [tech debt tracker](../../tech-debt-tracker.md)
- Not tracked, because Bun behaves this way: in a project that its own repository ignores, `bun fmt --check` passes without checking a file
