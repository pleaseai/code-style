# Plan: Add an opt-in plugin mode to the fast lint setup

> Track: bun-lint-plugins-20261227
> Spec: [spec.md](./spec.md)

## Overview

- **Source**: /please:plan
- **Track**: bun-lint-plugins-20261227
- **Issue**: #136
- **Created**: 2026-12-27
- **Approach**: Generate a second complete lint settings file that also loads the ESLint plugins, and let `init` put it in the managed `bunfig.toml` block in place of `lint-fmt.toml`
- **Plan Depth**: standard
- **Planned At**: b976b77

## Purpose

`please-style init --fast --plugins` gives a project most of the 129 rules that the fast mode drops, run by `bun lint` through the original ESLint plugins. Projects that do not ask for it notice nothing.

## Context

### Problem

The fast mode has no way to turn the 129 rules on, and `lint-fmt.toml` can hold only rules that Bun has built in. Facts checked on Bun 1.5.0 that the implementation depends on:

- `plugins` is a key of the top-level `[lint]` table only. `[lint.overrides]` rejects it, so the plugins cannot come in tables after the managed block.
- Plugins resolve from the directory of `bunfig.toml` upward, so a workspace package finds hoisted ones.
- `eslint-plugin-jsdoc` and `eslint-plugin-unused-imports` do not load without the `eslint` package. The other nine do.
- The plugin named `jsdoc` clashes with a built-in one. `{ name = "jsdoc-js", specifier = "eslint-plugin-jsdoc" }` works.
- The rule prefix is the plugin's own name, not always the one in the ESLint config: `eslint-comments` becomes `@eslint-community/eslint-comments`. `n` is also taken by a built-in plugin, so `node` becomes `n-js`.
- `generateLintToml` writes 127 of the 129 rules with their options and file scopes when it is told that they exist. It stops at `files` entries that are lists (all globs must match). They come from the `antislop` configs for data files and cannot match a file that `bun lint` reads.
- In the first comparison `bun lint` reported nothing that ESLint did not, but only 34 of the 129 rules reported anything at all.

### Non-Goals

- Everything under Out of Scope in the spec.

Considered and not built:

- A new package that depends on all the plugins. With pnpm, `bun lint` would not find the plugins of a dependency from the project's `bunfig.toml`. Reconsider if Bun resolves plugins from another package.
- One option per plugin. A project can turn a rule off in a `[[lint.overrides]]` table after the block. Reconsider if a project needs only one plugin for its speed.

## Architecture Decision

`@pleaseai/bun-lint-config` gets `lint-plugins.toml`, a complete file like `lint-fmt.toml` and not an addition to it, because a TOML table can be defined only once and `plugins` must be in it. The same generator writes it, so options and file scopes follow `@pleaseai/eslint-config`. A list in the source names each rule that stays out, with the reason, as `FORMATTER_RULES` already does for layout rules. A rule that is new in the ESLint config and in neither place fails the tests.

The plugins and what they need, including `eslint`, are listed in a `pluginPackages` field in the `package.json` of `@pleaseai/bun-lint-config`, with the ranges the rules were tested with. They are not `peerDependencies`: npm also checks optional peers against the versions a project already has, so a project with TypeScript 5 or ESLint 9 could no longer install the package, with or without the plugin rules (NFR-1). The CLI installs the ranges it reads from the installed package, so a CLI release and a settings release cannot disagree, and a new major version of a plugin cannot remove a rule that the settings name. A list of names in the CLI was rejected for that reason.

In the managed block, a second comment line under the mode comment marks the plugin rules. `init`, `update`, and `doctor` read the choice from it, so a project has no other settings file.

`strict.toml` holds one `[[lint.overrides]]` table generated from the `strict` option of the ESLint config. A project pastes it after the managed block, which `init` already allows and keeps.

`eslint-plugin-sonarjs` is loaded, never copied. The comparison cases for its rules are written for this repository, not taken from its tests.

## Tasks

- [x] T001 Generate the plugin settings (file: packages/bun-lint-config/src/generate.ts) [FR-3, FR-6, NFR-1, AC-004, AC-007]
      Validation: `bun run generate` writes a `lint-plugins.toml` that Bun 1.5.0 loads and that has every rule of the 129 except the listed ones, with the options and file scopes of the ESLint config; `lint.toml` and `lint-fmt.toml` do not change; the tests fail when the file is stale, when a rule is in neither place, and when a plugin or a peer it needs is missing from `pluginPackages`.
      Method: `bun run test` in `packages/bun-lint-config` on Bun 1.5.0, and `git diff` of the two existing files
