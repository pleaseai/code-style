# Fast lint mode: check JSON, Markdown, and YAML files

> Track: fast-lint-data-files-20261229

## Overview

In the fast lint mode (`please-style init --fast`), nothing lints JSON, YAML, TOML, and Markdown. `@pleaseai/eslint-config` turns on 91 rules for these files (`jsonc` 38, `yaml` 19, `toml` 19, `markdown` 15). `bun fmt` fixes their layout and rejects some syntax errors, but it lets a duplicate key or a broken link pass.

This track puts each of the 91 rules in a group, runs the checks that would otherwise be lost, and records the ones it gives up. Issue #139 asks for the grouping and the decision and leaves the implementation to a separate issue. This track covers both.

Decisions made for this track:

- JSON and Markdown are checked by the rules built into Bun, turned on by a config file that ships in `@pleaseai/bun-lint-config`. Projects install no further package. Bun does not document this way of turning them on.
- The checks are part of the fast mode for every project, not an option.
- YAML gets ast-grep rules for the checks that matter. TOML checks are an accepted loss, because neither tool reads TOML.
- `bun fmt` sorts the keys of `package.json`, in Bun's order.

## Requirements

### Functional Requirements

- [ ] FR-1: group each of the 91 rules as fixed by the formatter, reported by the new checks, or lost, with a reason for each lost rule
- [ ] FR-2: check JSON, JSONC, and JSON5 files in the fast mode for duplicate keys and for syntax that the file type does not allow, with comments allowed in `.json` files as in the ESLint setup
- [ ] FR-3: check Markdown files in the fast mode with the same 15 rules as the ESLint setup
- [ ] FR-4: check YAML files in the fast mode for duplicate keys, empty keys, and empty sequence entries, including files in directories whose name starts with a dot, such as `.github/workflows`
- [ ] FR-5: skip the files that the fast mode already ignores for code, including the ones that git ignores
- [ ] FR-6: set up the checks with `init --fast`, in projects that are new to the mode and in projects that run it again, without installing further packages
- [ ] FR-7: sort the keys of `package.json` when the fast mode formats files with the shared settings
- [ ] FR-8: report in `doctor` when a fast mode project does not run the checks
- [ ] FR-9: keep the checks for JSON, Markdown, and YAML out of projects that use the ESLint setup
- [ ] FR-10: document the checks, how to turn a rule off, and the accepted losses in the English and Korean guides, and close the matching row of the replacement tracking document

### Non-functional Requirements

- [ ] NFR-1: detect in the test suite when a Bun version stops running the checks or changes their result
- [ ] NFR-2: keep the grouping in step with the ESLint config, so that a rule added there without a group fails a test
- [ ] NFR-3: measure the time of the new checks and record it with the other speed results

## Acceptance Criteria

- [ ] AC-001 (FR-1): When the ESLint config turns on a data file rule that has no group, the test suite shall fail and name the rule.
- [ ] AC-002 (FR-2): When a `.json` file has the same key twice in one object, the lint script shall report the second key and exit with a failure.
- [ ] AC-003 (FR-2): When `tsconfig.json` contains comments and no other problem, the lint script shall pass.
- [ ] AC-004 (FR-2): When a `.json` file contains a hexadecimal number, a template literal, or `undefined`, the lint script shall report a syntax error.
- [ ] AC-005 (FR-3): When a Markdown file links to a heading that the file does not have, the lint script shall report the link.
- [ ] AC-006 (FR-3): When a Markdown file has an `eslint-disable-next-line` comment for one of the rules, the lint script shall not report that rule on the next line.
- [ ] AC-007 (FR-4): When a YAML mapping has the same key twice, the lint script shall report the repeated key.
- [ ] AC-008 (FR-4): When two different YAML mappings in one file each have a key of the same name, the lint script shall report neither.
- [ ] AC-009 (FR-5): If a JSON, Markdown, or YAML file with a problem is ignored by git or lies in a directory such as `dist`, then the lint script shall not report it. For JSON and Markdown files that git ignores, this needs a working `git` command.
- [ ] AC-010 (FR-5): If a project has no JSON, Markdown, or YAML file besides ignored ones, then the lint script shall not fail for that reason.
- [ ] AC-011 (FR-6): When `init --fast` runs in a workspace package whose dependencies are installed at the workspace root, the lint script it writes shall find the shipped settings.
- [ ] AC-012 (FR-6): When `init --fast` runs in a project that also has Vue, Svelte, or Astro files, the lint script shall check those files and the data files.
- [ ] AC-013 (FR-6): If the installed `@pleaseai/bun-lint-config` or `@pleaseai/ast-grep-config` is too old to contain the new checks, then `init --fast` shall stop and name the package to update.
- [ ] AC-014 (FR-6): When `init --fast` runs in a project with its own `sgconfig.yml`, the YAML check shall work without a change to that file.
- [ ] AC-015 (FR-7): When a `package.json` has `version` before `name`, the format script shall put `name` first.
- [ ] AC-016 (FR-8): When the lint script of a fast mode project lacks the data file check, `doctor` shall report it with the command to use.
- [ ] AC-017 (FR-9): When `init` runs without the fast mode, the ast-grep settings it writes shall not include the YAML rules.
- [ ] AC-018 (FR-10): The replacement tracking document shall no longer list the data file rules as an open gap.
- [ ] AC-019 (FR-8): When the lint script of a fast mode project lacks the YAML check, `doctor` shall report it with the command to use.
- [ ] AC-020 (FR-3, FR-4): When one of the checks reports a problem in a Markdown or YAML file, the lint script shall exit with a failure.

## Out of Scope

- Checks for TOML files beyond what `bun fmt` rejects.
- Code blocks inside Markdown files, and MDX files.
- `sort-keys` for `tsconfig.json` and `sort-array-values` for `files` in `package.json`; no tool of the mode sorts them.
- `i18n` and other custom blocks of Vue files.
- Changes to `@pleaseai/eslint-config`.
- Reporting `jsonc/*` disable comments in `doctor`. Bun names the JSON rules `json/*`.

## Assumptions

- The implementation is part of this track, although #139 planned a separate issue, because the track was requested as support for these files.
- Only rules that the ESLint setup turns on are added. Bun has more JSON and Markdown rules, such as `markdown/no-missing-label-refs`; they stay off.
- `.json5` files lose the `jsonc/*` rules that forbid valid JSON5 syntax, such as hexadecimal numbers. This is an accepted loss.
- If a later Bun version rejects the shipped config file, the lint script stops with an error and does not pass silently. Bun 1.5.0 does this when it does not recognize the plugin.
- Measured on 2026-12-29 with Bun 1.5.0 on macOS x64: on a copy of this repository, the check of 129 JSON and Markdown files took 82–98 ms, and that of 84 YAML files 132–168 ms.
