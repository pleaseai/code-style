# Changelog

## [0.2.0](https://github.com/pleaseai/code-style/compare/ast-grep-config-v0.1.5...ast-grep-config-v0.2.0) (2026-12-29)


### ⚠ BREAKING CHANGES

* @ast-grep/cli 0.45 is no longer supported. Install @pleaseai/ast-grep-config and "@ast-grep/cli@^0.51.4" together, because npm fails with ERESOLVE when only one of them changes. ast-grep now rejects unknown top-level keys in rule files, and needs --allow-custom-languages for custom language libraries.

### Features

* support @ast-grep/cli 0.51 instead of 0.45 ([#165](https://github.com/pleaseai/code-style/issues/165)) ([44e84bc](https://github.com/pleaseai/code-style/commit/44e84bcabe3dd38c91f6418c6fc6a4f1f800f362))

## [0.1.5](https://github.com/pleaseai/code-style/compare/ast-grep-config-v0.1.4...ast-grep-config-v0.1.5) (2026-12-29)


### Bug Fixes

* **cli:** list jsonc and yaml rule names of disable comments in doctor ([#164](https://github.com/pleaseai/code-style/issues/164)) ([67d0de6](https://github.com/pleaseai/code-style/commit/67d0de68408d8a6763fadfc3ae9d53b286396fdd)), refs [#158](https://github.com/pleaseai/code-style/issues/158)
* install @ast-grep/cli in the supported range ([#160](https://github.com/pleaseai/code-style/issues/160)) ([70dcfd1](https://github.com/pleaseai/code-style/commit/70dcfd11cf5b9e43922885014c57078f747aa4f4))

## [0.1.4](https://github.com/pleaseai/code-style/compare/ast-grep-config-v0.1.3...ast-grep-config-v0.1.4) (2026-12-29)


### Features

* check JSON, Markdown, and YAML files in the fast lint mode ([#150](https://github.com/pleaseai/code-style/issues/150)) ([c5cb31d](https://github.com/pleaseai/code-style/commit/c5cb31de65275ed7f978cb640d52b9c08db433a5))

## [0.1.3](https://github.com/pleaseai/code-style/compare/ast-grep-config-v0.1.2...ast-grep-config-v0.1.3) (2026-12-29)


### Features

* report eslint-disable comments that do not work in the fast lint mode ([#147](https://github.com/pleaseai/code-style/issues/147)) ([efae98b](https://github.com/pleaseai/code-style/commit/efae98b464e5516b04b596d45c5fca19fac5aa34))

## [0.1.2](https://github.com/pleaseai/code-style/compare/ast-grep-config-v0.1.1...ast-grep-config-v0.1.2) (2026-12-25)


### Features

* **ast-grep-config:** add opt-in quality rules ported from eslint-config ([#128](https://github.com/pleaseai/code-style/issues/128)) ([964b656](https://github.com/pleaseai/code-style/commit/964b656edf69dbc6b6176ec841c66cc62a8f09c4))

## [0.1.1](https://github.com/pleaseai/code-style/compare/ast-grep-config-v0.1.0...ast-grep-config-v0.1.1) (2026-11-22)


### Features

* **eslint-config:** add opt-in `strict` rule set ([#97](https://github.com/pleaseai/code-style/issues/97)) ([b8c65b3](https://github.com/pleaseai/code-style/commit/b8c65b39e15716ed0692ac101e19be2881308bad))
* **eslint-config:** opt-in bun fmt Markdown formatter (formatters.markdown: 'bun') ([#92](https://github.com/pleaseai/code-style/issues/92)) ([aa0552c](https://github.com/pleaseai/code-style/commit/aa0552c14c2e7584b09ca56eeb7f15a0ad7967f9))

## [0.1.0](https://github.com/pleaseai/code-style/compare/ast-grep-config-v0.0.1...ast-grep-config-v0.1.0) (2026-10-13)


### ⚠ BREAKING CHANGES

* **deps:** @pleaseai/eslint-config now requires eslint ^10.4.0. ESLint 9 is no longer supported.

### Features

* add @pleaseai/ast-grep-config rules and please-style check path checker ([#36](https://github.com/pleaseai/code-style/issues/36)) ([8aadb75](https://github.com/pleaseai/code-style/commit/8aadb75b8aa478688e66834f8c22cd4d5825844e))


### Bug Fixes

* **cli:** close Yarn Plug'n'Play and Kotlin Multiplatform gaps in please-style ([#48](https://github.com/pleaseai/code-style/issues/48)) ([2ef3049](https://github.com/pleaseai/code-style/commit/2ef30497d6908e900625fade8c38640bf581ffdb))
* **cli:** tighten please-style check heuristics deferred from [#36](https://github.com/pleaseai/code-style/issues/36) ([#42](https://github.com/pleaseai/code-style/issues/42)) ([42a5f65](https://github.com/pleaseai/code-style/commit/42a5f6521ee72b608c8198f24af57b6072fe9580)), closes [#37](https://github.com/pleaseai/code-style/issues/37)


### Miscellaneous Chores

* **deps:** update dependencies within semver ranges across workspaces ([#41](https://github.com/pleaseai/code-style/issues/41)) ([1858fcd](https://github.com/pleaseai/code-style/commit/1858fcdd7b0c6112b4638473b521e461ef390ba4))