- [x] T002 Compare every plugin rule with ESLint (depends on T001, file: packages/bun-lint-config/test/plugins.test.ts) [FR-4, FR-5, FR-6, NFR-3, AC-005, AC-006]
      Validation: every rule in the settings has a case that ESLint reports, and `bun lint` reports the same rule on the same lines; each difference leads to a listed exclusion or a documented difference; after `bun fmt` and `bun lint --fix`, a second round on the cases and on this repository's source files changes nothing because of a plugin rule; no case is copied from `eslint-plugin-sonarjs`.
      Method: `bun run test` in `packages/bun-lint-config` on Bun 1.5.0, and the two commands on a copy of this repository
      STOP: more than ten of the 127 rules differ from ESLint. The benefit the user chose this approach for is then in doubt.
- [x] T003 Provide the strict settings (file: packages/bun-lint-config/src/generate.ts) [FR-10, AC-012, AC-013]
      Validation: `strict.toml` has the five rules of the `strict` option; pasted after either managed block, it reports `== null` as `eqeqeq`, `init --fast` keeps it, and `bun fmt --check` passes.
      Method: `bun run test` in `packages/bun-lint-config` and `packages/cli`
- [x] T004 Turn the plugin rules on and off in `init` (depends on T001, file: packages/cli/src/commands.ts) [FR-1, FR-2, FR-7, NFR-1, NFR-2, AC-001, AC-002, AC-003, AC-008, AC-009, AC-010, AC-014, AC-015]
      Validation: in an empty TypeScript project, `init --fast --plugins --yes` leads to passing lint and format check commands without an ESLint config, and a second run changes nothing; a later run without the option keeps the choice; declining in the interactive `init` restores the default settings and names the leftover packages; an install that fails or an installed `@pleaseai/bun-lint-config` without the new file stops before `bunfig.toml` changes; the option outside the fast mode changes nothing; all other runs give the same result as before.
      Method: `bun run test` in `packages/cli` on Bun 1.5.0, plus the built CLI with packed workspace packages in empty projects with Bun, pnpm, and Yarn (`nodeLinker: node-modules`)
- [x] T005 Report the plugin rules in `doctor` and `AGENTS.md` (depends on T004, file: packages/cli/src/commands.ts) [FR-8, FR-9, NFR-1, NFR-2, AC-011]
      Validation: `doctor` says whether the plugin rules are on, names each missing package, and counts one that is installed in the workspace root as present; the `AGENTS.md` block names the plugin rules only when they are on and is the same after `update`.
      Method: `bun run test` in `packages/cli`
- [x] T006 Measure and document both opt-ins (depends on T002, T003, T004, T005, file: docs/research/eslint-replacement.md) [FR-11, FR-12]
      Validation: the research document has the new coverage and gaps from `bun run coverage`, and the times of the fast mode with and without the plugin rules, of `bun lint` with the ESLint config, and of ESLint, with versions, machine, and commands; both languages of the docs pages and the READMEs cover setup, turning off, remaining gaps, packages, times, rule prefixes in disable comments, and `strict.toml`; `AGENTS.md` describes the new files.
      Method: `hyperfine` with a warmup, one command at a time; `bun run typecheck`, `bun run lint:docs`, and `bun run build` in `apps/docs`; a browser check of both pages with `Skill("please:test-browser")`

## Key Files

### Create

- `packages/bun-lint-config/lint-plugins.toml`
- `packages/bun-lint-config/strict.toml`
- `packages/bun-lint-config/src/plugin-rules.ts`
- `packages/bun-lint-config/test/plugins.test.ts`

### Modify

