# Plan: Check JSON, Markdown, and YAML files in the fast lint mode

> Track: fast-lint-data-files-20261229
> Spec: [spec.md](./spec.md)

## Overview

- **Source**: /please:plan
- **Track**: fast-lint-data-files-20261229
- **Issue**: #139
- **Created**: 2026-12-29
- **Approach**: Ship a `bun lint` config for JSON and Markdown and an ast-grep config for YAML, and let `init --fast` add one command for each to the `lint` script
- **Plan Depth**: standard
- **Planned At**: 1a36013

## Purpose

After `please-style init --fast`, `bun run lint` fails on a duplicate key in a JSON or YAML file and on a broken link in a Markdown file, without a further package.

## Context

### Problem

`bun fmt` takes over the layout of these files but lets such mistakes pass. Facts checked on Bun 1.5.0 and ast-grep 0.45.3 that the implementation depends on:

- Bun runs its own versions of the `@eslint/json` and `@eslint/markdown` rules when an ESLint config has plugin objects with those `meta.name` values and the rule and language names. The packages do not have to be installed. Without `meta.name`, the command stops with an error.
- `--config` fails when `bunfig.toml` has the settings of the mode, so the command needs `bun -c=<other file>`.
- With `--config`, Bun does not apply `.gitignore`, and `--ignore-path` did not help. Ignores that the config computes from `git ls-files` work, also from a workspace package.
- `ast-grep scan -c <shipped config>` applies the shipped rules to the current directory. It skips directories such as `.github` unless `--no-ignore hidden` is set, and still applies `.gitignore`. `ignores` in a rule excludes `dist` and lock files.
- `--rule '<name>: off'` and `--off=<id>` turn a rule off for one command.

### Non-Goals

- Everything under Out of Scope in the spec.

Considered and not built:

- Data files in `lint:fix`. Most of these problems need a decision by the author. Reconsider if users ask for it.
- A project-side file for rule settings. A project can edit the command or use a disable comment.

### STOP Conditions

- The JSON and Markdown command needs an installed plugin package after all.

## Architecture Decision

The new checks are two commands with their own shipped settings, next to the ones for code. The `lint` script of a project without component files becomes:

`bun lint --no-script --no-error-on-unmatched-pattern && bun -c=<bun-lint-config>/data.toml lint --no-script --flavor eslint --config <bun-lint-config>/data.config.mjs --no-error-on-unmatched-pattern "**/*.{json,jsonc,json5,md}" && ast-grep scan && ast-grep scan -c <ast-grep-config>/yaml.sgconfig.yml --no-ignore hidden`

With component files, the component command stays second. The two paths are relative to the project, with forward slashes, and point at the installed packages, which can be at the workspace root. `init` and `doctor` get the commands from the same function.

The YAML rules have their own directory and config in `@pleaseai/ast-grep-config`. Adding them to the project's `sgconfig.yml` was rejected: `--no-ignore hidden` would then apply to the code rules too, and `init` would have to change a file the project owns. Putting them in `rules/` was rejected because the package's `sgconfig.yml` and the configs of projects load that whole directory, so the normal ast-grep scan of the code would run them too. These rules are errors, unlike the others in the package, because the lint script has to fail.

A list in the source gives each of the 91 rules a group, and each lost rule a reason. The config, the tests, and the coverage script read it, so a rule that the ESLint config adds cannot go unnoticed.

Installing `@eslint/json` and `@eslint/markdown` was rejected by the user: it adds 81 packages. The price is a config that Bun does not document, so the tests run the shipped command and not only the rules.

## Tasks

- [x] T001 Group the data file rules (file: packages/bun-lint-config/src/data-rules.ts) [FR-1, NFR-2, AC-001]
      Validation: every data file rule that the ESLint config turns on has one group, and each lost rule has a reason; a rule without a group, or a listed one that is no longer on, fails a test that names it; each rule in the formatter group has a case that `bun fmt` corrects or rejects; `bun run coverage` prints the groups.
      Method: `bun run test` and `bun run coverage` in `packages/bun-lint-config` on Bun 1.5.0
- [x] T002 Ship the settings for JSON and Markdown files (depends on T001, file: packages/bun-lint-config/data.config.mjs) [FR-2, FR-3, FR-5, NFR-1, AC-002, AC-003, AC-004, AC-005, AC-006, AC-009, AC-010, AC-020]
      Validation: in a project without `@eslint/*` packages, the command reports a case for each of the 15 Markdown rules and for each JSON rule in the group of the new checks, and fails; comments in `tsconfig.json` and disable comments in Markdown work; files that git ignores or that the mode ignores for code are skipped, also when an ignored name contains glob characters, and a file is not skipped because an ignored one elsewhere has its name; a project outside git is checked; the ignored paths match `fmt.toml`.
      Method: `bun run test` in `packages/bun-lint-config` on Bun 1.5.0, which runs the shipped files in temporary projects
