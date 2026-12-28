# Lint the scripts of Vue, Svelte, and Astro files in the fast lint mode

> Track: fast-lint-components-20261228

## Overview

The fast lint mode (`please-style init --fast`) skips Vue, Svelte, and Astro files without saying so, so projects that use them have to keep ESLint for all of their component code ([#142](https://github.com/pleaseai/code-style/issues/142)). `bun lint` can check the scripts in these files when it is started with an extra option, and it then applies the project's own lint settings.

This track makes the lint commands of the fast mode check those scripts in projects that have such files. The rules follow what `@pleaseai/eslint-config` checks in the same files, except for rules that report correct code because `bun lint` does not see the template. Projects without such files keep their commands, and results for JavaScript and TypeScript files do not change.

"Component files" below means `.vue`, `.svelte`, and `.astro` files. "Component scripts" means their `<script>` blocks and the Astro frontmatter.

## Requirements

### Functional Requirements

- [x] FR-1: make the `lint` command that `init --fast` sets up check component scripts, and the `lint:fix` command fix them, in projects that have component files, without adding a config file.
- [x] FR-2: count a component file only when the lint commands would check it, so files in ignored directories do not count. Accepted exceptions, such as linked directories and `.eslintignore`, are in TD-020 of the tech debt tracker.
- [x] FR-3: apply to the scripts of each component type the rules that `@pleaseai/eslint-config` turns on for that type, with the same options, wherever `bun lint` gives the same result as ESLint or differs only in ways recorded under FR-6, both with and without the plugin rules.
- [x] FR-4: turn off, for component scripts only, the rules that report correct code or whose fix breaks it because the template or the framework's syntax is not visible to them.
- [x] FR-5: compare each rule that is on for component scripts under `bun lint` with the same rule under ESLint, on at least one case per rule and component type that ESLint reports, and compare the full results on one real project each for Vue, Svelte, and Astro.
- [x] FR-6: record each rule that ESLint checks in component scripts and the fast mode does not, with the reason, and each known difference of a rule that is on.
- [x] FR-7: match the lint commands to the project's current files when `init` runs again in the fast mode, asking before it replaces a script with different content, as it does today.
- [x] FR-8: report in `doctor` when a project has component files and its lint commands do not check them, or has none and its lint commands still check them, and name the command that fixes it.
- [x] FR-9: say in the managed `AGENTS.md` block that the lint commands check component scripts but not templates, in projects whose commands check them.
- [x] FR-10: document component scripts on the docs site in English and Korean and in the package README: what is checked, what is not, how to change a rule for component files, and that problems in JavaScript or TypeScript files stop the command before it reaches component files.
- [x] FR-11: update `docs/research/eslint-replacement.md` with the method, the coverage, and the remaining gaps, and correct its statement that `no-undef` cannot be turned off for component files.

### Non-functional Requirements

- [x] NFR-1: Leave the commands of projects without component files, and the lint results of JavaScript and TypeScript files in every project, unchanged.
- [x] NFR-2: Provide every new CLI message in English and Korean.
- [x] NFR-3: Copy no source code or tests from `eslint-plugin-sonarjs` into this repository, because its license does not allow that in these MIT packages.
- [x] NFR-4: Fail a test of this repository when a Bun version no longer checks component scripts with this method, because the option is not documented for this use.

## Acceptance Criteria

- [x] AC-001 (FR-1): When a Vue, Svelte, or Astro file has a `debugger` statement in its script and the project's JavaScript and TypeScript files have no problem, the `lint` command that `init --fast --yes` set up shall report it and fail.
- [x] AC-002 (FR-1): When a project has component files and no JavaScript or TypeScript file, the `lint` command shall still check the component scripts.
- [x] AC-003 (FR-1): When a component script has an `if` without braces and the project's JavaScript and TypeScript files have no problem that `lint:fix` cannot fix, the `lint:fix` command shall add the braces and leave the rest of the file unchanged.
- [x] AC-004 (FR-1, FR-7): When `init --fast --yes` runs in a project without component files, the system shall write the same scripts as before this change.
- [x] AC-005 (FR-2): If the only component files are in an ignored directory such as `node_modules` or `dist`, then `init --fast` shall treat the project as one without component files.
- [x] AC-006 (FR-4): When a component script imports a component that only the template uses, `lint:fix` with the plugin rules on shall keep the import.
- [x] AC-007 (FR-4): When a component script uses a compiler macro or an auto-imported name, such as `defineProps`, `$state`, `Astro`, or `ref` without an import, the `lint` command shall not report it as undefined.
- [x] AC-008 (FR-4): When a Svelte script has a `$:` statement, the `lint` command shall not report the label.
- [x] AC-009 (FR-3, FR-6): If `@pleaseai/eslint-config` turns on a rule for a component type that is neither on for component scripts nor in the list of left-out rules, then the package's tests shall fail.
- [x] AC-010 (FR-5): If a rule reports a problem on the comparison cases under only one of `bun lint` and ESLint, then the settings shall leave that rule out for that component type or list the difference.
- [x] AC-011 (FR-7): When the first component file is added to a project in the fast mode and `init --yes` runs, the system shall change the lint commands to check component scripts.
- [x] AC-012 (FR-7): When the last component file is removed from such a project and `init --yes` runs, the system shall restore the commands of a project without component files.
- [x] AC-013 (FR-7): When `init --fast --yes` runs twice in a row in a project with component files, the second run shall change no file.
- [x] AC-014 (FR-8): When a project in the fast mode has component files and its `lint` command does not check them, `doctor` shall say so and name `init`.
- [x] AC-015 (FR-8): When the lint commands of a project with component files are the ones `init` writes, `doctor` shall report them as OK.
- [x] AC-016 (FR-8): When a project in the fast mode has no component files and its lint commands still check component scripts, `doctor` shall say so and name `init`.

## Out of Scope

- Linting templates, markup, and styles, and the rules of the `vue`, `svelte`, and `astro` ESLint plugins. Projects that need them keep ESLint for their components.
- Rules that need type information, and unused variables in component scripts. `bun lint` reports neither there.
- Checking component files when JavaScript or TypeScript files still have problems. The commands are joined with `&&`, as `bun lint` and `ast-grep scan` are today.
- A new CLI command that runs the linters and collects their results.
- Changing scripts or lint settings in `update`, which refreshes only the `AGENTS.md` block and its guides today.
- Formatting component files, and checking them with ast-grep.
- The strict rules (`strict.toml`) for component files.
- Using the fast mode in this repository.

## Assumptions

- The maintainer decided on 2026-12-28, after a two-model debate: no new config file, rules that follow the ESLint config, the second command only in projects with component files, and `&&` between the commands. This replaces the separate config file that #142 proposed.
- Issue #142 also asks `update` to keep the setup current. Without a config file there is nothing for it to refresh, so `init` changes the commands and `doctor` reports outdated ones.
- Measured with Bun 1.5.0: `bun lint --flavor=oxlint` checks all three file types without an Oxlint config, and applies `bunfig.toml` rules and overrides. On VueUse (216 `.vue` files) it found 64 of the 65 problems that the config file from #142 finds; the missing one is `no-undef`, which is turned off. Neither changed the JS/TS results.
- With nothing to check, the second command takes about 0.03 seconds, and about 1 second with the plugin rules. That is why projects without component files do not get it.
- With only component files, plain `bun lint` exits with 2, so the first command needs `--no-error-on-unmatched-pattern` for the second one to run. The second command needs the same option: without a matching file it exits with 1, so `lint` would fail after the last component file is removed, until `init` runs again.
- Three rules are known to report correct code: `no-undef` (macros, auto-imports), `unused-imports/no-unused-imports` (its fix deletes imports that only the template uses), and `no-labels` in Svelte. The FR-5 comparison decides on others.
- The rules for component scripts are part of the managed block in every project, where they have no effect without component files.
- If a later Bun checks component files without the extra option, both commands report the same problems, until this method is removed.