- `packages/bun-lint-config/src/generate.ts`
- `packages/bun-lint-config/scripts/generate.ts`
- `packages/bun-lint-config/scripts/coverage.ts`
- `packages/bun-lint-config/package.json`
- `packages/bun-lint-config/README.md`
- `packages/bun-lint-config/README.ko.md`
- `packages/cli/src/index.ts`
- `packages/cli/src/commands.ts`
- `packages/cli/src/fast-mode.ts`
- `packages/cli/src/bunfig.ts`
- `packages/cli/src/appliers.ts`
- `packages/cli/src/i18n.ts`
- `packages/cli/test/fast-mode.test.ts`
- `packages/cli/README.md`
- `packages/cli/README.ko.md`
- `apps/docs/src/content/docs/en/fast-lint-mode.mdx`
- `apps/docs/src/content/docs/ko/fast-lint-mode.mdx`
- `apps/docs/src/content/docs/en/bun-lint-config.mdx`
- `apps/docs/src/content/docs/ko/bun-lint-config.mdx`
- `apps/docs/src/content/docs/en/cli.mdx`
- `apps/docs/src/content/docs/ko/cli.mdx`
- `docs/research/eslint-replacement.md`
- `AGENTS.md`

### Reuse

- `packages/bun-lint-config/src/formatter-rules.ts`: the pattern for a list of excluded rules with reasons
- `packages/eslint-config/src/strict.ts`: the source of `strict.toml`

## Verification

### Automated Tests

- [x] `bun run test`, `bun run lint`, and `bun run build` pass at the root on Bun 1.5.0
- [x] `bun run generate` leaves no diff

### Manual Checks

- [x] The documented steps work in an empty project outside this repository
- [x] The fast mode without the plugin rules takes the same time as before

## Review Focus

- A package manager that does not install peers → the packages that the plugins need are installed by name, or the run stops with a message (T004)
- A plugin package hoisted to the workspace root → `doctor` counts it as installed (T005)
- An installed `@pleaseai/bun-lint-config` from before this change → the run asks for an upgrade and leaves `bunfig.toml` as it is (T004)
- The plugin install fails after the first install → `bunfig.toml` does not name plugins that are missing (T004)

## Progress

- [x] (2026-12-27 KST) T001 Generate the plugin settings
      Evidence: `bun run test` in `packages/bun-lint-config` on Bun 1.5.0 -> 54 pass, 0 fail; `git diff` of `lint.toml` and `lint-fmt.toml` is empty; 124 of the 129 rules are in `lint-plugins.toml`; a clean project with only the listed packages loads it and reports `regexp/prefer-d`; `npm install --package-lock-only --ignore-scripts` of the packed package exits 0 with TypeScript ^5.9 and with ESLint ^9
- [x] (2026-12-27 15:06 KST) T002 Compare every plugin rule with ESLint
      Evidence: `bun run test` in `packages/bun-lint-config` on Bun 1.5.0 -> 183 pass, 0 fail (13.1s); 119 rules report the same lines, columns, messages, and fixes as ESLint on the cases, and `command/command` differs on two listed ones; on 1,961 files from `node_modules` with the 124 rules of T001, 5,008 ESLint findings and one extra under `bun lint`, from a disable comment with the ESLint rule name; `bun fmt` and `bun lint --fix` on a copy of 116 repository files -> round 1 changes 104 and 6 files, round 2 changes 5 and 0, round 3 changes 0 and 0 (`lint-fmt.toml`: 104 and 1, 1 and 0, 0 and 0)
- [x] (2026-12-27 KST) T003 Provide the strict settings
      Evidence: `bun run test` on Bun 1.5.0 -> `packages/bun-lint-config` 59 pass, 0 fail; `packages/cli` 393 pass, 0 fail
- [x] (2026-12-27 KST) T004 Turn the plugin rules on and off in `init`
      Evidence: `bun run test` in `packages/cli` on Bun 1.5.0 -> 406 pass, 0 fail; the built CLI with packed workspace packages served as `@pleaseai` version 99.0.0 by a local registry, in empty projects with Bun 1.5.0, pnpm 10.34.9, Yarn 4.19.0 (`nodeLinker: node-modules`), and npm 11.19.0: `init --fast --plugins --yes` exits 0, the second and third runs change no file (lockfiles included), `lint` and `format:check` pass without an ESLint config, and `/[0-9]/` is reported as `regexp/prefer-d`; an npm project with TypeScript 5.9.3 and ESLint 9 keeps TypeScript, gets ESLint 10, and passes `lint`
- [x] (2026-12-27 KST) T005 Report the plugin rules in `doctor` and `AGENTS.md`
      Evidence: `bun run test` in `packages/cli` on Bun 1.5.0 -> 409 pass, 0 fail; the new tests cover on, off, a missing package, a package in the workspace root, a config package without the list, and the block after `update`
