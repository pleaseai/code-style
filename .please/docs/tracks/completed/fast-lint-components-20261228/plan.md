# Plan: Lint the scripts of Vue, Svelte, and Astro files in the fast lint mode

> Track: fast-lint-components-20261228
> Spec: [spec.md](./spec.md)

## Overview

- **Source**: /please:plan
- **Track**: fast-lint-components-20261228
- **Issue**: #142
- **Created**: 2026-12-28
- **Approach**: Add one generated override per component type to the managed lint settings, and let `init` add a second `bun lint` command in projects that have component files
- **Plan Depth**: standard
- **Planned At**: 532c145

## Purpose

After `please-style init --fast`, `bun run lint` also reports problems in the scripts of `.vue`, `.svelte`, and `.astro` files. Projects without such files notice nothing.

## Context

### Problem

The fast mode skips component files without a message. Facts checked on Bun 1.5.0 that the implementation depends on:

- `bun lint --flavor=oxlint` with a file pattern checks component scripts and applies `bunfig.toml`, including `[[lint.overrides]]`. It skips ignored directories and files that git ignores.
- The present settings are wrong for `.vue` files in both directions. Of the rules in `lint-fmt.toml` that ESLint turns on there, 26 are not on, because they sit in overrides for JS and TS files. About 20 rules that the ESLint config turns off for TypeScript code are on. For `.astro` files, no rule is missing.
- ESLint resolves the same rules for a `.vue` file in `src/`, `scripts/`, and `test/`, so one override per component type is enough.
- `env` in an override is a config error. `globals` works, and so does turning `no-undef` off.
- `eslint-plugin-vue` and `eslint-plugin-astro` are installed in this repository. `eslint-plugin-svelte` is not.

### Non-Goals

- Everything under Out of Scope in the spec.

Considered and not built:

- A message when a project adds its first component file. `init` and `doctor` find it. Reconsider if users report files that went unchecked.
- A setting that turns component checks off. A project can edit the script, and `init` asks before it replaces it. Reconsider if a project needs this with `--yes`.

### STOP Conditions

- The override for a component type changes a result for a JS or TS file.

## Architecture Decision

For each component type, the generator asks ESLint for the final rules of a sample file and writes the difference from the base rules as one override, after the existing ones. Teaching the generator's file patterns the new extensions was rejected: it would change the overrides that JS and TS files use, and the result would depend on how several of them combine. With one override per type, the JS and TS part of the files stays the same byte for byte. `lint.toml` does not change, because only the fast mode runs the second command.

A list in the source names each rule that is left out for a component type, with the reason, as `FORMATTER_RULES` does for layout rules. It starts with `unused-imports/no-unused-imports` for all types, `no-labels` for Svelte, and `no-undef` for Astro, because ESLint already turns the last one off for the other two. A rule that ESLint turns on for a type and that is neither on nor listed fails the tests.

The commands for a project with component files are:

- `lint`: `bun lint --no-script --no-error-on-unmatched-pattern && bun lint --no-script --flavor=oxlint --allow=correctness --import-plugin --node-plugin --no-error-on-unmatched-pattern "**/*.{vue,svelte,astro}" && ast-grep scan`
- `lint:fix`: the two `bun lint` commands with `--fix`, joined with `&&`

The double quotes are needed because `cmd.exe` does not remove single ones. `init` and `doctor` get the expected commands from one function that looks at the project's current files, so they cannot disagree. It uses the same ignored directories and git check as the search for nested configs. The `AGENTS.md` text depends on the project's `lint` script and not on its files, so `update` never claims a check that does not run.

Rejected in the debate before the spec: a separate Oxlint config, which would hold a second copy of the rules, and the second command in every project, which costs about a second with the plugin rules.

## Tasks

