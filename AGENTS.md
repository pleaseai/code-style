<!-- eslint-disable markdown/no-multiple-h1 -- turbo-managed block below adds its own H1 -->

# @pleaseai/code-style

Monorepo providing shared code style configurations for PleaseAI projects.

## Tech Stack

- Tool versions: mise (`mise.toml` pins node 24 + bun 1.5.0; `mise trust && mise install`)
- Package manager: bun (>=1.4.4)
- Build orchestration: Turborepo
- Module system: ESM only (`"type": "module"`)
- Node: >=22.0.0
- TypeScript target: ES2022, moduleResolution: bundler

## Packages

| Package                     | Path                       | Build                              |
| --------------------------- | -------------------------- | ---------------------------------- |
| `@pleaseai/code-style`      | `packages/cli`             | tsdown                             |
| `@pleaseai/eslint-config`   | `packages/eslint-config`   | tsdown                             |
| `@pleaseai/prettier-config` | `packages/perttier-config` | none (JSON only)                   |
| `@pleaseai/editorconfig`    | `packages/editorconfig`    | none (static file)                 |
| `@pleaseai/ast-grep-config` | `packages/ast-grep-config` | none (ast-grep YAML rules)         |
| `@pleaseai/bun-lint-config` | `packages/bun-lint-config` | none (committed `*.toml` settings) |

## Commands

- `bun install` - Install dependencies
- `bun run build` - Build all packages via Turborepo
- `bun run lint` - Lint repo (dogfoods own eslint-config)
- `bun run lint:fix` - Lint with auto-fix

## Architecture

