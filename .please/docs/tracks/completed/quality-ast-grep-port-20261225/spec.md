# Opt-in `quality` rules for @pleaseai/ast-grep-config

> Track: quality-ast-grep-port-20261225

## Overview

The 12 `quality/*` rules reject low-evidence typing and a few wasteful patterns, but they are only available to projects that run the ESLint config with JavaScript plugins. This track makes as many of them as possible available through `@pleaseai/ast-grep-config`, so a project can use them without ESLint. It is step 1 of the fast lint mode in [#127](https://github.com/pleaseai/code-style/issues/127).

Some rules follow variables or type aliases, which the structural matcher does not resolve, so a rule may move only in part, or not at all. Each rule gets a recorded decision backed by the test cases the ESLint versions already pass (289 upstream cases). The result tells the maintainer whether step 2 of #127 is worth starting.

The three possible decisions are:

- **Ship**: every upstream case gives the same result.
- **Ship with gaps**: some code the ESLint rule reports is missed, and the misses are documented. Nothing the ESLint rule accepts is reported.
- **ESLint only**: the rule cannot be expressed without false positives, or it would miss the main pattern it exists to catch.

## Requirements

### Functional Requirements

- [ ] FR-1: record one decision (ship, ship with gaps, or ESLint only) with its reason for each of the 12 `quality/*` rules.
- [ ] FR-2: provide every rule decided as ship or ship with gaps as an opt-in rule set in `@pleaseai/ast-grep-config`.
- [ ] FR-3: keep the opt-in rules out of the package's default rule set, so existing consumers see no new findings after an upgrade.
- [ ] FR-4: compare each shipped rule with the ESLint rule on every upstream test case of that rule, and list each case whose result differs.
- [ ] FR-5: apply each shipped rule to the TypeScript and TSX files the ESLint rule covers, and to JavaScript and JSX files when the pattern does not depend on type syntax.
- [ ] FR-6: document how to turn the rule set on, what each rule reports, how to fix a finding, and the known gaps, in the package README (English and Korean) and in a guide next to each rule.
- [ ] FR-7: keep the upstream MIT license notice with the ported rules in the published package.
- [ ] FR-8: report the overall result on #127, with the per-rule decisions and a recommendation on whether to start step 2.

### Non-functional Requirements

- [ ] NFR-1: Ship no rule that reports code the ESLint rule accepts in the upstream test cases or in this repository's sources.
- [ ] NFR-2: Leave the behavior of the `quality` option in `@pleaseai/eslint-config` unchanged.
- [ ] NFR-3: Fail the package's tests when a shipped rule's result on an upstream case changes from the recorded one.

## Acceptance Criteria

- [ ] AC-001 (FR-3): When a project that uses only the package's default rules scans `const value = input as unknown as User`, the scan shall report no `quality` finding.
- [ ] AC-002 (FR-2): When a project that turned on the opt-in set scans `const value = input as unknown as User`, the scan shall report the chained assertion.
- [ ] AC-003 (FR-2): When a project that turned on the opt-in set scans an object that spreads `condition ? { value } : {}`, the scan shall report the conditional empty-object spread.
- [ ] AC-004 (FR-1): If a rule still reports an upstream case marked valid, then the rule shall be recorded as ESLint only and left out of the opt-in set.
- [ ] AC-005 (FR-4): When a shipped rule misses an upstream case marked invalid, the rule's guide shall list that case as a known gap.
- [ ] AC-006 (FR-5): When a JavaScript file contains `Reflect.get(owner, key)` and the opt-in set includes that rule, the scan shall report it.
- [ ] AC-007 (FR-2): If a file declares its own `Reflect` binding and calls `Reflect.get()` on it as in the upstream valid cases, then the scan shall not report the call.
- [ ] AC-008 (FR-1): If a rule for unsafe dictionary types ships, then it shall not report the swapped type-alias parameters example from [#88](https://github.com/pleaseai/code-style/issues/88).
- [ ] AC-009 (FR-7): When the package is packed for publishing, the archive shall contain the upstream MIT license notice.

## Out of Scope

- Step 2 (`bun fmt` formatting) and step 3 (`please-style init` and the docs site) of #127.
- Changing, fixing, or removing the ESLint `quality/*` rules, including #88.
- Porting rules from other plugins (`slop`, `sonarjs`, `regexp`, `jsdoc`, and others).
- Automatic fixes for the ported rules; the ESLint versions have none.
- Turning the opt-in set on by default.

## Assumptions

- Ported rules report as warnings, like every other rule in `@pleaseai/ast-grep-config`. The ESLint versions report errors; a project can raise the severity itself.
- A case matches when both tools report the same number of findings for it. Message text and exact columns may differ.
- Markdown code blocks are not checked, as with the ESLint `quality` option.
- Whether enough rules shipped to continue with step 2 is the maintainer's call; #127 sets no number.