- [x] T003 Add the YAML rules (file: packages/ast-grep-config/yaml.sgconfig.yml) [FR-4, FR-5, FR-9, AC-007, AC-008, AC-009, AC-017, AC-020]
      Validation: duplicate keys, empty keys, and empty sequence entries are errors in block and flow style; equal keys in different mappings, in different documents of a file, or in `[a: 1, a: 2]` are not reported; `.github/workflows` is checked, and ignored directories and lock files are not; the cases that ESLint reports and the rules miss, such as `a` with `"a"`, are listed in the guide; `sgconfig.yml` and `rules/` of the package do not change.
      Method: `bun run test` in `packages/ast-grep-config`, with a comparison to ESLint on the same cases
- [x] T004 Sort `package.json` in the shared format settings (file: packages/bun-lint-config/fmt.toml) [FR-7, AC-015]
      Validation: `bun fmt` with the shared settings moves `name` before `version` in `package.json` and changes nothing on a second run.
      Method: `bun run test` in `packages/bun-lint-config` on Bun 1.5.0
- [x] T005 Write the new lint commands in `init` (depends on T002, T003, file: packages/cli/src/fast-scripts.ts) [FR-6, FR-9, AC-010, AC-011, AC-012, AC-013, AC-014, AC-017]
      Validation: the `lint` script that `init --fast` writes reports a problem in a JSON, a Markdown, and a YAML file, in a plain project, a workspace package with hoisted packages, and a project with component files; a second run changes nothing, and a run over the earlier script asks before it replaces it; an installed `@pleaseai/bun-lint-config` or `@pleaseai/ast-grep-config` without the new files stops the run before any file changes and is named; `init` without the mode writes the same files as before.
      Method: `bun run test` in `packages/cli` on Bun 1.5.0, plus the built CLI with packed workspace packages in an empty project
- [x] T006 Report missing data file checks in `doctor` (depends on T005, file: packages/cli/src/commands.ts) [FR-8, AC-016, AC-019]
      Validation: `doctor` names the missing JSON and Markdown check, the missing YAML check, or both, with the command to use; a script that has both checks with a rule turned off gets no such warning.
      Method: `bun run test` in `packages/cli`
- [x] T007 Document the checks and measure them (depends on T004, T006, file: apps/docs/src/content/docs/en/fast-lint-mode.mdx) [FR-10, NFR-3, AC-018]
      Validation: the English and Korean guides and READMEs say what is checked, how to turn a rule off, that `lint:fix` leaves these files alone, that the first failing command stops the script, and which checks are lost; the tracking document has the result of the grouping and the measured time, and no open gap for these rules; `AGENTS.md` describes the new files.
      Method: `bun run typecheck`, `bun run lint:docs`, and `bun run build` in `apps/docs`; a browser check of the changed pages with `Skill("please:test-browser")`; ten timed runs of each new command on a copy of this repository

## Dependencies

```mermaid
graph LR
    T001 --> T002
    T002 --> T005
    T003 --> T005
    T005 --> T006
    T004 --> T007
    T006 --> T007
```

## Key Files

### Create

- `packages/bun-lint-config/src/data-rules.ts`
- `packages/bun-lint-config/data.config.mjs`
- `packages/bun-lint-config/data.toml`
- `packages/ast-grep-config/yaml.sgconfig.yml`
- `packages/ast-grep-config/yaml/`

### Modify

- `packages/bun-lint-config/fmt.toml`
- `packages/bun-lint-config/scripts/coverage.ts`
- `packages/bun-lint-config/package.json`
- `packages/bun-lint-config/README.md`
- `packages/bun-lint-config/README.ko.md`
- `packages/ast-grep-config/package.json`
- `packages/ast-grep-config/README.md`
- `packages/ast-grep-config/README.ko.md`
- `packages/cli/src/fast-scripts.ts`
- `packages/cli/src/fast-mode.ts`
- `packages/cli/src/commands.ts`
- `packages/cli/src/i18n.ts`
- `apps/docs/src/content/docs/en/fast-lint-mode.mdx`
- `apps/docs/src/content/docs/ko/fast-lint-mode.mdx`
- `docs/research/eslint-replacement.md`
- `AGENTS.md`

### Reuse

- `packages/bun-lint-config/src/component-rules.ts`: the pattern for listed differences with reasons
- `packages/cli/src/appliers.ts`: `findInstalled` for hoisted packages
- `packages/cli/test/test-utils/fast-project.ts`: temporary projects for the mode

## Verification

### Automated Tests

- [x] `bun run test`, `bun run lint`, and `bun run build` pass at the root on Bun 1.5.0
- [x] `bun run generate` leaves no diff

### Manual Testing

- [x] The documented steps work in a new project outside this repository
- [x] The new commands on a copy of this repository report no false positive

## Review Focus

- An ignored path with glob characters, such as `[id]` → the file is skipped, and no other file is (T002)
- A project outside a git repository → the command checks its files and does not fail (T002)
- An installed package from before this change → the run stops before it writes a script that cannot run (T005)
- A script that a project edited to turn a rule off → `doctor` does not call the check missing (T006)

## Progress