- [x] (2026-12-27 KST) T006 Measure and document both opt-ins
      Evidence: `bun run coverage` -> 119 opt-in plugin rules, 10 without a replacement, 4 in `strict.toml`; GitHub Actions run 52069240143 (3 runners per repository) -> `bun lint` 0.018-0.022 s without and 1.27-1.58 s with the plugin rules on this repository, ESLint 5.91-7.90 s on the same files; `bun run typecheck` 0 errors, `bun run lint:docs` 26 files clean, `bun run build` 27 pages; the documented steps in a new project outside the repository report `regexp/prefer-d`, `eqeqeq` from `strict.toml`, and `jsdoc-js/require-param-name` despite a comment with the ESLint name
- [x] (2026-12-28 KST) Review-stage commits (SHA: `2e88381`, `97c1ed5`, `c4d8453`, `eb8fe10`, `846b0fb`, `06be118`, `f9acfd9`, `b23e3e0`, `22d477f`)

## Decision Log

- 2026-12-27: The user chose loading the plugins over porting rules to ast-grep, `--plugins` plus a question, installing `eslint`, and a separate strict file.
- 2026-12-27: `init --plugins` works without `--fast` in a project that already uses the fast mode, and `init --fast` asks no question about plugins. Chosen while applying the spec review.
- Decision: a `files` entry that is a list is written as the globs matching all of its parts, dropped when no file can match, and throws for globs other than `**/*<suffix>`.
  Rationale: one antislop entry (`**/*.?([cm])ts` with `**/*.svelte?(.{js,ts})`) matches `*.svelte.ts`, so dropping it was not provably safe and throwing would block generation.
  Date/Author: 2026-12-27 / please-implement-executor
- Decision: `ts-declaration-location` is not in the package list.
  Rationale: `eslint-plugin-n` marks it optional, and only `n/no-sync`, which is off, requires it.
  Date/Author: 2026-12-27 / please-implement-executor

- 2026-12-27: The package ranges move from optional `peerDependencies` to a `pluginPackages` field. `npm install` of the packed T001 result failed with `ERESOLVE` in a project with TypeScript 5.9 and in one with ESLint 9, neither of which used the plugin rules.
- Decision: five more rules are left out, which leaves 119 of the 129: `antfu/import-dedupe`, `sonarjs/no-identical-conditions`, and `sonarjs/no-dead-store` as duplicates of built-in rules, `perfectionist/sort-named-imports` because it contradicts `bun fmt`, and `node/process-exit-as-throw` because it reports nothing.
  Rationale: FR-4 excludes duplicates. `unused-imports/no-unused-imports` stays, because only it covers declaration files and removes the import.
  Date/Author: 2026-12-27 / please-implement-executor
- Decision: the stability test runs `bun fmt`, `bun lint --fix`, and `bun fmt`, and then requires that `bun lint --fix` and `bun fmt` change nothing.
  Rationale: a fix can write code that is not formatted, so the second `bun fmt` lays it out. This also happens with built-in rules only. No plugin rule fixes anything in the second round.
  Date/Author: 2026-12-27 / please-implement-executor
- Decision: `doctor`, `update`, and the tool detection are unchanged for the `eslint` package that the plugin rules install.
  Rationale: in the fast mode they skip the ESLint tools and the antislop offer, and `fastModeConflicts` reads config files, not packages.
  Date/Author: 2026-12-27 / please-implement-executor
- Decision: Measure on GitHub Actions with a temporary branch, as in #127 step 3, and not on the development machine
  Rationale: the machine had a load average of about 25 at the time; the runners also make the numbers comparable with the ones already in the research document
  Date/Author: 2026-12-27 / orchestrator
- Decision: `sonarjs/no-dead-store` and `antfu/import-dedupe` run as plugin rules after all, and `e18e/prefer-includes` is on, which makes 122 of the 129 and leaves 7 out. This replaces the 119 above.
  Rationale: the built-in rules are not duplicates: `no-useless-assignment` reports default initializers that ESLint accepts and misses stores in `try` blocks, and `no-redeclare` misses duplicate names in a `declare module` block. `no-useless-assignment` is `off` where `sonarjs/no-dead-store` runs.
  Date/Author: 2026-12-27 / review

