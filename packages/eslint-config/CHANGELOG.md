# Changelog

## [0.4.0](https://github.com/pleaseai/code-style/compare/eslint-config-v0.3.0...eslint-config-v0.4.0) (2026-12-29)


### ⚠ BREAKING CHANGES

* **deps:** test/no-only-tests is replaced by test/no-focused-tests. Rename it in eslint-disable comments and in rules. antfu 11 can also report new auto-fixable style errors.

### Miscellaneous Chores

* **deps:** upgrade @antfu/eslint-config to 11 ([#152](https://github.com/pleaseai/code-style/issues/152)) ([8489646](https://github.com/pleaseai/code-style/commit/84896467fa0a8c369f32d059f5ddeeb5bf222e95))

## [0.3.0](https://github.com/pleaseai/code-style/compare/eslint-config-v0.2.0...eslint-config-v0.3.0) (2026-12-19)


### ⚠ BREAKING CHANGES

* **eslint-config:** with canonicalPluginNames, import/* rules come from eslint-plugin-import-lite. import/consistent-type-specifier-style takes 'top-level' / 'inline' again instead of 'prefer-top-level' / 'prefer-inline', import/no-duplicates no longer resolves paths, and an import/resolver setting is no longer read; use the import-x/* resolver keys for strict's import/no-self-import. eslint-plugin-import can be uninstalled.

### Features

* **eslint-config:** keep eslint-plugin-import-lite under canonicalPluginNames ([#121](https://github.com/pleaseai/code-style/issues/121)) ([de47281](https://github.com/pleaseai/code-style/commit/de47281e864555d228ff5a19337800c762f4d4b6))

## [0.2.0](https://github.com/pleaseai/code-style/compare/eslint-config-v0.1.3...eslint-config-v0.2.0) (2026-12-19)


### ⚠ BREAKING CHANGES

* **deps:** antfu 10 enables antfu/reasonable-newline and stabilizes consistent-list-newline, so consumers may see new auto-fixable style errors.

### Bug Fixes

* **eslint-config:** accept canary Bun builds newer than 1.4.4 for formatters.markdown: 'bun' ([#109](https://github.com/pleaseai/code-style/issues/109)) ([e3d0c81](https://github.com/pleaseai/code-style/commit/e3d0c8178467b29e60e2ffc8a95bf16ef6fb7192))
* **eslint-config:** keep import-lite's plugin object under strict so bun lint accepts the config ([#107](https://github.com/pleaseai/code-style/issues/107)) ([0b5420f](https://github.com/pleaseai/code-style/commit/0b5420f18601392e0f2f6650dcbfc9dac2045d02))


### Miscellaneous Chores

* **deps:** upgrade @antfu/eslint-config to 10 ([#115](https://github.com/pleaseai/code-style/issues/115)) ([1edbdf5](https://github.com/pleaseai/code-style/commit/1edbdf5206508be55fb7abfa06373b17834a49c9))

## [0.1.3](https://github.com/pleaseai/code-style/compare/eslint-config-v0.1.2...eslint-config-v0.1.3) (2026-11-22)


### Features

* **eslint-config:** add opt-in `strict` rule set ([#97](https://github.com/pleaseai/code-style/issues/97)) ([b8c65b3](https://github.com/pleaseai/code-style/commit/b8c65b39e15716ed0692ac101e19be2881308bad))
* **eslint-config:** opt-in bun fmt Markdown formatter (formatters.markdown: 'bun') ([#92](https://github.com/pleaseai/code-style/issues/92)) ([aa0552c](https://github.com/pleaseai/code-style/commit/aa0552c14c2e7584b09ca56eeb7f15a0ad7967f9))


### Bug Fixes

* **eslint-config:** reject canary and debug Bun builds for formatters.markdown: 'bun' ([#94](https://github.com/pleaseai/code-style/issues/94)) ([0839046](https://github.com/pleaseai/code-style/commit/0839046b09ce3a6bdfc607005acb4bf6d58a3d24))

## [0.1.2](https://github.com/pleaseai/code-style/compare/eslint-config-v0.1.1...eslint-config-v0.1.2) (2026-11-20)


### Features

* **eslint-config:** vendor anti-slop quality rules as an opt-in option ([#85](https://github.com/pleaseai/code-style/issues/85)) ([6d7129b](https://github.com/pleaseai/code-style/commit/6d7129b6e84648ea01354a90a10b7feafb89ca92)), closes [#77](https://github.com/pleaseai/code-style/issues/77)

## [0.1.1](https://github.com/pleaseai/code-style/compare/eslint-config-v0.1.0...eslint-config-v0.1.1) (2026-11-19)


### Features

* **eslint-config:** add opt-in canonicalPluginNames for bun lint native rules ([#61](https://github.com/pleaseai/code-style/issues/61)) ([5454e2d](https://github.com/pleaseai/code-style/commit/5454e2d9b40a6feb3ca63637226c6215e866d72c))
* **eslint-config:** turn antislop on by default when its plugins are installed ([#79](https://github.com/pleaseai/code-style/issues/79)) ([f3b618c](https://github.com/pleaseai/code-style/commit/f3b618c215acfaed7a585d5470d605aae9d17545)), closes [#76](https://github.com/pleaseai/code-style/issues/76)


### Bug Fixes

* **eslint-config:** skip antislop no-em-dash on file types without a parser ([#78](https://github.com/pleaseai/code-style/issues/78)) ([21bf0d3](https://github.com/pleaseai/code-style/commit/21bf0d31882ff66e4d0497b8bd9043da9ee8759c)), closes [#76](https://github.com/pleaseai/code-style/issues/76)

## [0.1.0](https://github.com/pleaseai/code-style/compare/eslint-config-v0.0.4...eslint-config-v0.1.0) (2026-10-13)


### ⚠ BREAKING CHANGES

* **deps:** @pleaseai/eslint-config now requires eslint ^10.4.0. ESLint 9 is no longer supported.

### Miscellaneous Chores

* **deps:** update dependencies within semver ranges across workspaces ([#41](https://github.com/pleaseai/code-style/issues/41)) ([1858fcd](https://github.com/pleaseai/code-style/commit/1858fcdd7b0c6112b4638473b521e461ef390ba4))

## [0.0.4](https://github.com/pleaseai/code-style/compare/eslint-config-v0.0.3...eslint-config-v0.0.4) (2026-06-01)


### Bug Fixes

* pin dist output extensions so published packages resolve ([#19](https://github.com/pleaseai/code-style/issues/19)) ([116a92b](https://github.com/pleaseai/code-style/commit/116a92b960547b948e4e50c11a7b52d2b25eec83))

## [0.0.3](https://github.com/pleaseai/code-style/compare/eslint-config-v0.0.2...eslint-config-v0.0.3) (2026-04-02)


### Features

* **eslint-config:** enable lessOpinionated with top-level-function ([22856e0](https://github.com/pleaseai/code-style/commit/22856e0b9fda837fcaaaf11f72c51de4f646c916))
* **eslint-config:** update @antfu/eslint-config to v8 ([a4b10e7](https://github.com/pleaseai/code-style/commit/a4b10e7557c517ec8422034fb5cb805d715e09a3))

## [0.0.2](https://github.com/pleaseai/code-style/compare/eslint-config-v0.0.1...eslint-config-v0.0.2) (2026-03-26)


### Features

* **eslint-config:** add package-json recommended export ([bebd1ec](https://github.com/pleaseai/code-style/commit/bebd1ec2cb1cbf7ec40318694e760e92932e2fd9))
