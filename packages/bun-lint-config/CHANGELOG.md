# Changelog

## [3.1.1](https://github.com/pleaseai/code-style/compare/bun-lint-config-v3.1.0...bun-lint-config-v3.1.1) (2026-12-29)


### Bug Fixes

* **cli:** list jsonc and yaml rule names of disable comments in doctor ([#164](https://github.com/pleaseai/code-style/issues/164)) ([67d0de6](https://github.com/pleaseai/code-style/commit/67d0de68408d8a6763fadfc3ae9d53b286396fdd)), refs [#158](https://github.com/pleaseai/code-style/issues/158)

## [3.1.0](https://github.com/pleaseai/code-style/compare/bun-lint-config-v3.0.0...bun-lint-config-v3.1.0) (2026-12-29)


### Features

* check JSON, Markdown, and YAML files in the fast lint mode ([#150](https://github.com/pleaseai/code-style/issues/150)) ([c5cb31d](https://github.com/pleaseai/code-style/commit/c5cb31de65275ed7f978cb640d52b9c08db433a5))

## [3.0.0](https://github.com/pleaseai/code-style/compare/bun-lint-config-v2.4.0...bun-lint-config-v3.0.0) (2026-12-29)


### ⚠ BREAKING CHANGES

* **deps:** test/no-only-tests is replaced by test/no-focused-tests. Rename it in eslint-disable comments and in rules. antfu 11 can also report new auto-fixable style errors.

### Miscellaneous Chores

* **deps:** upgrade @antfu/eslint-config to 11 ([#152](https://github.com/pleaseai/code-style/issues/152)) ([8489646](https://github.com/pleaseai/code-style/commit/84896467fa0a8c369f32d059f5ddeeb5bf222e95))

## [2.4.0](https://github.com/pleaseai/code-style/compare/bun-lint-config-v2.3.0...bun-lint-config-v2.4.0) (2026-12-29)


### Features

* report eslint-disable comments that do not work in the fast lint mode ([#147](https://github.com/pleaseai/code-style/issues/147)) ([efae98b](https://github.com/pleaseai/code-style/commit/efae98b464e5516b04b596d45c5fca19fac5aa34))

## [2.3.0](https://github.com/pleaseai/code-style/compare/bun-lint-config-v2.2.0...bun-lint-config-v2.3.0) (2026-12-28)


### Features

* lint the scripts of vue, svelte, and astro files in the fast lint mode ([#144](https://github.com/pleaseai/code-style/issues/144)) ([4413033](https://github.com/pleaseai/code-style/commit/4413033416bed5bff6c39dc648bf74b9903cd78c))

## [2.2.0](https://github.com/pleaseai/code-style/compare/bun-lint-config-v2.1.0...bun-lint-config-v2.2.0) (2026-12-28)


### Features

* add an opt-in plugin mode to the fast lint setup ([#137](https://github.com/pleaseai/code-style/issues/137)) ([db02b49](https://github.com/pleaseai/code-style/commit/db02b493a73b651c3646e5b7a7feda6f1a3f8577))

## [2.1.0](https://github.com/pleaseai/code-style/compare/bun-lint-config-v2.0.1...bun-lint-config-v2.1.0) (2026-12-27)


### Features

* **bun-lint-config:** add formatter settings for the fast lint mode ([#132](https://github.com/pleaseai/code-style/issues/132)) ([3ee853f](https://github.com/pleaseai/code-style/commit/3ee853f3af6d8056c3e896e43ced0352325215d1)), refs [#127](https://github.com/pleaseai/code-style/issues/127)
* set up the fast lint mode with please-style init ([#134](https://github.com/pleaseai/code-style/issues/134)) ([3614ae7](https://github.com/pleaseai/code-style/commit/3614ae713077f6ce21882ce633af111efc6146fc)), refs [#127](https://github.com/pleaseai/code-style/issues/127)

## [2.0.1](https://github.com/pleaseai/code-style/compare/bun-lint-config-v2.0.0...bun-lint-config-v2.0.1) (2026-12-21)


### Bug Fixes

* **bun-lint-config:** stop completePairs from copying pair entries across file groups ([#123](https://github.com/pleaseai/code-style/issues/123)) ([f5f9c0e](https://github.com/pleaseai/code-style/commit/f5f9c0e0a84efed03dcf0f0ff3be52b1850bae81))

## [2.0.0](https://github.com/pleaseai/code-style/compare/bun-lint-config-v1.0.0...bun-lint-config-v2.0.0) (2026-12-19)


### ⚠ BREAKING CHANGES

* **eslint-config:** with canonicalPluginNames, import/* rules come from eslint-plugin-import-lite. import/consistent-type-specifier-style takes 'top-level' / 'inline' again instead of 'prefer-top-level' / 'prefer-inline', import/no-duplicates no longer resolves paths, and an import/resolver setting is no longer read; use the import-x/* resolver keys for strict's import/no-self-import. eslint-plugin-import can be uninstalled.

### Features

* **eslint-config:** keep eslint-plugin-import-lite under canonicalPluginNames ([#121](https://github.com/pleaseai/code-style/issues/121)) ([de47281](https://github.com/pleaseai/code-style/commit/de47281e864555d228ff5a19337800c762f4d4b6))

## 1.0.0 (2026-12-19)


### Features

* **bun-lint-config:** add bun lint config generated from @pleaseai/eslint-config ([#64](https://github.com/pleaseai/code-style/issues/64)) ([23dd5cd](https://github.com/pleaseai/code-style/commit/23dd5cd35767ae0e3c5588e6df052d653c7b0b1f))


### Bug Fixes

* **bun-lint-config:** generate lint.toml from the eslint-config source instead of its dist ([#113](https://github.com/pleaseai/code-style/issues/113)) ([c45020f](https://github.com/pleaseai/code-style/commit/c45020f2e93ba3821641eededdd6d23d51cfe3ab)), closes [#56](https://github.com/pleaseai/code-style/issues/56)