- [x] T001 Generate the settings for component scripts (file: packages/bun-lint-config/src/generate.ts) [FR-3, FR-4, FR-6, NFR-1, AC-007, AC-008, AC-009]
      Validation: `lint-fmt.toml` and `lint-plugins.toml` have one override each for `.vue`, `.svelte`, and `.astro` that Bun 1.5.0 loads; `defineProps`, `$state`, `Astro`, an auto-imported `ref`, and a `$:` statement are not reported; the rest of both files, `lint.toml`, and `strict.toml` do not change; the tests fail when a rule of a component type is neither on nor listed.
      Method: `bun run test` in `packages/bun-lint-config` on Bun 1.5.0, and `git diff` of the four generated files
- [x] T002 Compare the component rules with ESLint (depends on T001, file: packages/bun-lint-config/test/component-parity.test.ts) [FR-4, FR-5, FR-6, NFR-3, NFR-4, AC-006, AC-010]
      Validation: every rule that is on for a component type has a case that ESLint reports, and `bun lint` reports the same or the difference is listed; `--fix` keeps an import that only the template uses; a rule applies in plain and `lang="ts"` scripts, a file without a script causes no error, and both scripts of a file are checked; a test fails when `bun lint` stops checking one of the three types; the full results on one real project per type agree with ESLint apart from the listed differences.
      Method: `bun run test` in `packages/bun-lint-config` on Bun 1.5.0, and both linters on copies of VueUse and of one open-source Svelte and one Astro project
      STOP: more than ten rules differ from ESLint for one component type. The promise to follow the ESLint config is then in doubt.
- [x] T003 Write the matching lint commands in `init` (depends on T001, file: packages/cli/src/fast-mode.ts) [FR-1, FR-2, FR-7, NFR-1, NFR-2, AC-001, AC-002, AC-003, AC-004, AC-005, AC-011, AC-012, AC-013]
      Validation: with a component file, `lint` reports `debugger` in its script, also without any JS or TS file, and `lint:fix` adds missing braces and changes nothing else in the file; without one, or with one only in an ignored place, the scripts are the same as before; a later run follows an added or removed component file, asks before it replaces a changed script, and changes nothing the second time; an installed `@pleaseai/bun-lint-config` without the component settings stops the run before the scripts change.
      Method: `bun run test` in `packages/cli` on Bun 1.5.0, plus the built CLI with packed workspace packages in an empty project
- [x] T004 Report component checks in `doctor` and `AGENTS.md` (depends on T003, file: packages/cli/src/commands.ts) [FR-8, FR-9, NFR-2, AC-014, AC-015, AC-016]
      Validation: `doctor` reports matching commands as OK, and names `init` when component files are not checked or when the commands still check them and none is left; the `AGENTS.md` block says that scripts but not templates are checked only when the `lint` script checks them, and stays the same after `update`.
      Method: `bun run test` in `packages/cli`
- [x] T005 Document component scripts (depends on T002, T004, file: apps/docs/src/content/docs/en/fast-lint-mode.mdx) [FR-10, FR-11]
      Validation: both languages of the docs page and the package README say what is checked, what is not, how to change a rule for component files, and that a problem in a JS or TS file stops the command first; the research document has the method, the coverage, and the gaps, and no longer says that `no-undef` cannot be turned off.
      Method: `bun run typecheck`, `bun run lint:docs`, and `bun run build` in `apps/docs`; a browser check of both pages with `Skill("please:test-browser")`

## Dependencies

```mermaid
graph LR
    T001 --> T002
    T001 --> T003
    T003 --> T004
    T002 --> T005
    T004 --> T005
```

## Key Files

### Create

- `packages/bun-lint-config/src/component-rules.ts`
- `packages/bun-lint-config/test/component-parity.test.ts`

### Modify

- `packages/bun-lint-config/src/generate.ts`
- `packages/bun-lint-config/src/sources.ts`
- `packages/bun-lint-config/scripts/generate.ts`
- `packages/bun-lint-config/lint-fmt.toml`
- `packages/bun-lint-config/lint-plugins.toml`
- `packages/bun-lint-config/package.json`
- `packages/bun-lint-config/README.md`
- `packages/bun-lint-config/README.ko.md`
- `packages/cli/src/fast-mode.ts`
- `packages/cli/src/commands.ts`
- `packages/cli/src/appliers.ts`
- `packages/cli/src/i18n.ts`
- `packages/cli/test/fast-mode.test.ts`
- `apps/docs/src/content/docs/en/fast-lint-mode.mdx`
- `apps/docs/src/content/docs/ko/fast-lint-mode.mdx`
- `docs/research/eslint-replacement.md`
- `AGENTS.md`

