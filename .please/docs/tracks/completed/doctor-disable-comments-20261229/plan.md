# Plan: Report eslint-disable comments that do not work in the fast lint mode

> Track: doctor-disable-comments-20261229
> Spec: [spec.md](./spec.md)

## Overview

- **Source**: /please:plan
- **Track**: doctor-disable-comments-20261229
- **Issue**: #140
- **Created**: 2026-12-29
- **Approach**: Publish a generated map of old and new rule names in `@pleaseai/bun-lint-config`, and let `doctor` find the disable comments with ast-grep and look their names up in it
- **Plan Depth**: standard
- **Planned At**: d8e4c9d

## Purpose

After moving to the fast lint mode, a user runs `please-style doctor` and sees which `eslint-disable` comments no longer work, where they are, and which name to write instead.

## Context

### Problem

`bun lint` ignores a rule name it does not know without a message. Facts checked on Bun 1.5.0 and ast-grep 0.45.3 that the implementation depends on:

- `bun lint` warns about an unused disable comment only when it knows the name and the rule is on. With every new name turned on, one run over clean code therefore tells which names work. For 218 old names it accepted none, and it accepted all 216 new ones, in under a second.
- It reads a disable comment only when the directive is the first word of a `//` or `/*` comment. Names are separated by commas and may be in quotes. The reason starts at `--`, with two or more dashes. `eslint-disable-line` in a block comment over several lines does nothing.
- ast-grep finds comments, and not strings or JSX text, in JS, TS, and JSX files. With `languageGlobs` that read `.vue`, `.svelte`, and `.astro` as HTML, it also finds them in `<script>` blocks, with the line in the file, for `lang="ts"` and `lang="tsx"` too. It does not read Astro frontmatter.
- The second command, for component files, compares only the last part of a built-in rule's name: `ts/no-explicit-any` works there, while `test/no-only-tests` and `jsdoc/check-types` do not. Its output has another format, `file:line: error plugin(rule)`, and its warnings about unused comments do not name the rule.
- By default ast-grep skips hidden directories and applies the global git ignore file, and `bun lint` does neither.

### Non-Goals

- Everything under Out of Scope in the spec.

Considered and not built:

- A version number in the data file. Data without the expected shape counts as unreadable. Reconsider when the shape has to change.
- A limit on the number of listed comments. The list is what the user works through. Reconsider if users report that it hides other results.
- `.eslintignore`, and `.gitignore` outside a git repository. `doctor` can list a comment in a file that Bun ignores there, which does no harm.

## Architecture Decision

`bun run generate` writes `rule-names.json` next to the TOML files, with maps from old to new name: `base` for every fast mode project, and `plugins` for the names that only the plugin rules bring. It has this pair twice, for JavaScript and TypeScript files and for component files, because the two lint commands accept different names. The maps for component files leave out each `base` name whose last part stays the same. Exact names are published, not prefixes, so the CLI needs no rule knowledge. The `base` map has every rule that Bun has under `@typescript-eslint/` as `ts/`, every one under `vitest/` as `test/`, and `RULE_MAP`. A name that Bun accepts, and a new name in `FORMATTER_RULES`, stay out; of the `style/jsx-*` rules that leaves only `style/jsx-curly-brace-presence`. A third map, `aliases`, has the other names that Bun reads for the new ones, because a comment with one of them works. The `plugins` map comes from `toPluginRule`, without the rules in `LEFT_OUT_PLUGIN_RULES` and the names already in `base`.

`doctor` first finds the nearest installed `@pleaseai/bun-lint-config` and reads the file only from that copy. `readBunLintFile` cannot do this: it goes on to a parent directory when a file is missing, and could return the names of another version. A map bundled into the CLI was rejected, because it would work without an update but could name rules that the installed settings do not know.

The comments come from `ast-grep run --kind comment`, once for each of `ts`, `tsx`, and `js`, with its own project config `components.sgconfig.yml` in `packages/ast-grep-config/extract/`, next to the rules of `please-style check`, so a project's `sgconfig.yml` cannot change the result. A separate config file is needed because `languageGlobs` must not affect `check`. The run gets the `ignorePatterns` of the managed block in `bunfig.toml` as exclusions, so it follows the settings in the project, and options that make it read hidden directories and skip the global git ignore file. `runExtraction` accepts only its own languages and options today; the part that starts ast-grep and reads its output is shared, not copied. Finding comments with regular expressions was rejected, because it cannot tell them from strings, and a parser in the CLI would be a new dependency.

ast-grep reports the line where a comment starts, so the line of each name is counted inside the comment text.

## Tasks

- [x] T001 Publish the old and new rule names (file: packages/bun-lint-config/src/rule-names.ts) [FR-3, FR-4, FR-6, NFR-3, AC-007, AC-009]
      Validation: the package exports `rule-names.json` with `base` and `plugins` for both kinds of files; for JS and TS files, `ts/no-explicit-any` and `style/jsx-curly-brace-presence` are in `base`, and `node/no-path-concat`, `style/jsx-indent-props`, and `style/semi` are in neither; the tests fail when the file is out of date, when `bun lint` accepts an old name, or when it ignores a new one, with and without the plugins and in both kinds of files.
      Method: `bun run test` in `packages/bun-lint-config` on Bun 1.5.0, and `bun run generate` without a diff
      STOP: `bun lint` accepts an old name in one mode and ignores it in the other, or treats Vue, Svelte, and Astro files differently. The maps are then not enough.
