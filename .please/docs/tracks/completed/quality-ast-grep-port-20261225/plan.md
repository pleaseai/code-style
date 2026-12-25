# Plan: Opt-in `quality` rules for @pleaseai/ast-grep-config

> Track: quality-ast-grep-port-20261225
> Spec: [spec.md](./spec.md)

## Overview

- **Source**: /please:plan
- **Track**: quality-ast-grep-port-20261225
- **Issue**: #127
- **Created**: 2026-12-25
- **Approach**: Pragmatic. A live comparison test decides each rule; only rules without false positives ship
- **Plan Depth**: standard
- **Planned At**: d9ebfaf

## Purpose

After this change, a project can add one directory to `ruleDirs` in its `sgconfig.yml` and get the portable `quality/*` rules from `ast-grep scan`, without ESLint. The maintainer gets a decision for each of the 12 rules, and evidence for whether to continue #127.

## Context

### Problem

The ESLint rules live in `packages/eslint-config/src/quality/vendor` and stay unchanged. Their upstream tests (`packages/eslint-config/test/quality/upstream`, 289 cases, 151 of them invalid) are the reference for the port. ast-grep matches syntax only: it does not resolve variables, scopes, or type aliases, although a rule can check for a nearby declaration with `inside`/`has`.

Consumers' `sgconfig.yml` files, including the one `please-style init` writes, point at the whole `rules/` directory, and the package's own `sgconfig.yml` is published for direct use. Neither may pick up the new rules.

Each rule ends as **ship** (all upstream cases match), **ship with gaps** (misses some invalid cases, all documented), or **ESLint only** (a false positive that cannot be removed, or the main pattern is missed). Expected from reading the source: the two syntax-only rules and the two `Reflect` rules port well; the alias and array rules port with gaps; `no-unsafe-dictionary-type`, `no-known-value-widening`, and `no-widen-then-assert` may stay ESLint only.

### Non-Goals

