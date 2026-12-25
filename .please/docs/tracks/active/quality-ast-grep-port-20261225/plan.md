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

- [ ] T001 Ship the opt-in set with `no-chained-type-assertions` and `no-conditional-empty-object-spread`, checked by the comparison test (file: packages/ast-grep-config/test/quality-parity.test.ts) [FR-2, FR-3, FR-4, FR-5, NFR-2, NFR-3, AC-001, AC-002, AC-003, AC-005]
      Validation: every upstream case of both rules matches ESLint in each language it applies to; an unlisted difference and an outdated gap entry each fail the test; a project that uses only `rules/` or the published `sgconfig.yml` gets no `quality` finding, and one that also lists `quality/` gets them, including from files with CRLF line endings.
      Method: `cd packages/ast-grep-config && bun run test`
- [ ] T002 Port `no-reflect-get` and `no-reflect-apply` (file: packages/ast-grep-config/quality/typescript/ts-quality-no-reflect-get.yml) (depends on T001) [FR-5, NFR-1, AC-006, AC-007]
      Validation: upstream valid cases with a local `Reflect` report nothing; `Reflect.get(owner, key)` is reported in a `.js` file; remaining differences are listed as gaps.
      Method: `cd packages/ast-grep-config && bun run test`
- [ ] T003 Port `no-object-parameters`, `no-unknown-returns`, and `no-unknown-type-aliases` (file: packages/ast-grep-config/quality/typescript/ts-quality-no-unknown-returns.yml) (depends on T001) [FR-1, NFR-1, AC-004]
      Validation: no upstream valid case is reported, and a direct `object` parameter, `unknown` return, and `unknown` alias are; each rule has a decision, and missed alias cases are listed as gaps.
      Method: `cd packages/ast-grep-config && bun run test`
- [ ] T004 Port `no-array-filter-map` and `no-reduce-accumulator-copy` (file: packages/ast-grep-config/quality/typescript/ts-quality-no-array-filter-map.yml) (depends on T001) [FR-1, NFR-1, AC-004]
      Validation: no upstream valid case is reported, including iterator pipelines, custom receivers, and shadowed names; each rule has a decision and its gaps are listed.
      Method: `cd packages/ast-grep-config && bun run test`
      STOP: the only version without false positives misses the plain array literal or the plain `Object.assign({}, acc)` case. Record the rule as ESLint only instead of shipping it.
- [ ] T005 Decide `no-unsafe-dictionary-type`, `no-known-value-widening`, and `no-widen-then-assert` (file: packages/ast-grep-config/quality/README.md) (depends on T001) [FR-1, AC-004, AC-008]
      Validation: each rule either ships under the same bar or is recorded as ESLint only with the upstream case that rules it out; a shipped dictionary rule does not report the #88 example.
      Method: `cd packages/ast-grep-config && bun run test`
- [ ] T006 Check the shipped rules on this repository and prepare the package for release (file: packages/ast-grep-config/README.md) (depends on T002, T003, T004, T005) [FR-1, FR-6, FR-7, NFR-1, AC-009]
      Validation: a scan of the files ESLint lints here with `quality` on reports nothing ESLint accepts; the packed archive contains `quality/` and the upstream MIT notice; the English and Korean READMEs explain how to turn the set on, list all 12 decisions, and link each shipped rule's guide with its gaps; `AGENTS.md` describes the new directory.
      Method: `ast-grep scan` with both directories on the repository, `bun pm pack --dry-run`, and `bun run lint && bun run test`
- [ ] T007 Write the result comment for #127 (file: .please/docs/tracks/active/quality-ast-grep-port-20261225/result-127.md) (depends on T006) [FR-8]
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

- [ ] `cd packages/ast-grep-config && bun run test` passes (AC-001 to AC-008)
- [ ] `bun run lint` and `bun run test` pass at the root

### Observable Outcomes

- Adding `node_modules/@pleaseai/ast-grep-config/quality` to `ruleDirs` makes `ast-grep scan` report `input as unknown as User`; without it, nothing changes

### Manual Testing

- [ ] `bun pm pack --dry-run` lists `quality/` and its license file (AC-009)

## Review Focus

- T001: a source file with CRLF line endings → the same findings as with LF
- T002: a `.js` file with `Reflect.get(...)` → reported, although most cases are TypeScript

## Progress

## Decision Log

- Decision: leave over-reporting on invalid cases without its own acceptance criterion
  Rationale: user decision after the spec review; NFR-1 already blocks reports on code ESLint accepts
  Date/Author: 2026-12-25 / user

## Surprises & Discoveries
