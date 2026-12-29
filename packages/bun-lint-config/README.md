# @pleaseai/bun-lint-config

English | [한국어](./README.ko.md)

The rules of [`@pleaseai/eslint-config`](../eslint-config) that
[`bun lint`](https://bun.com/docs/lint) runs natively, as the `[lint]` tables
of a `bunfig.toml`. The package ships five settings files to copy:

| File                | Tables               | Use it                                                                             |
| ------------------- | -------------------- | ---------------------------------------------------------------------------------- |
| `lint.toml`         | `[lint]`             | to lint without `bun fmt`                                                          |
| `lint-fmt.toml`     | `[lint]`             | instead of `lint.toml`, in a project that formats with `bun fmt`                   |
| `lint-plugins.toml` | `[lint]`             | instead of `lint-fmt.toml`, to also run [rules of ESLint plugins](#plugin-rules)   |
| `strict.toml`       | `[[lint.overrides]]` | after any of these, for the [strict rules](#strict-rules)                          |
| `fmt.toml`          | `[fmt]`              | together with `lint-fmt.toml` or `lint-plugins.toml`, as the settings of `bun fmt` |

`data.config.mjs` and `data.toml` are not copied: the fast lint mode runs them from
the installed package to check [JSON and Markdown files](#json-and-markdown-files).

`rule-names.json` is not for your `bunfig.toml`: `please-style doctor` reads it to
find [old rule names in disable comments](#old-names-in-disable-comments).

The lint files in the table and `rule-names.json` are generated from the ESLint
config; nothing in them is written by hand.

`bun lint` needs Bun 1.5.0 or later. bunfig.toml has no `extends`,
so the tables are copied into your project's `bunfig.toml`.

## Old names in disable comments

`bun lint` reads `eslint-disable`, `eslint-disable-line`,
`eslint-disable-next-line`, and `eslint-enable` comments, but ignores a rule name
it does not know, without a message. Some rules have another name in Bun than in
`@pleaseai/eslint-config`: `ts/*` is `@typescript-eslint/*`, `test/*` is
`vitest/*`, `next/*` is `@next/next/*`, and a few single rules changed too, such
as `antfu/no-top-level-await` to `n/no-top-level-await`. `rule-names.json` has all
of them.

In JSON files, `bun lint` reports an unknown name as an error instead. There,
`jsonc/no-dupe-keys` is `json/no-duplicate-keys`, and no comment turns off the
other `jsonc/*` rules. ast-grep checks YAML files and reads `# ast-grep-ignore`.

In a project of the fast lint mode, `please-style doctor` lists the old names with
their file, line, and new name. The
[guide](https://code-style.pages.dev/en/fast-lint-mode#rename-rules-in-disable-comments)
has the names and what `doctor` does not find. A `quality/*` rule runs in
ast-grep: use `// ast-grep-ignore` with the rule ID that `ast-grep scan` prints.

## What it covers

`lint.toml` is generated from
`pleaseai({ canonicalPluginNames: true, typescript: true, vue: false, gitignore: false, isInEditor: false })`.
`canonicalPluginNames` names the typescript-eslint rules the way Bun runs
them (`@typescript-eslint/*`). The generator keeps:

- the rules Bun has built in: ESLint core, `@typescript-eslint`, `unicorn`,
  `import`, and `node` (`eslint-plugin-n`), with their options;
- the file scoping of the ESLint config, as `[[lint.overrides]]` for
  TypeScript files, tests, scripts, `.d.ts`, config files, and so on;
- the global ignores, as `ignorePatterns`;
- rules that have a native equivalent under another name, mapped onto it (see
  below).

What is left out:

- plugins Bun does not run natively, apart from the rules mapped below:
  stylistic (`style/*`), `regexp`, `jsdoc`, `antfu`, `perfectionist`,
  `unused-imports`, `eslint-comments`, `command`, and `e18e`. In a project that
  uses `bun fmt`, [`lint-plugins.toml`](#plugin-rules) adds most of these rules;
- JSON, YAML, TOML, and Markdown, which `bun lint` does not lint with these
  settings. See [JSON and Markdown files](#json-and-markdown-files);
- Vue, Svelte, and Astro files, whose scripts `lint-fmt.toml` and
  `lint-plugins.toml` cover. See
  [Vue, Svelte, and Astro files](#vue-svelte-and-astro-files);
- formatting, which `bun fmt` does. See [Formatting with `bun fmt`](#formatting-with-bun-fmt).

An `off` setting is written only where it turns off a rule that is on by
default in Bun or that an earlier table turns on.

Bun's own default rules stay on even where `@pleaseai/eslint-config` does not
enable them: 14 ESLint core rules (such as `no-constant-condition`,
`for-direction`, `no-useless-escape`, and `no-unsafe-optional-chaining`), the
`bun:test` rules in files that import `bun:test`, and the React rules when
`react` is a dependency. So `bun lint` can report a little more than ESLint.

### Mapped rules

`src/rule-map.ts` maps a rule that `bun lint` has no native version of onto
the native rule that does the same, and the generator writes it under the
native name, with the same severity, options, and file scoping:

- antfu's `test/*` (vitest) rules onto `vitest/*`: `consistent-test-it`,
  `no-focused-tests`, `no-identical-title`, `no-import-node-test`,
  `prefer-hooks-in-order`, and `prefer-lowercase-title`
- `unused-imports/no-unused-vars` onto `@typescript-eslint/no-unused-vars`
- the `style/jsx-*` rules onto `react/jsx-*`: `closing-bracket-location`,
  `closing-tag-location`, `curly-brace-presence`, `curly-newline`,
  `curly-spacing`, `equals-spacing`, `first-prop-new-line`, `indent-props`,
  `max-props-per-line`, `one-expression-per-line`, and `tag-spacing`
- `antfu/no-top-level-await` onto `n/no-top-level-await`
- `e18e/prefer-array-some`, `prefer-date-now`, `prefer-regex-test`, and
  `prefer-object-has-own` onto `unicorn/prefer-array-some`,
  `unicorn/prefer-date-now`, `unicorn/prefer-regexp-test`, and
  `prefer-object-has-own`

A mapped rule owns its target: the ESLint config's own entries for the target
are dropped (it turns `@typescript-eslint/no-unused-vars` off in TypeScript
files, for example), and the generator fails if one of them is not `off`.
`jsx-wrap-multilines` is not mapped, because Bun rejects its `propertyValue`
option.

`src/rule-map.ts` also rewrites option values that the native rule spells
differently. `import/*` comes from `eslint-plugin-import-lite`, so
`import/consistent-type-specifier-style`'s `top-level` and `inline` are
written as the native `prefer-top-level` and `prefer-inline`.

The mapped rules are close to the ESLint ones, not identical:

- the vitest rules need an import from `vitest`; in a file that imports
  `bun:test`, Bun runs its own `bun:test` rules instead
- findings can start at a different column: `no-import-node-test` points at
  the module name, `no-identical-title` at the title, `prefer-array-some` at
  `filter`, and `prefer-regexp-test` at the regular expression
- Bun runs `no-unused-vars` and `@typescript-eslint/no-unused-vars` as one
  rule, so the mapped `unused-imports/no-unused-vars` owns `no-unused-vars` too
  and its options apply in every file; the core rule, which ESLint also runs
  in JavaScript files, is not written
- the `react/jsx-*` rules run without `react` as a dependency, because the
  config turns them on explicitly

## Usage

### With `please-style`

```bash
bunx @pleaseai/code-style init   # select bun-lint-config
```

`init` installs this package and writes `lint.toml` into `bunfig.toml` between
`# >>> @pleaseai/bun-lint-config` and `# <<< @pleaseai/bun-lint-config`
comments. Run `init` again after an upgrade to refresh the block; the rest of
`bunfig.toml` is kept. If `bunfig.toml` already sets lint options outside the
block, `init` leaves the file alone and asks you to remove them first.

### By hand

```bash
bun add -D @pleaseai/bun-lint-config
cat node_modules/@pleaseai/bun-lint-config/lint.toml >> bunfig.toml
```

Keep the tables at the end of `bunfig.toml`: a key after them belongs to the
last table. After an upgrade, delete the tables you copied before. Then copy
the file again, or run `please-style init` to let it manage the block for you.

`bun --config=node_modules/@pleaseai/bun-lint-config/lint.toml lint` is not
the same: `--config` replaces `bunfig.toml` instead of adding to it, so the
rest of your bunfig settings are not read.

### Running `bun lint`

- A `lint` script in `package.json` shadows `bun lint`: `bun lint` runs the
  script. Run `bun lint --no-script`, or make the script `bun lint` once everyone
  who runs it has Bun 1.5.0 or later. On an older Bun, that script calls itself
  without end.
- Do not use this next to an `eslint.config.*` file. Next to an ESLint config,
  `bun lint` reads that config and applies the `[lint]` keys on top of it, so
  pick one of the two.

## Formatting with `bun fmt`

`please-style init --fast` sets up both files together with the ast-grep rules
and the `package.json` scripts, and refreshes them when you run it again:

```bash
bunx @pleaseai/code-style init --fast
```

The [fast lint mode guide](https://code-style.pages.dev/en/fast-lint-mode)
describes that setup. The rest of this section is for copying the files by hand,
and for what the settings do.

First clean up the old settings:

- Remove every `lint` and `fmt` option from `bunfig.toml`: the `lint.toml`
  tables, the block that `please-style init` wrote, a `[fmt]` table, and keys
  such as `lint.rules.curly`. TOML does not allow the same table twice. If you
  added settings of your own, keep a copy for the next step.
- If the project has an ESLint or Prettier config, read
  [With an existing Prettier config](#with-an-existing-prettier-config) and
  [With an existing ESLint setup](#with-an-existing-eslint-setup).

Then copy both files into `bunfig.toml`:

```bash
bun add -D @pleaseai/bun-lint-config
cat node_modules/@pleaseai/bun-lint-config/fmt.toml node_modules/@pleaseai/bun-lint-config/lint-fmt.toml >> bunfig.toml
```

If you kept settings of your own, put them back now, before the first format:

- Change `[fmt]` options in the copied table, and add your `ignorePatterns` to
  the copied lists.
- Do not bring back the
  [rules left out of `lint-fmt.toml`](#rules-left-out-of-lint-fmttoml).
- Put your other `[lint.rules]` settings in the copied `[lint.rules]` table, and
  your `[[lint.overrides]]` blocks at the end of `bunfig.toml`.
- A copied override wins over `[lint.rules]` in the files it matches. To change a
  rule that it sets, add your own override at the end, with only the files you
  want to change:

  ```toml
  [[lint.overrides]]
  files = [ "**/*.{,[cm]}[jt]s{,x}" ]

  [lint.overrides.rules]
  "unicorn/error-message" = "off"
  ```

Format and lint:

```bash
bun fmt --no-script
bun lint --no-script
```

Before the first lint fix, look for `object-shorthand` reports on methods that use
`super`. When the method name is a string, as in `'user-created'() {}`, the fix
breaks the method, in ESLint as well. Put the name in a constant and write
`[userCreated]() {}`. Then run the fix and format again:

```bash
bun lint --no-script --fix
bun fmt --no-script
```

`--no-script` runs Bun's own command even if `package.json` has a `lint` or `fmt`
script.

`init` and `doctor` do not recognize tables you copied by hand: `init --fast` asks
you to remove them first, and `doctor` reports the managed block as missing.

### The style

`bun fmt` follows Prettier. `fmt.toml` sets the options closest to
`@pleaseai/eslint-config`: 2 spaces, single quotes, no semicolons, lines wrapped
at 120 characters, no parentheses around a single arrow function parameter, and
sorted imports. It also sorts the keys of `package.json` and puts wrapped operators at the start of the line. It
skips the same generated files as `lint-fmt.toml`, such as `CHANGELOG.md`.

Some differences from the ESLint config have no option: `} else {` on one line,
`;` between type members, double quotes around a string that contains `'`, and
no parentheses around a single parameter of an arrow function with a block body.

`fmt.toml` also quotes only the object keys that need it. Do not change that to
`quoteProps = "consistent"`: it quotes method names too, which
`object-shorthand` reports, and the lint fix then breaks a method that uses
`super`.

Expect a large first change in a project that used the ESLint config:

```diff
 import { join } from 'node:path'
+
 import { load } from './load'

-export function read(name: string, options: { strict: boolean, trim: boolean }) {
+export function read(name: string, options: { strict: boolean; trim: boolean }) {
   const path = join('data', name)
   if (options.strict) {
     return load(path)
-  }
-  else {
-    return load(path, 'Can\'t read')
+  } else {
+    return load(path, "Can't read")
   }
 }
```

The operator setting (`experimentalOperatorPosition`) is experimental in
Prettier. In rare code, a comment between the parts of an intersection type,
`bun fmt` needs a second run before `bun fmt --check` passes, and with some
comment placements it never does. Set it to `"end"` for Prettier's default.

Import sorting can merge two imports from the same module, so a
`// @ts-expect-error` above one of them can stop working. If the module does
not export a name, write one import and put the comment above that name. The
comment then stays with that name. Import types in a separate `import type`,
because `bun lint --fix` moves an inline `type` name there without its comment:

```ts
import type {
  // @ts-expect-error the types do not declare it
  MissingType,
} from './module'
import {
  // @ts-expect-error the types do not declare it
  missing,
  present,
} from './module'
```

TypeScript reports an error about the whole module, such as missing types, where
the module is named. For such an error, write one import on a single line and keep
the comment above it. If the line is longer than 120 characters, also put
`// prettier-ignore` above the comment, so that `bun fmt` does not wrap it.

### Rules left out of `lint-fmt.toml`

With `lint.toml`, `bun lint --fix` and `bun fmt` can keep undoing each other.
`lint-fmt.toml` is `lint.toml` without these rules
(`src/formatter-rules.ts` has the reason for each):

- `react/jsx-one-expression-per-line` and `unicorn/number-literal-case`
  contradict the formatter: it fills lines with text and elements, and prints
  `0xabcdef` in lowercase
- `react/jsx-closing-bracket-location`, `closing-tag-location`,
  `curly-newline`, `curly-spacing`, `equals-spacing`, `first-prop-new-line`,
  `indent-props`, `max-props-per-line`, and `tag-spacing` only check layout
  that the formatter decides

`curly` stays on. Its fix can add braces that `bun fmt` then lays out, so run
`bun lint --no-script --fix` before `bun fmt --no-script`. If `bun lint` still reports a fixable error
afterwards, run both once more.

One case does not go away: `bun fmt` starts the first statement after the
imports with `;`, as in `;(async () => { ... })()`. The same happens with an
array, a regex literal, or a template literal. `bun lint --fix` moves the `;`
to its own line for `import/newline-after-import`, `bun fmt` joins it again, and
`bun lint` keeps reporting it, however often you run both. Write
`void (async () => { ... })()` instead, or call a named function.

### With an existing Prettier config

The options in `[fmt]` win over a Prettier config, but `bun fmt` still reads the
options that `fmt.toml` does not set from that config. Bun also does not format
TOML files while a Prettier config is present, and it skips them
without an error when it formats a directory. A TOML file named on the command
line fails instead, with "No parser could be inferred" and exit code 2. Delete
the Prettier config, or the `prettier` key in `package.json`, once you use
`fmt.toml`.

### With an existing ESLint setup

To replace ESLint, delete `eslint.config.*` and use both files as above.

To keep ESLint and only format with `bun fmt`, copy `fmt.toml` alone and turn
off the ESLint rules that would undo it. `stylistic: false` also turns `curly`
off, so turn it back on:

```js
export default pleaseai({
  stylistic: false,
  rules: {
    'curly': ['error', 'all'],
    'perfectionist/sort-imports': 'off',
    'perfectionist/sort-named-imports': 'off',
    'unicorn/number-literal-case': 'off',
    'yaml/block-mapping': 'off',
    'yaml/block-sequence': 'off',
  },
})
```

## Vue, Svelte, and Astro files

`bun lint` skips these files by default. `lint-fmt.toml` and `lint-plugins.toml`
have one override for each of the three types, and this command checks the
`<script>` blocks and the Astro frontmatter with them:

```bash
bun lint --no-script --flavor=oxlint --allow=correctness --import-plugin --node-plugin --no-error-on-unmatched-pattern "**/*.{vue,svelte,astro}"
```

In a project that has such files, `please-style init --fast` adds the command to
the `lint` and `lint:fix` scripts, after `bun lint` for the JavaScript and
TypeScript files. The commands are joined with `&&`, so a problem in one of those
files stops the script before it reaches the component files.

- **What it checks:** the rules that `@pleaseai/eslint-config` turns on for the
  scripts of each type, as far as the file has them.
- **What it does not check:** templates, markup, styles, the rules of the `vue`,
  `svelte`, and `astro` ESLint plugins, unused variables and imports, `var`
  declarations (the fix of `no-var` can make a variable that the template assigns
  a `const`), and scripts whose `type` is an expression. In Vue and Svelte files
  also `no-array-constructor`, `no-new-wrappers`,
  `prefer-exponentiation-operator`, and `prefer-object-has-own`, and in Vue files `no-wrapper-object-types`:
  their fix rewrites the use of a name such as `Math`, also when the other script
  of the file imports its own `Math`. `no-extra-boolean-cast` is off for all three
  types, because its fix removes the call of a `Boolean` that the file itself
  imports. `use-isnan` and `valid-typeof` are off for all three types too, in
  Svelte and Astro files `no-unsafe-negation`, and in Astro files
  `no-new-wrappers`: with this command, their fix changes what the code does, such
  as `value === NaN` to `isNaN(value)`. In Vue files, `no-import-type-side-effects`
  is off, because its fix turns `import {} from './register'` into a type import,
  which no longer runs the module. `strict.toml` does not apply to these files.
- **Known differences:** `src/component-rules.ts` lists the rules that are left
  out, the ones that report nothing, and the ones that differ from ESLint, each
  with the reason. `test/component-parity.test.ts` compares every rule with ESLint.
  Many differences in Vue and Svelte files have one cause: `bun lint` checks each
  script on its own, while ESLint reads both as one module. A rule that needs both
  scripts can miss a problem or report one, and an `eslint-disable` comment covers
  only its own script.
- **Client scripts of Astro:** ESLint checks each client `<script>` of an Astro file
  as a TypeScript file. `bun lint` selects rules by path, so it gives these scripts
  the rules of the frontmatter. Most TypeScript rules, `no-var`, `prefer-const`, and
  `n/no-top-level-await` do not run there. `ASTRO_CLIENT_SCRIPT_DIFFERENCES` in
  `src/component-rules.ts` lists all of them.
- **The options:** Bun does not document them for this use, so a test fails when a
  Bun version no longer checks the files this way. `--flavor=oxlint` makes
  `bun lint` read the files. `--allow=correctness` turns off default rules that the
  ESLint config does not have. The two plugin options add the `import/*` and `n/*`
  rules.

The second command parses every `<script>` of a file as code, also a JSON-LD
script in `<svelte:head>` and a `<script>` inside a string in a template
attribute or interpolation, where `lint:fix` can rewrite it. A valid Svelte file
with a JSON-LD script gives a parse error, and the command fails. Bun has no
option for this, and disable comments and an empty override do not help. Write
the tag with `{@html}` instead. Keep the backslash in `<\/script>`:

```svelte
<svelte:head>
  {@html `<script type="application/ld+json">{"@context": "x"}<\/script>`}
</svelte:head>
```

A `<script>` inside a custom block of a Vue file fails the same way. Astro files
with a JSON-LD script pass.

To change a rule for these files only, add an override after the managed block, or
after the tables you copied:

```toml
[[lint.overrides]]
files = [ "**/*.{vue,svelte,astro}" ]

[lint.overrides.rules]
curly = "off"
```

## JSON and Markdown files

`data.config.mjs` checks JSON files for duplicate keys and Markdown files with the 15
rules that `@pleaseai/eslint-config` turns on for them. Bun has these rules built in,
so `@eslint/json` and `@eslint/markdown` do not have to be installed.
`please-style init --fast` adds the command to the `lint` script. To run it by hand:

```bash
bun -c=node_modules/@pleaseai/bun-lint-config/data.toml lint --no-script --flavor eslint --config node_modules/@pleaseai/bun-lint-config/data.config.mjs --no-error-on-unmatched-pattern "**/*.{json,jsonc,json5,md}"
```

`data.toml` is an empty `bunfig.toml`. Bun 1.5.0 cannot use `--config` together with
the `[lint]` settings in your own. To turn a rule off, add
`--rule "markdown/no-multiple-h1: off"`. The
[guide](https://code-style.pages.dev/en/fast-lint-mode#json-markdown-and-yaml-files)
has the comments that turn a rule off in one place.

Bun does not document that these rules run without their packages. The tests of this
package run the command and fail when a Bun version changes that.
[`src/data-rules.ts`](./src/data-rules.ts) lists what replaces each of the 91 ESLint
rules for JSON, YAML, TOML, and Markdown files, or why nothing does. The YAML rules
are in [`@pleaseai/ast-grep-config`](../ast-grep-config/README.md#yaml-rules).

## Plugin rules

`lint-plugins.toml` is `lint-fmt.toml` plus 122 rules that Bun does not have
built in. `bun lint` loads the original ESLint plugins for them, without an ESLint
config. The lint is slower with them; the
[fast lint mode guide](https://code-style.pages.dev/en/fast-lint-mode#speed) has
the times.

```bash
bunx @pleaseai/code-style init --fast --plugins
```

`init` writes the file into `bunfig.toml` in place of `lint-fmt.toml` and installs
the packages that the plugins need. `pluginPackages` in this package's
`package.json` lists them with their version ranges. They are not
`peerDependencies`, so that this package also installs next to other versions of
them. If you copy the file by hand, install them yourself.

### Names in disable comments and overrides

Bun already uses the names `jsdoc` and `n`, and it calls `eslint-comments` by the
name of its package. `bun lint` ignores a disable comment with the ESLint name:

| ESLint config                | `bun lint`                            |
| ---------------------------- | ------------------------------------- |
| `jsdoc/*`                    | `jsdoc-js/*`                          |
| `node/no-deprecated-api`     | `n-js/no-deprecated-api`              |
| `node/prefer-global/buffer`  | `n-js/prefer-global/buffer`           |
| `node/prefer-global/process` | `n-js/prefer-global/process`          |
| `eslint-comments/*`          | `@eslint-community/eslint-comments/*` |

The other `node/*` rules, such as `node/no-path-concat`, are built into `bun lint`
and keep their names.

### What is left out

`src/plugin-rules.ts` has the reason for each of these seven rules:

- `sonarjs/no-commented-code` reports nothing under `bun lint`. This is the only
  check that is lost.
- `sonarjs/no-identical-conditions` reports what built-in rules already report.
- `antfu/consistent-chaining`, `antfu/consistent-list-newline`,
  `perfectionist/sort-imports`, and `perfectionist/sort-named-imports` contradict
  `bun fmt`.
- `node/process-exit-as-throw` reports nothing itself.

The tests run every rule in both `bun lint` and ESLint and compare the reports and
fixes. One rule differs: in some TypeScript files, `bun lint` does not run a
`command/command` comment above the first statement.

A few plugin rules overlap with a built-in rule, so one problem can be reported
twice. `PARTLY_DUPLICATE_PLUGIN_RULES` in `src/plugin-rules.ts` lists them, with
what only the plugin rule finds. Where `sonarjs/no-dead-store` runs, the file
turns off the built-in `no-useless-assignment`, which Bun otherwise turns on by
itself.

### Turn them off

Run `init` without options, choose the fast mode, and answer no to the plugin
rules. If you copied `lint-plugins.toml` by hand, put `lint-fmt.toml` back in its
place. In both cases, remove your own entries that name plugin rules: `bun lint`
stops on them.

## Strict rules

`strict.toml` has the five rules of the ESLint config's `strict` option:
`eqeqeq` without the exception for `null`, `import/no-self-import`,
`no-promise-executor-return`, `unicorn/prefer-set-has`, and
`@typescript-eslint/no-confusing-non-null-assertion`. Bun has them built in.

Copy the file to the end of `bunfig.toml`, after the managed block or the tables
you copied. `init` keeps it:

```bash
cat node_modules/@pleaseai/bun-lint-config/strict.toml >> bunfig.toml
```

`init` leaves the copied tables alone. After you upgrade the package, replace them
in `bunfig.toml` with the new file. Do not append it to the old copy: rules that
the new file no longer has would stay on. Keep the copy where it is, because a
later table overrides an earlier one. To turn the rules off, delete the tables.

## Regenerating

The generated files have two inputs: `@pleaseai/eslint-config` and
`builtin-rules.json`, a committed snapshot of the rules Bun runs natively. A
test fails when one of the files is out of date with either of them.

```bash
# Refresh the snapshot with the Bun on PATH. Set BUN_LINT_BIN to use another
# Bun build (1.5.0 or later).
bun run update-rules
# Regenerate the four lint files.
bun run generate
```

The generator fails when the ESLint config uses a glob that Bun.Glob cannot
express (an extglob other than `?(…)`) or a rule option that TOML cannot
represent (`null`, a function, or a regular expression).

## License

MIT