### Reuse

- `packages/bun-lint-config/src/formatter-rules.ts`: the pattern for a list of excluded rules with reasons
- `packages/bun-lint-config/test/plugin-parity.test.ts`: the comparison of `bun lint` with ESLint

## Verification

### Automated Tests

- [x] `bun run test`, `bun run lint`, and `bun run build` pass at the root on Bun 1.5.0
- [x] `bun run generate` leaves no diff

### Manual Testing

- [x] The documented steps work in a new Vue project outside this repository
- [x] The JS and TS results on VueUse are the same as before

## Review Focus

- A component file that git ignores → it does not count as one (T003)
- An installed `@pleaseai/bun-lint-config` from before this change → the run stops, because its plugin rules would delete imports that only a template uses (T003)
- A `<script lang="ts">` block and a plain one in the same type of file → each rule that has a TypeScript version applies to both (T002)
- A component file without a script, or with two → no error, and both scripts are checked (T002)

## Progress

- [x] (2026-12-28 KST) T001 Generate the settings for component scripts
      Evidence: `bun run test` in `packages/bun-lint-config` on Bun 1.5.0 -> 200 pass, 0 fail; `git diff --numstat` -> 53 added lines in `lint-fmt.toml`, 58 in `lint-plugins.toml`, none removed; `lint.toml` and `strict.toml` have no diff
- [x] (2026-12-28 KST) T002 Compare the component rules with ESLint
      Evidence: `bun run test` in `packages/bun-lint-config` on Bun 1.5.0 -> all files pass, 22 tests in `component-parity.test.ts`; both linters on the component files of VueUse (195), shadcn-svelte `bca34ee` (2,191), Starlight `a919937` (95), and AstroWind `14e1a69` (91) -> the script problems differ only by the listed rules and by one Astro script whose `type` is an expression, which `bun lint` skips; the problems that only `bun lint` reports come from `antfu/top-level-function` and `import/newline-after-import`, both listed
- [x] (2026-12-28 KST) T003 Write the matching lint commands in `init`
      Evidence: `bun test` in `packages/cli` on Bun 1.5.0 -> `fast-mode-components.test.ts` 8 pass, `fast-mode.test.ts` 53 pass, plugin and message tests 40 pass, 0 fail; the packed CLI in two empty Vue projects, one with `--plugins` and neither with a JS or TS file -> `lint` reports `debugger` and `curly` and ignores `dist/Built.vue`, `lint:fix` adds the braces, a second `init` changes nothing
- [x] (2026-12-28 KST) T004 Report component checks in `doctor` and `AGENTS.md`
      Evidence: all test files of `packages/cli` on Bun 1.5.0 -> 426 pass, 0 fail (9 in `fast-mode-components.test.ts`); eslint and tsc report nothing
- [x] (2026-12-28 KST) T005 Document component scripts
      Evidence: in `apps/docs`, `bun run typecheck` -> 0 errors, `bun run lint:docs` -> 26 files without problems, `bun run build` -> 27 pages; browser check of `/en/fast-lint-mode` and `/ko/fast-lint-mode` -> the new section, tables, and anchors are there, no console errors
- [x] (2026-12-29 KST) Review-stage commits (SHA: `df4f302`, `b82fb98`, `cd58f56`, `b0f2a1b`, `ea73c4e`, `53ac08f`, `9792816`, `b04a6dd`, `5214d78`, `d08dad1`, `2a379ff`, `f06a06f`, `17d8f92`)

## Decision Log

