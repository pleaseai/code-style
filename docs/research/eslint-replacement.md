# Replacing ESLint with Bun and ast-grep

Tracks whether a project can drop ESLint and lint and format with `bun lint`, `ast-grep scan`, and `bun fmt` only. [#127](https://github.com/pleaseai/code-style/issues/127) added that setup as an opt-in [fast lint mode](https://code-style.pages.dev/en/fast-lint-mode), `please-style init --fast`. This document records what the setup covers, what it loses, and what would have to change before it could replace `@pleaseai/eslint-config`.

[`bun-lint-compatibility.md`](./bun-lint-compatibility.md) answers a different question: how the ESLint config behaves when `bun lint` runs it. Here, no ESLint config is loaded at all; the opt-in plugin rules load ESLint plugins, without an ESLint config.

- **Status:** not a full replacement. It works as a fast mode for JS/TS projects that accept the losses below. With the opt-in plugin rules, one JS/TS check is lost. [JSON, Markdown, and YAML files](#data-files) and the scripts of [Vue, Svelte, and Astro files](#component-scripts) are checked too; templates and framework rules are not.
- **Released in:** `@pleaseai/code-style` 0.3.0 with `@pleaseai/bun-lint-config` 3.1.1 and `@pleaseai/ast-grep-config` 0.2.0, compared with `@pleaseai/eslint-config` 0.4.0. A project that set up the mode with an older version upgrades the packages and runs `init` again to get the current settings and lint commands. Since 0.3.0, the mode needs `@ast-grep/cli` `^0.51.4` instead of `^0.45.3` ([#159](https://github.com/pleaseai/code-style/issues/159)). Upgrade it in the same command as the two packages that list it as a peer dependency, `@pleaseai/code-style` and `@pleaseai/ast-grep-config`, because npm stops with `ERESOLVE` otherwise.
- **Last measured:** rule coverage and file types on 2026-12-30, component rule counts and data files on 2026-12-29, the other component script results on 2026-12-28, speed on 2026-12-27, the rest on 2026-12-26, with Bun `1.5.0+9749a871a`, `@antfu/eslint-config` 11.0.0 for the rule coverage and component rule counts and 10.0.0 for the rest, ESLint 10.12.0, on macOS x64; the [speed](#speed) on Linux x64.
- **Exit condition:** every row under [Open gaps](#open-gaps) is either covered or accepted as a loss. Then decide whether `@pleaseai/eslint-config` stays the default.

## Current results

### Rule coverage

Rules that `pleaseai()` turns on for at least one JS/TS file, by the tool that can take them over. The columns are two ESLint configs, not modes of `init`: an opt-in row counts the rules a project gains by turning that part on. `strict.toml` also makes `eqeqeq`, counted in the first row, stricter.

| Covered by                                      | Default config | With `quality` and `strict` |
| ----------------------------------------------- | -------------- | --------------------------- |
| `bun lint`, the same rule                       | 153            | 153                         |
| `bun lint`, a native rule it is mapped onto     | 23             | 23                          |
| ast-grep `quality/`                             | 0              | 12                          |
| `bun lint`, opt-in `strict.toml`                | 0              | 4                           |
| `bun lint`, opt-in plugin rules                 | 122            | 122                         |
| Layout rules (`style/*`), replaced by `bun fmt` | 53             | 53                          |
| Nothing                                         | 7              | 7                           |
| **Total**                                       | **358**        | **374**                     |

Leaving out the 53 layout rules in that row, Bun's built-in rules cover 176 of 305 rules (58%) in the default config, and 298 (98%) with the plugin rules; the 176 include the 11 `style/jsx-*` rules mapped onto `react/jsx-*`. Another 91 rules check JSON, YAML, TOML, and Markdown; [Data files](#data-files) counts them.

The table compares rule names, not behavior. Known differences:

- The ast-grep ports find 109 of the 151 reports in the upstream `quality/*` tests. [`quality/`](../../packages/ast-grep-config/quality/README.md) lists the gaps per rule.
- The tests of `@pleaseai/bun-lint-config` compare each of the 122 plugin rules with ESLint. 121 report the same place and message and fix the code the same way. `command/command` does not run above the first statement of some TypeScript files.
- The 7 rules without a replacement lose one check in practice, `sonarjs/no-commented-code`, which reports nothing under `bun lint`. Of the others, `bun fmt` decides what four check, built-in rules report the same as another one, and `node/process-exit-as-throw` reports nothing itself. [`src/plugin-rules.ts`](../../packages/bun-lint-config/src/plugin-rules.ts) has the reason for each.

The plugin rules are off by default because they make `bun lint` slower ([Speed](#speed)) and need 15 more packages, `eslint` among them. `please-style init --fast --plugins` turns them on.

### File types

| Files            | Lint                                                                 | Format with `bun fmt` |
| ---------------- | -------------------------------------------------------------------- | --------------------- |
| JS, TS, JSX, TSX | `bun lint` and ast-grep                                              | yes                   |
| JSON, Markdown   | [a `bun lint` command](#data-files) with its own config              | yes                   |
| YAML             | [three ast-grep rules](#data-files)                                  | yes                   |
| TOML, MDX        | none                                                                 | yes                   |
| Vue, Svelte      | scripts only, with [a second `bun lint` command](#component-scripts) | yes                   |
| Astro            | scripts only, with [a second `bun lint` command](#component-scripts) | no                    |

Without extra options, `bun lint` configured through `bunfig.toml` ignores every file type except JS/TS, even when `[[lint.overrides]]` names the others.

### Data files

Since 0.2.1, `please-style init --fast` adds two commands to the `lint` script ([#139](https://github.com/pleaseai/code-style/issues/139)). They need no package that the mode does not install already:

```bash
bun -c=node_modules/@pleaseai/bun-lint-config/data.toml lint --no-script --flavor eslint --config node_modules/@pleaseai/bun-lint-config/data.config.mjs --no-error-on-unmatched-pattern "**/*.{json,jsonc,json5,md}"
ast-grep scan -c node_modules/@pleaseai/ast-grep-config/yaml.sgconfig.yml --no-ignore hidden
```

**Method.** Bun has its own versions of the `@eslint/json` and `@eslint/markdown` rules and runs them when an ESLint config has a plugin object with that `meta.name`. The packages do not have to be installed. Bun does not document this. `--config` does not work next to `[lint]` settings in `bunfig.toml`, so the command names an empty one. With `--config`, Bun also does not read `.gitignore`, so the config asks git for the ignored paths.

**Coverage.** The 91 rules that `pleaseai()` turns on for these files:

| Replaced by                                               | JSON   | YAML   | TOML   | Markdown | Total  |
| --------------------------------------------------------- | ------ | ------ | ------ | -------- | ------ |
| `bun fmt`, which corrects the problem or rejects the file | 19     | 12     | 7      | 0        | 38     |
| One of the two commands                                   | 16     | 2      | 0      | 15       | 33     |
| Nothing                                                   | 3      | 5      | 12     | 0        | 20     |
| **Total**                                                 | **38** | **19** | **19** | **15**   | **91** |

Of the 16 JSON rules, `jsonc/no-dupe-keys` has a rule of its own, and the parser reports the other 15. The YAML command also reports duplicate keys, which ESLint reports as a parse error and not as a rule. [`src/data-rules.ts`](../../packages/bun-lint-config/src/data-rules.ts) has the group of each rule and the reason for each one that nothing replaces. `test/data-files.test.ts` runs a case for every rule under ESLint, except the three `vue-custom-block/no-parsing-error` rules, and under `bun fmt` or the JSON and Markdown command, and fails when the ESLint config turns on a rule without a group. `packages/ast-grep-config/test/yaml.test.ts` compares the YAML rules with ESLint.

**Gaps.** All are accepted for the fast mode in #139.

- Nine of the 20 rules without a replacement are only about style, and three check custom blocks of Vue files, which no tool of the mode reads.
- The other eight are `jsonc/sort-keys` for `tsconfig.json`, `jsonc/sort-array-values` for `files` in `package.json`, `yaml/no-irregular-whitespace`, and five TOML rules. No tool of the mode checks TOML files; `bun fmt` stops on one that it cannot parse.
- The YAML rules miss some cases that ESLint reports, such as `a` next to `"a"`. [Their guides](../../packages/ast-grep-config/yaml/README.md) list them. The time of `yaml-no-duplicate-key` grows with the square of the keys that are directly in one mapping: 1.3 s for 1,000 keys and 4.6 s for 2,000 with ast-grep 0.51.4, and 1.0 s and 3.9 s with 0.45.3.
- `lint:fix` does not change these files.
- `bun fmt` puts a blank line after an HTML comment, so `eslint-disable-next-line` has no effect in formatted Markdown. A pair of `eslint-disable` and `eslint-enable` comments works.
- `sortPackageJson` in `fmt.toml` sorts `package.json` in the order of `bun fmt`, not of the ESLint config.

**Speed.** Ten runs each, on 2026-12-29 on macOS x64 (Intel Core i7-9700K, with other work running), on a copy of this repository with the fast mode settings, at `3e25a75`:

| Command                             | Files | Mean   | Range        |
| ----------------------------------- | ----- | ------ | ------------ |
| JSON and Markdown                   | 129   | 86 ms  | 82 – 98 ms   |
| YAML                                | 84    | 143 ms | 132 – 168 ms |
| `bun lint` for code, for comparison | –     | 41 ms  | 35 – 45 ms   |

Neither command reported a problem there. ast-grep was the 0.45.3 that the lockfile had then, started through its Node.js wrapper. On 2026-12-30, the YAML command took as long with 0.51.4 as with 0.45.3, within the variation between runs.

### Component scripts

In a project that has Vue, Svelte, or Astro files, `please-style init --fast` adds, since 0.1.8, a second command that checks their `<script>` blocks and the Astro frontmatter ([#142](https://github.com/pleaseai/code-style/issues/142)):

```bash
bun lint --no-script --flavor=oxlint --allow=correctness --import-plugin --node-plugin --no-error-on-unmatched-pattern "**/*.{vue,svelte,astro}"
```

**Method.** `--flavor=oxlint` makes `bun lint` read these files without an Oxlint config, and it still applies `[lint]` of `bunfig.toml`. By itself, it also turns on Oxlint's default rules and leaves the `import/*` and `n/*` rules out; the other three options correct that. Bun does not document the options for this use. `lint-fmt.toml` and `lint-plugins.toml` have one override per file type, generated from the rules that ESLint resolves for a file of that type.

**Coverage.** Rules that `pleaseai()` turns on for one component file of each type:

| Covered by                                                 | Vue     | Svelte  | Astro   |
| ---------------------------------------------------------- | ------- | ------- | ------- |
| `bun lint`, built-in rules                                 | 103     | 96      | 102     |
| `bun lint`, opt-in plugin rules                            | 78      | 78      | 78      |
| On, but reports nothing in these scripts                   | 7       | 6       | 5       |
| Left out, because it reports or breaks correct code        | 11      | 13      | 9       |
| Nothing, because the rule contradicts `bun fmt`            | 4       | 4       | 4       |
| Layout rules (`style/*`)                                   | 63      | 61      | 59      |
| Nothing: rules of the `vue`, `svelte`, and `astro` plugins | 150     | 45      | 8       |
| **Total**                                                  | **416** | **303** | **265** |

`bun fmt` replaces the layout rules in Vue and Svelte files. It skips Astro files, so nothing replaces them there.

**Comparison with ESLint.** `test/component-parity.test.ts` runs every rule that is on for a type under both linters, on at least one case that ESLint reports. [`src/component-rules.ts`](../../packages/bun-lint-config/src/component-rules.ts) lists what differs, with the reason: 7 rules that report nothing in at least one type, and 48 that report most problems as ESLint does. That is 45 rules in Vue files, 49 in Svelte files, and 20 in Astro files. Many differences in Vue and Svelte files have one cause: `bun lint` checks each script on its own, while ESLint reads both as one module. A rule that needs both scripts can miss a problem or report one, and an `eslint-disable` comment covers only its own script. Then both linters ran with the plugin rules on the component files of four projects. This comparison counts only the rules that are on for the type, so it does not show the gap for the client scripts of Astro below:

| Project                 | Component files | Other than the listed differences                      |
| ----------------------- | --------------- | ------------------------------------------------------ |
| VueUse                  | 195             | none                                                   |
| shadcn-svelte `bca34ee` | 2,191           | none                                                   |
| Starlight `a919937`     | 95              | none                                                   |
| AstroWind `14e1a69`     | 91              | one script, whose `type` is an expression, is not read |

ESLint took 7 to 40 s for these files and `bun lint` 1.2 to 2.5 s. These are the times of the comparison on macOS, not a benchmark.

**Gaps.**

- Templates, markup, and styles are not linted, and `bun lint` has none of the framework rules. A project that needs those keeps ESLint for its components.
- Unused variables and imports stay unnoticed. `bun lint` skips `no-unused-vars` in these files, and the fix of `unused-imports/no-unused-imports` deletes imports that only the template uses, so that rule is left out.
- `var` is not reported in these files. The fix of `no-var` does not see the writes in the template and makes a variable that only the template assigns a `const`, so that rule is left out.
- Five rules are left out in Vue files, and the first four of them in Svelte files too: `no-array-constructor`, `no-new-wrappers`, `prefer-exponentiation-operator`, `prefer-object-has-own`, and `no-wrapper-object-types`. Their fix rewrites the use of a global name such as `Math`, also when the other script of the file imports its own `Math`.
- `no-extra-boolean-cast` is left out for all three types, because its fix removes the call of a `Boolean` that the file itself imports.
- `use-isnan` and `valid-typeof` are left out for all three types, `no-unsafe-negation` in Svelte and Astro files, and `no-new-wrappers` in Astro files too. With `--flavor=oxlint`, `bun lint --fix` rewrites `value === NaN` to `isNaN(value)`, `typeof value === undefined` to `typeof value === "undefined"`, `!key in value` to `!(key in value)`, and `new String(value)` to `String(value)`, which changes what the code does. ESLint has no fix for these rules, and `bun lint --fix` makes none in JS and TS files. A TypeScript type check reports `value === NaN` and `!key in value`, but not `value === Number.NaN` or `typeof value === undefined`. `component-parity.test.ts` checks that these lines stay as they are.
- `@typescript-eslint/no-import-type-side-effects` is left out in Vue files. There, `bun lint` also reports `import {} from './register'`, and its fix makes that a type import, which no longer runs the module. `import/consistent-type-specifier-style` still reports `import { type Size }`.
- The client `<script>` blocks of an Astro file get the rules of the frontmatter. ESLint checks them as TypeScript files, and `bun lint` selects rules by path. So 90 rules of the ESLint config do not run there, such as `no-var`, `prefer-const`, `n/no-top-level-await`, and most TypeScript rules, and 14 others do. `ASTRO_CLIENT_SCRIPT_DIFFERENCES` in `src/component-rules.ts` lists them.
- `no-undef` is off for all three types, because it reports compiler macros and auto-imported names. ESLint turns it off for Vue and Svelte too. An earlier version of this document said that it cannot be turned off. It can, in an override of `bunfig.toml` for these files; an entry in an Oxlint config has no effect.
- Rules that need types do not run in component files. [`vue-typecheck lint`](https://github.com/mttzzz/vue-typecheck#lint-rules-that-need-types) is a third-party tool for them in Vue files, not tested here.
- The rules of `strict.toml` do not run in these files, because its override names only JS/TS files. Neither do the ast-grep rules, which do not read these files.
- The command parses every `<script>` in a Vue or Svelte file as code. A JSON-LD script in `<svelte:head>` or in a custom block of a Vue file gives a parse error, and the command fails. The [guide](https://code-style.pages.dev/en/fast-lint-mode#vue-svelte-and-astro-files) has a workaround for Svelte. Astro files with a JSON-LD script pass.
- A problem in a JS/TS file stops the `lint` script before it reaches the component files.

### Formatting

`bun fmt` follows Prettier, so it changes the code style. With `fmt.toml` from `@pleaseai/bun-lint-config`, it rewrote 70 of this repo's 90 linted JS/TS files (3,926 lines added, 2,559 removed). ESLint then reported 482 problems, up from none:

| Rule                           | Reports |
| ------------------------------ | ------- |
| `style/quotes`                 | 228     |
| `style/brace-style`            | 86      |
| `perfectionist/sort-imports`   | 69      |
| `style/arrow-parens`           | 36      |
| `style/member-delimiter-style` | 29      |
| `style/operator-linebreak`     | 17      |
| Five other rules               | 17      |

[#59](https://github.com/pleaseai/code-style/issues/59) evaluated `bun fmt` on a canary build. Its findings, checked again on stable 1.5.0:

| Finding in #59                                                                                                            | Still holds | Result on 1.5.0                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No option for five rule families: `brace-style`, `operator-linebreak`, `arrow-parens`, `member-delimiter-style`, `quotes` | for four    | `experimentalOperatorPosition = "start"` covers `operator-linebreak` except for a line break around `=`: 17 reports, 55 without it. No option matches the other four, which give 379 of the 482 reports above  |
| TOML files are skipped next to a Prettier config                                                                          | yes         | Naming the file fails with "No parser could be inferred" and exit code 2. Formatting or checking a directory skips the file without a message and exits with 0. A `[fmt]` table does not change this           |
| Markdown output is the same as Prettier's                                                                                 | yes         | 108 `.md` and `.mdx` files are byte-identical to Prettier 3.9.10. With `sortImports`, which Prettier does not have, 4 files differ: Bun also sorts imports in code blocks and puts a blank line between groups |
| JSX layout was not verified                                                                                               | now checked | Conflicts. On 843 formatted TSX files from installed packages, `style/jsx-one-expression-per-line` reports 566 times and four other `style/jsx-*` rules 168 times                                              |

`lint.toml` maps the `style/jsx-*` rules onto native ones, so it fights `bun fmt` too. After `bun lint --fix` and `bun fmt` on 1,010 source files (this repo and 843 TSX files from installed packages), running the lint fix again changed 81 files with `lint.toml` and none with `lint-fmt.toml`, which leaves out eleven rules.

`fmt.toml` sets `quoteProps = "as-needed"`, not `"consistent"`, although the second one matches `style/quote-props` (11 reports). With `"consistent"`, `bun fmt` also quotes method names, which `object-shorthand` reports, and the lint fix then turns a method that uses `super` into a syntax error.

One loop is left with `lint-fmt.toml`: `import/newline-after-import` splits the first statement after the imports when `bun fmt` starts it with `;`, as in `;(async () => {})()`, and `bun fmt` joins it again. The rule stays because `bun fmt` does not add the blank line after imports itself; the package README has the workaround.

### Speed

Measured on 2026-12-27 in [GitHub Actions](https://github.com/pleaseai/code-style/actions/runs/52069240143), on three `ubuntu-latest` runners per repository (4 CPUs, 15 GiB; AMD EPYC 7763, 9V74, or 9V45, depending on the runner). Each range runs from the lowest to the highest mean of the three runners, in seconds.

| Command                                  | This repository | VueUse        |
| ---------------------------------------- | --------------- | ------------- |
| `eslint --no-cache .`                    | 10.24 – 14.03   | 14.05 – 24.74 |
| `eslint --no-cache`, JS/TS files         | 5.91 – 7.90     | 8.21 – 14.72  |
| `bun lint` with the ESLint config        | 6.39 – 7.92     | 9.16 – 14.25  |
| `bun lint` with the ESLint config, JS/TS | 4.14 – 5.23     | 5.13 – 9.22   |
| `bun lint` with `lint-fmt.toml`          | 0.018 – 0.022   | 0.028 – 0.051 |
| `bun lint` with `lint-plugins.toml`      | 1.27 – 1.58     | 1.69 – 2.81   |
| `ast-grep scan`                          | 0.084 – 0.108   | 0.134 – 0.242 |
| `bun fmt --check`                        | 0.028 – 0.037   | 0.036 – 0.072 |
| `bun fmt --check`, JS/TS files           | 0.012 – 0.016   | 0.019 – 0.040 |

On each runner, `bun lint` with the plugin rules was 4.6 to 5.2 times as fast as ESLint on the JS/TS files. The times without the plugin rules did not change from the [measurement of 2026-12-26](https://github.com/pleaseai/code-style/actions/runs/51942945370): `lint-fmt.toml` took 0.028 – 0.052 s on the same revision of VueUse then.

- **Method:** `hyperfine -N`, five runs after one warm-up for the rows that load the ESLint config, 15 runs after two warm-ups for `lint-plugins.toml`, and 30 runs after three warm-ups for the others. The largest standard deviation on one runner was 0.9 s for `eslint --no-cache .` on VueUse and 0.3 s or less elsewhere.
- **Commands:** in the ESLint copy, `node_modules/.bin/eslint --no-cache .` and `bun lint --no-script`; in the fast mode copy, `bun lint --no-script`, `node_modules/.bin/ast-grep scan`, and `bun fmt --no-script --check`. The JS/TS rows add the pattern `**/*.{js,cjs,mjs,jsx,ts,cts,mts,tsx}`, quoted, in place of `.`. For example:

  ```bash
  hyperfine -i -N -w 1 -r 5 'node_modules/.bin/eslint --no-cache .' 'bun lint --no-script'
  hyperfine -i -N -w 3 -r 30 'bun lint --no-script' 'node_modules/.bin/ast-grep scan' 'bun fmt --no-script --check'
  ```

- **Versions:** Bun 1.5.0, ESLint 10.12.0, ast-grep 0.51.4, Node.js 24.20.0, hyperfine 1.19.0. ast-grep is the version that `init --fast` installed, not the 0.45.3 that this repository's lockfile had then.
- **Revision:** this repository at `a46a183`, a commit of [#137](https://github.com/pleaseai/code-style/pull/137). The [script that prepared the copies and ran the commands](https://github.com/pleaseai/code-style/blob/7f5d37198966797958853df57a3d3866dbddf3b2/bench/run.sh) is in a temporary commit on top of it, which is not part of `main`.
- **Files:** ESLint linted 323 files here (107 JS/TS) and 1192 in VueUse (651 JS/TS). `bun lint` linted 106 and 650; the difference is the ESLint config file, which the fast mode copies do not have.
- **Setup:** the fast mode copies use the files that `init --fast` and `init --plugins` write, from packed packages, and were formatted with `bun fmt` first. Files that this repository's ESLint config ignores were left out of its copy. VueUse is commit `84d6a53b`, without `patches`, `playgrounds`, `skills`, and the SVG files, with `pleaseai({ vue: true })`.
- **Not like for like:** ESLint runs the rules that have no replacement and lints Markdown, JSON, YAML, and Vue. This repository's config also turns on `quality` and `strict`; `ast-grep scan` ran without the `quality` rules.
- **ast-grep:** its postinstall script did not run, as `bun install` blocks it by default, so the times include the Node.js wrapper that starts the binary.
- **Parse error:** `bun fmt` could not parse one VueUse file, `packages/core/useTextSelection/demo.vue`, and exited with code 2.

## Open gaps

The routes are candidates, not decisions. "Covered by the opt-in" means that the default fast mode still lacks the rules, and that a project can turn them on.

| Gap                                       | Rules | Candidate route                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | State                 |
| ----------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `regexp/*`                                | 60    | The opt-in plugin rules run all 60. Without them, native rules cover a few                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | covered by the opt-in |
| `sonarjs/*`                               | 19    | The opt-in plugin rules run 17, and built-in rules report the same as one more. `no-commented-code` reports nothing under `bun lint`: accept the loss, or wait for Bun                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | one rule open         |
| `jsdoc/*`                                 | 17    | The opt-in plugin rules run all 17                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | covered by the opt-in |
| `slop/*`                                  | 7     | The opt-in plugin rules run all 7                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | covered by the opt-in |
| `antfu/*`                                 | 6     | The opt-in plugin rules run four, and `bun fmt` replaces the two layout rules                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | covered by the opt-in |
| `e18e/*`                                  | 6     | The opt-in plugin rules run all 6. The native `unicorn/prefer-includes` reports the same as `prefer-includes`, except on the `~` forms                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | covered by the opt-in |
| `perfectionist/*`                         | 4     | The opt-in plugin rules sort exports. `fmt.toml` sorts imports and named imports, in a different order than `perfectionist`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | covered by the opt-in |
| `eslint-comments/*`                       | 4     | The opt-in plugin rules run all 4                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | covered by the opt-in |
| `node/*`                                  | 4     | The opt-in plugin rules run three. `process-exit-as-throw` reports nothing itself                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | covered by the opt-in |
| `unused-imports/no-unused-imports`        | 1     | The opt-in plugin rules run it, with its autofix. Without them, the mapped `no-unused-vars` reports unused imports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | covered by the opt-in |
| `command/command`                         | 1     | The opt-in plugin rules run it, except above the first statement of some TypeScript files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | covered by the opt-in |
| `strict` rules missing from `lint.toml`   | 4     | The opt-in `strict.toml` has them                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | covered by the opt-in |
| `quality/*` cases the ast-grep ports miss | –     | Accepted per rule in #127 step 1, documented in each guide                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | accepted              |
| JSON, YAML, TOML, Markdown rules          | 91    | `bun fmt` replaces 38 and `init --fast` checks 33 with [two more commands](#data-files) since 0.2.1. The other 20 are accepted losses, nine of them style rules (#139)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | accepted              |
| Astro, Vue, Svelte files                  | –     | `init --fast` lints [the scripts](#component-scripts) since 0.1.8 (#142). Templates and framework rules wait for Bun, and projects that need them keep ESLint                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | open                  |
| Code style of `bun fmt`                   | 53    | Accepted for the fast mode in #127 step 2: `fmt.toml` sets the Prettier style closest to ours, and `lint-fmt.toml` does not contradict it, except for one import case described above                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | accepted              |
| Disable comments                          | –     | Mapped rules need the native name: `eslint-disable antfu/no-top-level-await` does not silence `n/no-top-level-await`, and `ts/*`, the default prefix in the ESLint config, is `@typescript-eslint/*` here. With the plugin rules, `jsdoc/*`, `node/*`, and `eslint-comments/*` have other names too; the [guide](https://code-style.pages.dev/en/fast-lint-mode#rename-rules-in-disable-comments) lists them. ast-grep uses `ast-grep-ignore`. `please-style doctor` lists the names that `bun lint` ignores, with the new ones ([#140](https://github.com/pleaseai/code-style/issues/140)), and the `jsonc/*` and `yaml/*` names in JSON and YAML files ([#158](https://github.com/pleaseai/code-style/issues/158)), but does not rename them | rename by hand        |

Until the open rows close, a project that needs one of their checks keeps `@pleaseai/eslint-config`.

## Re-check procedure

Run this when Bun releases a new version, when `@antfu/eslint-config` or `@ast-grep/cli` is upgraded, or when `lint.toml` or `quality/` changes.

1. After a Bun release, update the native rule list and the config. `update-rules` reads the rules from the Bun on `PATH`, or from the one in `BUN_LINT_BIN`:

   ```bash
   cd packages/bun-lint-config
   bun run update-rules
   bun run generate
   ```

2. Count the rules again. `--list` also prints the names:

   ```bash
   bun run coverage
   bun run coverage --list
   ```

3. In a scratch copy of the repo, delete `eslint.config.ts`, append `fmt.toml` and `lint-fmt.toml` to `bunfig.toml`, and run the three tools. `--no-script` is needed because the repo has a `lint` script:

   ```bash
   bun lint --no-script
   bun fmt --check --no-script
   ast-grep scan -c <sgconfig with the quality/ directories>
   ```

4. For the formatting table, append `packages/bun-lint-config/fmt.toml` to `bunfig.toml` in a second copy that still has `eslint.config.ts`. Run `bun fmt --no-script` on the JS/TS files, then `eslint --no-cache` on the same files. For the Markdown row, format one copy of the `.md` and `.mdx` files with `bun fmt` and one with Prettier, using the same options but `sortImports = false` and no `ignorePatterns`, and compare them with `diff -r`. Then format a third copy with `bun fmt` and `sortImports = true`, and compare it with the Prettier copy.
5. Lint one file of each type in the file type table that contains a `debugger` statement, a duplicate key, or a link to a heading that does not exist. Include TOML and MDX, which have no lint command: a report there means that a tool now checks them.
6. Run the tests of `packages/bun-lint-config` and `packages/ast-grep-config`. They fail when a Bun version no longer checks component scripts or data files with the options above, or when a rule differs from ESLint in a new way.
7. Update the tables, the gap states, "Last measured", and the log.

## Watch list

- Bun releases: new native rules, `bun fmt` layout options, and support for Vue, Svelte, Astro, or data files in `bun lint`
- [oven-sh/bun#45163](https://github.com/oven-sh/bun/issues/45163): native support for Vue, Svelte, and Astro files in `bun lint` and `bun check`
- [oven-sh/bun#51675](https://github.com/oven-sh/bun/pull/51675): a pull request that adds the Astro part to `bun lint` and `bun fmt`. After it ships, check that `bun lint` also reads `.astro` files with the settings in `bunfig.toml`
- [oven-sh/bun#47814](https://github.com/oven-sh/bun/issues/47814): native `perfectionist` rules. The default fast mode could then sort exports without the plugin
- [oven-sh/bun#51760](https://github.com/oven-sh/bun/issues/51760): rules from JavaScript plugins on JSON, JSONC, and TOML files without ESLint
- [#73](https://github.com/pleaseai/code-style/issues/73): Oxlint support in `@antfu/eslint-config`, an alternative route

## Log

| Date       | Bun               | Uncovered JS/TS rules | Notes                                                                                                                                                                                                                                              |
| ---------- | ----------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-26 | `1.5.0+9749a871a` | 129 of 359            | First measurement, after the ast-grep ports of `quality/*` landed in #128                                                                                                                                                                          |
| 2026-12-26 | `1.5.0+9749a871a` | 129 of 359            | #127 step 2: added `fmt.toml` and `lint-fmt.toml`, and checked the #59 findings again                                                                                                                                                              |
| 2026-12-26 | `1.5.0+9749a871a` | 129 of 359            | #127 step 3: added `please-style init --fast`, and measured the speed again on this repository and VueUse                                                                                                                                          |
| 2026-12-27 | `1.5.0+9749a871a` | 129 of 359            | Counted again, no change. The canary `1.5.1-canary.1+f4d77acea` lists the same rules, and its `bun fmt` output on this repository with `fmt.toml` is identical                                                                                     |
| 2026-12-27 | `1.5.0+9749a871a` | 7 of 359              | #136: added the opt-in plugin rules (122 of the 129) and `strict.toml`, and measured the speed again. Without the opt-ins, still 129                                                                                                               |
| 2026-12-28 | `1.5.0+9749a871a` | 7 of 359              | Rules not counted again. Found that an Oxlint config makes `bun lint` check Vue, Svelte, and Astro scripts, and tested it on VueUse (#142)                                                                                                         |
| 2026-12-28 | `1.5.0+9749a871a` | 7 of 359              | #142: `init --fast` lints the scripts of Vue, Svelte, and Astro files, compared with ESLint per rule and on four projects                                                                                                                          |
| 2026-12-29 | `1.5.0+9749a871a` | 7 of 359              | Release 0.1.8. Counted again, no change. Checked the published packages with `init --fast` in an empty project: file types, component scripts, and disable comments                                                                                |
| 2026-12-29 | `1.5.0+9749a871a` | 7 of 358              | #151: upgraded to `@antfu/eslint-config` 11.0.0. `style/list-style` replaces two layout rules, and `slop/no-em-dash` is now on for Astro files. Speed and formatting not measured again                                                            |
| 2026-12-29 | `1.5.0+9749a871a` | 7 of 358              | #139: `init --fast` checks JSON, Markdown, and YAML files. Sorted the 91 rules for data files: 38 to `bun fmt`, 33 checked, 20 lost                                                                                                                |
| 2026-12-29 | `1.5.0+9749a871a` | 7 of 358              | Release 0.2.1. Counted again, no change. Checked the published packages with `init --fast` in an empty project: file types, component scripts, data files, and disable comments. `init` installed ast-grep 0.51.4, and the YAML rules work with it |
| 2026-12-30 | `1.5.0+9749a871a` | 7 of 358              | Release 0.3.0. Counted again, no change. Checked the published packages with `init --fast` in an empty project, as for 0.2.1, and upgraded a 0.2.2 project. The YAML rules report the same with ast-grep 0.51.4 as with 0.45.3                     |