- [x] (2026-12-29 KST) T001 Group the data file rules (SHA: `b028e24`)
      Evidence: `bun run test` in `packages/bun-lint-config` on Bun 1.5.0 -> 249 pass, 0 fail; `bun run coverage` -> 38 formatter, 33 check, 20 lost, no rule without a group
- [x] (2026-12-29 KST) T002 Ship the settings for JSON and Markdown files (SHA: `b028e24`)
      Evidence: `bun run test` as above; `test/data-files.test.ts` runs the shipped command in temporary projects, also for ignored names with glob characters and outside git
- [x] (2026-12-29 KST) T003 Add the YAML rules (SHA: `05b20d5`)
      Evidence: `bun run test` in `packages/ast-grep-config` -> 62 pass, 0 fail, and 11 rule tests pass; a scan of this repository reports nothing
- [x] (2026-12-29 KST) T004 Sort `package.json` in the shared format settings (SHA: `b028e24`)
      Evidence: `bun run test` in `packages/bun-lint-config` as above
- [x] (2026-12-29 KST) T005 Write the new lint commands in `init` (SHA: `3e25a75`)
      Evidence: `bun test` in `packages/cli` on Bun 1.5.0 -> 453 pass, 0 fail; the built CLI with packed packages in an empty project: a clean `lint` exits with 0, a problem in a YAML, a Markdown, or a JSON file with 1, and no `@eslint` package is installed
- [x] (2026-12-29 KST) T006 Report missing data file checks in `doctor` (SHA: `3e25a75`)
      Evidence: `bun test` in `packages/cli` as above
- [x] (2026-12-29 KST) T007 Document the checks and measure them (SHA: `246387b`)
      Evidence: in `apps/docs`, `bun run typecheck` -> 0 errors, `bun run lint:docs` -> 26 files without problems, `bun run build` -> 27 pages; browser check of the guide in both languages -> the new section, tables, and anchors are there, without console errors; ten runs on a copy of this repository -> 86 ms for JSON and Markdown, 143 ms for YAML, no problem reported
- [x] (2026-12-29 20:28 KST) Review-stage commits (SHA: `95c796f`, `e5f378c`, `3459c87`)

## Decision Log

- Decision: run the YAML rules from a shipped config, not from the project's `sgconfig.yml`
  Rationale: the check needs `--no-ignore hidden`, which must not reach the code rules, and the project's file stays untouched
  Date/Author: 2026-12-29 / Claude
- Decision: `yaml/flow-mapping-curly-spacing` is lost, not replaced by the formatter
  Rationale: the rule wants `{b: 1}` and `bun fmt` writes `{ b: 1 }`
  Date/Author: 2026-12-29 / Claude
- Decision: move `findInstalled` and `usesPlugNPlay` from `packages/cli/src/appliers.ts` to `packages/cli/src/fs-utils.ts`, which the key files do not list
  Rationale: `fast-scripts.ts` needs them for hoisted packages, and `appliers.ts` imports `fast-scripts.ts`
  Date/Author: 2026-12-29 / Claude

## Surprises & Discoveries

- Observation: with `sortPackageJson`, `format:check` failed right after `init`, because `init` added the scripts after the dependencies. `init` now puts new scripts before them.
  Evidence: `packages/cli/test/fast-mode-plugins.test.ts` failed before the change
- Observation: `bun fmt` keeps trailing commas in `.jsonc` files, so only these files allow them.
  Evidence: `packages/bun-lint-config/data.config.mjs`
- Observation: `bun fmt` puts a blank line after an HTML comment, so `eslint-disable-next-line` has no effect in formatted Markdown. The guide recommends a pair of `eslint-disable` and `eslint-enable`.
  Evidence: a formatted file still reports the heading; the pair of comments does not
- Observation: the time of `yaml-no-duplicate-key` grows with the square of the keys directly in one mapping, about 1 s for 1,000 keys.
  Evidence: `packages/ast-grep-config/yaml/yaml-no-duplicate-key.md`

## Outcomes & Retrospective

### What Was Shipped

- The `lint` script of `please-style init --fast` checks JSON and Markdown files with `bun lint` and YAML files with ast-grep, without further packages. It also works in a project without code files.
- `doctor` names the data file checks that a script lacks, with the command to add. `init` stops when an installed package is too old to have them.
- The shared format settings sort `package.json`.
- A list in the source gives each of the 91 ESLint rules for data files a group: 38 are replaced by the formatter, 33 by the new checks, and 20 are lost, each with a reason.

### What Went Well

- The tests run the shipped commands in temporary projects, so the undocumented config of `bun lint` is covered as users run it.
- The review ended after three rounds. The spec and the guides listed the accepted limits, so the reviewers did not report them again.

### What Could Improve

- Half of the review findings were about ignored files: names with a hash sign, letter case, git hooks, and a git command that fails. `bun lint` applies no `.gitignore` with `--config`, so this code replaces a feature of the tool. A list of such cases in the plan would have found them earlier.
- A change of `lint` for projects without code files left out `lint:fix`. The two scripts need the same test.

### Tech Debt Created

- TD-021: the check of JSON and Markdown files depends on behavior that Bun does not document.
