# Tech Debt Tracker

> Tracked across all tracks. Updated during implementation and retrospectives.

## Active

| ID     | Source Track                   | Description                                                                                                                                                                                   | Priority | Created    |
| ------ | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------- |
| TD-001 | opt-in-strict-rules-20261121   | `StrictOptions.importPlugin` is `string \| false` but only ever `'import'` or `false`; make it a boolean                                                                                      | Low      | 2026-11-22 |
| TD-003 | opt-in-strict-rules-20261121   | `packages/cli` keeps both `!== null` and `!== undefined` for runtime-data values after the `eqeqeq` rewrite; narrow each to its real sentinel or validate the data at the boundary            | Low      | 2026-11-22 |
| TD-004 | opt-in-strict-rules-20261121   | strict's `eslint-import-resolver-typescript` finds `tsconfig.json` only from the process cwd, so `paths` aliases of a project linted from elsewhere are not resolved                          | Low      | 2026-11-22 |
| TD-005 | quality-ast-grep-port-20261225 | `quality` rules that look up a name are slow on very large files (`no-widen-then-assert`: more than two minutes for 2,000 candidates); the guide only explains how to exclude such files      | Low      | 2026-12-26 |
| TD-006 | quality-ast-grep-port-20261225 | The TypeScript, TSX, and JavaScript files of a `quality` rule are kept in step by hand; generate them from one source if they drift                                                           | Low      | 2026-12-26 |
| TD-007 | bun-fmt-settings-20261226      | `bun fmt` and `import/newline-after-import` keep undoing each other when the first statement after the imports starts with `;`; the README only has a workaround, so re-check on Bun upgrades | Low      | 2026-12-26 |
| TD-008 | fast-lint-init-20261226        | In a member package of a pnpm or Yarn workspace, `detectPackageManager` does not look at the root lockfile, so `init` installs with `bun add`; older than this track                          | Low      | 2026-12-27 |
| TD-009 | fast-lint-init-20261226        | In a workspace package with hoisted dependencies, the generated `AGENTS.md` links to `node_modules/@pleaseai/ast-grep-config/README.md`, which is only in the root `node_modules`             | Low      | 2026-12-27 |
| TD-010 | fast-lint-init-20261226        | The Windows code paths of the fast lint mode, such as running `bun.cmd` through a shell, have never run on Windows                                                                            | Low      | 2026-12-27 |
| TD-011 | fast-lint-init-20261226        | The search for conflicting configs differs from Bun's for symlinked directories outside the project, global git excludes, and the letter case of ignore patterns                              | Low      | 2026-12-27 |
| TD-012 | fast-lint-init-20261226        | When a package and its workspace root have different versions of `@pleaseai/bun-lint-config`, `init --fast` in the package can write the settings of the root's version                       | Low      | 2026-12-27 |
| TD-013 | bun-lint-plugins-20261227      | `init` moves a package it installs from `dependencies` to `devDependencies`, because every install uses the dev flag; older than this track                                                   | Low      | 2026-12-28 |
| TD-014 | bun-lint-plugins-20261227      | The CLI reads only caret ranges and `>=x <y` in `pluginPackages`; another range form in a later `@pleaseai/bun-lint-config` would be misread by older CLIs                                    | Low      | 2026-12-28 |
| TD-015 | bun-lint-plugins-20261227      | A TypeScript that is only an optional peer counts as the project's own, so `init --fast --plugins` stops in an npm project where another package brings a version outside the range           | Low      | 2026-12-28 |
| TD-016 | bun-lint-plugins-20261227      | `installPackages` starts the package manager without a shell, so the `.cmd` shims of npm, pnpm, and Yarn probably do not start on Windows; affects every `init`, and is older than this track | Low      | 2026-12-28 |
| TD-017 | bun-lint-plugins-20261227      | The README does not say that `bun lint` reports TypeScript imports used only in JSDoc comments as unused, which ESLint accepts; older than this track                                         | Low      | 2026-12-28 |
| TD-018 | fast-lint-components-20261228  | `init` and `doctor` do not report a nested lint config in a directory whose name differs only in case from a `.gitignore` pattern; older than this track                                      | Low      | 2026-12-29 |
| TD-019 | fast-lint-components-20261228  | The component command relies on file patterns with `--flavor=oxlint`, which Bun does not document for this use; replace it when `bun lint` supports component files itself                    | Low      | 2026-12-29 |
| TD-020 | fast-lint-components-20261228  | Known issues of PR #144: fixes that reach code of the other script or a `<script>` in a template string, and ignore files or symbolic links that `init` and `bun lint` read differently       | Low      | 2026-12-29 |

## Resolved

| ID     | Source Track                 | Description                                                                                                               | Resolved In | Date       |
| ------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------- | ---------- |
| TD-002 | opt-in-strict-rules-20261121 | `readPackageJson` now rejects a `package.json` that is not a JSON object, so `commands.ts` no longer needs a `null` guard | PR #97      | 2026-11-22 |