## Surprises & Discoveries

- Observation: the rule prefix of `e18e` is `e18e`, not `@e18e`, and `n` is taken by a built-in plugin like `jsdoc`, so `eslint-plugin-n` is loaded as `n-js`. Docs (T006) need these names.
  Evidence: Bun 1.5.0 `Unknown rule "@e18e/prefer-includes"` and `Unknown rule "n/no-deprecated-api" ... load it under another name`
- Observation: npm checks optional peers against the versions a project has, so the package ranges are in `pluginPackages`, which no package manager resolves. T004 installs them by name.
  Evidence: `npm install` failed with `ERESOLVE` with the optional peers, and exits 0 with `pluginPackages` in projects with TypeScript ^5.9 and ESLint ^9
- Observation: `bun fmt` sorts named imports by their original name and `perfectionist/sort-named-imports` by the local one, so the two undo each other on renamed imports.
  Evidence: `packages/cli/src/appliers.ts` changed in every round until the rule was left out
- Observation: in TypeScript files, the `Program` node of `bun lint` starts at the first token, not at the start of the file, so `command/command` does not find the code below a command at the top.
  Evidence: a debug rule printed the range `13,69` under `bun lint` and `0,69` under ESLint for the same file
- Observation: `bun lint` ignores disable comments that name `jsdoc/*`, `node/*`, or `eslint-comments/*` rules as ESLint does. T006 has to document the names `jsdoc-js`, `n-js`, and `@eslint-community/eslint-comments`.
  Evidence: the test `a disable comment needs the name bun lint gives the plugin`
- Observation: `antfu/top-level-function` reports a one-line arrow function only after `bun fmt` has split it, so running `bun lint --fix` before `bun fmt` needs a second round.
  Evidence: `packages/ast-grep-config/test/quality-large-input.test.ts` changed once more in that order
- Observation: a `typescript` that the project already has is kept even outside `>=4.8.4 <6.1.0`, as decided. With TypeScript 6.1 or 7 the plugins that read TypeScript are outside their peer range. T006 should name the range.
  Evidence: `installPluginPackages` never replaces a resolved `typescript`; not run with TypeScript 7
- Observation: `installPackages` runs the package manager without a shell, so on Windows the `.cmd` shims of pnpm, Yarn, and npm do not start. This affects every `init` install, not only the plugin rules.
  Evidence: `spawnSync(cmd, args)` in `packages/cli/src/commands.ts`; not run on Windows
- Observation: a run of `init` without `--yes` outside a terminal stops at the first question with an unsettled top-level await warning, as before this track.
  Evidence: `init --plugins` with piped stdin in the first version of `fast-mode-plugins.test.ts`

## Outcomes & Retrospective

### What Was Shipped

- `please-style init --fast --plugins` runs 122 of the 129 rules that the fast mode dropped, from the original ESLint plugins in `bun lint` and without an ESLint config. The interactive `init` asks about them, later runs keep the choice, and `doctor` names missing packages.
- `strict.toml` has the five rules of the `strict` option for projects that copy it into `bunfig.toml`.
- The docs site, the READMEs, and the research document describe both opt-ins, with times measured on GitHub Actions runners. The settings and times of the default fast mode did not change.

### What Went Well

- Comparing each plugin rule with ESLint on its own cases found rules that load but report nothing, and prefixes that differ from the ESLint config.
- Installing the packed package in real projects showed early that npm rejects optional peers in projects with other versions. No unit test would have found that.

### What Could Improve

- "A built-in rule reports the same" was the reason for leaving out three rules that turned out to be needed: `e18e/prefer-includes`, `sonarjs/no-dead-store`, and `antfu/import-dedupe`. Such a claim needs its own comparison cases, like the rules that are included.
- Which TypeScript counts as the project's own was fixed in two review rounds (`f9acfd9`, `b23e3e0`), and the second fix covered a case that had been set aside as rare in the first. A table of the `package.json` fields and package managers in the plan would have settled it at once.

### Tech Debt Created

- TD-013 to TD-017 in the [tech debt tracker](../../tech-debt-tracker.md)
- Not tracked, because it is the same under ESLint: the autofix of `slop/prefer-jsdoc` rewrites `/// keep-sorted` comments, which `command/command` then no longer finds