- `bun fmt`, `please-style init`, and the docs site (#127 steps 2 and 3); fixing #88; automatic fixes.

Considered and not built:

- A generator that produces the TypeScript, TSX, and JavaScript files of a rule from one source. The package already keeps `ts-*` and `tsx-*` rules as separate files, and the comparison test covers every language file. Reconsider if the copies drift.
- Raising an over-report on an invalid case to an automatic ESLint only decision. The user chose to leave duplicate reports of the same code to judgment; reports on code ESLint accepts are still false positives.

## Architecture Decision

The rules go in a new `quality/` directory beside `rules/`, with one file per rule and language and a guide next to each, following the existing layout. A separate directory keeps the set opt-in without any new option: consumers list it in `ruleDirs`. Rule helpers stay inside each rule file, because shared ast-grep utilities would need a second `utilDirs` entry in every consumer's config.

The comparison test runs both tools on the upstream cases directly instead of on a copy. It replaces the `rule-tester` module with a stand-in that collects the cases, then compares finding counts and start positions from ESLint and `ast-grep`. A trial on this commit collected all 289 cases and reproduced every expected ESLint count, in about 3 seconds. Differences are allowed only when they are in a committed list of known gaps, and a listed gap that no longer differs also fails, so the documented gaps stay true. Copying the cases into ast-grep rule tests was rejected as the source of truth, because a copy can drift from upstream after a re-sync.

TSX runs the same cases parsed as TSX, except the two that use angle-bracket assertions, which TSX cannot parse. JavaScript runs the cases that parse as JavaScript.

## Tasks

- [x] T001 Ship the opt-in set with `no-chained-type-assertions` and `no-conditional-empty-object-spread`, checked by the comparison test (file: packages/ast-grep-config/test/quality-parity.test.ts) [FR-2, FR-3, FR-4, FR-5, NFR-2, NFR-3, AC-001, AC-002, AC-003, AC-005]
      Validation: every upstream case of both rules matches ESLint in each language it applies to; an unlisted difference and an outdated gap entry each fail the test; a project that uses only `rules/` or the published `sgconfig.yml` gets no `quality` finding, and one that also lists `quality/` gets them, including from files with CRLF line endings.
      Method: `cd packages/ast-grep-config && bun run test`
- [x] T002 Port `no-reflect-get` and `no-reflect-apply` (file: packages/ast-grep-config/quality/typescript/ts-quality-no-reflect-get.yml) (depends on T001) [FR-5, NFR-1, AC-006, AC-007]
      Validation: upstream valid cases with a local `Reflect` report nothing; `Reflect.get(owner, key)` is reported in a `.js` file; remaining differences are listed as gaps.
      Method: `cd packages/ast-grep-config && bun run test`
- [x] T003 Port `no-object-parameters`, `no-unknown-returns`, and `no-unknown-type-aliases` (file: packages/ast-grep-config/quality/typescript/ts-quality-no-unknown-returns.yml) (depends on T001) [FR-1, NFR-1, AC-004]
      Validation: no upstream valid case is reported, and a direct `object` parameter, `unknown` return, and `unknown` alias are; each rule has a decision, and missed alias cases are listed as gaps.
      Method: `cd packages/ast-grep-config && bun run test`
- [x] T004 Port `no-array-filter-map` and `no-reduce-accumulator-copy` (file: packages/ast-grep-config/quality/typescript/ts-quality-no-array-filter-map.yml) (depends on T001) [FR-1, NFR-1, AC-004]
      Validation: no upstream valid case is reported, including iterator pipelines, custom receivers, and shadowed names; each rule has a decision and its gaps are listed.
      Method: `cd packages/ast-grep-config && bun run test`
      STOP: the only version without false positives misses the plain array literal or the plain `Object.assign({}, acc)` case. Record the rule as ESLint only instead of shipping it.
- [x] T005 Decide `no-unsafe-dictionary-type`, `no-known-value-widening`, and `no-widen-then-assert` (file: packages/ast-grep-config/quality/README.md) (depends on T001) [FR-1, AC-004, AC-008]
      Validation: each rule either ships under the same bar or is recorded as ESLint only with the upstream case that rules it out; a shipped dictionary rule does not report the #88 example.
      Method: `cd packages/ast-grep-config && bun run test`
- [x] T006 Check the shipped rules on this repository and prepare the package for release (file: packages/ast-grep-config/README.md) (depends on T002, T003, T004, T005) [FR-1, FR-6, FR-7, NFR-1, AC-009]
      Validation: a scan of the files ESLint lints here with `quality` on reports nothing ESLint accepts; the packed archive contains `quality/` and the upstream MIT notice; the English and Korean READMEs explain how to turn the set on, list all 12 decisions, and link each shipped rule's guide with its gaps; `AGENTS.md` describes the new directory.
      Method: `ast-grep scan` with both directories on the repository, `bun pm pack --dry-run`, and `bun run lint && bun run test`
- [x] T007 Write the result comment for #127 (file: .please/docs/tracks/completed/quality-ast-grep-port-20261225/result-127.md) (depends on T006) [FR-8]
      Validation: the draft states the 12 decisions, the matched and missed case counts per rule, and a recommendation on step 2; it is posted to #127 when the PR is finalized, and #127 stays open for steps 2 and 3.
      Method: compare the numbers in the draft with the comparison test output

## Dependencies

T001 sets up the directory and the comparison test. T002 to T005 are independent of each other. T006 needs all decisions, and T007 needs T006.

## Key Files

### Create

- `packages/ast-grep-config/quality/`: rule files by language, a guide per rule, a README with the decisions, and the MIT notice
- `packages/ast-grep-config/test/quality-parity.test.ts`: comparison test and list of known gaps

### Modify

- `packages/ast-grep-config/package.json`: publish `quality/`; add the dev dependencies the test needs (`@pleaseai/eslint-config`, `eslint`, `@typescript-eslint/parser`)
- `packages/ast-grep-config/test/e2e/sgconfig.test.ts`: default and opt-in wiring
- `packages/ast-grep-config/README.md`, `packages/ast-grep-config/README.ko.md`, `AGENTS.md`

### Reuse

- `packages/eslint-config/src/quality/index.ts`: ESLint side of the comparison
- `packages/eslint-config/test/quality/upstream/`: the cases, read only
- `packages/ast-grep-config/rules/typescript/ts-no-default-export.yml`: rule file and guide conventions

## Verification

### Automated Tests

- [x] `cd packages/ast-grep-config && bun run test` passes (AC-001 to AC-008)
- [x] `bun run lint` and `bun run test` pass at the root

### Observable Outcomes

- Adding `node_modules/@pleaseai/ast-grep-config/quality` to `ruleDirs` makes `ast-grep scan` report `input as unknown as User`; without it, nothing changes

### Manual Testing

- [x] `bun pm pack --dry-run` lists `quality/` and its license file (AC-009)

## Review Focus

- T001: a source file with CRLF line endings → the same findings as with LF
- T002: a `.js` file with `Reflect.get(...)` → reported, although most cases are TypeScript

## Progress

- [x] (2026-12-25 18:09 KST) T001 Opt-in set and comparison test
      Evidence: `cd packages/ast-grep-config && bun run test` → 49 pass, 0 fail; `ast-grep test` 11 passed. Both rules match every upstream case in each language. Removing a gap entry made 4 tests fail. The e2e test covers default, published-config, opt-in, and CRLF wiring
- [x] (2026-12-25 18:09 KST) T002 `no-reflect-get` and `no-reflect-apply`
      Evidence: `cd packages/ast-grep-config && bun run test` → 49 pass, 0 fail; `ast-grep test` 11 passed. A local `Reflect` is accepted, a `.js` file is reported, and breaking a `Reflect` rule made 2 tests fail
- [x] (2026-12-25 18:09 KST) T003 `no-object-parameters`, `no-unknown-returns`, `no-unknown-type-aliases`
      Evidence: `cd packages/ast-grep-config && bun run test` → 49 pass, 0 fail; `ast-grep test` 11 passed. All three ship with gaps: 8 of 11, 9 of 12, and 6 of 8 upstream reports found
- [x] (2026-12-25 18:09 KST) T004 `no-array-filter-map` and `no-reduce-accumulator-copy`
      Evidence: `cd packages/ast-grep-config && bun run test` → 49 pass, 0 fail; `ast-grep test` 11 passed. Both ship with gaps: 12 of 13 and 18 of 20 found. The STOP condition did not apply
- [x] (2026-12-25 18:09 KST) T005 `no-unsafe-dictionary-type`, `no-known-value-widening`, `no-widen-then-assert`
      Evidence: `cd packages/ast-grep-config && bun run test` → 49 pass, 0 fail; `ast-grep test` 11 passed. All three ship with gaps: 29 of 41, 16 of 35, and 1 of 1 found. The #88 example is not reported
- [x] (2026-12-25 18:09 KST) T006 Repository check, package contents, and docs
      Evidence: `bun run lint` → exit 0; `bun run test` → 4 packages, 804 pass, 0 fail; `bun run build` → 3 successful; `bun pm pack --dry-run` → 99 files with `quality/LICENSE`; scan of 167 repository files → 0 reports that ESLint accepts, 1 miss
- [x] (2026-12-25 18:09 KST) T007 Result comment draft
      Evidence: `result-127.md` written; its counts match `quality/README.md`. Per rule: 109 found and 42 missed of 151
      Posted: [comment on #127](https://github.com/pleaseai/code-style/issues/127#issuecomment-8075333970), before the PR was merged
- [x] (2026-12-26 05:07 KST) Review-stage commits (SHA: `934dc6e`, `c9c8a35`, `ca189be`, `1fce49f`, `cfaac96`, `583f60b`, `5270195`, `400d291`, `8501718`, `94555a3`, `5a74a08`, `856ebca`, `e218bae`, `a0a2869`, `3e987f1`, `86e4de1`, `8a190f1`)

## Decision Log

- Decision: leave over-reporting on invalid cases without its own acceptance criterion
  Rationale: user decision after the spec review; NFR-1 already blocks reports on code ESLint accepts
  Date/Author: 2026-12-25 / user

- Decision: turn off `slop/no-chained-type-assertions` and `slop/no-trivial-type-aliases` for code blocks in the `quality/*.md` guides, in the root `eslint.config.ts`
  Rationale: the guides show the code the rules reject. The file is outside the planned list, and lint fails without the change
  Date/Author: 2026-12-25 / Claude

- Decision: commit T001 to T005 together
  Rationale: the comparison test and its case list cover all 12 rules, so a commit with only some of the rules would fail its own test
  Date/Author: 2026-12-25 / Claude

- Decision: no rule stays in ESLint only
  Rationale: the plan expected up to three. Each one could be limited to what is visible in the file, which leaves gaps but no false positives
  Date/Author: 2026-12-25 / Claude

## Surprises & Discoveries

- Observation: ast-grep checks a mapping in a fixed order: `kind`/`regex`, then `has`/`inside`, then `any`/`all`/`matches`/`not`. A helper that matches itself could take seconds, and not on every run
  Evidence: `tailwind-merge/src/lib/types.ts` did not finish; with ordered `all:` lists every rule finishes. The order is described in `quality/README.md`
- Observation: looking up a parent is slow inside very long literals
  Evidence: `no-known-value-widening` took up to more than 6 s on `entities/src/generated/encode-html.ts`; one position check before the ten detailed ones brought all 9 runs to 0.09 s or less
- Observation: ast-grep's parser fails on `import('m').Type<T>` and `import('m').Type[]`. The first is read as a `<T>value` assertion
  Evidence: 3 false positives in real files, now prevented by the `misparsed-type` helper; missing reports near such code remain and are documented
- Observation: the first comparison on real files (about 7,000) was too small. The code review found false positives in `postcss`, `vite`, and `domhandler`, and a stack overflow on union types with about 600 members
  Evidence: a comparison on 25,831 files showed 5 false positives and 1 aborted scan before the fixes, and none after; 90 of 3,835 ESLint reports are missed
- Observation: installed packages are mostly compiled code, so they exercise few TypeScript forms. A second comparison on TypeScript sources of other projects found more differences, mainly `await x as A as B`, which the parser groups differently
  Evidence: 13,261 files with 39,686 ESLint reports: 89 reports at a place ESLint does not report before the second review round, 0 after it; 1,702 are missed after the seventh round. The last two rounds also compared both tools on more than 100,000 generated files and left no such report
- Observation: the ESLint rule `no-unsafe-dictionary-type` itself overflows the stack on `node_modules/katex/src/Namespace.ts`. It is not caused by this track
  Evidence: `Maximum call stack size exceeded` in `vendor/shared/dictionary-types.js`

## Outcomes & Retrospective

### What Was Shipped

- `packages/ast-grep-config/quality/` holds ast-grep versions of all 12 `quality/*` rules, with a guide for each and the upstream MIT notice. `no-conditional-empty-object-spread` ships without known gaps, and 11 rules ship with documented gaps.
- The set is opt-in. The published `sgconfig.yml` and the config that `please-style init` writes do not change.
- `test/quality-parity.test.ts` runs ESLint and ast-grep on the same 289 upstream cases. It fails on a report ESLint does not make, on a miss that is not listed, and on a listed gap that no longer exists.
- On two sets of real files (13,261 and 25,831), ast-grep reported nothing that ESLint accepts.

### What Went Well

- Running both tools on real files and generated code found parser differences that the upstream cases do not contain, such as `await x as A as B` and `import('m').Type[]`.
- The gap list is part of the test, so a guide cannot claim a gap that no longer exists.
- No rule had to stay in ESLint only. The plan expected up to three.

### What Could Improve

- The review took seven rounds, and three review loops stopped at their iteration limit. Many rounds blocked one more shape the parsers read differently. The later design lists the shapes a rule reads and skips the rest; a port to another parser should start there.
- The first comparison on real files used mostly compiled code from installed packages. A set of TypeScript sources should be part of the plan's `Method:` from the start.
- The local review engines saw only the last commit's changes after the seventh round, not the whole pull request at its final state.

### Tech Debt Created

- Rules that look up a name are slow on very large files: `no-widen-then-assert` took more than two minutes on a generated file with 2,000 candidates (TD-005).
- The TypeScript, TSX, and JavaScript files of a rule are kept in step by hand. A test compares the TypeScript and TSX copies, but not the JavaScript one (TD-006).
- The ESLint versions of some `quality` rules overflow the stack or do not finish on certain type aliases. This was there before the track and is tracked in #129.