- `packages/eslint-config` wraps `@antfu/eslint-config` with PleaseAI defaults (2-space indent, single quotes, no semi)
- `packages/eslint-config/src/package-json.ts` exports `eslint-plugin-package-json` configs
- Root `eslint.config.ts` dogfoods `@pleaseai/eslint-config`, importing its source (`packages/eslint-config/src/index`) so lint needs no build
- `packages/ast-grep-config` holds the ADR-0022 (engineering-standards) layer-2 ast-grep rules in `rules/<lang>/<id>.yml` (each with a sibling `<id>.md` README, rule tests in `rule-tests/`) and the layer-3 extraction rules in `extract/` (never in `ruleDirs`); `@ast-grep/cli` is a peer. `quality/` holds the opt-in ports of the ESLint `quality/*` rules: never list it in this package's `sgconfig.yml` or the CLI's generated config (projects opt in from their own `sgconfig.yml`), keep the `ts-`, `tsx-`, and `js-` file of a rule in step by hand, and list every case a rule misses under `## Known gaps` in its guide (`test/quality-parity.test.ts` compares the rules with the ESLint versions on the upstream cases and fails on a false positive or an unlisted miss). Run `bun run test` in the package (`ast-grep test` + the bun tests). `yaml/` holds the rules for YAML files of the fast lint mode, run through their own `yaml.sgconfig.yml`: errors, unlike the rest, and never listed in `sgconfig.yml` or the CLI's generated config; `test/yaml.test.ts` compares them with ESLint and checks the `## Known gaps` of their guides
- `packages/bun-lint-config` ships `lint.toml`, the `bunfig.toml` `[lint]` tables generated from `@pleaseai/eslint-config` (`canonicalPluginNames: true`) by `bun run generate` (`src/generate.ts`; `src/sources.ts` imports the eslint-config source, so it needs no build), keeping only the rules in `builtin-rules.json` (plus the rules `src/rule-map.ts` maps onto a native rule, whose target the source owns), a committed snapshot of `bun lint`'s native rules (`bun run update-rules`, which runs the Bun on `PATH` and needs 1.5.0 or later; set `BUN_LINT_BIN` to use another Bun build). The same run writes `lint-fmt.toml`: `lint.toml` without the rules in `src/formatter-rules.ts`, for projects that format with `bun fmt` and the hand-written `fmt.toml` (`[fmt]`). Both `lint-fmt.toml` and `lint-plugins.toml` end with one override each for the scripts of Vue, Svelte, and Astro files, which only the second `bun lint` command of the fast mode reads; `src/component-rules.ts` has its options, the rules left out, and the known differences, and `test/component-parity.test.ts` compares each rule with ESLint. It also writes `lint-plugins.toml`, `lint-fmt.toml` plus the rules that `bun lint` runs from the original ESLint plugins, and `strict.toml`, the rules of the `strict` option. It also writes `rule-names.json` (`src/rule-names.ts`), the ESLint rule names that `bun lint` ignores in disable comments with the name to use, one pair of lists for JS and TS files, one for component files, and `data` for JSON and YAML files (JSON names that no comment turns off are `null`); `doctor` reads it from the project's installed package (`packages/cli/src/disable-comments.ts`), and `test/rule-names.test.ts` checks each name with `bun lint`. `src/plugin-rules.ts` lists the plugins, the rules left out, and the known differences; `test/plugin-parity.test.ts` compares each rule with ESLint on the code in `test/plugin-cases/` (write new cases yourself, never copy them from `eslint-plugin-sonarjs`, which is LGPL). The packages those plugins need are in `pluginPackages` of `package.json`, not in `peerDependencies`, which make npm fail for projects with other versions. Tests fail when a generated file is stale, so regenerate after changing eslint-config; the tests that run `bun fmt` and `bun lint` are skipped on Bun older than 1.5.0. The CLI's `bun-lint-config` tool writes `lint.toml` into `bunfig.toml` as a marker block; `init --fast` (fast lint mode, `packages/cli/src/fast-mode.ts`) writes `lint-fmt.toml` and `fmt.toml` into the same block, starting with the mode comment by which `init`, `update`, and `doctor` recognize the mode, and the package scripts of `packages/cli/src/fast-scripts.ts`, whose lint commands depend on whether the project has component files (`fast-files.ts`) and always include the checks of JSON, Markdown, and YAML files, with the paths of the installed packages; with `--plugins` (`packages/cli/src/fast-plugins.ts`), it installs the `pluginPackages` and writes `lint-plugins.toml` in place of `lint-fmt.toml`. The hand-written `data.config.mjs` and `data.toml` (an empty `bunfig.toml`) are the settings of the `bun lint --flavor eslint` command that checks JSON and Markdown files in the fast mode without the `@eslint/*` packages; `src/data-rules.ts` gives every data file rule of the ESLint config a group (`bun fmt` replaces it, a command checks it, or it is lost, with the reason), and `test/data-files.test.ts` fails for a rule without one. `bun run coverage` reports how the eslint-config rules are covered by `bun lint`, ast-grep, and `bun fmt`, including the remaining gaps; `docs/research/eslint-replacement.md` tracks the result.
- `packages/cli/src/check/` is the `please-style check` path checker (layer 3). It resolves the `@ast-grep/cli` binary from the checked project first, then from the CLI's own install (`src/check/ast-grep.ts`), and the `extract/` rules from the CLI's own `@pleaseai/ast-grep-config` copy first (the project's copy is a last resort). `@pleaseai/ast-grep-config` is a regular `dependency` of the CLI; `@ast-grep/cli` is an optional peer of both packages (never a `dependency`, so installs do not download the native binary), installed explicitly only when the user selects the ast-grep tool. Tests live in `packages/cli/test/` mirroring `src/`, shared helpers in `test/test-utils/` (the CLI dogfoods its own rule)

## Code Style

- Follow @antfu/eslint-config conventions: no semicolons, single quotes, 2-space indent
- ESM imports only, no CommonJS

## Release

- Uses release-please (Google) for automated versioning and changelogs
- Config: `release-please-config.json` + `.release-please-manifest.json`
- Publishing: GitHub Actions workflow publishes to npm on release

## Docs Site

- Located at `apps/docs/` (`@pleaseai/code-style-docs`): [Nimbus](https://github.com/cloudflare/nimbus) (Astro 7 + Tailwind v4), static output deployed to the Cloudflare Pages project `code-style`
- Bun workspace member (`apps/*`); `bun run build` (turbo) builds it to `apps/docs/dist/`
- Dev / build / deploy: `bun run docs:dev`, `bun run docs:build`, `bun run docs:deploy` (`wrangler pages deploy`)
- Checks inside `apps/docs`: `bun run typecheck` (`astro check`), `bun run lint:docs` (Nimbus prose/MDX lint)
- Content: `apps/docs/src/content/docs/{en,ko}/` (MDX). Every page must exist in both locales at the same path; order pages with `sidebar.order` frontmatter
- i18n is wired by hand with Astro's i18n routing: `apps/docs/src/i18n/` (locales, UI strings, translation lookup), `<html lang>` + `hreflang` in `BaseLayout.astro`, language switcher in `Header.astro`
- Nimbus is pre-1.0: keep its dependencies pinned to exact versions; upgrade from `apps/docs` with `npx @cloudflare/nimbus-docs migrate` / `outdated` / `diff` (see `apps/docs/AGENT.md`)
- ADRs: `docs/adr/` (current: `0003-migrate-docs-to-nimbus.md`)

## Gotchas

- `packages/perttier-config` directory is intentionally(?) misspelled; do not rename without coordinating release-please config, CI workflows, and npm package name
- `bunfig.toml` sets `linker = "hoisted"`, introduced for the former Docus site (Bun 1.3.2+ defaults to the `isolated` linker in workspaces, which broke Nitro's `rollup-plugin-inject` on Docus's raw `.ts` files). The Nimbus site has not been verified without it, so keep it until removing it is tested across all workspace packages.
- `apps/docs/src/components/ui/**` and `apps/docs/src/layouts/DocsLayout.astro` are kept as close to upstream Nimbus as possible and excluded from ESLint, so `nimbus-docs diff --apply` / `nimbus-docs add <slug> --overwrite` can update them. Local edits are limited to `aside`, `card`, `pagination`, and `search` (links and i18n strings from `src/i18n/locales.ts`); merge those by hand on upgrade.
- Docs URLs are file-style (`build.format: 'file'`, `trailingSlash: 'never'`): `/en/cli` is served from `en/cli.html`. Don't switch to directory format; Cloudflare Pages would redirect `/en/cli` to `/en/cli/`.

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

<!-- please:knowledge v1 -->

## Project Knowledge

Consult these files for project context before exploring the codebase.
For full file listing with workspace artifacts, use `Skill("please:project-knowledge")`.

### Project Documents

- `SECURITY.md`: Security policies, authentication, authorization
- `CONTRIBUTING.md`: Contribution guide, code review process

### Domain Knowledge (docs/knowledge/)

- `product.md`: Product vision, goals, target users
- `product-guidelines.md`: Branding, UX principles, design system
- `tech-stack.md`: Technology choices with rationale
- `workflow.md`: Task lifecycle, testing policy, quality gates, dev commands

### Decision Records

- `docs/adr/`: Architecture Decision Records (ADR)

<!-- /please:knowledge -->
