# @pleaseai/code-style

English | [한국어](./README.ko.md)

CLI that wires PleaseAI's shared code style into any project. It installs the
eslint/prettier/editorconfig/ast-grep/bun-lint packages and manages the `AGENTS.md`
rules block so AI coding assistants know how to write code that passes lint on
the first try. `please-style check` checks file names and test paths.

Inspired by [ultracite](https://github.com/haydenbleasel/ultracite) and
NaverPay's [`@naverpay/code-style-cli`](https://github.com/NaverPayDev/code-style).

## Usage

From the root of your project. A `package.json` is optional: without one (Gradle,
pubspec or Cargo-only projects) `init` offers only the AGENTS.md block and its guides:

```bash
bunx @pleaseai/code-style         # same as `init`
bunx @pleaseai/code-style init    # interactive setup
bunx @pleaseai/code-style init --fast  # set up the fast lint mode instead of ESLint
bunx @pleaseai/code-style update  # re-apply the AGENTS.md rules block and its guides
bunx @pleaseai/code-style doctor  # check current project status
bunx @pleaseai/code-style check   # check file names and test paths (ADR-0022)
```

Also works with `npx`, `pnpm dlx`, and `yarn dlx`.

## What it does

The `init` command:

1. Detects your package manager (bun → pnpm → yarn → npm, based on lockfile).
2. In a project with a `package.json`, asks whether to set up ESLint or the
   [fast lint mode](#fast-lint-mode), which has a fixed set of tools.
3. For ESLint, shows a checkbox UI listing PleaseAI code-style tools; already-installed
   ones are labelled `(installed)` / `(설치됨)`.
4. Installs the packages as dev dependencies.
5. Writes / updates the corresponding config files.

### Supported tools

| Tool            | npm package(s)                               | Config file                                   |
| --------------- | -------------------------------------------- | --------------------------------------------- |
| eslint-config   | `@pleaseai/eslint-config`, `eslint`          | `eslint.config.mjs`                           |
| prettier-config | `@pleaseai/prettier-config`, `prettier`      | `package.json#prettier`                       |
| editorconfig    | `@pleaseai/editorconfig`                     | `.editorconfig` (copied from `node_modules`)  |
| agents-md       | -                                            | `AGENTS.md` (marker-managed block)            |
| ast-grep        | `@pleaseai/ast-grep-config`, `@ast-grep/cli` | `sgconfig.yml`                                |
| bun-lint-config | `@pleaseai/bun-lint-config`                  | `bunfig.toml` `[lint]` (marker-managed block) |

`init --yes` applies every tool except **bun-lint-config**, which is opt-in:
`bun lint` is an alternative to ESLint, not an addition to it, so select it
yourself in the interactive `init`. `bun lint` needs Bun 1.5.0 or later. In a
project that already uses the [fast lint mode](#fast-lint-mode), `init --yes`
refreshes it, bun-lint-config included, and installs no ESLint or Prettier tools.

## Fast lint mode

`init --fast` sets up `bun lint` and `ast-grep scan` for linting and `bun fmt` for
formatting, without ESLint or Prettier. It is much faster and checks fewer rules.
It installs the **editorconfig**, **agents-md**, **ast-grep**, and
**bun-lint-config** tools, writes the lint and format settings into a managed block
in `bunfig.toml`, and adds `lint`, `lint:fix`, `format`, and `format:check` scripts
to `package.json`.

- It needs Bun 1.5.0 or later. On an older Bun, the `lint` script calls itself
  without end, so pin the version for your team and CI.
- It stops without changing anything when Bun is missing or too old, when an
  ESLint, Prettier, Oxlint, or Oxfmt config exists in the project, above it, or
  in a directory inside it that git and the mode do not ignore, when
  `bunfig.toml` has its own lint settings, or when the project has no
  `package.json` or uses Yarn Plug'n'Play.
- `init --fast --plugins` also turns on 122 rules that `bun lint` runs from ESLint
  plugins, and installs their packages. The lint is then slower. A later `init`
  keeps them on until you answer no in the interactive one.
- `lint` also finds mistakes in JSON, Markdown, and YAML files, such as duplicate keys
  and links to a heading that does not exist. `lint:fix` leaves these files alone.
- In a project with Vue, Svelte, or Astro files, the lint scripts also check the
  scripts in these files, but not the templates. Run `init` again after you add the
  first such file or remove the last one.
- Your own `[fmt]` table and `[[lint.overrides]]` tables after the block are kept.
- A later `init` or `update` keeps the mode, and `doctor` checks each part of it.

The [fast lint mode guide](https://code-style.pages.dev/en/fast-lint-mode) covers
CI, moving from ESLint, the rules the mode drops, and measured times.

## ast-grep rules

Selecting **ast-grep** installs
[`@pleaseai/ast-grep-config`](../ast-grep-config) and `@ast-grep/cli`, and
writes an `sgconfig.yml` that points ast-grep at the rules. Two commands check
a project; both only warn by default:

```bash
bunx ast-grep scan                    # default exports, error-file placement, in-source tests, …
bunx @pleaseai/code-style check       # file names, test paths, shared test helpers
bunx @pleaseai/code-style check --strict   # exit 1 on any finding (for CI once clean)
```

Every `ast-grep scan` warning names the rule's slug and links to a README
with the fix. See the
[`@pleaseai/ast-grep-config` README](../ast-grep-config/README.md) for the
structural rules. `please-style check` findings name their slug; each check is
described under [`please-style check`](#please-style-check).

Under Yarn Plug'n'Play (a `.pnp.cjs` or `.pnp.js` file in the project or an
enclosing workspace root), `init` does not write `sgconfig.yml` and prints a
warning instead: ast-grep reads rules from a directory, and Plug'n'Play keeps
packages in zip archives without `node_modules`. To use the rules, set
`nodeLinker: node-modules` in `.yarnrc.yml`, run `yarn install`, and run
`init` again. A project with its own installed
`node_modules/@pleaseai/ast-grep-config/rules` still gets `sgconfig.yml`, even
under an enclosing Plug'n'Play directory.

The same goes for the **editorconfig** tool: under Plug'n'Play `init` cannot
copy `.editorconfig` from `node_modules`, so it skips the file and prints the
command that copies it with Yarn's resolver:

```bash
yarn node -e "const fs = require('fs'); fs.copyFileSync(require.resolve('@pleaseai/editorconfig/.editorconfig'), '.editorconfig', fs.constants.COPYFILE_EXCL)"
```

The **bun-lint-config** tool writes the `[lint]` tables of
[`@pleaseai/bun-lint-config`](../bun-lint-config) into `bunfig.toml`, between
`# >>> @pleaseai/bun-lint-config` and `# <<< @pleaseai/bun-lint-config`
comments; `init` refreshes that block and keeps the rest of the file. If
`bunfig.toml` already sets lint options outside the block, `init` leaves the
file alone and asks you to remove them first. Next to an `eslint.config.*`
file `bun lint` reads that config and applies the `[lint]` keys on top of it,
so `init` warns when you pick both or when an `eslint.config.*` file already
exists. Under Plug'n'Play it skips the file; set `nodeLinker: node-modules` in
`.yarnrc.yml`, run `yarn install`, and run `init` again.

`please-style check` itself works under Plug'n'Play: `@pleaseai/ast-grep-config`
sets `preferUnplugged`, so Yarn installs it as a real directory that ast-grep
can read.

## `please-style check`

`check` is the layer-3 path checker of
[ADR-0022](https://github.com/chatbot-pf/engineering-standards/blob/main/docs/adr/0022-agent-navigable-code-organization-standard.md):
it covers what ast-grep cannot see (file names, test paths, and which helpers
are shared). It runs the extraction rules shipped in
[`@pleaseai/ast-grep-config`](../ast-grep-config) with the `ast-grep` binary
from `@ast-grep/cli`. The extraction rules are an internal detail of `check`
and must match this CLI's code, so they come from the CLI's own
`@pleaseai/ast-grep-config` dependency; the checked project's copy is used only
when the CLI's own cannot be resolved (it exists to provide the lint `rules/`
that `sgconfig.yml` points at).
The binary resolves from the checked project first, so the project's pinned
ast-grep version wins, then falls back to the CLI's own install. `@ast-grep/cli`
is an optional peer dependency of this package, so install it in the project;
the **ast-grep** tool in `init` does this:

```bash
bun add -D "@ast-grep/cli@^0.45.3"
```

```bash
bunx @pleaseai/code-style check            # check the current directory
bunx @pleaseai/code-style check packages/  # check a subdirectory
bunx @pleaseai/code-style check --json     # machine-readable output
bunx @pleaseai/code-style check --strict   # exit 1 on any finding
```

| Flag              | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `[path]`          | Directory to check (default: the current directory). Findings are limited to it, but packages are discovered from the enclosing project: the outermost marker (`package.json`, `pubspec.yaml`, `Cargo.toml`, Gradle or Maven file) up to the git top-level (outside git, the nearest marker below the home directory), so `check src/` still knows the test root. Finding paths stay relative to `[path]`; message paths and notice examples are relative to the project root |
| `--json`          | Print the result as JSON (`root`, `findings`, `notices`)                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `--strict`        | Exit 1 when there is any finding (default: warn only)                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `--config <file>` | Config file (default: `code-organization.json` in the enclosing project root, which is `<path>` when no marker is found above it)                                                                                                                                                                                                                                                                                                                                             |
| `--help`, `-h`    | Print the `check` usage                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

| Exit code | Meaning                                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `0`       | No findings, or warnings only (the default)                                                                                                 |
| `1`       | Findings, with `--strict`                                                                                                                   |
| `2`       | Usage or config error, or `@ast-grep/cli` cannot be resolved while a file needs extraction (a tree with no matching sources never needs it) |

What it checks:

- **`code-filename-matches-primary-symbol`** (TypeScript, Dart): a file with
  exactly one public symbol is named after it, compared in kebab-case
  (TypeScript) or snake_case (Dart). `errors.ts`/`errors.dart`, `index.ts`,
  config files, test files, `part of` files, generated Dart files, `__mocks__/`
  files, framework route files (`route.ts`, `middleware.ts`, `instrumentation.ts`, SvelteKit `+*.ts`), and Dart
  entrypoints under `bin/`, `tool/`, `example/` and `web/` are exempt. Kotlin and Java are covered by ktlint `standard:filename` and javac.
- **`test-path-derivable-from-source`**:
  - TypeScript: `src/foo/bar.ts` ↔ `test/foo/bar.test.ts` (or `tests/`,
    `.spec.ts`). With one source root the root name is dropped; with several
    (Nuxt 4: `app/`, `server/`, `shared/`; a Nuxt package without `app/` also
    accepts paths mirrored from the package root) it is kept:
    `server/utils/db.ts` ↔ `test/unit/server/utils/db.test.ts`.
  - Dart: `lib/a/b.dart` ↔ `test/a/b_test.dart`.
  - Kotlin/Java: `src/main/kotlin/…/Foo.kt` ↔ `src/test/kotlin/…/FooTest.kt`
    (same for `java`).
  - Kotlin Multiplatform: `src/<target>Test/kotlin/…/FooTest.kt` ↔
    `src/<any>Main/kotlin/…/Foo.kt` (`commonTest` ↔ `commonMain`, and an
    `iosTest` may target an intermediate `appleMain`).
  - An environment segment directly under the test root is allowed if it is on
    the closed list `unit`, `nuxt`, `browser`, `e2e`. A first segment on the
    list is tried both as an environment and as part of the mirrored path.
    Tests under `e2e/` are never derived.
  - Reported: tests with no matching source (orphans) and test files outside
    the test root. Sources without tests are never reported.
  - Rust: integration tests must be where Cargo finds them. The checker reads
    `cargo metadata --no-deps --format-version 1` and follows `mod`
    declarations, then reports `tests/**/*.rs` files Cargo never compiles
    (except `tests/common/` and submodules of a `tests/<name>/main.rs`
    target), and `#[test]` files no `mod` declaration reaches (a test
    attribute applied with `#[cfg_attr(…, test)]` counts too). Without
    `cargo`, Rust is skipped with a notice.
  - Files come from `git ls-files` (tracked plus untracked-not-ignored) or,
    outside a git work tree, a directory walk (which also skips build and
    dependency directories such as `node_modules/`). Third-party `vendor/` and
    `Pods/` directories are skipped in both modes.
- **`test-helpers-in-dedicated-location`**: a helper candidate (`mock*`,
  `createMock*`, `fake*`, `stub*`) declared outside the designated location is
  reported only when two or more test files import it. Designated locations:
  `<test-root>/test-utils/` (TypeScript), `test/helpers/` (Dart),
  `src/testFixtures/` (Kotlin/Java Gradle test fixtures), `tests/common/`
  (Rust; a non-`common` module pulled in by two or more test targets is
  reported).

### Supported syntax

`check` reads declarations with ast-grep extraction rules, not a full compiler.
Where the extraction cannot enumerate something, it withholds judgement instead
of guessing, and says so with a `notice:` line (text output) or an entry in
`notices` (`--json`, also echoed to stderr). Notices never change `findings`
or the exit code; only findings do, with `--strict`.

#### `code-filename-matches-primary-symbol`

Checked files: TypeScript `.ts`/`.mts`/`.cts`/`.tsx` and Dart `.dart` (plain
`.js` and `.vue` files are not read). Only **top-level** declarations count.

| Language        | Counts as a public symbol                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| TypeScript, TSX | `export` of a `function`, generator function, `class`, `abstract class`, `interface`, `type`, `enum`, function overload signature, `namespace`/`module` (the namespace, not its members; for a dotted `namespace Foo.Bar` the outermost name `Foo`), `const`/`let`/`var` binding; the same with `export declare`; `export { local }` and `export { local as name }` without a `from` clause, where `local` is declared in the file (a binding the file imports, as in `import { foo } from './foo'; export { foo }`, is a re-export) |
| Dart            | Non-underscore `class`, `mixin`, `enum`, named `extension`, function, getter, setter, `typedef`, and top-level variable (`var`, `final`, `const`)                                                                                                                                                                                                                                                                                                                                                                                    |

A file is judged only when it has exactly one such symbol. Several symbols, or
none, are not checked.

Files skipped **with a notice** (the check would otherwise judge them, but
their exports cannot be enumerated):

| Language        | Skipped form                                                                                                                                                                                                                                                                      | Reason in the notice         |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| TypeScript, TSX | `export { a } from '…'`, `export * from '…'`, `export * as ns from '…'`, `export import a = b.c`, `export { a }` of an imported binding                                                                                                                                           | `re-export`                  |
| TypeScript, TSX | `export default …`, `export { x as default }`, `export { default }`                                                                                                                                                                                                               | `default export`             |
| TypeScript, TSX | `export const { a } = obj`, `export const [a] = arr`                                                                                                                                                                                                                              | `destructured export`        |
| TypeScript, TSX | `export { x as "string name" }`                                                                                                                                                                                                                                                   | `string-literal export name` |
| TypeScript, TSX | a file under a `routes/` or `pages/` directory whose only export is a framework-reserved name: `Route` (TanStack Router), `GET`/`POST`/`PUT`/`PATCH`/`DELETE`/`HEAD`/`OPTIONS`/`ALL` (route handlers), `loader`, `action`. Elsewhere these names are judged like any other export | `framework-reserved export`  |
| Dart            | `export 'other.dart';`                                                                                                                                                                                                                                                            | `re-export`                  |
| Dart            | `part 'other.dart';` (generated `*.g.dart`/`*.freezed.dart` parts excluded; any other suffix such as `*.custom.dart` counts)                                                                                                                                                      | `library with parts`         |

The notice is aggregated per language, with the count and up to three sorted
example paths:

```text
notice: TypeScript: filename check skipped 4 file(s) whose exports cannot be enumerated (re-export, default export): src/a.ts, src/b.ts, src/c.ts, …
```

A file with two or more enumerated symbols is never judged, so it gets no
notice even if it also re-exports.

`export = x` is not extracted and gets no notice: TypeScript forbids an export
assignment in a module with other exported elements (TS2309), so it cannot
leave a file judged on a partial symbol list. A file with only `export = x` has
no extracted name and is not judged.

Exempt **by convention** (no finding, no notice):

- TypeScript: `*.d.ts`, `*.test.*`/`*.spec.*`, `index.*`, `errors.*`,
  `route.*`, `middleware.*`, `instrumentation.*`, `instrumentation-client.*`, `+*` files, `*.config.*`, anything under a
  `__mocks__/` directory, and anything under the package's test root (`test/`, `tests/`).
- Dart: `part of` files, files under `integration_test/`, `test_driver/`,
  `bin/`, `tool/`, `example/`, `web/` or the test root, `*_test.dart`,
  `errors.dart`, generator output named by its suffix (`*.g.dart`,
  `*.freezed.dart`, `*.mocks.dart`, `*.gr.dart`, `*.config.dart`,
  `*.gen.dart`, `*.chopper.dart`, `*.mapper.dart`, `*.gql.dart`,
  `*.graphql.dart`, `*.pb.dart`, `*.pbenum.dart`, `*.pbjson.dart`,
  `*.pbserver.dart`, `*.pbgrpc.dart`), and files whose first line is a generated-code header
  (`// GENERATED CODE` or `// File generated by`, as in `firebase_options.dart`).

Names are compared by a separator-free key: the name is split into words at
case changes and non-alphanumeric characters, lowercased and joined without a
separator. `GraphQLClient`, `graphql-client` and `graphql_client` all give
`graphqlclient`, so acronyms match whether or not the file splits them. The
suggested name in a finding is the symbol in kebab-case (TypeScript) or
snake_case (Dart), for example `parseURL` → `parse-url.ts`.

#### `test-path-derivable-from-source`

- TypeScript test files are `*.test.*`/`*.spec.*` with a `.ts`, `.tsx`, `.mts`,
  `.cts`, `.js`, `.jsx`, `.mjs` or `.cjs` extension. The source may be any of
  those plus `.vue`, `.svelte` or `.astro`, or `<stem>/index.<ext>`. Packages are directories with a
  `package.json` (one that lies under an enclosing package's `test/` or `tests/`
  is a fixture project: test data, not a package. Its files stay test-side of
  the enclosing package, and its own test files are skipped by this check with
  an aggregated notice); Nuxt projects (a `nuxt.config.*` next to it) use `app/`,
  `server/` and `shared/` as source roots. Without an `app/` directory (Nuxt 3, or
  `srcDir: '.'`) the package root is a source root too, so `composables/use-x.ts`
  ↔ `test/unit/composables/use-x.test.ts`.
- Dart packages are directories with a `pubspec.yaml` (one that lies under an
  enclosing package's `test/` is a fixture project, like in TypeScript: its test
  files are skipped with an aggregated notice and its files are neither helper
  candidates nor importers); tests are `*_test.dart` and sources live in
  `lib/`. `integration_test/` and `test_driver/` are not reported as outside
  the test root.
- Kotlin and Java modules are directories that contain `src/main|test|testFixtures/<lang>/`;
  tests are `*Test.kt`/`*Test.java`. A test may target a source in either main
  source set: `src/main/kotlin/…` (`.kt`, `.java`) or `src/main/java/…` (`.java`, `.kt`).
- A Kotlin module with `src/commonMain/kotlin/`, or with `src/<name>Main/kotlin/`
  sets and no `src/main|test|testFixtures/kotlin/`, is Kotlin Multiplatform:
  every `src/<name>Test/kotlin/` set is a test root and every
  `src/<name>Main/kotlin/` set (or its `java/` sibling) a source root.
  `androidInstrumentedTest`, `androidAndroidTest` and `integrationTest` do not
  mirror sources and are not checked; a `*Test.kt` inside a `*Main` set is
  reported as outside the test root. The helper check skips multiplatform
  modules (they have no `src/testFixtures/`).
- Test files that belong to no package or module (no enclosing `package.json`,
  `pubspec.yaml` or `src/<set>/<lang>/` directory) are not checked. This is
  reported as a notice, aggregated per language with the count and up to three
  sorted example paths:

  ```text
  notice: TypeScript: test-path check skipped 2 test file(s) outside any package (no package.json above them): a.test.ts, b.test.ts
  ```

Rust module resolution (to find test files Cargo never compiles):

| Form                                                                                                                                                                                                                                                                                                        | Handling                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mod x;`                                                                                                                                                                                                                                                                                                    | Loads `x.rs` or `x/mod.rs` next to the declaring file; from a plain `foo.rs` the base directory is `foo/`, from a crate root or `mod.rs` it is the file's directory |
| `#[path = "…"] mod x;`                                                                                                                                                                                                                                                                                      | Resolved relative to the declaring file's directory; plain, `r"…"` and `r#"…"#` strings                                                                             |
| `#[cfg_attr(…, path = "…")] mod x;`                                                                                                                                                                                                                                                                         | Both the `path` file and the default `x.rs`/`x/mod.rs` count as possible targets; with several such attributes on one `mod`, every `path` file counts               |
| `mod r#async;`                                                                                                                                                                                                                                                                                              | Loads `async.rs`                                                                                                                                                    |
| `mod x;` inside an inline `mod { … }` or a function body                                                                                                                                                                                                                                                    | Not followed. Reachability checks are **skipped for the directory it could load from, with a notice**                                                               |
| The same, carrying `#[path]` or `#[cfg_attr(…, path = …)]`                                                                                                                                                                                                                                                  | It can load a file anywhere in the crate, so reachability checks are **skipped for the whole crate, with a notice**                                                 |
| A crate whose `cargo metadata` fails                                                                                                                                                                                                                                                                        | **Skipped with a notice**; its directory is still a boundary for the parent crate                                                                                   |
| `cargo` missing                                                                                                                                                                                                                                                                                             | Rust **skipped with a notice**                                                                                                                                      |
| `include!(…)` (any form, also inside a `macro_rules!` body or macro invocation)                                                                                                                                                                                                                             | The included file can declare modules anywhere in the crate (`#[path = "../x.rs"]`), so reachability checks are **skipped for the whole crate, with a notice**      |
| A file with `#[test]` that no target reaches, outside `tests/`, under a directory named `ui`, `compile-fail`, `compile-pass`, `fixtures`, `testdata`, `test-data` or `test_data`, or named in a string literal of a `tests/*.rs` target                                                                     | A test may load it at runtime, so `unreachable-unit-test` is **withheld with an aggregated notice**                                                                 |
| A file under `tests/<subdir>/` that no target reaches, where `<subdir>` is `ui`, `compile-fail`, `compile-pass`, `fixtures`, `testdata`, `test-data` or `test_data`, or a path segment of a string literal in a `tests/*.rs` target (trybuild/compiletest inputs such as `t.compile_fail("tests/ui/*.rs")`) | A test target may load it at runtime, so `undiscovered-integration-test` is **withheld with an aggregated notice** (count and up to three sorted example paths)     |

#### `test-helpers-in-dedicated-location`

A helper candidate is a top-level declaration named `mock*`, `createMock*`,
`fake*` or `stub*` (the next character must start a new word): in TypeScript a
function, generator, class or `const`/`let`/`var`; in Dart any top-level name
from the table above; in Kotlin a class, object or function; in Java a class,
interface, record or enum. It is reported only when declared on the test side
and imported by two or more other test files. A helper declared in a file that
belongs to no package or module is **withheld with an aggregated notice**
(nothing to suggest a location in), and a Kotlin `private` top-level
declaration is never a candidate (it is visible only in its own file). Imports
are followed per language:

| Language        | Import forms followed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript, TSX | Relative specifiers (`./`, `../`) in test files: `import { x }`, `import * as ns` (counts as importing every export), `import x from` (the `default` export). `export default function`, `export default class` or `export default <name>` of a helper is public under `default`, so default and namespace imports credit it. Resolution tries the path as written, then `.js` → `.ts`/`.tsx`, `.jsx` → `.tsx`, `.mjs` → `.mts`, `.cjs` → `.cts`, then the source extensions, then `<path>/index.<ext>`. A helper exported as `export { local as alias }` is matched under the alias (and under its own name only when it is also exported directly); a private declaration is never credited by an import of an unrelated export of the same name. Files inside a fixture project are neither helpers nor importers                                                                                           |
| Dart            | Relative `import 'x.dart';` (with or without `./`). `show` limits the imported names, `hide` removes them; no combinator imports everything. Successive `show` clauses in one import, or a library imported more than once where any import has `show`/`hide`, cannot be evaluated: those test files are **withheld with an aggregated notice**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Kotlin, Java    | `import pkg.Name`, `import pkg.Name.member`, `import pkg.*` (the importing file must also mention the name as a word outside its import lines, and an explicit import of the same simple name from another package shadows it), `import static …` (an `as` alias is ignored; a Kotlin top-level function is also followed through its file facade, `import static pkg.<File>Kt.name` / `pkg.<File>Kt.*`, or the `@file:JvmName("…")` value), and same-package test files that mention the name as a word. A file that declares the name itself (`val`/`var`/`fun`/`class`, a typed parameter, or a Java field, local or method) does not count. Only test files of the module that owns the helper count, because other modules can declare the same fully qualified name. Tests of both JVM languages count: Kotlin tests importing a Java helper and Java tests importing a Kotlin helper in the same module |

#### Not supported

These are confirmed gaps in the extraction. None of them is reported by a
notice, and each can hide a finding:

- TypeScript import resolution: non-relative specifiers are ignored, so
  `tsconfig.json` `paths` aliases (`@/test-utils/x`), `package.json` `imports`
  (`#x`) and workspace package names do not link a test to a helper.
  `require()`, dynamic `import()` and re-exports through a barrel
  (`export * from`) are not followed, and a relative import that resolves to no
  listed file (for example a generated file) is ignored.
- Dart: `package:` and `dart:` imports (including your own `package:app/…`) are
  not followed, and neither are exports through a barrel file or conditional
  imports.
- TypeScript exports: CommonJS (`module.exports`) is not recognized as symbols;
  JavaScript files are not read at all. Dart declarations not listed in the
  table above (for example `extension type`) are not counted either.
- Rust: only literal `mod` items are read. `#[path]` on an inline
  `mod x { … }` is not seen. A crate that uses `include!` or writes `mod x;`
  inside a macro body (`macro_rules!`, `cfg_if!`, …) withholds the
  test-reachability judgement for the whole crate with a notice (an
  included file can declare modules anywhere in the crate). `include!` inside
  a macro body is detected too.
- Kotlin and Java file names are not checked here (ktlint `standard:filename`
  and javac cover them).
- Kotlin under `src/<set>/java`: Gradle allows Kotlin sources there, but
  source-set mapping treats only `src/<set>/kotlin` as Kotlin (and only
  `src/<set>/java` as Java, for `.java` files). Kotlin files under
  `src/<set>/java` are not mapped, so they get no helper findings and a test
  there is not checked. Test-path matching does accept either main source set
  as the target of a test (a `FooTest.kt` finds `src/main/java/…/Foo.java`).
- `--config <file>` replaces the root `code-organization.json` instead of
  merging with it: when it is given, the root file is not read at all. A
  package's own `code-organization.json` is still merged on top of it.

### Config

An optional `code-organization.json` in the enclosing project root (the scan
root described under `[path]`; the checked directory itself when no project
marker is found above it), or in any package directory, which adds to it, can
only **add** names. A check of a subdirectory reads only the package files on
its path (packages enclosing it or inside it), so a broken file in an
unrelated sibling package does not fail it. There is no option to move tests
next to sources or to turn a check off.

```json
{
  "sourceRoots": ["lib"],
  "envSegments": ["integration"]
}
```

| Key           | Effect                                                                                                                                                          |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sourceRoots` | Extra TypeScript source roots, for example a Nuxt project with a custom `srcDir`. Adding a root makes the package multi-root, so root names stay in test paths. |
| `envSegments` | Extra environment segment names allowed directly under a test root.                                                                                             |

Use `--config <file>` to read a config from somewhere else.

### Moving tests

When you move tests to satisfy `test-path-derivable-from-source`, compare the
runner's test list before and after (`vitest list`, `cargo test -- --list`). A
runner that finds no tests still exits with success, so the exit code alone
does not catch lost tests.

## `AGENTS.md` block

In `AGENTS.md`, the CLI owns only the content between these markers; everything
else is your content and is preserved verbatim:

```md
<!-- pleaseai-code-style:start -->
...managed content...
<!-- pleaseai-code-style:end -->
```

Re-run `pleaseai-code-style update` any time you upgrade `@pleaseai/code-style`
to refresh this block and the guides it links. The full rules are copied into your project, per
language, so they resolve in every project (no `node_modules` needed): start
with `.agents/code-style/general.md` (every language), then the guide of your
language (for example `.agents/code-style/typescript.md` for TypeScript and
JavaScript), with `NOTICE.md` and `LICENSE-Apache-2.0.txt` for the attribution
of the adapted guides. Commit `.agents/code-style/`; `init` and `update`
rewrite it, overwrite the files and remove the guide of a language that is no
longer selected (other files in the directory are never touched). `doctor`
checks that every guide the block links exists.

## antislop plugins

`@pleaseai/eslint-config` turns antislop on when `eslint-plugin-slop` and
`eslint-plugin-sonarjs` are installed. `init` installs them; for an existing
project:

- `doctor` reports each plugin (`OK` or `missing, antislop rules are off`) and
  the install command for your package manager. It prints nothing about them
  without `@pleaseai/eslint-config` or a `package.json`.
- `update` offers to install the missing plugins after it refreshes the AGENTS.md
  block. Interactive runs ask first (default: yes), `--yes` installs without asking,
  and without a TTY it only prints the command. At a pnpm workspace root it installs
  with `pnpm add -D -w`. An install failure exits non-zero.
- After installing, `update` prints the follow-up for existing code, with ESLint run
  through the project's package manager (`bunx`, `pnpm exec`, `yarn`, or `npx`):
  `eslint . --fix`, then `eslint . --suppress-all` to move the remaining violations
  into `eslint-suppressions.json` (ESLint bulk suppressions), and
  `eslint . --prune-suppressions` as you fix them.
- For a project that sets `antislop: false` in its `eslint.config.*`, `doctor`
  prints `antislop: off` instead of the plugin lines and `update` does not offer
  the install. `antislop: { slop: false }` or `{ sonarjs: false }` drops only that
  plugin from both commands. This is a plain text search, so a computed value is not
  detected.

## Options

| Flag                | Description                                                                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--yes`, `-y`       | Accept defaults (every tool except the opt-in bun-lint-config; a fast lint mode project keeps its mode), overwrite existing files without prompting |
| `--fast`            | `init` only: set up the [fast lint mode](#fast-lint-mode) without asking                                                                            |
| `--plugins`         | `init` only: in the [fast lint mode](#fast-lint-mode), also run rules of ESLint plugins                                                             |
| `--lang <list>`     | Languages for the AGENTS.md rules block, comma-separated (`init`/`doctor`: detected; `update`: the languages already in the block; see below)       |
| `--locale <ko\|en>` | Force the CLI locale (defaults to `$LANG`)                                                                                                          |
| `--help`, `-h`      | Print help                                                                                                                                          |
| `--version`, `-v`   | Print version                                                                                                                                       |

## Languages

`--lang <list>` selects the programming languages the AGENTS.md rules block links
to, for example `--lang typescript,dart`. Accepted values: `typescript`, `dart`,
`rust`, `java`, `go`, `python`, `ruby`, `csharp`, `html-css`. Without it, `init`
detects languages from marker files in the project root: `package.json` or
`tsconfig.json` (typescript), `pubspec.yaml` (dart), `Cargo.toml` (rust),
`build.gradle`, `build.gradle.kts` or `pom.xml` (java), `go.mod` (go),
`pyproject.toml` (python). Interactive `init` lets you adjust the detected set.
`update` keeps the languages the existing block links unless `--lang` is given.
An unknown `--lang` value exits with an error (exit code 1) listing the accepted
languages. `doctor` reports the detected languages.

## Localisation

The CLI auto-detects your locale from `LC_ALL` / `LANG` / `LC_MESSAGES` and
currently ships Korean and English messages. Override with `--locale ko` or
`--locale en`.

`--lang ko` and `--lang en` are the deprecated locale alias: they still set the
locale for now, with a deprecation warning, and select no languages. When both
`--lang ko|en` and `--locale` are given, `--locale` wins. A `--locale` value other
than `ko` or `en` also exits with an error (exit code 1).

## License

MIT