- [x] T002 List the old names in `doctor` (depends on T001, file: packages/cli/src/disable-comments.ts) [FR-1, FR-2, FR-3, FR-4, NFR-1, NFR-2, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-008, AC-010, AC-011, AC-018]
      Validation: `doctor` prints the exact line of AC-001; for each comment form in the spec, it reports an old name exactly when `bun lint` reads the comment and ignores that name; plugin names appear only with the plugin rules; a project without old names gets an OK line; a file with CRLF line endings gives the right lines and names; no file changes, and the output outside the fast mode stays the same.
      Method: `bun run test` in `packages/cli` on Bun 1.5.0, with a test that compares the comment forms with `bun lint`
- [x] T003 Check the same files as the lint commands (depends on T002, file: packages/ast-grep-config/extract/components.sgconfig.yml) [FR-5, AC-012, AC-013, AC-014, AC-020]
      Validation: comments in Vue, Svelte, and Astro scripts are listed with their line in the file when `bun lint` ignores the name there, `ts/no-explicit-any` is not listed there, and neither are comments in templates; a file in `.storybook` or in a path with spaces is checked; files in `node_modules` and `dist`, other files that `ignorePatterns` or git exclude are not, also without a git repository for the patterns; a file that only the user's global git ignore file excludes is checked; `please-style check` gives the same results as before.
      Method: `bun run test` in `packages/cli` and `packages/ast-grep-config`
- [x] T004 Say when the comments were not checked (depends on T002, file: packages/cli/src/commands.ts) [FR-6, FR-7, NFR-2, AC-015, AC-016, AC-017, AC-019]
      Validation: without the names in the nearest installed package, with unreadable data, without ast-grep, and when ast-grep fails, `doctor` prints one message with the reason and what to do, never an OK line for this check, and then finishes with the same exit code as before; a copy of the package in a parent directory is not used in place of the nearest one.
      Method: `bun run test` in `packages/cli`, plus the built CLI with packed workspace packages in an empty project, once with the published `@pleaseai/bun-lint-config@2.3.0`
- [x] T005 Document the check (depends on T003, T004, file: apps/docs/src/content/docs/en/fast-lint-mode.mdx) [FR-8, FR-9]
      Validation: the guide in both languages and the package README have the old and new names including `ts/*` and `test/*`, `eslint-enable`, `ast-grep-ignore` for `quality/*`, that most old names work in component files, and the limits (inline config, `oxlint-disable`, Astro frontmatter); the step about disable comments in "Move from ESLint" points to `doctor`; the row in the research document says that `doctor` reports the comments, and `AGENTS.md` names the generated file.
      Method: `bun run typecheck`, `bun run lint:docs`, and `bun run build` in `apps/docs`; a browser check of both pages with `Skill("please:test-browser")`

## Dependencies

```mermaid
graph LR
    T001 --> T002
    T002 --> T003
    T002 --> T004
    T003 --> T005
    T004 --> T005
```

## Key Files

### Create

- `packages/bun-lint-config/src/rule-names.ts`
- `packages/bun-lint-config/rule-names.json`
- `packages/bun-lint-config/test/rule-names.test.ts`
- `packages/ast-grep-config/extract/components.sgconfig.yml`
- `packages/cli/src/disable-comments.ts`
- `packages/cli/test/disable-comments.test.ts`

### Modify

- `packages/bun-lint-config/scripts/generate.ts`
- `packages/bun-lint-config/package.json`
- `packages/bun-lint-config/README.md`
- `packages/bun-lint-config/README.ko.md`
- `packages/cli/src/commands.ts` (`logFastMode()`)
- `packages/cli/src/bunfig.ts`
- `packages/cli/src/check/ast-grep.ts` (`runExtraction()`)
- `packages/cli/src/i18n.ts`
- `apps/docs/src/content/docs/en/fast-lint-mode.mdx`
- `apps/docs/src/content/docs/ko/fast-lint-mode.mdx`
- `docs/research/eslint-replacement.md`
- `AGENTS.md`

### Reuse

- `packages/bun-lint-config/src/plugin-rules.ts` → `toPluginRule()`: the plugin names
- `packages/bun-lint-config/src/formatter-rules.ts` → `withoutFormatterRules()`: the rules the mode keeps
- `packages/cli/src/check/ast-grep.ts` → `resolveToolchain()`: finds ast-grep in the project first
- `packages/cli/test/test-utils/fast-project.ts`: a fast mode project for tests

## Verification

### Automated Tests

- [x] `bun run test`, `bun run lint`, and `bun run build` pass at the root on Bun 1.5.0

### Observable Outcomes

- In a project set up with `init --fast`, following every line that `doctor` prints and running it again gives an OK line, and `bun lint` no longer reports those problems

### Manual Testing

