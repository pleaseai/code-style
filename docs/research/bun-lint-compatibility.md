# `bun lint` compatibility tracking

Tracks how `@pleaseai/eslint-config` behaves under Bun's built-in `bun lint`, until `bun lint` ships in a stable Bun release. It also tracks two [upstream configs](#upstream-configs) for comparison: `@antfu/eslint-config`, which this package wraps, and `eslint-config-xo`, which registers canonical plugin names. Discussion: [#56](https://github.com/pleaseai/code-style/issues/56).

- **Status:** tracking. `bun lint` is canary-only (stable `1.4.5`, released 2026-11-19 as a security-only release, has no `lint` command)
- **Last measured:** 2026-12-19 (the finding 3 check; the full measurement below is from 2026-12-17), canary `1.5.0-canary.1+20acd7811` (npm `1.4.5-canary.20261216.1`; `--revision` and `--env-info` report 1.5.0, not the npm version), on macOS x64
- **Exit condition:** a stable Bun release includes `bun lint`; re-run the [re-check procedure](#re-check-procedure) on it, post the result to #56, and decide on the proposal there

## Current results

Config under test: this repo's `eslint.config.ts` (`@pleaseai/eslint-config` on `@antfu/eslint-config` 9.5.1; rechecked on 10.0.0 on 2026-12-19, see the [log](#log); with `quality`, `strict`, `astro`, and `formatters.markdown: 'bun'`), ESLint 10.12.0, 235 files. The canonical-name column sets `canonicalPluginNames: true` instead of the `.renamePlugins()` call used before.

|                                              | As-is (`ts/`, `node/` names)                                                                                  | `canonicalPluginNames: true`                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `bun lint --no-script` / `bun lint --doctor` | works since #107; failed with exit code 2 `Invalid config` before it (finding 6)                              | works                                                                          |
| Native / JS rules (`--doctor`)               | 119 / 280 (plain `--doctor` since #107; the same with `--native-plugin-rules` with or without `import`)       | 153 / 246 (+27 typescript-eslint, +7 import)                                   |
| Files handed to the installed ESLint         | 85 by `--doctor` (36 yml, 24 mdx, 21 json, 2 toml, 1 jsonc, 1 yaml); 167 per `--timing`                       | same                                                                           |
| Findings vs. ESLint (19-problem fixture)     | identical rule, line, column                                                                                  | identical after the prefix change, except below                                |
| Existing `eslint-disable … ts/…` comment     | works                                                                                                         | becomes an **error**: `Definition for rule 'ts/no-explicit-any' was not found` |
| Whole repo (finding 7)                       | 0 problems, same as ESLint, with `pleaseai/bun-fmt` off; with the rule on since #109, 0 problems in 233 files | 0 problems, same as ESLint, with `pleaseai/bun-fmt` off                        |
| Whole repo, 3 runs (ESLint: 11.0–12.9 s)     | 9.6–11.6 s                                                                                                    | 8.5–10.5 s                                                                     |

The machine was busy (load average 24–43), so the times are only a rough comparison: `bun lint` was 1.0–1.5× faster than ESLint. The config has grown since October (the default `antislop` setup adds `sonarjs` and `slop`, while `quality` adds vendored rules that run in JavaScript), and `--timing` now reports the ESLint package linting 167 files, up from 78. On the 2026-10-22 canary `963452075`, with a smaller config and 158 files, the counts were 118 / 238 as-is and 144 / 212 renamed, at ~1.2× faster than ESLint.

## Findings

1. **`eslint-plugin-n` still runs in JavaScript.** `bun lint --rules` now lists 15 native `node/*` rules (also called `n/*`), including 4 of the 8 that antfu enables (`handle-callback-err`, `no-exports-assign`, `no-new-require`, `no-path-concat`; not `no-deprecated-api`, `prefer-global/buffer`, `prefer-global/process`, `process-exit-as-throw`). `--doctor` still counts all 8 under `eslint-plugin-n` in JavaScript, with `node/` names, with `canonicalPluginNames`, and with `.renamePlugins({ node: 'n' })` on top. The fixture's `node/no-path-concat` and `node/no-new-require` findings match ESLint either way. Renaming `node` → `n` still gains nothing.
2. **A `lint` script in `package.json` shadows the built-in.** Here `bun lint` runs `eslint . --cache`. Only `--doctor` and `--no-script` reach the built-in linter; even `bun lint --env-info` runs the script. Bun now documents this as intended, and the measurements above use `--no-script`.
3. **Fixed: `--doctor` suggested removing `@pleaseai/eslint-config`.** It printed `You can remove: @pleaseai/eslint-config` with every variant of this repo's config. Before finding 5 was fixed, the root `eslint.config.ts` imported that package, so the advice was wrong. After it, the root config imports the source, and the root `devDependencies` entry (`workspace:*`) was unused, so the advice was right. With that entry removed, `--doctor` on `1.5.0-canary.1+20acd7811` no longer prints the line and still reports 119 / 280, and `bun run lint` and `bun lint --no-script` pass. Whether a project that installs the package from npm gets the wrong advice was never measured, so nothing was reported upstream.
4. **antfu defines its `test` plugin inside the config.** `--timing` reports `loaded the whole config file for "settings", the plugin "test"`, so every thread evaluates the whole config. Bun's docs list this as a slowdown.
5. **Fixed: locally, lint needed a build first.** The root `eslint.config.ts` imported `@pleaseai/eslint-config`, which resolves to `packages/eslint-config/dist`. On a fresh checkout `bun run lint` failed with `ERR_PACKAGE_PATH_NOT_EXPORTED` until `dist` existed. A stale `dist` was worse: it linted with the old config and gave no warning. On 2026-12-18 a `dist` from before #107 made `bun lint --doctor` fail again with finding 6's `Invalid config` error. The root config now imports `./packages/eslint-config/src/index`, so ESLint (through jiti) and `bun lint` load the source. With no `dist`, `bun run lint` and `bun lint --no-script` on `1.5.0-canary.1+20acd7811` both pass, and `--doctor` still reports 119 / 280.
6. **Fixed in #107: `strict: true` made the built-in linter fail.** `strict` added eslint-plugin-import-x's `no-self-import` to antfu's import plugin by building a new plugin object (`addNoSelfImport` in `packages/eslint-config/src/index.ts`). Bun recognizes `eslint-plugin-import-lite` by object identity, so it did not recognize that copy and checked the `import/*` options against `eslint-plugin-import`'s schemas. antfu's `import/consistent-type-specifier-style: ['error', 'top-level']` is valid only for import-lite (`eslint-plugin-import` spells it `prefer-top-level`), so `bun lint --no-script` and `bun lint --doctor` stopped with `Invalid config … Value "top-level" should be equal to one of the allowed values`, exit code 2. `--allow-unsupported` does not help. The same config without `strict` and plain `@antfu/eslint-config` 10.0.0 both work: Bun runs import-lite's rules in JavaScript there. #107 adds the rule to import-lite's own plugin object instead, so the rule list of that shared object gains `no-self-import`, which stays off without `strict`. On `1.5.0-canary.1+20acd7811`, plain `bun lint --doctor` on this repo now exits 0 with 119 / 280, the same counts as with the old workaround (leaving `import` out of `--native-plugin-rules`), and `bun lint --no-script --rule 'pleaseai/bun-fmt: off'` reports `import/no-self-import` like ESLint. On canary `963452075` this repo's config had no `strict` option yet.
7. **Fixed in #109: `formatters.markdown: 'bun'` refused to run under a canary Bun.** The `pleaseai/bun-fmt` rule checks the Bun running ESLint, or the `bun` on `PATH` when ESLint runs on Node, and #94 accepted only a stable release with `bun fmt`. Under `bun lint`, that is the canary binary, so the run stopped at the first Markdown file (`.github/ISSUE_TEMPLATE/bug_report.md`) with exit code 2, and the whole-repo comparison turned the rule off with `--rule 'pleaseai/bun-fmt: off'` in both ESLint and `bun lint`. The check is in this package (`packages/eslint-config/src/bun-fmt.ts`, added in #92 after the October measurement), not in Bun. #109 also accepts a canary of a version newer than 1.4.4, such as `1.5.0-canary.1`. The check compares versions, not features: a canary of 1.4.4 or earlier sorts below the 1.4.4 minimum, so it stays rejected even when it already honors `--no-script` (canary `963452075` does), and so do debug builds. On `1.5.0-canary.1+20acd7811`, plain `bun lint --no-script` with the rule on reports no problems in 233 files. A separate check during #109 added a Markdown file with an unaligned table, and `pleaseai/bun-fmt` reported it, so the rule really runs under the canary.

## Upstream configs

Both were measured on 2026-12-17 in scratch projects (`/tmp/recheck-antfu`, `/tmp/recheck-xo`) with canary `20acd7811`, ESLint 10.12.0 (the version `bun lint` reports compatibility with), TypeScript 6.0.3, and typescript-eslint 8.76.0. The fixture is the 24 TS files of `packages/cli/src`. Both configs moved a major version since the October measurement (antfu 9.5.1, eslint-config-xo 6.0.0, canary `5f5799ed1`).

|                                    | `@antfu/eslint-config` 10.0.0                                    | `eslint-config-xo` 9.0.0                                                                            |
| ---------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Plugin names                       | renamed (`ts`, `node`, `import`, `style`, `test`, …)             | canonical (`@typescript-eslint`, `n`, `import-x`, `@stylistic`, `node-test`, …)                     |
| Native / JS rules (`--doctor`)     | 102 / 228 (October: 102 / 242)                                   | 252 / 646 (October: 246 / 638)                                                                      |
| Native typescript-eslint           | only after renaming `ts` back (26 rules in JS as-is)             | yes, as-is                                                                                          |
| `n` rules native                   | 0 of 8                                                           | 0 of 20 (eslint-plugin-n 18.6.0)                                                                    |
| `import` rules native              | 0 of 6 (`eslint-plugin-import-lite`, no error, unlike finding 6) | 0 of 22 (`eslint-plugin-import-x`)                                                                  |
| `unicorn` rules in JS              | 15 (eslint-plugin-unicorn 78.0.0)                                | **all 343** (eslint-plugin-unicorn 81.0.2); probably newer than Bun's built-in version, not checked |
| Type-aware rules                   | off by default                                                   | on (`projectService: true`): 24 files linted with types, with or without `--type-aware`             |
| Findings vs. ESLint, whole project | identical (299)                                                  | **17 missing and 5 extra, no warning, exit code 1** (below)                                         |
| Non-JS files                       | 1 JSON handed to ESLint                                          | 2 JSON handed to ESLint                                                                             |
| `--doctor` removal advice          | none (correct)                                                   | none (correct)                                                                                      |
| Wall time vs. ESLint, 3 runs       | ~1.25× faster (3.3–3.8 s vs. 4.2–5.0 s)                          | ~2× faster (4.3–4.8 s vs. 8.9–9.3 s)                                                                |

Load average was 24–30 during the timing runs.

The xo differences all come from unicorn and regexp rules that run in JavaScript. Missing: 7 `unicorn/consistent-boolean-name`, 4 `unicorn/no-unnecessary-array-flat-map`, 3 `regexp/prefer-lookaround`, 2 `regexp/prefer-escape-replacement-dollar-char`, 1 `regexp/no-unused-capturing-group`. Extra: 3 `unicorn/prefer-minimal-ternary`, 2 `unicorn/prefer-string-raw`. In October, 16 problems from the same kind of rules went missing; the explanation then was that JavaScript rules get no types from Bun. Bun's docs now say a JavaScript rule that needs more type information than Bun provides fails the run with exit code 2 unless `--allow-unsupported` is set. That did not happen here: the run exits 1 with the differing results, prints no warning, and `--type-aware` changes nothing. The cause of the 5 extra problems was not investigated. This repo's config is not type-aware, so it does not hit this, but it would once antfu's type-aware mode (`typescript: { tsconfigPath }`) is turned on.

The "You can remove: @pleaseai/eslint-config" advice does not appear with plain antfu or with eslint-config-xo. In this repo it went away once the unused root dependency was removed (finding 3).

### Upstream positions

- **antfu/eslint-config** keeps the `ts/` rename on purpose. [antfu/eslint-config#527](https://github.com/antfu/eslint-config/issues/527) added docs on renaming back, with antfu noting he "wouldn't recommend doing it with my config in particular". So canonical names have to come from this package (#56). Faster runners are tracked in [antfu/eslint-config#767](https://github.com/antfu/eslint-config/issues/767) (open, oxlint "NOT READY"). Its target is a drop-in runner that uses the config unchanged, which `bun lint` with an ESLint config already is. `bun lint` itself is not discussed there yet.
- **XO** won't switch from ESLint ([xojs/xo#872](https://github.com/xojs/xo/issues/872), not planned). Its rules are moving into `eslint-config-xo` "so should be easy to just use any ESLint compatible runner". Bun-specific problems are left to Bun ([xojs/xo#808](https://github.com/xojs/xo/issues/808)). The `xo` 5.0.1 CLI still depends on `eslint-config-xo` ^3.0.2, while 6.0.0 is the standalone flat config measured here.

## Upstream state

Checked on 2026-12-17 from Bun's docs on `main` (`docs/lint/`, `docs/guides/lint/`), the Bun repository, and npm. Items marked "measured" were confirmed or corrected by that day's run; the rest come from the docs only.

- **Releases:** stable `1.4.5` (2026-11-19) is a security release and has no `bun lint`. Canary `1.4.5-canary.20261216.1` reports itself as `1.5.0-canary.1+20acd7811`. `bun lint` is under heavy development (performance, `--fix` safety, oxlint parity), and a Bun 1.5 breaking-changes PR ([oven-sh/bun#50413](https://github.com/oven-sh/bun/pull/50413)) closed on 2026-12-16.
- **New flags** (measured): `--rules` and `--explain` list and document the built-in rules; `--type-aware`, `--tsconfig`, and `--type-check` control type-aware linting; `--staged` and `--changed` limit the files; `--allow-unsupported` warns instead of failing on an unsupported rule or file; `--env-info` reports ESLint 10.12.0 and TypeScript `7.1.1-rc` as the versions `bun lint` follows. `--cache` and its options are accepted and do nothing.
- **`lint` script shadowing (finding 2) is documented behavior.** The docs say a `lint` script in `package.json` wins, `bun lint` inside that script is the linter, and `--no-script` always runs the linter. The migration guide tells users to edit the script first. [oven-sh/bun#49401](https://github.com/oven-sh/bun/pull/49401), which would have let other scripts reach the linter, was closed unmerged.
- **`eslint-plugin-n`** (measured): 15 native `node/*` rules, but `--doctor` still counts antfu's 8 and xo's 20 in JavaScript (finding 1).
- **JS plugin rules and types** (measured, does not match the docs): the docs say a JavaScript rule that needs more type information than Bun gives (`getTypeAtLocation()` with `flags`, signature counts, and `symbol` name) fails the run with exit code 2. With eslint-config-xo 9.0.0 the run still exits 1 with 17 problems missing and 5 extra, and no warning ([Upstream configs](#upstream-configs)).
- **Native plugins with an ESLint config:** `--native-plugin-rules` accepts `@typescript-eslint`, `react-hooks`, `import`, `n`, `react`, `prettier`, `json`, and `markdown` (measured). `import` means `eslint-plugin-import`, so `eslint-plugin-import-x` (#98) still runs in JavaScript (measured with xo), and a copy of import-lite registered as `import` gets `eslint-plugin-import`'s option schemas (finding 6, fixed in #107).
- **Built-in rule list** (measured): 1,048 rules, 27 more than `packages/bun-lint-config/builtin-rules.json`. The extra 27 are the 6 `json/*` and 21 `markdown/*` rules, which `--rules` lists with `modes: ["eslint"]`: they run only under an ESLint config, not from `bunfig.toml` `[lint]`, so the snapshot rightly leaves them out. Refreshing the snapshot on this canary (2026-12-18) changed only its `revision`, with the same 1,021 native rules and an unchanged `lint.toml`. `lint.toml` loads without errors on this canary.
- **Pinned built-in versions:** ESLint 10.12, typescript-eslint 8.71, eslint-plugin-react 7.37, react-hooks 7.1, import 2.32, n 18.4. `--no-native-plugin-rules` runs the installed plugins instead.
- **Types come from `bun check`,** which behaves like TypeScript 7.1 (oven-sh/bun#46383, 2026-12-12), while `@typescript-eslint/parser` 8.76.0 still requires `typescript <6.1.0`. `--doctor` notes it: "typescript 6.0.3 is installed, but bun lint checks types like TypeScript 7.1".
- **`--doctor` removal advice (finding 3):** no upstream issue or PR found. Gone in this repo since the unused root dependency was removed; the wrong advice from before #111 was never reproduced in a consumer project, so it is unreported.
- **antfu:** `@antfu/eslint-config` 10.0.0 is out (2026-10-23); this package moved to `^10.0.0` on 2026-12-19, with `bun lint --doctor` unchanged at 119 / 280. [antfu/eslint-config#767](https://github.com/antfu/eslint-config/issues/767) is still open; antfu's oxlint prototype ([antfu/eslint-config#871](https://github.com/antfu/eslint-config/pull/871)) is "not faster" yet. No antfu issue mentions `bun lint`.

## Watch list

| Item                                                                                                                     | State on 2026-12-17                                                                                                | Re-check                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `bun lint` in a stable release                                                                                           | not released: stable `1.4.4` (2026-10-22) and `1.4.5` (2026-11-19) have no `lint` command                          | `npm view bun dist-tags`, then `bun --help` on `latest`                                        |
| `strict: true` fails the built-in linter (finding 6)                                                                     | fixed in #107: plain `bun lint --doctor` exits 0 with `strict`                                                     | none (done)                                                                                    |
| `formatters.markdown: 'bun'` under a canary (finding 7)                                                                  | fixed in #109: runs under a canary newer than 1.4.4                                                                | none (done)                                                                                    |
| `--no-script`                                                                                                            | works since canary `963452075`                                                                                     | none (done)                                                                                    |
| JSON and Markdown run natively ([oven-sh/bun#45595](https://github.com/oven-sh/bun/pull/45595), merged 2026-10-17)       | Markdown native; 85 files still go to ESLint (yml, mdx, json, toml, jsonc, yaml)                                   | `--doctor` counts for `@eslint/markdown` and files handed to ESLint                            |
| Extglob `overrides[].files` on the oxlint config path ([oven-sh/bun#45470](https://github.com/oven-sh/bun/issues/45470)) | fixed by [oven-sh/bun#45482](https://github.com/oven-sh/bun/pull/45482) in canary `963452075`; not exercised here  | only matters for an oxlint config; the ESLint config path already matched                      |
| `eslint-plugin-n` native coverage                                                                                        | `--rules` lists 15 native `node/*` rules, 4 of them enabled by antfu; `--doctor` still counts all 8 in JS          | `--doctor` with `canonicalPluginNames`                                                         |
| `--doctor` removal advice for `@pleaseai/eslint-config` (finding 3)                                                      | gone on 2026-12-19, after the unused root `devDependencies` entry was removed; not measured in a consumer project  | `--doctor` "You can remove" line, also in a scratch project that installs the package from npm |
| TypeScript 7                                                                                                             | `@typescript-eslint/parser` 8.76.0 requires `typescript <6.1.0`, while `bun lint` follows TypeScript `7.1.1-rc`    | `npm view @typescript-eslint/parser peerDependencies.typescript`                               |
| `eslint-plugin-astro` / `astro-eslint-parser` 3.x                                                                        | released; antfu accepts them (`>=`); untested here                                                                 | upgrade in a branch and lint                                                                   |
| JS plugin rules and types                                                                                                | 17 missing and 5 extra with eslint-config-xo 9.0.0, exit code 1, no warning, although the docs promise exit code 2 | whole-project diff in a scratch xo project; also antfu with `typescript: { tsconfigPath }`     |
| `eslint-plugin-unicorn` newer than Bun's built-in                                                                        | all 343 unicorn rules in JS with 81.0.2 (xo 9.0.0); mostly native with 78.0.0 (antfu 10.0.0)                       | `--doctor` with eslint-config-xo                                                               |
| `eslint-plugin-import-x` native                                                                                          | all 22 rules in JS                                                                                                 | `--doctor` with eslint-config-xo                                                               |
| `builtin-rules.json` snapshot                                                                                            | refreshed on `20acd7811`: same 1,021 native rules; the 27 `json/*` and `markdown/*` rules are ESLint-mode only     | `BUN_LINT_BIN=<canary bun> bun run update-rules` in `packages/bun-lint-config`                 |
| antfu releases / [antfu/eslint-config#767](https://github.com/antfu/eslint-config/issues/767)                            | 10.0.0 (2026-10-23); this package is on `^10.0.0` since 2026-12-19; #767 open                                      | `gh release list -R antfu/eslint-config`; new comments on #767 mentioning Bun                  |
| `eslint-config-xo` releases / `xo` CLI catching up                                                                       | 9.0.0 measured                                                                                                     | `gh release list -R xojs/eslint-config-xo`; `npm view xo dependencies.eslint-config-xo`        |

### oven-sh/bun#45595 (PR build)

[oven-sh/bun#45595](https://github.com/oven-sh/bun/pull/45595) builds in all 6 `@eslint/json` rules and all 21 `@eslint/markdown` rules. A file still goes to the installed ESLint when any rule on it is not built in. Measured on the PR's CI build `1.4.4-canary.1+a1ab4b531` (fetched with `bunx bun-pr 45595`; it does not include the oven-sh/bun#45482 fix):

| Config                       | Native / JS before | Native / JS with #45595 | Files to ESLint                   | Findings vs. ESLint         |
| ---------------------------- | ------------------ | ----------------------- | --------------------------------- | --------------------------- |
| this repo, as-is             | 103 / 253          | 118 / 238               | 112 → 78 (`--timing`)             | identical (0 / 0)           |
| this repo, canonical names   | 129 / 227          | 144 / 212               | same                              | not compared                |
| `@antfu/eslint-config` 9.5.1 | 102 / 242          | 117 / 227               | 2 JSON                            | identical (26)              |
| `eslint-config-xo` 6.0.0     | 246 / 638          | 266 / 638               | 6 → 3 (CSS, HTML, `package.json`) | same 16 type-related misses |

- **Markdown moves for antfu-based configs:** the 15 `@eslint/markdown` rules now run natively. Code blocks inside Markdown are still linted through the JS rules, with identical results.
- **JSON does not move for antfu-based configs.** antfu lints JSON with `eslint-plugin-jsonc` on `jsonc-eslint-parser`, not with `@eslint/json`, so all 17 JSON files still go to ESLint. eslint-config-xo uses `@eslint/json`, so its JSON files run natively, except `package.json`, where the `package-json` plugin is not built in.
- **Wall time on this repo stays about the same:** 4.3–5.5 s vs. ESLint's 5.3–6.0 s, at load average 5–8.
- **Canary `963452075` (2026-10-22) includes #45595** and reproduces this repo's rows: 118 / 238 as-is, 144 / 212 with canonical names, 78 files to ESLint. The antfu and eslint-config-xo rows were not re-measured.

## Re-check procedure

Use a Bun binary outside the project so the project's pinned Bun stays untouched. npm has every canary build, so a specific one can be fetched by version. Pick the package for the platform (`@oven/bun-darwin-x64`, `@oven/bun-darwin-aarch64`, `@oven/bun-linux-x64`, …):

```bash
V=$(npm view bun dist-tags.canary)   # or a fixed version such as 1.4.5-canary.20261216.1
mkdir -p /tmp/bun-canary && cd /tmp/bun-canary
PLATFORM=darwin-x64                  # the package suffix: darwin-aarch64, linux-x64, …
TARBALL=$(npm pack "@oven/bun-$PLATFORM@$V" --silent)
tar xzf "$TARBALL"
B=/tmp/bun-canary/package/bin/bun
$B --revision
```

For a stable release, use the release's version instead. Record what `--revision` prints: it can differ from the npm version (`1.4.5-canary.20261216.1` reports `1.5.0-canary.1+20acd7811`).

Then, from the repository root (no build needed, since finding 5 was fixed):

```bash
# Native vs. JS split
$B lint --doctor

# Canonical-name variant
sed 's/^export default pleaseai({/export default pleaseai({ canonicalPluginNames: true,/' eslint.config.ts > eslint.config.canonical.tmp.ts
$B lint --doctor --config eslint.config.canonical.tmp.ts

# Results and timing (needs --no-script, or a worktree with the lint script removed)
# Under Node, pleaseai/bun-fmt runs the `bun` on PATH, so put the same canary first
PATH="$(dirname "$B"):$PATH" npx eslint . -f json -o /tmp/eslint.json
$B lint --no-script -f json -o /tmp/bunlint.json
$B lint --no-script --config eslint.config.canonical.tmp.ts -f json -o /tmp/bunlint-canon.json
$B lint --no-script --timing

rm eslint.config.canonical.tmp.ts
```

Compare the JSON reports by `file:line:column ruleId`, normalizing `@typescript-eslint/` → `ts/` and `n/` → `node/` for the renamed run. The repo lints clean, so add a fixture with violations (including an `eslint-disable-next-line ts/…` comment) to compare findings. Note the load average (`uptime`) with each timing run.

### Upstream configs

Use a new scratch directory per config, with `"type": "module"` and no `lint` script in `package.json`. Pin `typescript@~6.0`; typescript-eslint rejects 7.x. Pin `eslint` to the version `bun lint --no-script --env-info` reports, so both sides run the same ESLint.

```bash
# antfu
bun add -d eslint@10.12.0 @antfu/eslint-config typescript@~6.0
echo "import antfu from '@antfu/eslint-config'; export default antfu()" > eslint.config.mjs

# eslint-config-xo (type-aware: add a tsconfig.json, plus @types/node with "types": ["node"])
bun add -d eslint@10.12.0 eslint-config-xo typescript@~6.0 @types/node
echo "import xo from 'eslint-config-xo'; export default xo()" > eslint.config.js
```

Then run the same `--doctor`, JSON comparison, and timing steps as above. Copy real sources (such as `packages/cli/src`) into the scratch project too: the type-related misses only show up on real code, not on the small fixtures.

## Log

| Date       | Bun                                                        | Result                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-10-17 | `1.4.4-canary.1+5f5799ed1`                                 | Baseline: 103 / 253 as-is, 129 / 227 renamed; no speedup                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-10-17 | `1.4.4-canary.1+5f5799ed1`                                 | Added antfu 9.5.1 and eslint-config-xo 6.0.0 baselines                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-10-17 | `1.4.4-canary.1+a1ab4b531` (oven-sh/bun#45595 PR build)    | Markdown native: +15 native rules for antfu-based configs; JSON stays on ESLint (`eslint-plugin-jsonc`)                                                                                                                                                                                                                                                                                                                           |
| 2026-10-22 | `1.4.4-canary.1+963452075` (npm `1.4.4-canary.20261022.1`) | #45595 and #45482 landed: 118 / 238 as-is, 144 / 212 renamed; `--no-script` works; findings identical; ~1.2× faster than ESLint. Stable `1.4.4` still has no `bun lint`                                                                                                                                                                                                                                                           |
| 2026-12-17 | none run (docs and upstream only)                          | Stable `1.4.5` has no `bun lint`; canary `1.4.5-canary.20261216.1`. Docs: script shadowing and `--no-script` documented, 15 native `n` rules, JS rules with too little type info now fail with exit code 2 instead of silently. antfu 10.0.0 released. See [Upstream changes](#upstream-state)                                                                                                                                    |
| 2026-12-17 | `1.5.0-canary.1+20acd7811` (npm `1.4.5-canary.20261216.1`) | `bun lint --no-script` and `--doctor` fail on this repo's config (`strict` import plugin, finding 6) and `pleaseai/bun-fmt` refuses the canary (finding 7). With workarounds: 119 / 280 as-is, 153 / 246 with `canonicalPluginNames`; findings identical; 1.0–1.5× faster at load average 24–43. antfu 10.0.0 identical; eslint-config-xo 9.0.0: 17 missing and 5 extra without the documented exit code 2. `n` rules still in JS |
| 2026-12-17 | `1.5.0-canary.1+20acd7811` (npm `1.4.5-canary.20261216.1`) | Finding 6 fixed in #107: plain `bun lint --doctor` exits 0 with `strict`, 119 / 280, the same with or without `import` in `--native-plugin-rules`; `bun lint --no-script` reports `import/no-self-import`                                                                                                                                                                                                                         |
| 2026-12-17 | `1.5.0-canary.1+20acd7811` (npm `1.4.5-canary.20261216.1`) | Finding 7 fixed in #109: `pleaseai/bun-fmt` accepts a canary newer than 1.4.4; plain `bun lint --no-script` with the rule on reports no problems in 233 files                                                                                                                                                                                                                                                                     |
| 2026-12-18 | `1.5.0-canary.1+20acd7811` (npm `1.4.5-canary.20261216.1`) | Finding 5 fixed: the root config imports the eslint-config source; with no `dist`, `bun run lint` and `bun lint --no-script` pass (233 files), `--doctor` 119 / 280                                                                                                                                                                                                                                                               |
| 2026-12-18 | `1.5.0-canary.1+20acd7811` (npm `1.4.5-canary.20261216.1`) | `builtin-rules.json` refreshed: same 1,021 native rules, only `revision` changed; `lint.toml` unchanged. The 27 `json/*` and `markdown/*` rules are ESLint-mode only, so they stay out                                                                                                                                                                                                                                            |
| 2026-12-19 | `1.5.0-canary.1+20acd7811` (npm `1.4.5-canary.20261216.1`) | Finding 3 fixed: removing the unused root `@pleaseai/eslint-config` devDependency drops the `You can remove` line; `--doctor` 119 / 280; `bun run lint` and `bun lint --no-script` pass (233 files)                                                                                                                                                                                                                               |
| 2026-12-19 | `1.5.0-canary.1+20acd7811` (npm `1.4.5-canary.20261216.1`) | Upgraded to `@antfu/eslint-config` 10.0.0: `--doctor` 119 / 280, unchanged; `bun run lint` and `bun lint --no-script` pass (233 files); `lint.toml` unchanged                                                                                                                                                                                                                                                                     |