- 2026-12-28: The user chose the second command only in projects with component files, joined with `&&`, and a `doctor` report in both directions.
- 2026-12-28: One override per component type, taken from the rules ESLint resolves for a sample file, replaces widening the file patterns of the existing overrides.
- 2026-12-28: T002 reached its STOP condition: 18, 21, and 16 rules differ from ESLint for Vue, Svelte, and Astro, most of them on rare code. The user chose to list the differences with their reasons and to go on.
- 2026-12-28: The second command also gets `--allow=correctness --import-plugin --node-plugin`, as the user decided. Without them no `import/*` rule runs, and Oxlint rules that the ESLint config does not have are on.

## Surprises & Discoveries

- Observation: `bun lint` reads every component script as TypeScript, also without `lang="ts"`. Of a core rule and its `@typescript-eslint` version, only the entry of the latter counts, so the generator merges the two.
  Evidence: with the core rule on and the other off, nothing is reported in a plain script; the other way around, the problem is reported in all of them
- Observation: ESLint already turns `no-undef` off for Vue and Svelte, so only Astro lists it as left out.
  Evidence: `packages/bun-lint-config/test/components.test.ts` failed on the two entries that were not needed
- Observation: rules that `bun lint` turns on by itself and the ESLint config does not set also run in component scripts, as in JS and TS files. Bun leaves out the ones that do not fit, such as `no-unassigned-vars` in Vue and Svelte.
  This no longer matters for the lint command, whose `--allow=correctness` turns these defaults off.
  Evidence: six components with template-only assignments, `bind:this`, and `$:` -> no problem; the same code in a `.ts` file is reported
- Observation: with the `import` rules on, `import/no-mutable-exports` reports `export let`, the prop syntax of Svelte 4. It is left out for Svelte.
  Evidence: `packages/bun-lint-config/test/components.test.ts` failed on `Reactive.svelte`
- Observation: `bun fmt` formats Vue and Svelte files, templates included, with the settings of the fast mode. It skips Astro files.
  Evidence: `bun fmt --no-script` in the packed Vue project changed `App.vue` and `A.svelte`, not `A.astro`
- Observation: the default output format of `bun lint` depends on the environment. The tests that read it passed in an agent session and found no problems under turbo, so they now use `--format=json`.
  Evidence: `component-parity.test.ts` with only `HOME` and `PATH` set -> 4 tests failed before, 22 pass after

## Outcomes & Retrospective

### What Was Shipped

- In projects with Vue, Svelte, or Astro files, `please-style init --fast` sets up lint commands that also check the scripts of these files. A later `init` follows added and removed files, and `doctor` reports commands that do not match.
- `lint-fmt.toml` and `lint-plugins.toml` have one generated override per component type. `src/component-rules.ts` names each rule that is left out (11, 13, and 9 for Vue, Svelte, and Astro) or that differs from ESLint (45, 49, and 20), with the reason.
- The docs page in both languages, the READMEs, and the research document say what is checked and what is not. The results for JS and TS files, and the commands of projects without component files, did not change.

### What Went Well

- One override per component type left the existing part of the settings unchanged, so the JS and TS results stayed the same without extra work.
- Running both linters on real projects and on one case per rule found rules that are on but report nothing, which the settings alone do not show.
- The STOP condition of T002 brought the question about the many differences to the user before the CLI work started.

### What Could Improve

- The parity tests compared what the rules report, not what `--fix` writes. The review found rules whose fix changes the code in component files, over several rounds. A track that turns on autofixes needs a comparison of the fixed code from the start.
- The finding about `prefer-object-has-own` was rejected more than once because ESLint makes the same fix for one form of the call. It does not for the other form. Each form that a finding names needs its own check.
- The case of ignored names was first matched for every git check, which broke the config search for `bun fmt` (`f06a06f`, corrected in `17d8f92`). `bun lint` and `bun fmt` ignore files by different rules, so a change to a shared helper has to be tested with both.

### Tech Debt Created

- TD-018 to TD-020 in the [tech debt tracker](../../tech-debt-tracker.md)