- [x] `doctor` in a new project outside this repository, with the packed packages, in English and Korean

## Review Focus

- A file with CRLF line endings → the reported lines and names are right (T002)
- A path with spaces → the file is checked and printed as it is (T003)
- A user's global git ignore file excludes a file that `bun lint` checks → the file is checked (T003)
- `@pleaseai/bun-lint-config` from before this change → one message that names the package to update (T004)
- ast-grep exits with an error → `doctor` finishes and does not print OK for this check (T004)

## Progress

- [x] (2026-12-29 KST) T001 Publish the old and new rule names (SHA: `14dcb85`)
      Evidence: `bun run test` in `packages/bun-lint-config` on Bun 1.5.0 -> 237 pass, 0 fail; `bun run generate` gives no diff; four wrong entries put into `rule-names.json` each made the tests fail
- [x] (2026-12-29 KST) T002 List the old names in `doctor` (SHA: `f6fdfcc`)
      Evidence: `bun run test` in `packages/cli` on Bun 1.5.0 -> 442 pass, 0 fail; one test compares 33 comment forms with both lint commands
- [x] (2026-12-29 KST) T003 Check the same files as the lint commands (SHA: `f6fdfcc`)
      Evidence: `bun run test` in `packages/cli` as above, in `packages/ast-grep-config` -> 51 pass, 0 fail, and 11 rule tests pass
- [x] (2026-12-29 KST) T004 Say when the comments were not checked (SHA: `f6fdfcc`)
      Evidence: the packed CLI in an empty project, in English and Korean: it lists the old names in `.ts`, `.vue`, and `.storybook` files and is OK after they are renamed; without ast-grep, and with the published `@pleaseai/bun-lint-config@2.3.0`, it says that the comments were not checked and what to install
- [x] (2026-12-29 KST) T005 Document the check (SHA: `01a425b`)
      Evidence: in `apps/docs`, `bun run typecheck` -> 0 errors, `bun run lint:docs` -> 26 files without problems, `bun run build` -> 27 pages; browser check of the guide and the CLI page in both languages -> the new section, table, and anchors are there, without console errors
- [x] (2026-12-29 KST) Review-stage commits (SHA: `bdcf9da`, `84f3112`, `4626346`, `6b801a5`, `5c10537`)

## Decision Log

- 2026-12-29: The lead implemented all tasks in one session. They depend on each other and share most files.
- 2026-12-29: T002, T003, and T004 are one commit, because they change the same functions.
- 2026-12-29: The parser of the comments has one mode for each lint command, because the two commands read some comments differently.
- 2026-12-29: `doctor` finds the comments with `ast-grep run --kind comment`, once for each language, in place of `ast-grep scan` with the rule file `extract/disable-comments.yml`, which is gone. The review found that an `ast-grep-ignore` comment in a file hides matches of `scan`.
- 2026-12-29: `doctor` follows symlinks, because `bun lint` does. The plan had left this out.

## Surprises & Discoveries

- Observation: The command for component files reads some comments in another way than the one for JS and TS files. It also separates names at spaces, starts the reason at any `--`, accepts `eslint-disable-line` over several lines, and does not accept names in quotes.
  Evidence: the comparison of comment forms in `packages/cli/test/disable-comments.test.ts`, for `.ts` and `.vue` files
- Observation: `init` writes `ignorePatterns` over several lines, although `lint-fmt.toml` has them on one. Reading only the one-line form listed comments in `node_modules` and `dist`.
  Evidence: the test of the checked files failed until the reader accepted both forms
- Observation: ast-grep reads a script without `lang` as JavaScript, but it is TypeScript in Astro files. A type such as `Array<HTMLElement>` then hides the comments after it.
  Evidence: `plain.astro` in `packages/cli/test/disable-comments.test.ts`, which failed before `5c10537`
- Observation: The JSON output of ast-grep has the whole source line for each match. One bundle of 1 MB on one line with 3000 comments made more than 512 MB of output.
  Evidence: `bundle.js` in the same test

## Outcomes & Retrospective

### What Was Shipped

- `please-style doctor` lists the rule names in disable and enable comments that `bun lint` ignores in the fast lint mode, with the file, the line, and the new name. It says when it could not check the comments and what to install.
- `@pleaseai/bun-lint-config` has `rule-names.json`, a generated list of old and new names. The tests check each name with `bun lint`.
- The guide in both languages and the package README have the names and what `doctor` does not find.

### What Went Well

- One test compares the parser with both lint commands on 36 forms of comments. It showed that the two commands read comments differently, and it settled a wrong claim in the review.
- The reviewers compared `doctor` with `bun lint` on their own projects and found cases that the tests did not have.

### What Could Improve

- Two fixes from the review caused new problems that the next round found: the large output of `ast-grep run`, and duplicate lines in files with several scripts. A change of the search command needs a test with several scripts and with a large file from the start.
- The review needed five rounds. The later ones reported mostly rare forms of code. A list of accepted limits in the spec would have ended it earlier.

### Tech Debt Created

- None. [PR #147](https://github.com/pleaseai/code-style/pull/147) lists the known issues.
