# Changelog

## [0.3.0](https://github.com/pleaseai/code-style/compare/code-style-v0.2.2...code-style-v0.3.0) (2026-12-29)


### ⚠ BREAKING CHANGES

* @ast-grep/cli 0.45 is no longer supported. Install @pleaseai/ast-grep-config and "@ast-grep/cli@^0.51.4" together, because npm fails with ERESOLVE when only one of them changes. ast-grep now rejects unknown top-level keys in rule files, and needs --allow-custom-languages for custom language libraries.

### Features

* support @ast-grep/cli 0.51 instead of 0.45 ([#165](https://github.com/pleaseai/code-style/issues/165)) ([44e84bc](https://github.com/pleaseai/code-style/commit/44e84bcabe3dd38c91f6418c6fc6a4f1f800f362))

## [0.2.2](https://github.com/pleaseai/code-style/compare/code-style-v0.2.1...code-style-v0.2.2) (2026-12-29)


### Bug Fixes

* **cli:** list jsonc and yaml rule names of disable comments in doctor ([#164](https://github.com/pleaseai/code-style/issues/164)) ([67d0de6](https://github.com/pleaseai/code-style/commit/67d0de68408d8a6763fadfc3ae9d53b286396fdd)), refs [#158](https://github.com/pleaseai/code-style/issues/158)
* install @ast-grep/cli in the supported range ([#160](https://github.com/pleaseai/code-style/issues/160)) ([70dcfd1](https://github.com/pleaseai/code-style/commit/70dcfd11cf5b9e43922885014c57078f747aa4f4))

## [0.2.1](https://github.com/pleaseai/code-style/compare/code-style-v0.2.0...code-style-v0.2.1) (2026-12-29)


### Features

* check JSON, Markdown, and YAML files in the fast lint mode ([#150](https://github.com/pleaseai/code-style/issues/150)) ([c5cb31d](https://github.com/pleaseai/code-style/commit/c5cb31de65275ed7f978cb640d52b9c08db433a5))

## [0.2.0](https://github.com/pleaseai/code-style/compare/code-style-v0.1.9...code-style-v0.2.0) (2026-12-29)


### ⚠ BREAKING CHANGES

* **deps:** test/no-only-tests is replaced by test/no-focused-tests. Rename it in eslint-disable comments and in rules. antfu 11 can also report new auto-fixable style errors.

### Miscellaneous Chores

* **deps:** upgrade @antfu/eslint-config to 11 ([#152](https://github.com/pleaseai/code-style/issues/152)) ([8489646](https://github.com/pleaseai/code-style/commit/84896467fa0a8c369f32d059f5ddeeb5bf222e95))

## [0.1.9](https://github.com/pleaseai/code-style/compare/code-style-v0.1.8...code-style-v0.1.9) (2026-12-29)


### Features

* report eslint-disable comments that do not work in the fast lint mode ([#147](https://github.com/pleaseai/code-style/issues/147)) ([efae98b](https://github.com/pleaseai/code-style/commit/efae98b464e5516b04b596d45c5fca19fac5aa34))

## [0.1.8](https://github.com/pleaseai/code-style/compare/code-style-v0.1.7...code-style-v0.1.8) (2026-12-28)


### Features

* lint the scripts of vue, svelte, and astro files in the fast lint mode ([#144](https://github.com/pleaseai/code-style/issues/144)) ([4413033](https://github.com/pleaseai/code-style/commit/4413033416bed5bff6c39dc648bf74b9903cd78c))

## [0.1.7](https://github.com/pleaseai/code-style/compare/code-style-v0.1.6...code-style-v0.1.7) (2026-12-28)


### Features

* add an opt-in plugin mode to the fast lint setup ([#137](https://github.com/pleaseai/code-style/issues/137)) ([db02b49](https://github.com/pleaseai/code-style/commit/db02b493a73b651c3646e5b7a7feda6f1a3f8577))

## [0.1.6](https://github.com/pleaseai/code-style/compare/code-style-v0.1.5...code-style-v0.1.6) (2026-12-27)


### Features

* set up the fast lint mode with please-style init ([#134](https://github.com/pleaseai/code-style/issues/134)) ([3614ae7](https://github.com/pleaseai/code-style/commit/3614ae713077f6ce21882ce633af111efc6146fc)), refs [#127](https://github.com/pleaseai/code-style/issues/127)

## [0.1.5](https://github.com/pleaseai/code-style/compare/code-style-v0.1.4...code-style-v0.1.5) (2026-12-19)


### Features

* **bun-lint-config:** add bun lint config generated from @pleaseai/eslint-config ([#64](https://github.com/pleaseai/code-style/issues/64)) ([23dd5cd](https://github.com/pleaseai/code-style/commit/23dd5cd35767ae0e3c5588e6df052d653c7b0b1f))

## [0.1.4](https://github.com/pleaseai/code-style/compare/code-style-v0.1.3...code-style-v0.1.4) (2026-11-22)


### Features

* **eslint-config:** add opt-in `strict` rule set ([#97](https://github.com/pleaseai/code-style/issues/97)) ([b8c65b3](https://github.com/pleaseai/code-style/commit/b8c65b39e15716ed0692ac101e19be2881308bad))
* **eslint-config:** opt-in bun fmt Markdown formatter (formatters.markdown: 'bun') ([#92](https://github.com/pleaseai/code-style/issues/92)) ([aa0552c](https://github.com/pleaseai/code-style/commit/aa0552c14c2e7584b09ca56eeb7f15a0ad7967f9))

## [0.1.3](https://github.com/pleaseai/code-style/compare/code-style-v0.1.2...code-style-v0.1.3) (2026-11-20)


### Features

* **cli:** report missing antislop plugins in doctor and offer to install them in update ([#89](https://github.com/pleaseai/code-style/issues/89)) ([e78cb93](https://github.com/pleaseai/code-style/commit/e78cb93a4cce7c11cbf1ec8910c3b5dce4b44151))

## [0.1.2](https://github.com/pleaseai/code-style/compare/code-style-v0.1.1...code-style-v0.1.2) (2026-11-19)


### Features

* **cli:** add --locale and deprecate --lang ko|en ([#68](https://github.com/pleaseai/code-style/issues/68)) ([8a7ca6d](https://github.com/pleaseai/code-style/commit/8a7ca6d393fc44b89478285da393a95e6a6bd3a6))
* **cli:** detect project languages and select rule guides with --lang ([#69](https://github.com/pleaseai/code-style/issues/69)) ([b4d3274](https://github.com/pleaseai/code-style/commit/b4d32742f6e304ac548c6ce67257c22b5ce2f993)), closes [#65](https://github.com/pleaseai/code-style/issues/65)
* **cli:** split rules into per-language guides ([#66](https://github.com/pleaseai/code-style/issues/66)) ([147dc0e](https://github.com/pleaseai/code-style/commit/147dc0ed62076361f88f9207de240880de9d9e5b))
* **cli:** title the AGENTS.md block Passion Factory Code Style ([#67](https://github.com/pleaseai/code-style/issues/67)) ([ef4e526](https://github.com/pleaseai/code-style/commit/ef4e52670687b7427c7e42bf5fd4c7192d7eb1a3))
* **cli:** work without package.json and copy rule guides into .agents/code-style ([#70](https://github.com/pleaseai/code-style/issues/70)) ([93e3967](https://github.com/pleaseai/code-style/commit/93e3967a42e43f204e98124dd4bcfbd18de21348)), closes [#65](https://github.com/pleaseai/code-style/issues/65)
* **eslint-config:** turn antislop on by default when its plugins are installed ([#79](https://github.com/pleaseai/code-style/issues/79)) ([f3b618c](https://github.com/pleaseai/code-style/commit/f3b618c215acfaed7a585d5470d605aae9d17545)), closes [#76](https://github.com/pleaseai/code-style/issues/76)

## [0.1.1](https://github.com/pleaseai/code-style/compare/code-style-v0.1.0...code-style-v0.1.1) (2026-10-14)


### Bug Fixes

* **cli:** depend on @pleaseai/ast-grep-config with a caret range ([#52](https://github.com/pleaseai/code-style/issues/52)) ([8d24651](https://github.com/pleaseai/code-style/commit/8d24651e16984e224ccce6a3fdbf89035405496e))

## [0.1.0](https://github.com/pleaseai/code-style/compare/code-style-v0.0.3...code-style-v0.1.0) (2026-10-13)


### ⚠ BREAKING CHANGES

* **deps:** @pleaseai/eslint-config now requires eslint ^10.4.0. ESLint 9 is no longer supported.

### Features

* add @pleaseai/ast-grep-config rules and please-style check path checker ([#36](https://github.com/pleaseai/code-style/issues/36)) ([8aadb75](https://github.com/pleaseai/code-style/commit/8aadb75b8aa478688e66834f8c22cd4d5825844e))


### Bug Fixes

* **cli:** close Yarn Plug'n'Play and Kotlin Multiplatform gaps in please-style ([#48](https://github.com/pleaseai/code-style/issues/48)) ([2ef3049](https://github.com/pleaseai/code-style/commit/2ef30497d6908e900625fade8c38640bf581ffdb))
* **cli:** tighten please-style check heuristics deferred from [#36](https://github.com/pleaseai/code-style/issues/36) ([#42](https://github.com/pleaseai/code-style/issues/42)) ([42a5f65](https://github.com/pleaseai/code-style/commit/42a5f6521ee72b608c8198f24af57b6072fe9580)), closes [#37](https://github.com/pleaseai/code-style/issues/37)


### Miscellaneous Chores

* **deps:** update dependencies within semver ranges across workspaces ([#41](https://github.com/pleaseai/code-style/issues/41)) ([1858fcd](https://github.com/pleaseai/code-style/commit/1858fcdd7b0c6112b4638473b521e461ef390ba4))

## [0.0.3](https://github.com/pleaseai/code-style/compare/code-style-v0.0.2...code-style-v0.0.3) (2026-06-01)


### Bug Fixes

* pin dist output extensions so published packages resolve ([#19](https://github.com/pleaseai/code-style/issues/19)) ([116a92b](https://github.com/pleaseai/code-style/commit/116a92b960547b948e4e50c11a7b52d2b25eec83))

## [0.0.2](https://github.com/pleaseai/code-style/compare/code-style-v0.0.1...code-style-v0.0.2) (2026-04-11)


### Features

* **cli:** add @pleaseai/code-style CLI package ([a20d99a](https://github.com/pleaseai/code-style/commit/a20d99a67dd8163529a9f5b259855030cbed4de9))
